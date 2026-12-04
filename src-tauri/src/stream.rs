//! Playback engine for files the WebView cannot play by itself (AVI, WMV, FLV, MPEG-TS, HEVC without the Windows
//! extension, 10-bit H.264, AC3/DTS/TrueHD audio ...).  ffmpeg turns the file into a live fragmented-MP4 stream on a
//! localhost-only HTTP server; the normal `<video>` element plays it, so subtitles, gestures and the whole UI keep working.
//! Seeking restarts the stream at the new position (`t=`), audio track switching restarts it with another `a=`.
//!
//! Pure `std` (no Tauri/serde) so it is unit-tested against a real ffmpeg.

use std::{
    collections::hash_map::RandomState,
    hash::{BuildHasher, Hasher},
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{Arc, Mutex},
    thread,
    time::Duration,
};

#[derive(Clone, Debug)]
pub struct Tools {
    pub ffmpeg: PathBuf,
    pub ffprobe: PathBuf,
}

#[derive(Default, Debug, Clone)]
pub struct AudioTrack {
    pub ord: u32, // ordinal among audio streams: ffmpeg `-map 0:a:ORD`
    pub codec: String,
    pub channels: u32,
    pub lang: String,
    pub title: String,
    pub default: bool,
}

#[derive(Default, Debug, Clone)]
pub struct SubTrack {
    pub ord: u32, // ffmpeg `-map 0:s:ORD`
    pub codec: String,
    pub lang: String,
    pub title: String,
}

#[derive(Default, Debug, Clone)]
pub struct Probe {
    pub dur: f64,
    pub container: String,
    pub has_video: bool,
    pub vcodec: String,
    pub vprofile: String,
    pub vpix: String,
    pub vw: u32,
    pub vh: u32,
    pub audios: Vec<AudioTrack>,
    pub subs: Vec<SubTrack>,
}

fn command(p: &Path) -> Command {
    let mut c = Command::new(p);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: no console flashing on screen
    }
    c
}

fn works(p: &Path) -> bool {
    command(p).arg("-version").stdout(Stdio::null()).stderr(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
}

/// ffmpeg shipped next to the exe (`ffmpeg\ffmpeg.exe`), else anything on PATH.
pub fn find_tools(exe_dir: Option<&Path>) -> Option<Tools> {
    let exe = |n: &str| if cfg!(windows) { format!("{n}.exe") } else { n.to_string() };
    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Some(d) = exe_dir {
        dirs.push(d.join("ffmpeg"));
        dirs.push(d.to_path_buf());
        if let Some(proj) = d.parent().and_then(|x| x.parent()) {
            dirs.push(proj.join("ffmpeg")); // src-tauri\target\release -> src-tauri\ffmpeg (dev builds)
        }
    }
    for d in dirs {
        let (a, b) = (d.join(exe("ffmpeg")), d.join(exe("ffprobe")));
        if a.is_file() && b.is_file() && works(&a) {
            return Some(Tools { ffmpeg: a, ffprobe: b });
        }
    }
    let (a, b) = (PathBuf::from(exe("ffmpeg")), PathBuf::from(exe("ffprobe")));
    if works(&a) && works(&b) {
        return Some(Tools { ffmpeg: a, ffprobe: b });
    }
    None
}

fn unquote(v: &str) -> String {
    v.trim().trim_matches('"').to_string()
}

/// Reads container + streams with ffprobe's flat output (`streams_stream_0_codec_name="h264"`).
pub fn probe(t: &Tools, path: &str) -> Result<Probe, String> {
    let out = command(&t.ffprobe)
        .args(["-v", "error", "-of", "flat=s=_", "-show_entries"])
        .arg("format=duration,format_name:stream=index,codec_type,codec_name,profile,pix_fmt,width,height,channels:stream_tags=language,title:stream_disposition=default,attached_pic")
        .arg("-i")
        .arg(path)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err("ffprobe could not read the file".into());
    }
    let text = String::from_utf8_lossy(&out.stdout).to_string();
    parse_flat(&text)
}

