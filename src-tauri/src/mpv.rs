//! Embedded mpv playback engine (prototype).
//!
//! mpv runs as a separate process (so its GPL stays at arm's length) and draws into its own borderless window that is
//! kept exactly *behind* the app window, whose page is transparent. The UI controls it with mpv's JSON IPC over a named pipe:
//!
//!   JS (desktop.js)  --invoke-->  mpv_open / mpv_cmd / mpv_stop  --JSON line-->  \\.\pipe\qpv-mpv-<pid>  -->  mpv.exe
//!   JS (desktop.js)  <--"mpv" event--  property-change / file-loaded / playback-restart / end-file  <--  mpv.exe
//!
//! One mpv process is started on the first video and kept idle between videos, so the next file opens instantly.
//! No mpv.exe found (`mpv\mpv.exe` next to the app, `src-tauri\mpv` in dev, or on PATH) = the app behaves as before
//! (WebView2 + the ffmpeg engine). Set the environment variable QPV_NO_MPV=1 to force that.

use serde_json::{json, Value};
use std::{
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Mutex,
    },
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    sync::mpsc::{unbounded_channel, UnboundedSender},
};

struct Running {
    child: Child,
    tx: UnboundedSender<String>,
    id: u64,
}

pub struct Mpv {
    exe: Option<PathBuf>,
    managed: bool,                 // the copy in the app's own mpv folder (the app may update it), not one found on PATH
    run: Mutex<Option<Running>>,
    start: tokio::sync::Mutex<()>, // one start-up at a time
    host: Mutex<isize>,            // HWND of the window mpv draws into (0 = not created yet)
    ticker: AtomicBool,            // the 200 ms "keep the video window glued" task is running
    visible: AtomicBool,           // a video is on screen: the video window should be shown behind the app window
    seq: AtomicU64,
}

impl Mpv {
    pub fn new(found: Option<(PathBuf, bool)>) -> Self {
        let (exe, managed) = match found {
            Some((p, m)) => (Some(p), m),
            None => (None, false),
        };
        Mpv { exe, managed, run: Mutex::new(None), start: tokio::sync::Mutex::new(()), host: Mutex::new(0), ticker: AtomicBool::new(false), visible: AtomicBool::new(false), seq: AtomicU64::new(0) }
    }

    fn send(&self, cmd: Value) {
        if let Some(r) = self.run.lock().unwrap().as_ref() {
            let _ = r.tx.send(format!("{}\n", cmd));
        }
    }

    /// Called when the app exits: ask mpv to quit, then make sure it is gone.
    pub fn shutdown(&self) {
        if let Some(mut r) = self.run.lock().unwrap().take() {
            let _ = r.tx.send("{\"command\":[\"quit\"]}\n".to_string());
            std::thread::sleep(Duration::from_millis(150));
            let _ = r.child.kill();
        }
    }
}

/// `mpv\mpv.exe` next to the app, else `src-tauri\mpv` (dev builds), else anything on PATH.
/// The bool says whether it is the app's own copy (the in-app updater only ever replaces that one).
pub fn find(exe_dir: Option<&Path>) -> Option<(PathBuf, bool)> {
    if std::env::var_os("QPV_NO_MPV").is_some() {
        return None;
    }
    let name = if cfg!(windows) { "mpv.exe" } else { "mpv" };
    let mut c: Vec<(PathBuf, bool)> = Vec::new();
    if let Some(d) = exe_dir {
        c.push((d.join("mpv").join(name), true));
        c.push((d.join(name), true));
        if let Some(proj) = d.parent().and_then(|x| x.parent()) {
            c.push((proj.join("mpv").join(name), true)); // src-tauri\target\release -> src-tauri\mpv
        }
    }
    if let Some(path) = std::env::var_os("PATH") {
        for d in std::env::split_paths(&path) {
            c.push((d.join(name), false));
        }
    }
    c.into_iter().find(|(p, _)| p.is_file())
}

