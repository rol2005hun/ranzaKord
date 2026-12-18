use std::cell::RefCell;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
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
    DefSubclassProc, ITaskbarList3, RemoveWindowSubclass, SetWindowSubclass, TaskbarList,
    THBF_ENABLED, THBN_CLICKED, THUMBBUTTON, THB_FLAGS, THB_ICON, THB_TOOLTIP,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateIconIndirect, RegisterWindowMessageW, HICON, ICONINFO, WM_COMMAND, WM_NCDESTROY,
};

const BTN_SHUFFLE_ID: u32 = 1000;
const BTN_PREV_ID: u32 = 1001;
const BTN_PLAY_PAUSE_ID: u32 = 1002;
const BTN_NEXT_ID: u32 = 1003;
const BTN_REPEAT_ID: u32 = 1004;
const ICON_SIZE: i32 = 24;

const COLOR_WHITE: [u8; 4] = [255, 255, 255, 255];
const COLOR_ACCENT: [u8; 4] = [250, 175, 110, 255];

struct TaskbarIcons {
    shuffle_off: usize,
    shuffle_on: usize,
    prev: usize,
    play: usize,
    pause: usize,
    loading_frames: [usize; 8],
    next: usize,
    repeat_off: usize,
    repeat_all: usize,
    repeat_one: usize,
}

static ICONS: OnceLock<TaskbarIcons> = OnceLock::new();
static TASKBAR_CREATED_MSG: OnceLock<u32> = OnceLock::new();
static IS_LOADING: AtomicBool = AtomicBool::new(false);
static SPINNER_RUNNING: AtomicBool = AtomicBool::new(false);
static LOADING_FRAME: AtomicUsize = AtomicUsize::new(0);

struct SubclassData {
    app: AppHandle,
}

fn set_pixel(buf: &mut [u8], size: i32, x: i32, y: i32, bgra: [u8; 4]) {
    if x < 0 || y < 0 || x >= size || y >= size {
        return;
    }
    let idx = ((y * size + x) * 4) as usize;
    buf[idx] = bgra[0];
    buf[idx + 1] = bgra[1];
    buf[idx + 2] = bgra[2];
    buf[idx + 3] = bgra[3];
}

fn fill_rect(buf: &mut [u8], size: i32, x0: i32, y0: i32, x1: i32, y1: i32, bgra: [u8; 4]) {
    for y in y0.max(0)..y1.min(size) {
        for x in x0.max(0)..x1.min(size) {
            set_pixel(buf, size, x, y, bgra);
        }
    }
}

fn draw_thick_line(
    buf: &mut [u8],
    size: i32,
    x0: f32,
    y0: f32,
    x1: f32,
    y1: f32,
    radius: f32,
    bgra: [u8; 4],
) {
    let min_x = (x0.min(x1) - radius - 1.0).floor() as i32;
    let max_x = (x0.max(x1) + radius + 1.0).ceil() as i32;
    let min_y = (y0.min(y1) - radius - 1.0).floor() as i32;
    let max_y = (y0.max(y1) + radius + 1.0).ceil() as i32;
    let dx = x1 - x0;
    let dy = y1 - y0;
    let len_sq = dx * dx + dy * dy;

    for y in min_y.max(0)..=max_y.min(size - 1) {
        for x in min_x.max(0)..=max_x.min(size - 1) {
            let t = if len_sq > 0.0001 {
                (((x as f32 - x0) * dx + (y as f32 - y0) * dy) / len_sq).clamp(0.0, 1.0)
            } else {
                0.0
            };
            let px = x0 + t * dx;
            let py = y0 + t * dy;
            let dist = ((x as f32 - px).powi(2) + (y as f32 - py).powi(2)).sqrt();
            if dist <= radius {
                set_pixel(buf, size, x, y, bgra);
            }
        }
    }
}

fn fill_triangle_right(
    buf: &mut [u8],
    size: i32,
    left_x: i32,
    right_x: i32,
    top_y: i32,
    bot_y: i32,
    bgra: [u8; 4],
) {
    let mid_y = (top_y + bot_y) as f32 / 2.0;
    let half_h = ((bot_y - top_y) as f32 / 2.0).max(0.5);
    let width = (right_x - left_x).max(1) as f32;
    for y in top_y.max(0)..=bot_y.min(size - 1) {
        let dy = ((y as f32) - mid_y).abs();
        let ratio = (1.0 - dy / half_h).clamp(0.0, 1.0);
        let max_x = left_x + (width * ratio).round() as i32;
        for x in left_x.max(0)..=max_x.min(size - 1) {
            set_pixel(buf, size, x, y, bgra);
        }
    }
}