pub fn parse_flat(text: &str) -> Result<Probe, String> {
    use std::collections::BTreeMap;
    let mut streams: BTreeMap<u32, BTreeMap<String, String>> = BTreeMap::new();
    let mut p = Probe::default();
    for line in text.lines() {
        let (k, v) = match line.split_once('=') {
            Some(kv) => kv,
            None => continue,
        };
        let v = unquote(v);
        if let Some(rest) = k.strip_prefix("streams_stream_") {
            if let Some((n, field)) = rest.split_once('_') {
                if let Ok(n) = n.parse::<u32>() {
                    streams.entry(n).or_default().insert(field.to_string(), v);
                }
            }
        } else if k == "format_duration" {
            p.dur = v.parse().unwrap_or(0.0);
        } else if k == "format_format_name" {
            p.container = v;
        }
    }
    let (mut ao, mut so) = (0u32, 0u32);
    for (_, s) in streams {
        let get = |f: &str| s.get(f).cloned().unwrap_or_default();
        let num = |f: &str| s.get(f).and_then(|x| x.parse::<u32>().ok()).unwrap_or(0);
        match get("codec_type").as_str() {
            "video" => {
                if get("disposition_attached_pic") == "1" || p.has_video {
                    continue; // cover art / extra video streams
                }
                p.has_video = true;
                p.vcodec = get("codec_name");
                p.vprofile = get("profile");
                p.vpix = get("pix_fmt");
                p.vw = num("width");
                p.vh = num("height");
            }
            "audio" => {
                p.audios.push(AudioTrack {
                    ord: ao,
                    codec: get("codec_name"),
                    channels: num("channels"),
                    lang: get("tags_language"),
                    title: get("tags_title"),
                    default: get("disposition_default") == "1",
                });
                ao += 1;
            }
            "subtitle" => {
                p.subs.push(SubTrack { ord: so, codec: get("codec_name"), lang: get("tags_language"), title: get("tags_title") });
                so += 1;
            }
            _ => {}
        }
    }
    if !p.has_video && p.audios.is_empty() {
        return Err("no audio or video streams".into());
    }
    Ok(p)
}

/// Text subtitles ffmpeg can convert to SRT (bitmap subtitles such as PGS/DVD cannot).
pub fn is_text_sub(codec: &str) -> bool {
    matches!(codec, "subrip" | "srt" | "ass" | "ssa" | "mov_text" | "webvtt" | "text" | "subviewer" | "microdvd" | "sami")
}