fn log_path() -> PathBuf {
    std::env::temp_dir().join("QuodePaletteVideo-mpv.log")
}

fn forget(app: &AppHandle, id: u64) {
    let st = app.state::<Mpv>();
    let mut g = st.run.lock().unwrap();
    if g.as_ref().map(|r| r.id) == Some(id) {
        *g = None;
    }
}

fn mpv_args(wid: isize, pipe: &str, vol: f64) -> Vec<String> {
    let mut a: Vec<String> = [
        "--no-config", "--terminal=no", "--idle=yes", "--force-window=yes", "--keep-open=yes", "--keep-open-pause=no",
        "--osc=no", "--osd-level=0", "--input-default-bindings=no", "--input-vo-keyboard=no", "--input-media-keys=no",
        "--input-cursor=no", "--cursor-autohide=no", "--border=no", "--load-scripts=no", "--ytdl=no", "--audio-display=no",
        "--sub-auto=no", "--sid=no", "--hwdec=auto-safe", "--gpu-api=d3d11", "--hr-seek=yes", "--keepaspect=yes",
        "--volume-max=100", "--msg-level=all=info",
    ]
    .iter()
    .map(|s| s.to_string())
    .collect();
    a.push(format!("--wid={wid}"));
    a.push(format!("--input-ipc-server={pipe}"));
    a.push(format!("--log-file={}", log_path().display()));
    a.push(format!("--volume={}", (vol.clamp(0.0, 1.0) * 100.0).round()));
    a
}

// ---------------------------------------------------------------- Windows: the window mpv draws into
//
// The app window is transparent (DWM glass), but Windows does not show a *child* window through it, only other
// top-level windows. So mpv gets its own borderless top-level window that is kept exactly behind the app's client area:
// same position and size, directly below it in the z-order (it follows moves, resizes, minimise, mini-player/topmost).

#[cfg(windows)]
mod win {
    use std::ptr::{null, null_mut};
    use windows_sys::Win32::Foundation::{HWND, POINT, RECT};
    use windows_sys::Win32::Graphics::Gdi::ClientToScreen;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, GetClientRect, IsIconic, IsWindowVisible, SetWindowPos, ShowWindow, SWP_NOACTIVATE, SWP_SHOWWINDOW,
        SW_HIDE, WS_CLIPCHILDREN, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
    };

    fn h(v: isize) -> HWND {
        v as HWND
    }

    /// Hidden at first; no taskbar button, never takes focus. Must run on the UI thread (it needs that thread's message loop).
    pub fn create_host() -> isize {
        let class: Vec<u16> = "STATIC\0".encode_utf16().collect();
        unsafe { CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, class.as_ptr(), null(), WS_POPUP | WS_CLIPCHILDREN, 0, 0, 16, 16, null_mut(), null_mut(), null_mut(), null()) as isize }
    }

    /// Put the video window exactly behind the app window's client area (or hide it).
    pub fn place(host: isize, main: isize, show: bool) {
        if host == 0 || main == 0 {
            return;
        }
        unsafe {
            if !show || IsIconic(h(main)) != 0 || IsWindowVisible(h(main)) == 0 {
                ShowWindow(h(host), SW_HIDE);
                return;
            }
            let mut r: RECT = std::mem::zeroed();
            let mut p = POINT { x: 0, y: 0 };
            if GetClientRect(h(main), &mut r) == 0 || ClientToScreen(h(main), &mut p) == 0 {
                return;
            }
            // inserting "after" the app window = directly below it; a topmost app window (mini player) makes this one topmost too
            SetWindowPos(h(host), h(main), p.x, p.y, (r.right - r.left).max(1), (r.bottom - r.top).max(1), SWP_NOACTIVATE | SWP_SHOWWINDOW);
        }
    }
}

#[cfg(not(windows))]
mod win {
    pub fn create_host() -> isize {
        0
    }
    pub fn place(_host: isize, _main: isize, _show: bool) {}
}