fn fill_triangle_left(
    buf: &mut [u8],
    size: i32,
    left_x: i32,
    right_x: i32,
    top_y: i32,
    bot_y: i32,
    bgra: [u8; 4],
) {
    let mid_y = (top_y + bot_y) as f32 / 2.0;
    let half_h = ((bot_y - top_y) as f32 / 2.0).max(0.5);
    let width = (right_x - left_x).max(1) as f32;
    for y in top_y.max(0)..=bot_y.min(size - 1) {
        let dy = ((y as f32) - mid_y).abs();
        let ratio = (1.0 - dy / half_h).clamp(0.0, 1.0);
        let min_x = right_x - (width * ratio).round() as i32;
        for x in min_x.max(0)..=right_x.min(size - 1) {
            set_pixel(buf, size, x, y, bgra);
        }
    }
}

fn build_shuffle_buf(bgra: [u8; 4], show_dot: bool) -> Vec<u8> {
    let mut buf = vec![0u8; (ICON_SIZE * ICON_SIZE * 4) as usize];
    draw_thick_line(&mut buf, ICON_SIZE, 4.0, 7.0, 8.0, 7.0, 1.0, bgra);
    draw_thick_line(&mut buf, ICON_SIZE, 8.0, 7.0, 14.0, 15.0, 1.0, bgra);
    draw_thick_line(&mut buf, ICON_SIZE, 14.0, 15.0, 18.0, 15.0, 1.0, bgra);
    fill_triangle_right(&mut buf, ICON_SIZE, 17, 20, 12, 18, bgra);

    draw_thick_line(&mut buf, ICON_SIZE, 4.0, 15.0, 8.0, 15.0, 1.0, bgra);
    draw_thick_line(&mut buf, ICON_SIZE, 8.0, 15.0, 14.0, 7.0, 1.0, bgra);
    draw_thick_line(&mut buf, ICON_SIZE, 14.0, 7.0, 18.0, 7.0, 1.0, bgra);
    fill_triangle_right(&mut buf, ICON_SIZE, 17, 20, 4, 10, bgra);

    if show_dot {
        fill_rect(&mut buf, ICON_SIZE, 11, 19, 13, 21, bgra);
    }
    buf
}