pub fn extract_sub(t: &Tools, path: &str, ord: u32) -> Result<String, String> {
    let out = command(&t.ffmpeg)
        .args(["-v", "error", "-nostdin", "-i"])
        .arg(path)
        .args(["-map", &format!("0:s:{ord}"), "-f", "srt", "-"])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() || out.stdout.is_empty() {
        return Err("no readable subtitle text".into());
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

/// One JPEG frame (480 px wide) for the library grid.
pub fn make_thumb(t: &Tools, path: &str, out: &Path, at_secs: f64) -> Result<(), String> {
    let tmp = out.with_extension("tmp.jpg");
    let ok = command(&t.ffmpeg)
        .args(["-v", "error", "-nostdin", "-y", "-ss", &format!("{:.2}", at_secs.max(0.0)), "-i"])
        .arg(path)
        .args(["-frames:v", "1", "-vf", "scale=480:-2", "-pix_fmt", "yuvj420p", "-q:v", "5"])
        .arg(&tmp)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    if ok && tmp.is_file() && std::fs::rename(&tmp, out).is_ok() {
        Ok(())
    } else {
        let _ = std::fs::remove_file(&tmp);
        Err("could not grab a frame".into())
    }
}


// ------------------------------------------------------------------ keyframes (instant, exact seeking)

/// Parses `packet=pts_time,flags` csv lines (plus the one-field `format=start_time` line) and returns the last keyframe
/// at or before `target`, as seconds from the start of the file (what ffmpeg's `-ss` expects).
pub fn parse_keyframes(text: &str, target: f64) -> Option<f64> {
    let mut start = 0.0f64;
    let mut kfs: Vec<f64> = Vec::new();
    for line in text.lines() {
        let mut f = line.trim().split(',');
        let (a, b) = (f.next().unwrap_or(""), f.next());
        match b {
            None => {
                if let Ok(v) = a.parse::<f64>() {
                    start = v; // format start_time: MPEG-TS/VOB do not begin at 0
                }
            }
            Some(flags) => {
                if flags.contains('K') {
                    if let Ok(v) = a.parse::<f64>() {
                        kfs.push(v);
                    }
                }
            }
        }
    }
    kfs.into_iter().map(|k| k - start).filter(|k| *k <= target + 0.0005).fold(None, |m: Option<f64>, k| Some(m.map_or(k, |x| x.max(k)))).map(|k| k.max(0.0))
}

fn start_time(t: &Tools, path: &str) -> f64 {
    command(&t.ffprobe)
        .args(["-v", "error", "-show_entries", "format=start_time", "-of", "csv=p=0", "-i"])
        .arg(path)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()
        .and_then(|o| String::from_utf8_lossy(&o.stdout).trim().parse::<f64>().ok())
        .unwrap_or(0.0)
}

/// The video keyframe at or before `target` seconds, found from packet headers only (no decoding, so it takes a few ms).
/// Starting a stream copy there is gap-free; starting anywhere else is not. `None` when it cannot be found.
pub fn keyframe_before(t: &Tools, path: &str, target: f64) -> Option<f64> {
    if target <= 0.5 {
        return Some(0.0);
    }
    let start = start_time(t, path); // ffprobe's read intervals use the file's own (absolute) timestamps
    for back in [15.0, 60.0, 240.0, f64::INFINITY] {
        let from = (target - back).max(0.0);
        let win_from = if from <= 0.0 { 0.0 } else { from + start }; // from 0 means "from the very first packet" (TS: before start_time)
        let out = command(&t.ffprobe)
            .args(["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time,flags:format=start_time", "-of", "csv=p=0", "-read_intervals"])
            .arg(format!("{:.3}%{:.3}", win_from, target + start + 0.05))
            .arg("-i")
            .arg(path)
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .output()
            .ok()?;
        if let Some(k) = parse_keyframes(&String::from_utf8_lossy(&out.stdout), target) {
            return Some(k);
        }
        if from <= 0.0 {
            break;
        }
    }
    None
}

// ------------------------------------------------------------------ ffmpeg errors: kept, logged, shown

static LAST_ERR: Mutex<String> = Mutex::new(String::new());

pub fn log_path() -> PathBuf {
    std::env::temp_dir().join("QuodePaletteVideo-ffmpeg.log")
}

fn log(line: &str) {
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(log_path()) {
        let _ = writeln!(f, "[{secs}] {line}");
    }
}

fn set_last_err(m: &str) {
    if let Ok(mut g) = LAST_ERR.lock() {
        *g = m.to_string();
    }
}

/// Reads ffmpeg's stderr to the end, keeping only the last ~8 KB (a broken file can repeat one error thousands of times).
fn drain_tail(mut r: impl Read) -> String {
    let (mut keep, mut buf) = (Vec::<u8>::new(), [0u8; 4096]);
    while let Ok(n) = r.read(&mut buf) {
        if n == 0 {
            break;
        }
        keep.extend_from_slice(&buf[..n]);
        if keep.len() > 8192 {
            keep.drain(..keep.len() - 8192);
        }
    }
    String::from_utf8_lossy(&keep).to_string()
}

/// The last three non-empty lines, short enough for a toast.
pub fn short_err(tail: &str) -> String {
    let lines: Vec<&str> = tail.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
    let s = lines[lines.len().saturating_sub(3)..].join(" | ");
    if s.chars().count() > 300 {
        s.chars().take(300).collect::<String>() + "..."
    } else {
        s
    }
}

fn reply_text(s: &mut TcpStream, status: &str, body: &str) -> std::io::Result<()> {
    write!(s, "HTTP/1.1 {status}\r\nContent-Type: text/plain; charset=utf-8\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len())
}

// ------------------------------------------------------------------ the stream server

fn token() -> String {
    let mut s = String::new();
    for i in 0..2u64 {
        let mut h = RandomState::new().build_hasher();
        h.write_u64(i);
        h.write_u32(std::process::id());
        h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0));
        s.push_str(&format!("{:016x}", h.finish()));
    }
    s
}

fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut o = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b'%' if i + 2 < b.len() => {
                let h = std::str::from_utf8(&b[i + 1..i + 3]).ok().and_then(|x| u8::from_str_radix(x, 16).ok());
                match h {
                    Some(v) => {
                        o.push(v);
                        i += 3;
                    }
                    None => {
                        o.push(b'%');
                        i += 1;
                    }
                }
            }
            b'+' => {
                o.push(b' ');
                i += 1;
            }
            c => {
                o.push(c);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&o).to_string()
}

