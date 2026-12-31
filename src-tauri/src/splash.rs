use std::time::Duration;
use tauri::webview::{Color, PageLoadEvent};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

const LABEL: &str = "splash";
const WIDTH: f64 = 320.0;
const HEIGHT: f64 = 400.0;
const MAX_WAIT: Duration = Duration::from_secs(45);

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    let window = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("splashscreen.html".into()))
        .title("ranzaKord")
        .inner_size(WIDTH, HEIGHT)
        .center()
        .resizable(false)
        .maximizable(false)
        .decorations(false)
        .visible(false)
        .background_color(Color(0, 0, 0, 255))
        .on_page_load(|window, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                let _ = window.show();
            }
        })
        .build()?;

    let handle = app.clone();
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::CloseRequested { .. }) {
            handle.exit(0);
        }
    });

    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(MAX_WAIT);
        if handle.get_webview_window(LABEL).is_some() {
            finish(&handle);
        }
    });
    Ok(())
}

pub fn finish(app: &AppHandle) {
    let splash = app.get_webview_window(LABEL);
    if let Some(main) = app.get_webview_window("main") {
        if splash.is_some() {
            let _ = main.maximize();
        }
        let _ = main.show();
        if splash.is_some() {
            let _ = main.set_focus();
        }
    }
    if let Some(window) = splash {
        let _ = window.destroy();
    }
}

pub fn focus(app: &AppHandle) {
    let window = app
        .get_webview_window(LABEL)
        .or_else(|| app.get_webview_window("main"));
    if let Some(window) = window {
        let _ = window.show();
        let _ = window.set_focus();
    }
}