fn hwnd_of(w: &tauri::WebviewWindow) -> Result<isize, String> {
    #[cfg(windows)]
    {
        let h = w.hwnd().map_err(|e| e.to_string())?;
        Ok(h.0 as isize)
    }
    #[cfg(not(windows))]
    {
        let _ = w;
        Err("the mpv engine is Windows-only".into())
    }
}

/// Keep the video window glued behind the app window (called from the window's Resized/Moved/Focused events, on the UI thread).
pub fn on_window(window: &tauri::Window) {
    let (host, show) = match window.try_state::<Mpv>() {
        Some(m) => (*m.host.lock().unwrap(), m.visible.load(Ordering::SeqCst)),
        None => return,
    };
    if host != 0 {
        if let Ok(p) = window.hwnd() {
            win::place(host, p.0 as isize, show);
        }
    }
}

async fn ensure_host(window: &tauri::WebviewWindow, st: &Mpv) -> Result<isize, String> {
    let existing = *st.host.lock().unwrap();
    if existing != 0 {
        return Ok(existing);
    }
    let (tx, rx) = tokio::sync::oneshot::channel();
    window.run_on_main_thread(move || { let _ = tx.send(win::create_host()); }).map_err(|e| e.to_string())?;
    let host = rx.await.map_err(|e| e.to_string())?;
    if host == 0 {
        return Err("could not create the video window".into());
    }
    *st.host.lock().unwrap() = host;
    Ok(host)
}

fn show_host(window: &tauri::WebviewWindow, st: &Mpv, host: isize, on: bool) {
    st.visible.store(on, Ordering::SeqCst);
    let main = hwnd_of(window).unwrap_or(0);
    let _ = window.run_on_main_thread(move || win::place(host, main, on));
}

// ---------------------------------------------------------------- the mpv process and its pipe

#[cfg(windows)]
async fn connect(name: &str, child: &mut Child) -> Result<tokio::net::windows::named_pipe::NamedPipeClient, String> {
    use tokio::net::windows::named_pipe::ClientOptions;
    let mut last = String::new();
    for _ in 0..120 {
        match ClientOptions::new().open(name) {
            Ok(c) => return Ok(c),
            Err(e) => last = e.to_string(),
        }
        if let Ok(Some(status)) = child.try_wait() {
            return Err(format!("mpv exited at start-up ({status}); see {}", log_path().display()));
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    Err(format!("could not connect to mpv ({last}); see {}", log_path().display()))
}

#[cfg(windows)]
async fn ensure_proc(app: &AppHandle, st: &Mpv, host: isize, vol: f64) -> Result<UnboundedSender<String>, String> {
    let _one_at_a_time = st.start.lock().await;
    {
        let mut g = st.run.lock().unwrap();
        if let Some(r) = g.as_mut() {
            if matches!(r.child.try_wait(), Ok(None)) {
                return Ok(r.tx.clone());
            }
            *g = None; // it died; start a new one
        }
    }
    let exe = st.exe.clone().ok_or("mpv.exe was not found")?;
    let id = st.seq.fetch_add(1, Ordering::SeqCst) + 1;
    let pipe = format!(r"\\.\pipe\qpv-mpv-{}-{}", std::process::id(), id);
    let mut cmd = Command::new(&exe);
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut child = cmd
        .args(mpv_args(host, &pipe, vol))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("could not start mpv: {e}"))?;
    let client = match connect(&pipe, &mut child).await {
        Ok(c) => c,
        Err(e) => {
            let _ = child.kill();
            return Err(e);
        }
    };
    let (rd, mut wr) = tokio::io::split(client);
    let (tx, mut rx) = unbounded_channel::<String>();

    // mpv -> UI: forward every event / property change (command replies have no "event" key and are dropped)
    let app2 = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut lines = BufReader::new(rd).lines();
        while let Ok(Some(l)) = lines.next_line().await {
            if let Ok(v) = serde_json::from_str::<Value>(&l) {
                if v.get("event").is_some() {
                    let _ = app2.emit("mpv", v);
                }
            }
        }
        forget(&app2, id); // the pipe closed: mpv quit or crashed
        let _ = app2.emit("mpv", json!({ "event": "qpv-exit" }));
    });
    // UI -> mpv
    tauri::async_runtime::spawn(async move {
        while let Some(line) = rx.recv().await {
            if wr.write_all(line.as_bytes()).await.is_err() {
                break;
            }
        }
    });

    for (i, p) in ["time-pos", "duration", "pause", "eof-reached", "paused-for-cache", "demuxer-cache-time", "video-params", "track-list"].iter().enumerate() {
        let _ = tx.send(format!("{}\n", json!({ "command": ["observe_property", i + 1, p] })));
    }
    *st.run.lock().unwrap() = Some(Running { child, tx: tx.clone(), id });
    Ok(tx)
}

