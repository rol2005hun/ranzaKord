use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use reqwest::header::{CONTENT_RANGE, ORIGIN, RANGE, USER_AGENT};
use reqwest::{Client, StatusCode};
use serde_json::{json, Value};
use tauri::http::{Request, Response};
use tauri::{AppHandle, Manager, State};

pub const SCHEME: &str = "kordstream";

const CLIENT_NAME: &str = "VISIONOS";
const CLIENT_ID: &str = "101";
const CLIENT_VERSION: &str = "1.02";
const CLIENT_USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const YOUTUBE_ORIGIN: &str = "https://www.youtube.com";
const CHUNK_SIZE: u64 = 1024 * 1024;
const TAIL_PROBE_BYTES: u64 = 1000;
const MAX_VISITOR_ATTEMPTS: usize = 3;
const MAX_CACHED_STREAMS: usize = 200;
const VISITOR_LIFETIME: Duration = Duration::from_secs(6 * 60 * 60);
const MAX_STREAM_LIFETIME_SECONDS: u64 = 2 * 60 * 60;
const EXPIRY_MARGIN_SECONDS: u64 = 60;
const CONNECT_TIMEOUT: Duration = Duration::from_secs(5);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(15);

#[derive(Clone, Copy, Debug, Eq, Hash, PartialEq)]
pub enum StreamKind {
    Audio,
    Video,
}

impl StreamKind {
    fn parse(value: &str) -> Option<Self> {
        match value {
            "audio" => Some(Self::Audio),
            "video" => Some(Self::Video),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
struct StreamFile {
    url: String,
    mime_type: String,
    itag: u64,
    length: u64,
    expires_at: u64,
}

impl StreamFile {
    fn is_same_file(&self, other: &Self) -> bool {
        self.itag == other.itag && self.length == other.length
    }
}

#[derive(Debug, PartialEq)]
enum StreamError {
    Refused,
    Replaced,
    Unavailable(String),
}

impl From<reqwest::Error> for StreamError {
    fn from(error: reqwest::Error) -> Self {
        Self::Unavailable(error.without_url().to_string())
    }
}

struct Visitor {
    id: String,
    created_at: Instant,
}

type StreamKey = (StreamKind, String);

pub struct LocalStreams {
    client: Client,
    visitor: Mutex<Option<Visitor>>,
    files: Mutex<HashMap<StreamKey, StreamFile>>,
}

fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_secs())
}

fn is_video_id(value: &str) -> bool {
    value.len() == 11
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}

fn find_visitor_id(page: &str) -> Option<String> {
    page.split('"')
        .find(|part| {
            part.len() >= 20
                && part.starts_with("Cg")
                && part
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || b"%-_".contains(&byte))
        })
        .map(str::to_owned)
}

fn parse_range(header: Option<&str>) -> (u64, u64) {
    let whole = (0, CHUNK_SIZE - 1);
    let Some((start, end)) = header
        .and_then(|value| value.trim().strip_prefix("bytes="))
        .and_then(|value| value.split_once('-'))
    else {
        return whole;
    };
    let Ok(start) = start.parse::<u64>() else {
        return whole;
    };
    let last = start.saturating_add(CHUNK_SIZE - 1);
    match end.parse::<u64>() {
        Ok(end) if end >= start => (start, end.min(last)),
        _ => (start, last),
    }
}

fn get_expiry(url: &str, now: u64) -> u64 {
    let latest = now + MAX_STREAM_LIFETIME_SECONDS;
    url.split(['?', '&'])
        .find_map(|part| part.strip_prefix("expire="))
        .and_then(|value| value.parse::<u64>().ok())
        .map_or(latest, |expires| {
            expires.saturating_sub(EXPIRY_MARGIN_SECONDS).min(latest)
        })
}

fn get_audio_score(itag: u64, bitrate: u64) -> u64 {
    let rank = match itag {
        774 => 5,
        141 => 4,
        251 => 3,
        140 => 2,
        250 => 1,
        _ => 0,
    };
    rank * 10_000_000 + bitrate
}

