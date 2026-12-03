use std::sync::OnceLock;
use tauri::{AppHandle, Emitter, Manager};
use windows::core::w;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    CreateBitmap, CreateDIBSection, DeleteObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB,
    DIB_RGB_COLORS, HBITMAP,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED,
};
use windows::Win32::UI::Shell::{
    DefSubclassProc, ITaskbarList3, SetWindowSubclass, TaskbarList, THBF_ENABLED, THBN_CLICKED,
    THUMBBUTTON, THB_FLAGS, THB_ICON, THB_TOOLTIP,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateIconIndirect, RegisterWindowMessageW, HICON, ICONINFO, WM_COMMAND,
};

const BTN_PREV_ID: u32 = 1001;
const BTN_PLAY_PAUSE_ID: u32 = 1002;
const BTN_NEXT_ID: u32 = 1003;
const ICON_SIZE: i32 = 24;

struct TaskbarIcons {
    prev: usize,
    play: usize,
    pause: usize,
    next: usize,
}

static ICONS: OnceLock<TaskbarIcons> = OnceLock::new();
static TASKBAR_CREATED_MSG: OnceLock<u32> = OnceLock::new();

struct SubclassData {
    app: AppHandle,
}

fn fill_rect(buf: &mut [u8], size: i32, x0: i32, y0: i32, x1: i32, y1: i32) {
    for y in y0.max(0)..y1.min(size) {
        for x in x0.max(0)..x1.min(size) {
            let idx = ((y * size + x) * 4) as usize;
            buf[idx] = 255;
            buf[idx + 1] = 255;
            buf[idx + 2] = 255;
            buf[idx + 3] = 255;
        }
    }
}

fn fill_triangle_right(buf: &mut [u8], size: i32, left_x: i32, right_x: i32, top_y: i32, bot_y: i32) {
    let mid_y = (top_y + bot_y) as f32 / 2.0;
    let half_h = (bot_y - top_y) as f32 / 2.0;
    let width = (right_x - left_x).max(1) as f32;
    for y in top_y.max(0)..=bot_y.min(size - 1) {
        let dy = ((y as f32) - mid_y).abs();
        let ratio = (1.0 - dy / half_h).clamp(0.0, 1.0);
        let max_x = left_x + (width * ratio).round() as i32;
        for x in left_x.max(0)..=max_x.min(size - 1) {
            let idx = ((y * size + x) * 4) as usize;
            buf[idx] = 255;
            buf[idx + 1] = 255;
            buf[idx + 2] = 255;
            buf[idx + 3] = 255;
        }
    }
}

fn fill_triangle_left(buf: &mut [u8], size: i32, left_x: i32, right_x: i32, top_y: i32, bot_y: i32) {
    let mid_y = (top_y + bot_y) as f32 / 2.0;
    let half_h = (bot_y - top_y) as f32 / 2.0;
    let width = (right_x - left_x).max(1) as f32;
    for y in top_y.max(0)..=bot_y.min(size - 1) {
        let dy = ((y as f32) - mid_y).abs();
        let ratio = (1.0 - dy / half_h).clamp(0.0, 1.0);
        let min_x = right_x - (width * ratio).round() as i32;
        for x in min_x.max(0)..=right_x.min(size - 1) {
            let idx = ((y * size + x) * 4) as usize;
            buf[idx] = 255;
            buf[idx + 1] = 255;
            buf[idx + 2] = 255;
            buf[idx + 3] = 255;
        }
    }
}

unsafe fn create_hicon_from_bgra(bgra: &[u8], size: i32) -> HICON {
    let bmi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: size,
            biHeight: -size,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };

    let mut bits_ptr: *mut std::ffi::c_void = std::ptr::null_mut();
    let color_bmp: HBITMAP =
        CreateDIBSection(None, &bmi, DIB_RGB_COLORS, &mut bits_ptr, None, 0).unwrap_or_default();
    if !color_bmp.is_invalid() && !bits_ptr.is_null() {
        std::ptr::copy_nonoverlapping(bgra.as_ptr(), bits_ptr as *mut u8, bgra.len());
    }

    let mask_bmp: HBITMAP = CreateBitmap(size, size, 1, 1, None);
    let icon_info = ICONINFO {
        fIcon: true.into(),
        xHotspot: 0,
        yHotspot: 0,
        hbmMask: mask_bmp,
        hbmColor: color_bmp,
    };

    let hicon = CreateIconIndirect(&icon_info).unwrap_or_default();
    if !color_bmp.is_invalid() {
        let _ = DeleteObject(color_bmp);
    }
    if !mask_bmp.is_invalid() {
        let _ = DeleteObject(mask_bmp);
    }
    hicon
}