fn query(q: &str) -> Vec<(String, String)> {
    q.split('&').filter_map(|kv| kv.split_once('=')).map(|(k, v)| (pct_decode(k), pct_decode(v))).collect()
}

/// ffmpeg arguments for one stream request.
pub fn stream_args(path: &str, t: f64, audio: Option<u32>, video_copy: bool, audio_copy: bool, hevc: bool) -> Vec<String> {
    let mut a: Vec<String> = vec!["-hide_banner".into(), "-loglevel".into(), "error".into(), "-nostdin".into()];
    if t > 0.5 {
        // For a video copy `t` is a keyframe time (see `keyframe_before`) and `-ss` must land on exactly that keyframe:
        //  - Matroska files a B-frame keyframe under its decode time (~0.1-0.2 s before its display time), so an exact `-ss`
        //    lands on the keyframe *before* it; +0.35 s fixes that (it never skips a gap: every keyframe starts a clean copy).
        //  - MPEG-TS, MP4 ... drop the copied packets between the keyframe and `-ss`, which leaves a multi-second hole in the
        //    video, so there `-ss` is only nudged 1 ms past the keyframe (the printed time may have been rounded down).
        let mkv = matches!(Path::new(path).extension().map(|e| e.to_string_lossy().to_lowercase()).as_deref(), Some("mkv" | "webm" | "mka" | "mk3d"));
        let ss = if !video_copy { t } else if mkv { t + 0.35 } else { t + 0.001 };
        a.extend(["-ss".into(), format!("{ss:.3}")]);
    }
    a.extend(["-i".into(), path.into(), "-map".into(), "0:v:0?".into()]);
    if let Some(n) = audio {
        a.extend(["-map".into(), format!("0:a:{n}?")]);
    }
    if video_copy {
        a.extend(["-c:v".into(), "copy".into()]);
        if hevc {
            a.extend(["-tag:v".into(), "hvc1".into()]);
        }
    } else {
        a.extend(
            ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-profile:v", "high", "-g", "48", "-keyint_min", "48",
             "-vf", "scale=w=min(1920\\,iw):h=-2"]
                .iter()
                .map(|s| s.to_string()),
        );
    }
    if audio_copy {
        a.extend(["-c:a".into(), "copy".into()]);
    } else {
        a.extend(["-c:a", "aac", "-b:a", "192k", "-ac", "2", "-af", "aresample=async=1:first_pts=0"].iter().map(|s| s.to_string()));
    }
    a.extend(
        ["-sn", "-dn", "-map_metadata", "-1", "-avoid_negative_ts", "make_zero", "-max_muxing_queue_size", "2048",
         "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"]
            .iter()
            .map(|s| s.to_string()),
    );
    a
}

/// Starts the localhost server. Returns (port, token). Only requests carrying the token are served.
pub fn start_server(tools: Tools) -> Result<(u16, String), String> {
    let l = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = l.local_addr().map_err(|e| e.to_string())?.port();
    let tok = token();
    let tools = Arc::new(tools);
    let tk = tok.clone();
    thread::spawn(move || {
        for s in l.incoming().flatten() {
            let (t, k) = (tools.clone(), tk.clone());
            thread::spawn(move || {
                let _ = handle(s, &t, &k);
            });
        }
    });
    Ok((port, tok))
}