fn get_video_score(height: u64, mime_type: &str, bitrate: u64) -> u64 {
    let base = match height {
        1440 => 3500,
        1080 => 3200,
        720 => 2000,
        higher if higher > 1440 => 3000,
        lower => lower,
    };
    let mp4 = if mime_type.contains("mp4") { 50 } else { 0 };
    let avc1 = if mime_type.contains("avc1") { 100 } else { 0 };
    base + mp4 + avc1 + (bitrate / 100_000).min(40)
}

fn select_file(player: &Value, kind: StreamKind, now: u64) -> Option<StreamFile> {
    let formats = player["streamingData"]["adaptiveFormats"].as_array()?;
    formats
        .iter()
        .filter(|format| format["isDrc"].as_bool() != Some(true))
        .filter_map(|format| {
            let url = format["url"].as_str()?;
            let mime_type = format["mimeType"].as_str()?;
            let itag = format["itag"].as_u64()?;
            let length = format["contentLength"].as_str()?.parse::<u64>().ok()?;
            let bitrate = format["bitrate"].as_u64().unwrap_or(0);
            let score = match kind {
                StreamKind::Audio if mime_type.starts_with("audio/") => {
                    get_audio_score(itag, bitrate)
                }
                StreamKind::Video if mime_type.starts_with("video/") => {
                    get_video_score(format["height"].as_u64()?, mime_type, bitrate)
                }
                _ => return None,
            };
            let is_original = format["audioTrack"]["audioIsDefault"].as_bool() != Some(false);
            let file = StreamFile {
                url: url.to_owned(),
                mime_type: mime_type.to_owned(),
                itag,
                length,
                expires_at: get_expiry(url, now),
            };
            (length > 0).then_some(((is_original, score), file))
        })
        .max_by_key(|(score, _)| *score)
        .map(|(_, file)| file)
}

impl LocalStreams {
    pub fn new() -> Result<Self, reqwest::Error> {
        if rustls::crypto::CryptoProvider::get_default().is_none() {
            let _ = rustls::crypto::ring::default_provider().install_default();
        }
        Ok(Self {
            client: Client::builder()
                .connect_timeout(CONNECT_TIMEOUT)
                .timeout(REQUEST_TIMEOUT)
                .build()?,
            visitor: Mutex::new(None),
            files: Mutex::new(HashMap::new()),
        })
    }

    async fn get_visitor_id(&self) -> Result<String, StreamError> {
        let saved = self.visitor.lock().ok().and_then(|visitor| {
            visitor
                .as_ref()
                .filter(|visitor| visitor.created_at.elapsed() < VISITOR_LIFETIME)
                .map(|visitor| visitor.id.clone())
        });
        if let Some(id) = saved {
            return Ok(id);
        }

        let page = self
            .client
            .get(format!("{YOUTUBE_ORIGIN}/sw.js_data"))
            .header(USER_AGENT, "Mozilla/5.0")
            .send()
            .await?
            .error_for_status()?
            .text()
            .await?;
        let id = find_visitor_id(&page)
            .ok_or_else(|| StreamError::Unavailable("No visitor id".into()))?;
        if let Ok(mut visitor) = self.visitor.lock() {
            *visitor = Some(Visitor {
                id: id.clone(),
                created_at: Instant::now(),
            });
        }
        Ok(id)
    }

    fn forget_visitor(&self, id: &str) {
        if let Ok(mut visitor) = self.visitor.lock() {
            if visitor.as_ref().is_some_and(|saved| saved.id == id) {
                *visitor = None;
            }
        }
    }

