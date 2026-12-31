#[cfg(any(target_os = "linux", test))]
mod external_url;
#[cfg(target_os = "windows")]
mod local_stream;
#[cfg(desktop)]
mod splash;
#[cfg(target_os = "windows")]
mod taskbar_controls;

#[cfg(desktop)]
use discord_rich_presence::{activity, DiscordIpc, DiscordIpcClient};
#[cfg(desktop)]
use std::sync::mpsc::{self, Sender};
#[cfg(desktop)]
use std::time::{Duration, Instant};
#[cfg(desktop)]
use tauri::{RunEvent, State};

#[cfg(desktop)]
enum DiscordCommand {
    SetPresence {
        details: String,
        state_str: String,
        large_image: Option<String>,
        large_text: Option<String>,
        small_image: Option<String>,
        small_text: Option<String>,
        button_url: Option<String>,
        start_timestamp: Option<i64>,
        end_timestamp: Option<i64>,
    },
    ClearPresence,
    Shutdown,
}

#[cfg(desktop)]
struct DiscordState(Sender<DiscordCommand>);

#[cfg(desktop)]
fn build_and_set_activity(
    client: &mut DiscordIpcClient,
    details: &str,
    state_str: &str,
    large_image: Option<&str>,
    large_text: Option<&str>,
    small_image: Option<&str>,
    small_text: Option<&str>,
    button_url: Option<&str>,
    start_timestamp: Option<i64>,
    end_timestamp: Option<i64>,
) -> bool {
    let mut act = activity::Activity::new()
        .details(details)
        .state(state_str)
        .activity_type(activity::ActivityType::Listening)
        .status_display_type(activity::StatusDisplayType::State);

    let image = large_image.unwrap_or("logo");
    let mut assets = activity::Assets::new().large_image(image);

    if let Some(large_txt) = large_text {
        assets = assets.large_text(large_txt);
    }

    if let Some(small_img) = small_image {
        assets = assets.small_image(small_img);
    }
    if let Some(small_txt) = small_text {
        assets = assets.small_text(small_txt);
    }
    act = act.assets(assets);

    let mut timestamps = activity::Timestamps::new();
    let mut has_timestamps = false;
    if let Some(start) = start_timestamp {
        timestamps = timestamps.start(start);
        has_timestamps = true;
    }
    if let Some(end) = end_timestamp {
        timestamps = timestamps.end(end);
        has_timestamps = true;
    }
    if has_timestamps {
        act = act.timestamps(timestamps);
    }

    if let Some(url) = button_url {
        act = act.buttons(vec![activity::Button::new("Listen on ranzaKord", url)]);
    }

    if let Err(e) = client.set_activity(act.clone()) {
        eprintln!(
            "[Discord RPC] Failed to set activity: {:?}. Attempting reconnect...",
            e
        );
        let _ = client.close();
        if let Err(e2) = client.connect() {
            eprintln!("[Discord RPC] Failed to connect: {:?}", e2);
            return false;
        }
        if let Err(e3) = client.set_activity(act) {
            eprintln!(
                "[Discord RPC] Failed to set activity after connect: {:?}",
                e3
            );
            let _ = client.close();
            return false;
        }
    }
    true
}