fn get_or_init_icons() -> &'static TaskbarIcons {
    ICONS.get_or_init(|| unsafe {
        let len = (ICON_SIZE * ICON_SIZE * 4) as usize;

        let mut prev_buf = vec![0u8; len];
        fill_rect(&mut prev_buf, ICON_SIZE, 5, 6, 8, 18);
        fill_triangle_left(&mut prev_buf, ICON_SIZE, 9, 18, 6, 17);
        let prev = create_hicon_from_bgra(&prev_buf, ICON_SIZE);

        let mut play_buf = vec![0u8; len];
        fill_triangle_right(&mut play_buf, ICON_SIZE, 7, 18, 5, 18);
        let play = create_hicon_from_bgra(&play_buf, ICON_SIZE);

        let mut pause_buf = vec![0u8; len];
        fill_rect(&mut pause_buf, ICON_SIZE, 6, 6, 10, 18);
        fill_rect(&mut pause_buf, ICON_SIZE, 14, 6, 18, 18);
        let pause = create_hicon_from_bgra(&pause_buf, ICON_SIZE);

        let mut next_buf = vec![0u8; len];
        fill_triangle_right(&mut next_buf, ICON_SIZE, 6, 15, 6, 17);
        fill_rect(&mut next_buf, ICON_SIZE, 16, 6, 19, 18);
        let next = create_hicon_from_bgra(&next_buf, ICON_SIZE);

        TaskbarIcons {
            prev: prev.0 as usize,
            play: play.0 as usize,
            pause: pause.0 as usize,
            next: next.0 as usize,
        }
    })
}

fn write_tip(buf: &mut [u16; 260], text: &str) {
    buf.fill(0);
    for (i, ch) in text.encode_utf16().take(259).enumerate() {
        buf[i] = ch;
    }
}

fn make_button(id: u32, icon_ptr: usize, tip: &str) -> THUMBBUTTON {
    let mut btn = THUMBBUTTON {
        dwMask: THB_ICON | THB_TOOLTIP | THB_FLAGS,
        iId: id,
        hIcon: HICON(icon_ptr as *mut std::ffi::c_void),
        dwFlags: THBF_ENABLED,
        ..Default::default()
    };
    write_tip(&mut btn.szTip, tip);
    btn
}

unsafe fn add_buttons_to_hwnd(hwnd: HWND) {
    let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
    let taskbar: Result<ITaskbarList3, _> =
        CoCreateInstance(&TaskbarList, None, CLSCTX_INPROC_SERVER);
    if let Ok(tb) = taskbar {
        if tb.HrInit().is_ok() {
            let icons = get_or_init_icons();
            let buttons = [
                make_button(BTN_PREV_ID, icons.prev, "Previous"),
                make_button(BTN_PLAY_PAUSE_ID, icons.play, "Play"),
                make_button(BTN_NEXT_ID, icons.next, "Next"),
            ];
            let _ = tb.ThumbBarAddButtons(hwnd, &buttons);
        }
    }
}

unsafe extern "system" fn subclass_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _uid: usize,
    dwrefdata: usize,
) -> LRESULT {
    let data = &*(dwrefdata as *const SubclassData);

    if let Some(&created_msg) = TASKBAR_CREATED_MSG.get() {
        if msg == created_msg {
            add_buttons_to_hwnd(hwnd);
        }
    }

    if msg == WM_COMMAND {
        let hiword = ((wparam.0 >> 16) & 0xFFFF) as u32;
        if hiword == THBN_CLICKED {
            let id = (wparam.0 & 0xFFFF) as u32;
            let action = match id {
                BTN_PREV_ID => Some("prev"),
                BTN_PLAY_PAUSE_ID => Some("toggle"),
                BTN_NEXT_ID => Some("next"),
                _ => None,
            };
            if let Some(act) = action {
                let _ = data.app.emit("taskbar-media-control", act);
            }
            return LRESULT(0);
        }
    }

    DefSubclassProc(hwnd, msg, wparam, lparam)
}

pub fn init_taskbar_controls(app: AppHandle) {
    let app_clone = app.clone();
    let _ = app.run_on_main_thread(move || unsafe {
        let Some(window) = app_clone.get_webview_window("main") else {
            return;
        };
        let Ok(hwnd) = window.hwnd() else {
            return;
        };
        let win_hwnd = HWND(hwnd.0);

        let created_msg = RegisterWindowMessageW(w!("TaskbarButtonCreated"));
        let _ = TASKBAR_CREATED_MSG.set(created_msg);

        let data_ptr = Box::into_raw(Box::new(SubclassData {
            app: app_clone.clone(),
        })) as usize;
        let _ = SetWindowSubclass(win_hwnd, Some(subclass_proc), 1, data_ptr);

        add_buttons_to_hwnd(win_hwnd);
    });
}

pub fn update_playback_state(app: AppHandle, is_playing: bool) {
    let app_clone = app.clone();
    let _ = app.run_on_main_thread(move || unsafe {
        let Some(window) = app_clone.get_webview_window("main") else {
            return;
        };
        let Ok(hwnd) = window.hwnd() else {
            return;
        };
        let win_hwnd = HWND(hwnd.0);
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let taskbar: Result<ITaskbarList3, _> =
            CoCreateInstance(&TaskbarList, None, CLSCTX_INPROC_SERVER);
        if let Ok(tb) = taskbar {
            if tb.HrInit().is_ok() {
                let icons = get_or_init_icons();
                let (icon, tip) = if is_playing {
                    (icons.pause, "Pause")
                } else {
                    (icons.play, "Play")
                };
                let buttons = [make_button(BTN_PLAY_PAUSE_ID, icon, tip)];
                let _ = tb.ThumbBarUpdateButtons(win_hwnd, &buttons);
            }
        }
    });
}