    async fn request_player(&self, video_id: &str, visitor_id: &str) -> Result<Value, StreamError> {
        let body = json!({
            "context": { "client": {
                "clientName": CLIENT_NAME,
                "clientVersion": CLIENT_VERSION,
                "deviceMake": "Apple",
                "deviceModel": "RealityDevice17,1",
                "osName": "visionOS",
                "osVersion": "26.5.23O471",
                "userAgent": CLIENT_USER_AGENT,
                "hl": "en",
                "gl": "US",
                "visitorData": visitor_id
            } },
            "videoId": video_id,
            "contentCheckOk": true,
            "racyCheckOk": true
        });
        let player = self
            .client
            .post(format!(
                "{YOUTUBE_ORIGIN}/youtubei/v1/player?prettyPrint=false"
            ))
            .header(USER_AGENT, CLIENT_USER_AGENT)
            .header(ORIGIN, YOUTUBE_ORIGIN)
            .header("X-YouTube-Client-Name", CLIENT_ID)
            .header("X-YouTube-Client-Version", CLIENT_VERSION)
            .header("X-Goog-Visitor-Id", visitor_id)
            .json(&body)
            .send()
            .await?
            .error_for_status()?
            .json::<Value>()
            .await?;
        Ok(player)
    }

    async fn request_bytes(
        &self,
        file: &StreamFile,
        start: u64,
        end: u64,
    ) -> Result<reqwest::Response, StreamError> {
        let response = self
            .client
            .get(&file.url)
            .header(USER_AGENT, CLIENT_USER_AGENT)
            .header(RANGE, format!("bytes={start}-{end}"))
            .send()
            .await?;
        match response.status() {
            StatusCode::PARTIAL_CONTENT => Ok(response),
            StatusCode::FORBIDDEN | StatusCode::GONE => Err(StreamError::Refused),
            status => Err(StreamError::Unavailable(format!("YouTube said {status}"))),
        }
    }

    async fn find_file(
        &self,
        video_id: &str,
        kind: StreamKind,
        visitor_id: &str,
    ) -> Result<StreamFile, StreamError> {
        let player = self.request_player(video_id, visitor_id).await?;
        let file = select_file(&player, kind, unix_now()).ok_or_else(|| {
            let reason = player["playabilityStatus"]["reason"].as_str();
            StreamError::Unavailable(reason.unwrap_or("No direct stream").to_owned())
        })?;
        let head_end = CHUNK_SIZE.min(file.length) - 1;
        self.request_bytes(&file, 0, head_end).await?;
        if file.length > CHUNK_SIZE {
            let tail_start = file.length - TAIL_PROBE_BYTES;
            self.request_bytes(&file, tail_start, file.length - 1)
                .await?;
        }
        Ok(file)
    }

    fn get_saved_file(&self, key: &StreamKey) -> Option<StreamFile> {
        let mut files = self.files.lock().ok()?;
        if files
            .get(key)
            .is_some_and(|file| file.expires_at <= unix_now())
        {
            files.remove(key);
        }
        files.get(key).cloned()
    }

    fn save_file(&self, key: StreamKey, file: StreamFile) {
        let Ok(mut files) = self.files.lock() else {
            return;
        };
        if files.len() >= MAX_CACHED_STREAMS {
            let oldest = files
                .iter()
                .min_by_key(|(_, file)| file.expires_at)
                .map(|(key, _)| key.clone());
            if let Some(oldest) = oldest {
                files.remove(&oldest);
            }
        }
        files.insert(key, file);
    }

    async fn resolve(&self, key: &StreamKey) -> Result<StreamFile, StreamError> {
        if let Some(file) = self.get_saved_file(key) {
            return Ok(file);
        }
        for _ in 0..MAX_VISITOR_ATTEMPTS {
            let visitor_id = self.get_visitor_id().await?;
            match self.find_file(&key.1, key.0, &visitor_id).await {
                Err(StreamError::Refused) => self.forget_visitor(&visitor_id),
                Ok(file) => {
                    self.save_file(key.clone(), file.clone());
                    return Ok(file);
                }
                Err(error) => return Err(error),
            }
        }
        Err(StreamError::Refused)
    }