#[cfg(desktop)]
#[tauri::command]
fn set_discord_presence(
    state: State<'_, DiscordState>,
    details: String,
    state_str: String,
    large_image: Option<String>,
    large_text: Option<String>,
    small_image: Option<String>,
    small_text: Option<String>,
    button_url: Option<String>,
    start_timestamp: Option<i64>,
    end_timestamp: Option<i64>,
    _is_playing: Option<bool>,
) -> Result<(), String> {
    let _ = state.0.send(DiscordCommand::SetPresence {
        details,
        state_str,
        large_image,
        large_text,
        small_image,
        small_text,
        button_url,
        start_timestamp,
        end_timestamp,
    });
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
fn clear_discord_presence(state: State<'_, DiscordState>) -> Result<(), String> {
    let _ = state.0.send(DiscordCommand::ClearPresence);
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
fn update_taskbar_playback_state(
    app: tauri::AppHandle,
    is_playing: bool,
    is_loading: bool,
    is_shuffled: bool,
    repeat_mode: String,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    taskbar_controls::update_playback_state(app, is_playing, is_loading, is_shuffled, repeat_mode);
    #[cfg(not(target_os = "windows"))]
    let _ = (app, is_playing, is_loading, is_shuffled, repeat_mode);
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
async fn finish_splash(app: tauri::AppHandle) {
    splash::finish(&app);
}

#[cfg(desktop)]
#[tauri::command]
async fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only web links can be opened".into());
    }
    #[cfg(target_os = "linux")]
    {
        tauri::async_runtime::spawn_blocking(move || external_url::open(&url))
            .await
            .map_err(|error| error.to_string())?
    }
    #[cfg(not(target_os = "linux"))]
    {
        tauri_plugin_opener::open_url(url, None::<&str>).map_err(|error| error.to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init());

    #[cfg(desktop)]
    let discord_tx: Option<Sender<DiscordCommand>>;

    #[cfg(desktop)]
    {
        let (tx, rx) = mpsc::channel::<DiscordCommand>();
        discord_tx = Some(tx.clone());

        std::thread::spawn(move || {
            let mut client = DiscordIpcClient::new("1510265493443973140");
            let mut connected = client.connect().is_ok();
            let mut last_reconnect_attempt = Instant::now();
            let reconnect_cooldown = Duration::from_secs(15);

            while let Ok(mut cmd) = rx.recv() {
                let mut should_shutdown = matches!(cmd, DiscordCommand::Shutdown);
                while let Ok(newer) = rx.try_recv() {
                    if matches!(newer, DiscordCommand::Shutdown) {
                        should_shutdown = true;
                        break;
                    }
                    cmd = newer;
                }

                if should_shutdown {
                    if connected {
                        let _ = client.clear_activity();
                        let _ = client.close();
                    }
                    break;
                }

                if !connected {
                    if last_reconnect_attempt.elapsed() < reconnect_cooldown {
                        continue;
                    }
                    last_reconnect_attempt = Instant::now();
                    connected = client.connect().is_ok();
                }

                if !connected {
                    continue;
                }

                match cmd {
                    DiscordCommand::SetPresence {
                        details,
                        state_str,
                        large_image,
                        large_text,
                        small_image,
                        small_text,
                        button_url,
                        start_timestamp,
                        end_timestamp,
                    } => {
                        connected = build_and_set_activity(
                            &mut client,
                            &details,
                            &state_str,
                            large_image.as_deref(),
                            large_text.as_deref(),
                            small_image.as_deref(),
                            small_text.as_deref(),
                            button_url.as_deref(),
                            start_timestamp,
                            end_timestamp,
                        );
                        if !connected {
                            last_reconnect_attempt = Instant::now();
                        }
                    }
                    DiscordCommand::ClearPresence => {
                        if let Err(e) = client.clear_activity() {
                            eprintln!("[Discord RPC] Failed to clear activity: {:?}", e);
                            let _ = client.close();
                            last_reconnect_attempt = Instant::now();
                            if let Err(e2) = client.connect() {
                                eprintln!("[Discord RPC] Failed to reconnect on clear: {:?}", e2);
                                connected = false;
                            } else if client.clear_activity().is_err() {
                                let _ = client.close();
                                connected = false;
                            }
                        }
                    }
                    DiscordCommand::Shutdown => break,
                }
            }
        });

        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                splash::focus(app);
            }))
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_global_shortcut::Builder::new().build())
            .manage(DiscordState(tx))
            .invoke_handler(tauri::generate_handler![
                set_discord_presence,
                clear_discord_presence,
                update_taskbar_playback_state,
                open_external_url,
                #[cfg(target_os = "windows")]
                local_stream::prepare_local_stream,
                finish_splash
            ]);
    }

    #[cfg(target_os = "windows")]
    {
        builder = builder.register_asynchronous_uri_scheme_protocol(
            local_stream::SCHEME,
            |context, request, responder| {
                let app = context.app_handle().clone();
                tauri::async_runtime::spawn(async move {
                    responder.respond(local_stream::respond(&app, request).await);
                });
            },
        );
    }

    let app = builder
        .plugin(tauri_plugin_deep_link::init())
        .setup(|_app| {
            #[cfg(desktop)]
            if splash::open(_app.handle()).is_err() {
                splash::finish(_app.handle());
            }
            #[cfg(any(windows, target_os = "linux"))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                let _ = _app.deep_link().register_all();
            }
            #[cfg(target_os = "windows")]
            {
                use tauri::Manager;
                if let Ok(streams) = local_stream::LocalStreams::new() {
                    _app.manage(streams);
                }
                taskbar_controls::init_taskbar_controls(_app.handle().clone());
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(move |_app_handle, event| {
        #[cfg(desktop)]
        if let RunEvent::Exit = event {
            if let Some(ref tx) = discord_tx {
                let _ = tx.send(DiscordCommand::Shutdown);
            }
        }
        #[cfg(not(desktop))]
        let _ = event;
    });
}