fn build_repeat_buf(bgra: [u8; 4], show_dot: bool, show_one: bool) -> Vec<u8> {
    let mut buf = vec![0u8; (ICON_SIZE * ICON_SIZE * 4) as usize];
    draw_thick_line(&mut buf, ICON_SIZE, 6.0, 7.0, 17.0, 7.0, 1.0, bgra);
    draw_thick_line(&mut buf, ICON_SIZE, 5.0, 8.0, 5.0, 12.0, 1.0, bgra);
    fill_triangle_right(&mut buf, ICON_SIZE, 16, 19, 4, 10, bgra);

    draw_thick_line(&mut buf, ICON_SIZE, 7.0, 15.0, 18.0, 15.0, 1.0, bgra);
    draw_thick_line(&mut buf, ICON_SIZE, 19.0, 10.0, 19.0, 14.0, 1.0, bgra);
    fill_triangle_left(&mut buf, ICON_SIZE, 5, 8, 12, 18, bgra);

    if show_one {
        fill_rect(&mut buf, ICON_SIZE, 11, 9, 13, 14, bgra);
    }
    if show_dot {
        fill_rect(&mut buf, ICON_SIZE, 11, 19, 13, 21, bgra);
    }
    buf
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

fn build_spinner_buf(angle_offset: f32) -> Vec<u8> {
    let mut buf = vec![0u8; (ICON_SIZE * ICON_SIZE * 4) as usize];
    let cx = 11.5_f32;
    let cy = 11.5_f32;
    let track_bgra: [u8; 4] = [110, 110, 110, 110];
    let arc_len = std::f32::consts::PI * 1.35;

    for y in 0..ICON_SIZE {
        for x in 0..ICON_SIZE {
            let dx = x as f32 - cx;
            let dy = y as f32 - cy;
            let dist = (dx * dx + dy * dy).sqrt();
            if (4.8..=7.8).contains(&dist) {
                let rel = (dy.atan2(dx) - angle_offset).rem_euclid(std::f32::consts::TAU);
                let color = if rel <= arc_len { COLOR_WHITE } else { track_bgra };
                set_pixel(&mut buf, ICON_SIZE, x, y, color);
            }
        }
    }
    buf
}

fn get_or_init_icons() -> &'static TaskbarIcons {
    ICONS.get_or_init(|| unsafe {
        let len = (ICON_SIZE * ICON_SIZE * 4) as usize;

        let shuffle_off = create_hicon_from_bgra(&build_shuffle_buf(COLOR_WHITE, false), ICON_SIZE);
        let shuffle_on = create_hicon_from_bgra(&build_shuffle_buf(COLOR_ACCENT, true), ICON_SIZE);

        let mut prev_buf = vec![0u8; len];
        fill_rect(&mut prev_buf, ICON_SIZE, 5, 6, 8, 18, COLOR_WHITE);
        fill_triangle_left(&mut prev_buf, ICON_SIZE, 9, 18, 6, 17, COLOR_WHITE);
        let prev = create_hicon_from_bgra(&prev_buf, ICON_SIZE);

        let mut play_buf = vec![0u8; len];
        fill_triangle_right(&mut play_buf, ICON_SIZE, 7, 18, 5, 18, COLOR_WHITE);
        let play = create_hicon_from_bgra(&play_buf, ICON_SIZE);

        let mut pause_buf = vec![0u8; len];
        fill_rect(&mut pause_buf, ICON_SIZE, 6, 6, 10, 18, COLOR_WHITE);
        fill_rect(&mut pause_buf, ICON_SIZE, 14, 6, 18, 18, COLOR_WHITE);
        let pause = create_hicon_from_bgra(&pause_buf, ICON_SIZE);

        let mut next_buf = vec![0u8; len];
        fill_triangle_right(&mut next_buf, ICON_SIZE, 6, 15, 6, 17, COLOR_WHITE);
        fill_rect(&mut next_buf, ICON_SIZE, 16, 6, 19, 18, COLOR_WHITE);
        let next = create_hicon_from_bgra(&next_buf, ICON_SIZE);

        let repeat_off =
            create_hicon_from_bgra(&build_repeat_buf(COLOR_WHITE, false, false), ICON_SIZE);
        let repeat_all =
            create_hicon_from_bgra(&build_repeat_buf(COLOR_ACCENT, true, false), ICON_SIZE);
        let repeat_one =
            create_hicon_from_bgra(&build_repeat_buf(COLOR_ACCENT, true, true), ICON_SIZE);

        let loading_frames = std::array::from_fn(|i| {
            let angle = (i as f32) * (std::f32::consts::TAU / 8.0);
            create_hicon_from_bgra(&build_spinner_buf(angle), ICON_SIZE).0 as usize
        });

        TaskbarIcons {
            shuffle_off: shuffle_off.0 as usize,
            shuffle_on: shuffle_on.0 as usize,
            prev: prev.0 as usize,
            play: play.0 as usize,
            pause: pause.0 as usize,
            loading_frames,
            next: next.0 as usize,
            repeat_off: repeat_off.0 as usize,
            repeat_all: repeat_all.0 as usize,
            repeat_one: repeat_one.0 as usize,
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

const SPINNER_MAX_TICKS: usize = 400;

thread_local! {
    static THREAD_TASKBAR_LIST: RefCell<Option<ITaskbarList3>> = const { RefCell::new(None) };
}

unsafe fn with_taskbar_list<F: FnOnce(&ITaskbarList3)>(f: F) {
    THREAD_TASKBAR_LIST.with(|cell| {
        if cell.borrow().is_none() {
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
            if let Ok(tb) = CoCreateInstance::<_, ITaskbarList3>(&TaskbarList, None, CLSCTX_INPROC_SERVER) {
                if tb.HrInit().is_ok() {
                    *cell.borrow_mut() = Some(tb);
                }
            }
        }
        if let Some(ref tb) = *cell.borrow() {
            f(tb);
        }
    });
}

unsafe fn add_buttons_to_hwnd(hwnd: HWND) {
    with_taskbar_list(|tb| {
        let icons = get_or_init_icons();
        let buttons = [
            make_button(BTN_SHUFFLE_ID, icons.shuffle_off, "Shuffle"),
            make_button(BTN_PREV_ID, icons.prev, "Previous"),
            make_button(BTN_PLAY_PAUSE_ID, icons.play, "Play"),
            make_button(BTN_NEXT_ID, icons.next, "Next"),
            make_button(BTN_REPEAT_ID, icons.repeat_off, "Repeat"),
        ];
        let _ = tb.ThumbBarAddButtons(hwnd, &buttons);
    });
}

unsafe extern "system" fn subclass_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    uid: usize,
    dwrefdata: usize,
) -> LRESULT {
    if msg == WM_NCDESTROY {
        let _ = RemoveWindowSubclass(hwnd, Some(subclass_proc), uid);
        if dwrefdata != 0 {
            drop(Box::from_raw(dwrefdata as *mut SubclassData));
        }
        return DefSubclassProc(hwnd, msg, wparam, lparam);
    }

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
                BTN_SHUFFLE_ID => Some("shuffle"),
                BTN_PREV_ID => Some("prev"),
                BTN_PLAY_PAUSE_ID => Some("toggle"),
                BTN_NEXT_ID => Some("next"),
                BTN_REPEAT_ID => Some("repeat"),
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

pub fn update_playback_state(
    app: AppHandle,
    is_playing: bool,
    is_loading: bool,
    is_shuffled: bool,
    repeat_mode: String,
) {
    IS_LOADING.store(is_loading, Ordering::SeqCst);

    let app_clone = app.clone();
    let _ = app.run_on_main_thread(move || unsafe {
        let Some(window) = app_clone.get_webview_window("main") else {
            return;
        };
        let Ok(hwnd) = window.hwnd() else {
            return;
        };
        let win_hwnd = HWND(hwnd.0);
        with_taskbar_list(|tb| {
            let icons = get_or_init_icons();
            let (play_icon, play_tip) = if is_loading {
                let frame = LOADING_FRAME.load(Ordering::Relaxed) % icons.loading_frames.len();
                (icons.loading_frames[frame], "Loading...")
            } else if is_playing {
                (icons.pause, "Pause")
            } else {
                (icons.play, "Play")
            };
            let (shuffle_icon, shuffle_tip) = if is_shuffled {
                (icons.shuffle_on, "Shuffle: On")
            } else {
                (icons.shuffle_off, "Shuffle: Off")
            };
            let (repeat_icon, repeat_tip) = match repeat_mode.as_str() {
                "one" => (icons.repeat_one, "Repeat: One"),
                "all" => (icons.repeat_all, "Repeat: All"),
                _ => (icons.repeat_off, "Repeat: Off"),
            };
            let buttons = [
                make_button(BTN_SHUFFLE_ID, shuffle_icon, shuffle_tip),
                make_button(BTN_PLAY_PAUSE_ID, play_icon, play_tip),
                make_button(BTN_REPEAT_ID, repeat_icon, repeat_tip),
            ];
            let _ = tb.ThumbBarUpdateButtons(win_hwnd, &buttons);
        });
    });

    if is_loading
        && SPINNER_RUNNING
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
    {
        std::thread::spawn(move || {
            let mut ticks = 0usize;
            loop {
                std::thread::sleep(std::time::Duration::from_millis(90));
                ticks += 1;
                if !IS_LOADING.load(Ordering::SeqCst) || ticks >= SPINNER_MAX_TICKS {
                    SPINNER_RUNNING.store(false, Ordering::SeqCst);
                    if IS_LOADING.load(Ordering::SeqCst)
                        && SPINNER_RUNNING
                            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                            .is_ok()
                        && ticks < SPINNER_MAX_TICKS
                    {
                        continue;
                    }
                    break;
                }
                let frame = LOADING_FRAME.fetch_add(1, Ordering::Relaxed).wrapping_add(1) % 8;
                let app_tick = app.clone();
                let _ = app.run_on_main_thread(move || unsafe {
                    if !IS_LOADING.load(Ordering::SeqCst) {
                        return;
                    }
                    let Some(window) = app_tick.get_webview_window("main") else {
                        return;
                    };
                    let Ok(hwnd) = window.hwnd() else {
                        return;
                    };
                    let win_hwnd = HWND(hwnd.0);
                    with_taskbar_list(|tb| {
                        let icons = get_or_init_icons();
                        let buttons = [make_button(
                            BTN_PLAY_PAUSE_ID,
                            icons.loading_frames[frame],
                            "Loading...",
                        )];
                        let _ = tb.ThumbBarUpdateButtons(win_hwnd, &buttons);
                    });
                });
            }
        });
    }
}