#[cfg(not(windows))]
async fn ensure_proc(_app: &AppHandle, _st: &Mpv, _host: isize, _vol: f64) -> Result<UnboundedSender<String>, String> {
    Err("the mpv engine is Windows-only".into())
}

// ---------------------------------------------------------------- commands

/// Start (if needed) mpv and play `path`. Playback state comes back through the "mpv" event.
#[tauri::command]
pub async fn mpv_open(path: String, rate: f64, looping: bool, muted: bool, vol: f64, window: tauri::WebviewWindow, app: AppHandle, st: State<'_, Mpv>) -> Result<(), String> {
    let host = ensure_host(&window, &st).await?;
    show_host(&window, &st, host, true); // visible before mpv starts, so its renderer sees a real window
    if !st.ticker.swap(true, Ordering::SeqCst) {
        // belt and braces: minimise, taskbar clicks and alt-tab do not always produce a window event
        let (w, a) = (window.clone(), app.clone());
        tauri::async_runtime::spawn(async move {
            loop {
                tokio::time::sleep(Duration::from_millis(200)).await;
                let (host, on) = {
                    let st = a.state::<Mpv>();
                    let h = *st.host.lock().unwrap();
                    (h, st.visible.load(Ordering::SeqCst))
                };
                if on {
                    let main = hwnd_of(&w).unwrap_or(0);
                    let _ = w.run_on_main_thread(move || win::place(host, main, true));
                }
            }
        });
    }
    let tx = ensure_proc(&app, &st, host, vol).await?;
    let c = |v: Value| { let _ = tx.send(format!("{}\n", v)); };
    c(json!({ "command": ["set_property", "speed", if rate > 0.0 { rate } else { 1.0 }] }));
    c(json!({ "command": ["set_property", "loop-file", if looping { "inf" } else { "no" }] }));
    c(json!({ "command": ["set_property", "mute", muted] }));
    c(json!({ "command": ["set_property", "volume", (vol.clamp(0.0, 1.0) * 100.0).round()] }));
    c(json!({ "command": ["set_property", "pause", false] }));
    c(json!({ "command": ["loadfile", path, "replace"] }));
    Ok(())
}

/// Any mpv command, e.g. ["set_property", "pause", true] or ["seek", 30, "absolute+exact"]. Ignored while mpv is not running.
#[tauri::command]
pub fn mpv_cmd(args: Vec<Value>, st: State<'_, Mpv>) {
    st.send(json!({ "command": args }));
}

/// Stop playback and hide the video window (mpv itself stays idle in the background for the next file).
#[tauri::command]
pub fn mpv_stop(window: tauri::WebviewWindow, st: State<'_, Mpv>) {
    st.send(json!({ "command": ["stop"] }));
    let host = *st.host.lock().unwrap();
    if host != 0 {
        show_host(&window, &st, host, false);
    }
}

// ---------------------------------------------------------------- keeping mpv up to date
//
// Builds come from https://github.com/shinchiro/mpv-winbuild-cmake (tagged by build date, e.g. 20261204). The version we
// installed is kept in `mpv\version.txt`. An update downloads the .7z, unpacks it in pure Rust (no 7-Zip needed), stops
// mpv and replaces mpv.exe + its DLLs + the fonts config in the app's own mpv folder.