    async fn read(
        &self,
        key: &StreamKey,
        range: Option<&str>,
    ) -> Result<Response<Vec<u8>>, StreamError> {
        let (start, end) = parse_range(range);
        let mut file = self.resolve(key).await?;
        if start >= file.length {
            return Ok(build_error(StatusCode::RANGE_NOT_SATISFIABLE));
        }

        let mut result = self
            .request_bytes(&file, start, end.min(file.length - 1))
            .await;
        if result
            .as_ref()
            .is_err_and(|error| *error == StreamError::Refused)
        {
            if let Ok(mut files) = self.files.lock() {
                files.remove(key);
            }
            let fresh = self.resolve(key).await?;
            if start > 0 && !fresh.is_same_file(&file) {
                return Err(StreamError::Replaced);
            }
            file = fresh;
            result = self
                .request_bytes(&file, start, end.min(file.length - 1))
                .await;
        }

        let response = result?;
        let content_range = response
            .headers()
            .get(CONTENT_RANGE)
            .and_then(|value| value.to_str().ok())
            .map(str::to_owned);
        let bytes = response.bytes().await?.to_vec();
        if bytes.is_empty() {
            return Err(StreamError::Unavailable("Empty answer".into()));
        }
        let content_range = content_range.unwrap_or_else(|| {
            let last = start + bytes.len() as u64 - 1;
            format!("bytes {start}-{last}/{}", file.length)
        });
        with_cors(Response::builder().status(StatusCode::PARTIAL_CONTENT))
            .header("Content-Type", &file.mime_type)
            .header("Content-Range", content_range)
            .header("Content-Length", bytes.len())
            .header("Accept-Ranges", "bytes")
            .body(bytes)
            .map_err(|error| StreamError::Unavailable(error.to_string()))
    }
}

fn with_cors(builder: tauri::http::response::Builder) -> tauri::http::response::Builder {
    builder
        .header("Access-Control-Allow-Origin", "*")
        .header(
            "Access-Control-Expose-Headers",
            "Content-Range, Content-Length, Accept-Ranges",
        )
        .header("Cache-Control", "no-store")
}

fn build_error(status: StatusCode) -> Response<Vec<u8>> {
    with_cors(Response::builder().status(status))
        .body(Vec::new())
        .unwrap_or_default()
}

fn parse_key(path: &str) -> Option<StreamKey> {
    let (kind, video_id) = path.trim_start_matches('/').split_once('/')?;
    is_video_id(video_id).then_some((StreamKind::parse(kind)?, video_id.to_owned()))
}

pub async fn respond(app: &AppHandle, request: Request<Vec<u8>>) -> Response<Vec<u8>> {
    let Some(key) = parse_key(request.uri().path()) else {
        return build_error(StatusCode::BAD_REQUEST);
    };
    let Some(streams) = app.try_state::<LocalStreams>() else {
        return build_error(StatusCode::SERVICE_UNAVAILABLE);
    };
    let range = request
        .headers()
        .get(RANGE)
        .and_then(|value| value.to_str().ok());
    match streams.read(&key, range).await {
        Ok(response) => response,
        Err(StreamError::Replaced) => build_error(StatusCode::GONE),
        Err(error) => {
            eprintln!("[Local stream] {}: {error:?}", key.1);
            build_error(StatusCode::BAD_GATEWAY)
        }
    }
}

