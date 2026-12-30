use std::ffi::OsString;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

const LAUNCHERS: &[&[&str]] = &[
    &["xdg-open"],
    &["gio", "open"],
    &["kde-open6"],
    &["kde-open5"],
    &["sensible-browser"],
    &["x-www-browser"],
    &["firefox"],
    &["google-chrome"],
    &["chromium"],
];
const BUNDLE_ONLY_VARIABLES: &[&str] = &["APPDIR", "APPIMAGE", "ARGV0", "OWD", "GDK_BACKEND"];
const LAUNCH_CHECK_TIMEOUT: Duration = Duration::from_secs(2);

fn strip_bundle_paths(value: &str, bundle_dir: &str) -> Option<String> {
    let kept: Vec<&str> = value
        .split(':')
        .filter(|entry| !entry.is_empty() && !entry.starts_with(bundle_dir))
        .collect();
    if kept.is_empty() {
        None
    } else {
        Some(kept.join(":"))
    }
}

fn host_environment(
    variables: impl Iterator<Item = (OsString, OsString)>,
) -> Vec<(OsString, OsString)> {
    let variables: Vec<(OsString, OsString)> = variables.collect();
    let bundle_dir = variables
        .iter()
        .find(|(name, _)| name == "APPDIR")
        .and_then(|(_, value)| value.to_str())
        .filter(|value| !value.is_empty())
        .map(str::to_owned);
    let Some(bundle_dir) = bundle_dir else {
        return variables;
    };

    variables
        .into_iter()
        .filter(|(name, _)| !BUNDLE_ONLY_VARIABLES.iter().any(|item| name == item))
        .filter_map(|(name, value)| match value.to_str() {
            Some(text) if text.contains(&bundle_dir) => {
                strip_bundle_paths(text, &bundle_dir).map(|kept| (name, kept.into()))
            }
            _ => Some((name, value)),
        })
        .collect()
}

fn is_launched(mut child: Child) -> bool {
    let started = Instant::now();
    while started.elapsed() < LAUNCH_CHECK_TIMEOUT {
        match child.try_wait() {
            Ok(Some(status)) => return status.success(),
            Ok(None) => std::thread::sleep(Duration::from_millis(50)),
            Err(_) => return false,
        }
    }
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    true
}

pub fn open(url: &str) -> Result<(), String> {
    let environment = host_environment(std::env::vars_os());
    for launcher in LAUNCHERS {
        let spawned = Command::new("/usr/bin/env")
            .args(*launcher)
            .arg(url)
            .env_clear()
            .envs(environment.iter().cloned())
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();
        if spawned.is_ok_and(is_launched) {
            return Ok(());
        }
    }
    Err("No browser could be opened".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn host(variables: &[(&str, &str)]) -> Vec<(String, String)> {
        host_environment(
            variables
                .iter()
                .map(|(name, value)| (OsString::from(name), OsString::from(value))),
        )
        .into_iter()
        .map(|(name, value)| (name.into_string().unwrap(), value.into_string().unwrap()))
        .collect()
    }

    #[test]
    fn removes_bundled_paths_inside_an_appimage() {
        let result = host(&[
            ("APPDIR", "/tmp/.mount_kord"),
            ("GDK_BACKEND", "x11"),
            (
                "LD_LIBRARY_PATH",
                "/tmp/.mount_kord/usr/lib:/tmp/.mount_kord/lib",
            ),
            ("PATH", "/tmp/.mount_kord/usr/bin:/usr/local/bin:/usr/bin"),
            ("DISPLAY", ":0"),
        ]);
        assert_eq!(
            result,
            [
                ("PATH".to_string(), "/usr/local/bin:/usr/bin".to_string()),
                ("DISPLAY".to_string(), ":0".to_string()),
            ]
        );
    }

    #[test]
    fn keeps_everything_outside_an_appimage() {
        let result = host(&[("GDK_BACKEND", "wayland"), ("LD_LIBRARY_PATH", "/opt/lib")]);
        assert_eq!(result.len(), 2);
    }
}