const RELEASES_API: &str = "https://api.github.com/repos/shinchiro/mpv-winbuild-cmake/releases/latest";
const UA: &str = "QuodePaletteVideo";

fn version_of(exe: &Path) -> Option<String> {
    let v = std::fs::read_to_string(exe.parent()?.join("version.txt")).ok()?;
    let v = v.trim();
    if v.is_empty() { None } else { Some(v.to_string()) }
}

/// The plain 64-bit build: mpv-x86_64-YYYYMMDD-git-xxxx.7z (not the -v3, -dev, i686 or aarch64 ones).
fn is_main_asset(n: &str) -> bool {
    let p = "mpv-x86_64-";
    if !n.starts_with(p) || !n.ends_with(".7z") {
        return false;
    }
    let d: String = n[p.len()..].chars().take(8).collect();
    d.len() == 8 && d.chars().all(|c| c.is_ascii_digit())
}

fn latest() -> Result<Value, String> {
    let body = ureq::get(RELEASES_API)
        .set("User-Agent", UA)
        .set("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(20))
        .call()
        .map_err(|e| format!("could not reach GitHub: {e}"))?
        .into_string()
        .map_err(|e| e.to_string())?;
    let v: Value = serde_json::from_str(&body).map_err(|e| e.to_string())?;
    let tag = v["tag_name"].as_str().ok_or("GitHub did not return a release")?.to_string();
    let a = v["assets"]
        .as_array()
        .and_then(|l| l.iter().find(|a| is_main_asset(a["name"].as_str().unwrap_or(""))))
        .ok_or("the latest release has no mpv-x86_64 build")?;
    Ok(json!({ "tag": tag, "name": a["name"], "url": a["browser_download_url"], "size": a["size"] }))
}

/// What is installed: { found, managed (the app may update it), version (null = unknown) }.
#[tauri::command]
pub fn mpv_info(st: State<'_, Mpv>) -> Value {
    json!({ "found": st.exe.is_some(), "managed": st.managed, "version": st.exe.as_deref().and_then(version_of) })
}

/// The newest published build: { tag, name, url, size }.
#[tauri::command]
pub async fn mpv_latest() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(latest).await.map_err(|e| e.to_string())?
}

fn copy_dir(from: &Path, to: &Path) -> Result<(), String> {
    std::fs::create_dir_all(to).map_err(|e| format!("could not create {}: {e}", to.display()))?;
    for e in std::fs::read_dir(from).map_err(|e| e.to_string())?.flatten() {
        let (p, t) = (e.path(), to.join(e.file_name()));
        if p.is_dir() {
            copy_dir(&p, &t)?;
        } else {
            std::fs::copy(&p, &t).map_err(|e| format!("could not write {}: {e}", t.display()))?;
        }
    }
    Ok(())
}