#[tauri::command]
pub async fn prepare_local_stream(
    streams: State<'_, LocalStreams>,
    video_id: String,
    kind: String,
) -> Result<(), String> {
    let key = parse_key(&format!("{kind}/{video_id}")).ok_or("Invalid stream")?;
    streams
        .resolve(&key)
        .await
        .map(|_| ())
        .map_err(|error| format!("{error:?}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: u64 = 1_000_000;

    fn format(itag: u64, mime_type: &str, height: Option<u64>) -> Value {
        json!({
            "itag": itag,
            "mimeType": mime_type,
            "height": height,
            "bitrate": 128_000,
            "contentLength": "5000000",
            "url": format!("https://example.com/{itag}?expire=1003600&x=1")
        })
    }

    fn select(formats: Value, kind: StreamKind) -> Option<u64> {
        let player = json!({ "streamingData": { "adaptiveFormats": formats } });
        select_file(&player, kind, NOW).map(|file| file.itag)
    }

    #[test]
    fn picks_the_best_audio_without_drc() {
        let mut drc = format(251, "audio/webm; codecs=\"opus\"", None);
        drc["isDrc"] = json!(true);
        let formats = json!([
            drc,
            format(140, "audio/mp4; codecs=\"mp4a.40.2\"", None),
            format(249, "audio/webm; codecs=\"opus\"", None),
            format(137, "video/mp4; codecs=\"avc1\"", Some(1080))
        ]);
        assert_eq!(select(formats, StreamKind::Audio), Some(140));
    }

    #[test]
    fn prefers_the_original_language() {
        let mut dubbed = format(251, "audio/webm; codecs=\"opus\"", None);
        dubbed["audioTrack"] = json!({ "audioIsDefault": false });
        let mut original = format(140, "audio/mp4; codecs=\"mp4a.40.2\"", None);
        original["audioTrack"] = json!({ "audioIsDefault": true });
        assert_eq!(
            select(json!([dubbed, original]), StreamKind::Audio),
            Some(140)
        );
    }

    #[test]
    fn prefers_sharp_mp4_video() {
        let formats = json!([
            format(248, "video/webm; codecs=\"vp9\"", Some(1080)),
            format(137, "video/mp4; codecs=\"avc1\"", Some(1080)),
            format(136, "video/mp4; codecs=\"avc1\"", Some(720))
        ]);
        assert_eq!(select(formats, StreamKind::Video), Some(137));
        assert_eq!(select(json!([]), StreamKind::Video), None);
    }

    #[test]
    fn limits_every_range_to_one_chunk() {
        assert_eq!(parse_range(None), (0, CHUNK_SIZE - 1));
        assert_eq!(parse_range(Some("bytes=10-")), (10, CHUNK_SIZE + 9));
        assert_eq!(parse_range(Some("bytes=10-20")), (10, 20));
        assert_eq!(parse_range(Some("bytes=0-99999999")), (0, CHUNK_SIZE - 1));
        assert_eq!(parse_range(Some("bytes=oops")), (0, CHUNK_SIZE - 1));
    }

    #[test]
    fn stops_using_a_link_before_it_expires() {
        let expiry = |url| get_expiry(url, NOW);
        assert_eq!(expiry("https://a.b/c?expire=1003600&x=1"), 1_003_540);
        assert_eq!(
            expiry("https://a.b/c?x=1"),
            NOW + MAX_STREAM_LIFETIME_SECONDS
        );
    }

    #[test]
    fn accepts_only_real_stream_paths() {
        assert_eq!(
            parse_key("/audio/dQw4w9WgXcQ"),
            Some((StreamKind::Audio, "dQw4w9WgXcQ".into()))
        );
        assert_eq!(parse_key("/image/dQw4w9WgXcQ"), None);
        assert_eq!(parse_key("/audio/../secret"), None);
    }

    #[test]
    fn finds_the_visitor_id() {
        let page = r#")]}'[["x","Cgabc%3D","CgtBQkNERUZHSElKSyiA-_%3D%3D",1]]"#;
        assert_eq!(
            find_visitor_id(page).as_deref(),
            Some("CgtBQkNERUZHSElKSyiA-_%3D%3D")
        );
    }

    #[test]
    #[ignore = "needs the network"]
    fn plays_whole_songs_from_youtube() {
        tauri::async_runtime::block_on(async {
            let streams = LocalStreams::new().unwrap();
            for video_id in ["dQw4w9WgXcQ", "kJQP7kiw5Fk", "fJ9rUzIMcZQ", "9bZkp7q19f0"] {
                let key = (StreamKind::Audio, video_id.to_owned());
                let started = Instant::now();
                let file = streams.resolve(&key).await.unwrap();
                let found_in = started.elapsed();
                let mut position = 0;
                while position < file.length {
                    let range = format!("bytes={position}-");
                    let response = streams.read(&key, Some(&range)).await.unwrap();
                    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
                    position += response.body().len() as u64;
                }
                assert_eq!(position, file.length);
                println!("{video_id}: itag {} in {found_in:?}", file.itag);
            }
            let video = (StreamKind::Video, "dQw4w9WgXcQ".to_owned());
            let file = streams.resolve(&video).await.unwrap();
            println!("video: itag {} {} bytes", file.itag, file.length);
        });
    }
}