fn reply(s: &mut TcpStream, status: &str) -> std::io::Result<()> {
    write!(s, "HTTP/1.1 {status}\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
}

fn handle(mut s: TcpStream, t: &Tools, tok: &str) -> std::io::Result<()> {
    s.set_read_timeout(Some(Duration::from_secs(10)))?;
    let mut line = String::new();
    {
        let mut r = BufReader::new(&s);
        r.read_line(&mut line)?;
        let mut n = 0;
        loop {
            let mut h = String::new();
            if r.read_line(&mut h)? == 0 || h == "\r\n" || h == "\n" || n > 64 {
                break;
            }
            n += 1;
        }
    }
    s.set_read_timeout(None)?;
    let target = line.split_whitespace().nth(1).unwrap_or("");
    if line.starts_with("OPTIONS") {
        return reply(&mut s, "204 No Content");
    }
    let (route, q) = target.split_once('?').unwrap_or((target, ""));
    let q = query(q);
    let get = |k: &str| q.iter().find(|(a, _)| a == k).map(|(_, v)| v.clone());
    if get("k").as_deref() != Some(tok) || !matches!(route, "/s" | "/k" | "/e") {
        return reply(&mut s, "403 Forbidden");
    }
    if route == "/e" {
        let m = LAST_ERR.lock().map(|g| g.clone()).unwrap_or_default();
        return reply_text(&mut s, "200 OK", &m);
    }
    let path = get("p").unwrap_or_default();
    let ext = Path::new(&path).extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    if !crate::scan::is_video_ext(&ext) || !Path::new(&path).is_file() {
        return reply(&mut s, "404 Not Found");
    }
    let start = get("t").and_then(|v| v.parse::<f64>().ok()).unwrap_or(0.0);
    if route == "/k" {
        // keyframe lookup: "-1" means unknown (the player then re-encodes from the exact time instead)
        let k = keyframe_before(t, &path, start).map(|k| format!("{k:.3}")).unwrap_or_else(|| "-1".into());
        return reply_text(&mut s, "200 OK", &k);
    }
    let audio = get("a").and_then(|v| v.parse::<u32>().ok());
    let args = stream_args(&path, start, audio, get("v").as_deref() == Some("copy"), get("ac").as_deref() == Some("copy"), get("hevc").as_deref() == Some("1"));
    set_last_err("");
    let mut child = match command(&t.ffmpeg).args(&args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn() {
        Ok(c) => c,
        Err(e) => {
            let m = format!("could not start ffmpeg: {e}");
            log(&m);
            set_last_err(&m);
            return reply_text(&mut s, "500 Internal Server Error", &m);
        }
    };
    let mut out = child.stdout.take().unwrap();
    let errs = child.stderr.take().map(|e| thread::spawn(move || drain_tail(e)));
    let mut buf = vec![0u8; 128 * 1024];
    // Wait for the first bytes before answering: if ffmpeg dies first, the player gets a 500 with the reason, not a silent 200.
    let first = out.read(&mut buf).unwrap_or(0);
    if first == 0 {
        let status = child.wait().ok();
        let tail = errs.and_then(|h| h.join().ok()).unwrap_or_default();
        let short = short_err(&tail);
        let m = if short.is_empty() { format!("ffmpeg stopped before producing any video ({})", status.map(|s| s.to_string()).unwrap_or_default()) } else { short };
        log(&format!("FAILED {path} t={start} args={args:?}\n{}", tail.trim()));
        set_last_err(&m);
        return reply_text(&mut s, "500 Internal Server Error", &m);
    }
    write!(s, "HTTP/1.1 200 OK\r\nContent-Type: video/mp4\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n")?;
    let mut client_left = s.write_all(&buf[..first]).is_err();
    while !client_left {
        match out.read(&mut buf) {
            Ok(0) | Err(_) => break,
            Ok(n) => {
                if s.write_all(&buf[..n]).is_err() {
                    client_left = true; // the player moved on (seek / next video): stop transcoding
                }
            }
        }
    }
    let _ = child.kill();
    let _ = child.wait();
    let tail = errs.and_then(|h| h.join().ok()).unwrap_or_default();
    if !client_left && !tail.trim().is_empty() {
        // ffmpeg itself ended the stream with complaints (broken timestamps, bad packets ...): keep them for diagnosis
        log(&format!("WARN {path} t={start}\n{}", tail.trim()));
        set_last_err(&short_err(&tail));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::Command as C;

    fn tools() -> Tools {
        find_tools(None).expect("ffmpeg on PATH")
    }

    fn mk(dir: &Path, name: &str, args: &[&str]) -> String {
        let p = dir.join(name);
        let mut c = C::new("ffmpeg");
        c.args(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=24:duration=12", "-f", "lavfi", "-i", "sine=frequency=440:duration=12"]);
        c.args(args).arg(&p);
        assert!(c.status().unwrap().success(), "ffmpeg failed for {name}");
        p.to_string_lossy().to_string()
    }

    fn get(port: u16, qs: &str) -> Vec<u8> {
        get_route(port, "s", qs)
    }

    fn get_route(port: u16, route: &str, qs: &str) -> Vec<u8> {
        let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
        write!(s, "GET /{route}?{qs} HTTP/1.1\r\nHost: x\r\nRange: bytes=0-\r\n\r\n").unwrap();
        let mut all = Vec::new();
        s.read_to_end(&mut all).unwrap();
        all
    }

    fn body(all: &[u8]) -> &[u8] {
        let i = all.windows(4).position(|w| w == b"\r\n\r\n").unwrap() + 4;
        &all[i..]
    }

    fn enc(s: &str) -> String {
        s.bytes().map(|b| if b.is_ascii_alphanumeric() || b == b'.' || b == b'-' || b == b'_' { (b as char).to_string() } else { format!("%{:02X}", b) }).collect()
    }

    fn probe_file(f: &Path) -> Probe {
        probe(&tools(), &f.to_string_lossy()).unwrap()
    }

    #[test]
    fn engine_end_to_end() {
        let d = std::env::temp_dir().join(format!("qpv_stream_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        // AVI (mpeg4 + mp3), MKV (h264 + ac3 + two audio tracks + srt), 10-bit h264 MKV
        let avi = mk(&d, "a b.avi", &["-c:v", "mpeg4", "-c:a", "libmp3lame"]);
        let mkv = mk(&d, "m.mkv", &["-c:v", "libx264", "-c:a", "ac3", "-shortest"]);
        let p10 = mk(&d, "ten.mkv", &["-c:v", "libx264", "-pix_fmt", "yuv420p10le", "-c:a", "ac3"]);
        let srt = d.join("s.srt");
        std::fs::write(&srt, "1\n00:00:01,000 --> 00:00:03,000\nHello engine\n").unwrap();
        let two = d.join("two.mkv");
        assert!(C::new("ffmpeg").args(["-v", "error", "-y", "-i", &mkv, "-i", &mkv, "-i"]).arg(&srt)
            .args(["-map", "0:v", "-map", "0:a", "-map", "1:a", "-map", "2:0", "-c", "copy", "-c:s", "srt", "-metadata:s:a:1", "language=fra", "-metadata:s:s:0", "language=eng"])
            .arg(&two).status().unwrap().success());

        // probe
        let pa = probe_file(Path::new(&avi));
        assert!(pa.has_video && pa.vcodec == "mpeg4" && pa.audios.len() == 1 && pa.audios[0].codec == "mp3", "{pa:?}");
        assert!((pa.dur - 12.0).abs() < 0.5, "{pa:?}");
        let pt = probe_file(&two);
        assert_eq!(pt.vcodec, "h264");
        assert_eq!(pt.audios.len(), 2);
        assert_eq!(pt.audios[0].codec, "ac3");
        assert_eq!(pt.audios[1].lang, "fra");
        assert_eq!(pt.subs.len(), 1);
        assert!(is_text_sub(&pt.subs[0].codec) && pt.subs[0].lang == "eng", "{pt:?}");
        assert_eq!(probe_file(Path::new(&p10)).vpix, "yuv420p10le");

        // embedded subtitle
        let sub = extract_sub(&tools(), &two.to_string_lossy(), 0).unwrap();
        assert!(sub.contains("Hello engine") && sub.contains("-->"), "{sub}");

        // thumbnail for a format the webview cannot open
        let jpg = d.join("t.jpg");
        make_thumb(&tools(), &avi, &jpg, 1.0).unwrap();
        assert!(std::fs::metadata(&jpg).unwrap().len() > 500);

        // server: transcode AVI (video + audio re-encoded), path with a space
        let (port, tok) = start_server(tools()).unwrap();
        assert!(get(port, "k=bad&p=x").starts_with(b"HTTP/1.1 403"));
        let out = d.join("out_avi.mp4");
        let r = get(port, &format!("k={tok}&p={}&t=0&a=0", enc(&avi)));
        assert!(r.starts_with(b"HTTP/1.1 200"));
        std::fs::write(&out, body(&r)).unwrap();
        let po = probe_file(&out);
        assert_eq!((po.vcodec.as_str(), po.vpix.as_str()), ("h264", "yuv420p"), "{po:?}");
        assert_eq!(po.audios[0].codec, "aac");
        assert!((po.dur - 12.0).abs() < 1.0, "{po:?}");

        // seek: restart at 6 s -> about 6 s of media
        let r = get(port, &format!("k={tok}&p={}&t=6&a=0", enc(&avi)));
        std::fs::write(d.join("seek.mp4"), body(&r)).unwrap();
        let ps = probe_file(&d.join("seek.mp4"));
        assert!(ps.dur > 4.5 && ps.dur < 7.5, "seek dur {}", ps.dur);

        // video copy + audio re-encode + second audio track (AC3 -> AAC, french)
        let r = get(port, &format!("k={tok}&p={}&t=0&a=1&v=copy", enc(&two.to_string_lossy())));
        std::fs::write(d.join("copy.mp4"), body(&r)).unwrap();
        let pc = probe_file(&d.join("copy.mp4"));
        assert_eq!((pc.vcodec.as_str(), pc.audios.len(), pc.audios[0].codec.as_str()), ("h264", 1, "aac"), "{pc:?}");
        assert_eq!(pc.subs.len(), 0);

        // 10-bit -> 8-bit
        let r = get(port, &format!("k={tok}&p={}&t=0&a=0", enc(&p10)));
        std::fs::write(d.join("ten8.mp4"), body(&r)).unwrap();
        assert_eq!(probe_file(&d.join("ten8.mp4")).vpix, "yuv420p");

        // only video files are served
        std::fs::write(d.join("secret.txt"), "x").unwrap();
        assert!(get(port, &format!("k={tok}&p={}", enc(&d.join("secret.txt").to_string_lossy()))).starts_with(b"HTTP/1.1 404"));
        let _ = std::fs::remove_dir_all(&d);
    }

    /// (pts, is_key) of every packet of one stream, sorted by pts.
    fn packets(f: &Path, sel: &str) -> Vec<(f64, bool)> {
        let o = C::new("ffprobe")
            .args(["-v", "error", "-select_streams", sel, "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0"])
            .arg(f)
            .output()
            .unwrap();
        let mut v: Vec<(f64, bool)> = String::from_utf8_lossy(&o.stdout)
            .lines()
            .filter_map(|l| {
                let mut p = l.split(',');
                Some((p.next()?.parse::<f64>().ok()?, p.next()?.contains('K')))
            })
            .collect();
        v.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
        v
    }

    #[test]
    fn keyframe_parser() {
        // MPEG-TS style: packets are absolute, the container starts at 1.46 s
        let text = "1.460000,K__,\n1.585000,___,\n5.626000,K__,\n9.793000,K__,\n1.460000\n";
        let k = parse_keyframes(text, 6.0).unwrap();
        assert!((k - 4.166).abs() < 0.001, "{k}");
        assert_eq!(parse_keyframes(text, 0.0).unwrap(), 0.0);
        assert!(parse_keyframes("2.0,___,\n", 5.0).is_none());
        assert_eq!(short_err("a\n\nb\nc\nd\n"), "b | c | d");
    }

    #[test]
    fn copy_seek_is_gap_free() {
        let d = std::env::temp_dir().join(format!("qpv_seek_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        let (port, tok) = start_server(tools()).unwrap();
        // regular 100-frame GOPs with B-frames; the .ts file starts at ~1.4 s like real broadcast captures
        for (name, acodec, fmt) in [("k.mkv", "ac3", "matroska"), ("k.ts", "aac", "mpegts")] {
            let f = d.join(name);
            assert!(C::new("ffmpeg")
                .args(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=24:duration=30", "-f", "lavfi", "-i", "sine=frequency=440:duration=30"])
                .args(["-c:v", "libx264", "-g", "100", "-bf", "2", "-sc_threshold", "0", "-c:a", acodec, "-f", fmt])
                .arg(&f)
                .status()
                .unwrap()
                .success());
            let fs = f.to_string_lossy().to_string();
            for want in [3.0, 17.3, 29.0] {
                let kf = keyframe_before(&tools(), &fs, want).unwrap_or_else(|| panic!("{name}: no keyframe for {want}"));
                assert!(kf <= want + 0.001 && want - kf < 5.0, "{name}: keyframe {kf} for {want}");
                // the HTTP route reports the same thing
                let r = get_route(port, "k", &format!("k={tok}&p={}&t={want}", enc(&fs)));
                let rk: f64 = String::from_utf8_lossy(body(&r)).trim().parse().unwrap();
                assert!((rk - kf).abs() < 0.002, "{name}: /k said {rk}, lookup {kf}");

                let r = get(port, &format!("k={tok}&p={}&t={kf:.3}&a=0&v=copy", enc(&fs)));
                assert!(r.starts_with(b"HTTP/1.1 200"), "{name} t={kf}");
                let out = d.join(format!("out_{want}_{name}.mp4"));
                std::fs::write(&out, body(&r)).unwrap();

                let v = packets(&out, "v:0");
                assert!(v.len() > 10, "{name} t={want}: no video");
                assert!(v[0].1, "{name} t={want}: stream does not begin on a keyframe");
                assert!(v[0].0 < 0.3, "{name} t={want}: video starts at {}", v[0].0);
                let worst = v.windows(2).map(|w| w[1].0 - w[0].0).fold(0.0, f64::max);
                assert!(worst < 0.15, "{name} t={want}: gap of {worst} s in the video");
                let a = packets(&out, "a:0");
                assert!(!a.is_empty() && (a[0].0 - v[0].0).abs() < 0.3, "{name} t={want}: audio starts at {:?}, video at {}", a.first(), v[0].0);
                let dur = probe_file(&out).dur;
                assert!((dur - (30.0 - kf)).abs() < 1.0, "{name} t={want}: {dur} s of media, expected about {}", 30.0 - kf);
            }
        }
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn ffmpeg_errors_are_reported() {
        let d = std::env::temp_dir().join(format!("qpv_err_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        let bad = d.join("broken.mp4");
        std::fs::write(&bad, vec![0x42u8; 4096]).unwrap();
        let (port, tok) = start_server(tools()).unwrap();
        let r = get(port, &format!("k={tok}&p={}&t=0&a=0", enc(&bad.to_string_lossy())));
        assert!(r.starts_with(b"HTTP/1.1 500"), "{}", String::from_utf8_lossy(&r));
        let msg = String::from_utf8_lossy(body(&r)).to_string();
        assert!(msg.len() > 10, "no reason given: {msg:?}");
        let e = get_route(port, "e", &format!("k={tok}"));
        assert_eq!(String::from_utf8_lossy(body(&e)), msg);
        assert!(std::fs::read_to_string(log_path()).unwrap_or_default().contains("broken.mp4"));
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn decode_and_query() {
        assert_eq!(pct_decode("C%3A%2FUsers%2Fa%20b.mp4"), "C:/Users/a b.mp4");
        assert_eq!(pct_decode("100%"), "100%");
        let q = query("k=1&p=a%20b&t=2.5");
        assert_eq!(q[1].1, "a b");
    }
}