fn do_update(app: &AppHandle, dir: &Path) -> Result<String, String> {
    use std::io::{Read, Write};
    let emit = |phase: &str, done: u64, total: u64| { let _ = app.emit("mpv-update", json!({ "phase": phase, "done": done, "total": total })); };
    let l = latest()?;
    let (tag, name, url) = (l["tag"].as_str().unwrap_or("").to_string(), l["name"].as_str().unwrap_or("mpv.7z").to_string(), l["url"].as_str().ok_or("no download link")?.to_string());
    let total = l["size"].as_u64().unwrap_or(0);

    let tmp = std::env::temp_dir().join("qpv-mpv-update");
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let arc = tmp.join(&name);

    // 1. download (with progress)
    emit("download", 0, total);
    let mut rd = ureq::get(&url).set("User-Agent", UA).timeout(Duration::from_secs(600)).call().map_err(|e| format!("download failed: {e}"))?.into_reader();
    let mut f = std::fs::File::create(&arc).map_err(|e| e.to_string())?;
    let (mut buf, mut done, mut last) = (vec![0u8; 64 * 1024], 0u64, std::time::Instant::now());
    loop {
        let n = rd.read(&mut buf).map_err(|e| format!("download failed: {e}"))?;
        if n == 0 {
            break;
        }
        f.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        done += n as u64;
        if last.elapsed() > Duration::from_millis(250) {
            emit("download", done, total);
            last = std::time::Instant::now();
        }
    }
    drop(f);
    if total > 0 && done != total {
        return Err("the download was incomplete, try again".into());
    }

    // 2. unpack
    emit("extract", 0, 0);
    let x = tmp.join("x");
    sevenz_rust2::decompress_file(&arc, &x).map_err(|e| format!("could not unpack the download: {e}"))?;
    let src = if x.join("mpv.exe").is_file() {
        x.clone()
    } else {
        std::fs::read_dir(&x).map_err(|e| e.to_string())?.flatten().map(|e| e.path()).find(|p| p.join("mpv.exe").is_file()).ok_or("mpv.exe is not in the download")?
    };

    // 3. replace the app's own copy: DLLs and the fonts config first, mpv.exe last, then the version stamp
    emit("install", 0, 0);
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    for e in std::fs::read_dir(&src).map_err(|e| e.to_string())?.flatten() {
        let p = e.path();
        if p.is_file() && p.extension().map(|x| x.eq_ignore_ascii_case("dll")).unwrap_or(false) {
            let t = dir.join(e.file_name());
            std::fs::copy(&p, &t).map_err(|e| format!("could not write {}: {e}", t.display()))?;
        }
    }
    if src.join("mpv").is_dir() {
        copy_dir(&src.join("mpv"), &dir.join("mpv"))?;
    }
    let exe = dir.join(if cfg!(windows) { "mpv.exe" } else { "mpv" });
    std::fs::copy(src.join("mpv.exe"), &exe).map_err(|e| format!("could not replace {}: {e}", exe.display()))?;
    std::fs::write(dir.join("version.txt"), &tag).map_err(|e| e.to_string())?;
    let _ = std::fs::remove_dir_all(&tmp);
    emit("done", done, total);
    Ok(tag)
}

/// Download the newest build and swap it in (progress arrives as "mpv-update" events). Returns the new version tag.
#[tauri::command]
pub async fn mpv_update(app: AppHandle, window: tauri::WebviewWindow, st: State<'_, Mpv>) -> Result<String, String> {
    let exe = st.exe.clone().ok_or("mpv is not installed")?;
    if !st.managed {
        return Err("This mpv was not installed by the app (it was found on your PATH), so the app will not replace it.".into());
    }
    let dir = exe.parent().ok_or("unexpected mpv location")?.to_path_buf();
    // the old process holds mpv.exe open: stop it (and its window) first; the next video starts the new one
    let host = *st.host.lock().unwrap();
    if host != 0 {
        show_host(&window, &st, host, false);
    }
    st.shutdown();
    let app2 = app.clone();
    let r = tauri::async_runtime::spawn_blocking(move || do_update(&app2, &dir)).await.map_err(|e| e.to_string())?;
    if let Err(e) = &r {
        let _ = app.emit("mpv-update", json!({ "phase": "error", "message": e }));
    }
    r
}

// ---------------------------------------------------------------- no stragglers
//
// Put the app in a Windows "job" that kills every process in it when the app's last handle to it closes (i.e. when the app
// ends for any reason: Quit, closing the window, a crash, End task). mpv, ffmpeg and anything else the app starts inherit
// the job, so nothing keeps running or shows up in Task Manager afterwards.

#[cfg(windows)]
pub fn kill_children_with_app() {
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation, SetInformationJobObject,
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };
    use windows_sys::Win32::System::Threading::GetCurrentProcess;
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return;
        }
        let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        let ok = SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            &info as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        if ok != 0 {
            AssignProcessToJobObject(job, GetCurrentProcess());
        }
        // the handle is deliberately never closed: it closes when this process ends, which is what triggers the kill
    }
}

#[cfg(not(windows))]
pub fn kill_children_with_app() {}
