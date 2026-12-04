mod mpv;
mod scan;
mod stream;

use base64::Engine as _;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::HashMap, fs, io::Read, path::PathBuf, sync::Mutex, time::Duration};
use tauri::{AppHandle, Manager, State};

#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(default)]
struct Video {
    id: i64,
    path: String,
    name: String,
    size: u64,
    dur: u64,  // ms
    date: i64, // unix seconds
    w: u32,
    h: u32,
}

#[derive(Clone, Serialize, Deserialize, Default)]
struct Prog {
    pos: u64,
    dur: u64,
    ts: i64,
}

/// What we remember about each file between runs. `id` is stable (survives renames) and names the thumbnail.
#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(default)]
struct Meta {
    id: i64,
    size: u64,
    mtime: i64,
    dur: u64,
    w: u32,
    h: u32,
    tried: bool, // metadata/thumbnail attempted (so unplayable files are not retried on every launch)
}

#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(default)]
struct Index {
    next: i64,
    files: HashMap<String, Meta>,
}

#[derive(Default)]
struct Store {
    videos: Vec<Video>,
    prog: HashMap<String, Prog>,
    kv: HashMap<String, String>,
    dir: PathBuf,   // app data (settings, progress, subtitles, PIN)
    cache: PathBuf, // app cache (thumbnails)
    roots: Vec<String>,
    index: Index,
    dirty: u32,
    pip: Option<(i32, i32, u32, u32, bool)>,
}

type S<'a> = State<'a, Mutex<Store>>;

fn parent(p: &str) -> &str {
    p.rsplit_once('/').map(|x| x.0).unwrap_or("")
}

fn rel(dir: &str, roots: &[String]) -> String {
    scan::rel_with(dir, roots)
}

fn ratio(p: Option<&Prog>) -> f64 {
    match p {
        Some(p) if p.dur > 0 => (p.pos as f64 / p.dur as f64).min(1.0),
        _ => 0.0,
    }
}

fn vout(v: &Video, prog: &HashMap<String, Prog>) -> Value {
    let p = prog.get(&v.path);
    json!({"id":v.id,"path":v.path,"name":v.name,"size":v.size,"dur":v.dur,"date":v.date,
           "w":v.w,"h":v.h,"pos":p.map(|p|p.pos).unwrap_or(0),"ratio":ratio(p),"folder":parent(&v.path)})
}

#[derive(Deserialize)]
struct Q {
    mode: String,           // all | files | tree
    folder: Option<String>, // 'all' mode: open this folder (absolute dir)
    path: Option<String>,   // 'tree' mode: relative dir ("" = root)
    search: String,
    sort: String, // name | date | length | size | played
    desc: bool,
}

struct Agg {
    path: String,
    name: String,
    count: usize,
    size: u64,
    dur: u64,
    date: i64,
    pos: u64,
    thumb: i64,
    best: i64,
}

fn sort_vids(v: &mut Vec<&Video>, q: &Q, prog: &HashMap<String, Prog>) {
    let key = |x: &Video| -> f64 {
        match q.sort.as_str() {
            "date" => x.date as f64,
            "length" => x.dur as f64,
            "size" => x.size as f64,
            "played" => ratio(prog.get(&x.path)),
            _ => 0.0,
        }
    };
    if q.sort == "name" {
        v.sort_by_key(|x| x.name.to_lowercase());
    } else {
        v.sort_by(|a, b| key(a).partial_cmp(&key(b)).unwrap_or(std::cmp::Ordering::Equal));
    }
    if q.desc {
        v.reverse();
    }
}

fn sort_aggs(a: &mut Vec<Agg>, q: &Q) {
    let key = |x: &Agg| -> f64 {
        match q.sort.as_str() {
            "date" => x.date as f64,
            "length" => x.dur as f64,
            "size" => x.size as f64,
            "played" => if x.dur > 0 { x.pos as f64 / x.dur as f64 } else { 0.0 },
            _ => 0.0,
        }
    };
    if q.sort == "name" {
        a.sort_by_key(|x| x.name.to_lowercase());
    } else {
        a.sort_by(|x, y| key(x).partial_cmp(&key(y)).unwrap_or(std::cmp::Ordering::Equal));
    }
    if q.desc {
        a.reverse();
    }
}

fn aggs_out(a: &[Agg]) -> Vec<Value> {
    a.iter()
        .map(|g| json!({"path":g.path,"name":g.name,"count":g.count,"size":g.size,"dur":g.dur,
                        "date":g.date,"thumb":g.thumb,"ratio": if g.dur>0 {g.pos as f64/g.dur as f64} else {0.0}}))
        .collect()
}

fn add(map: &mut HashMap<String, Agg>, key: String, name: String, v: &Video, pos: u64) {
    let g = map.entry(key.clone()).or_insert(Agg {
        path: key, name, count: 0, size: 0, dur: 0, date: 0, pos: 0, thumb: v.id, best: i64::MIN,
    });
    g.count += 1;
    g.size += v.size;
    g.dur += v.dur;
    g.pos += pos.min(v.dur);
    g.date = g.date.max(v.date);
    if v.date > g.best {
        g.best = v.date;
        g.thumb = v.id;
    }
}

#[tauri::command]
fn sync_library(videos: Vec<Video>, st: S) {
    st.lock().unwrap().videos = videos;
}

#[tauri::command]
fn query(q: Q, st: S) -> Value {
    let s = st.lock().unwrap();
    let needle = q.search.trim().to_lowercase();
    let pos_of = |v: &Video| s.prog.get(&v.path).map(|p| p.pos).unwrap_or(0);

    // global search (videos only, whole library)
    if !needle.is_empty() {
        let mut v: Vec<&Video> = s
            .videos
            .iter()
            .filter(|x| needle.split_whitespace().all(|t| x.name.to_lowercase().contains(t)))
            .collect();
        sort_vids(&mut v, &q, &s.prog);
        return json!({"kind":"files","files":v.iter().map(|x|vout(x,&s.prog)).collect::<Vec<_>>()});
    }
    match q.mode.as_str() {
        "files" => {
            let mut v: Vec<&Video> = s.videos.iter().collect();
            sort_vids(&mut v, &q, &s.prog);
            json!({"kind":"files","files":v.iter().map(|x|vout(x,&s.prog)).collect::<Vec<_>>()})
        }
        "tree" => {
            let base = q.path.clone().unwrap_or_default();
            let mut subs: HashMap<String, Agg> = HashMap::new();
            let mut direct: Vec<&Video> = vec![];
            for v in &s.videos {
                let r = rel(parent(&v.path), &s.roots);
                let rest = if base.is_empty() {
                    Some(r.as_str())
                } else if r == base {
                    Some("")
                } else {
                    r.strip_prefix(&format!("{}/", base))
                };
                match rest {
                    Some("") => direct.push(v),
                    Some(rest) => {
                        let first = rest.split('/').next().unwrap().to_string();
                        let key = if base.is_empty() { first.clone() } else { format!("{}/{}", base, first) };
                        add(&mut subs, key, first, v, pos_of(v));
                    }
                    None => {}
                }
            }
            let mut folders: Vec<Agg> = subs.into_values().collect();
            sort_aggs(&mut folders, &q);
            sort_vids(&mut direct, &q, &s.prog);
            json!({"kind":"mixed","path":base,"folders":aggs_out(&folders),
                   "files":direct.iter().map(|x|vout(x,&s.prog)).collect::<Vec<_>>()})
        }
        _ => {
            if let Some(f) = &q.folder {
                let mut v: Vec<&Video> = s.videos.iter().filter(|x| parent(&x.path) == f).collect();
                sort_vids(&mut v, &q, &s.prog);
                return json!({"kind":"files","files":v.iter().map(|x|vout(x,&s.prog)).collect::<Vec<_>>()});
            }
            let mut m: HashMap<String, Agg> = HashMap::new();
            for v in &s.videos {
                let d = parent(&v.path).to_string();
                let name = d.rsplit('/').next().unwrap_or("").to_string();
                add(&mut m, d, name, v, pos_of(v));
            }
            let mut folders: Vec<Agg> = m.into_values().collect();
            sort_aggs(&mut folders, &q);
            json!({"kind":"folders","folders":aggs_out(&folders),"files":[]})
        }
    }
}

fn flush(dir: &PathBuf, name: &str, data: &impl Serialize) {
    if let Ok(s) = serde_json::to_string(data) {
        let tmp = dir.join(format!("{name}.tmp"));
        if fs::write(&tmp, s).is_ok() {
            let _ = fs::rename(tmp, dir.join(name));
        }
    }
}

#[tauri::command]
fn save_progress(path: String, pos: u64, dur: u64, st: S) {
    let mut s = st.lock().unwrap();
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0);
    s.prog.insert(path, Prog { pos, dur, ts });
    flush(&s.dir.clone(), "progress.json", &s.prog);
}

#[tauri::command]
fn get_progress(path: String, st: S) -> Option<Prog> {
    st.lock().unwrap().prog.get(&path).cloned()
}

#[tauri::command]
fn kv_get(key: String, st: S) -> Option<String> {
    st.lock().unwrap().kv.get(&key).cloned()
}

#[tauri::command]
fn kv_set(key: String, value: String, st: S) {
    let mut s = st.lock().unwrap();
    s.kv.insert(key, value);
    flush(&s.dir.clone(), "store.json", &s.kv);
}


// ======================================================================
//  Desktop layer: everything the Android build did in Kotlin
// ======================================================================

fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn flush_index(s: &mut Store) {
    s.dirty = 0;
    let dir = s.dir.clone();
    flush(&dir, "library.json", &s.index);
}

/// Folders chosen by the user (kv "roots"); empty = use the defaults.
fn custom_roots(s: &Store) -> Vec<String> {
    s.kv.get("roots")
        .and_then(|j| serde_json::from_str::<Vec<String>>(j).ok())
        .unwrap_or_default()
        .iter()
        .map(|r| scan::norm_str(r))
        .collect()
}

fn default_roots(app: &AppHandle) -> Vec<String> {
    let p = app.path();
    [p.video_dir(), p.download_dir(), p.desktop_dir()]
        .into_iter()
        .filter_map(|r| r.ok())
        .filter(|d| d.is_dir())
        .map(|d| scan::norm(&d))
        .collect()
}

fn effective_roots(app: &AppHandle, custom: &[String]) -> Vec<String> {
    if custom.is_empty() { default_roots(app) } else { custom.to_vec() }
}

#[tauri::command]
fn roots_get(app: AppHandle, st: S) -> Value {
    let custom = custom_roots(&st.lock().unwrap());
    json!({ "roots": effective_roots(&app, &custom), "custom": !custom.is_empty() })
}

#[tauri::command]
async fn scan(roots: Vec<String>, app: AppHandle) -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(move || scan_blocking(roots, &app))
        .await
        .map_err(|e| e.to_string())
}

fn scan_blocking(custom: Vec<String>, app: &AppHandle) -> Vec<Value> {
    let custom: Vec<String> = custom.iter().map(|r| scan::norm_str(r)).collect();
    let roots = effective_roots(app, &custom);
    let found = scan::scan_roots(&roots.iter().map(PathBuf::from).collect::<Vec<_>>());
    let st = app.state::<Mutex<Store>>();
    let mut guard = st.lock().unwrap();
    let s = &mut *guard; // plain &mut Store so fields can be borrowed separately
    s.roots = roots;
    let thumbs = s.cache.join("thumbs");
    let mut out = Vec::with_capacity(found.len());
    for f in found {
        let next = s.index.next.max(1);
        let m = s.index.files.entry(f.path.clone()).or_insert_with(|| Meta { id: next, ..Default::default() });
        if m.id == next {
            s.index.next = next + 1;
        }
        if m.size != f.size || m.mtime != f.mtime {
            // file is new or changed: forget what we knew, drop the stale thumbnail
            let id = m.id;
            *m = Meta { id, size: f.size, mtime: f.mtime, ..Default::default() };
            let _ = fs::remove_file(thumbs.join(format!("{id}.jpg")));
        }
        let (id, dur, w, h, tried) = (m.id, m.dur, m.w, m.h, m.tried);
        out.push(json!({
            "id": id, "path": f.path, "name": f.name, "size": f.size, "dur": dur,
            "date": f.mtime, "w": w, "h": h, "added": f.added,
            "th": thumbs.join(format!("{id}.jpg")).is_file(), "tried": tried
        }));
    }
    flush_index(s);
    out
}

/// A thumbnail captured by the UI (JPEG, base64).
#[tauri::command]
fn save_thumb(id: i64, data: String, st: S) -> bool {
    let bytes = match base64::engine::general_purpose::STANDARD.decode(data.trim()) {
        Ok(b) if b.len() > 100 => b,
        _ => return false,
    };
    let dir = st.lock().unwrap().cache.join("thumbs");
    let _ = fs::create_dir_all(&dir);
    let tmp = dir.join(format!("{id}.tmp"));
    fs::write(&tmp, bytes).is_ok() && fs::rename(&tmp, dir.join(format!("{id}.jpg"))).is_ok()
}

#[tauri::command]
fn set_meta(id: i64, dur: u64, w: u32, h: u32, st: S) {
    let mut s = st.lock().unwrap();
    if let Some(m) = s.index.files.values_mut().find(|m| m.id == id) {
        m.dur = dur;
        m.w = w;
        m.h = h;
        m.tried = true;
    }
    s.dirty += 1;
    if s.dirty >= 25 {
        flush_index(&mut s);
    }
}

#[cfg(windows)]
fn os_path(p: &str) -> PathBuf {
    PathBuf::from(p.replace('/', "\\"))
}
#[cfg(not(windows))]
fn os_path(p: &str) -> PathBuf {
    PathBuf::from(p)
}

fn sub_file(s: &Store, path: &str) -> PathBuf {
    s.dir.join("subs").join(format!("{:016x}.json", scan::fnv(path)))
}

/// Delete = Recycle Bin (recoverable), unlike the permanent delete on the phone.
#[tauri::command]
async fn delete_videos(paths: Vec<String>, app: AppHandle) -> bool {
    tauri::async_runtime::spawn_blocking(move || {
        let list: Vec<PathBuf> = paths.iter().map(|p| os_path(p)).collect();
        let ok = trash::delete_all(&list).is_ok();
        let st = app.state::<Mutex<Store>>();
        let mut s = st.lock().unwrap();
        for p in &paths {
            if !os_path(p).exists() {
                if let Some(m) = s.index.files.remove(p) {
                    let _ = fs::remove_file(s.cache.join("thumbs").join(format!("{}.jpg", m.id)));
                }
                let _ = fs::remove_file(sub_file(&s, p));
            }
        }
        flush_index(&mut s);
        ok
    })
    .await
    .unwrap_or(false)
}

/// Rename keeping the extension. The id (and so the thumbnail) moves with the file.
#[tauri::command]
fn rename_video(id: i64, name: String, st: S) -> bool {
    let mut s = st.lock().unwrap();
    let old = match s.index.files.iter().find(|(_, m)| m.id == id) {
        Some((p, _)) => p.clone(),
        None => return false,
    };
    let src = os_path(&old);
    let ext = src.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let dst = match src.parent() {
        Some(d) => d.join(format!("{}{}", name.trim(), ext)),
        None => return false,
    };
    if name.trim().is_empty() || dst.exists() || fs::rename(&src, &dst).is_err() {
        return false;
    }
    let new = scan::norm(&dst);
    if let Some(m) = s.index.files.remove(&old) {
        s.index.files.insert(new.clone(), m);
    }
    let (a, b) = (sub_file(&s, &old), sub_file(&s, &new));
    if a.exists() {
        let _ = fs::rename(a, b);
    }
    flush_index(&mut s);
    true
}

// ---------------------------------------------------------------- subtitles

#[tauri::command]
fn sub_get(path: String, st: S) -> String {
    fs::read_to_string(sub_file(&st.lock().unwrap(), &path)).unwrap_or_default()
}

#[tauri::command]
fn sub_put(path: String, json: String, st: S) {
    let f = sub_file(&st.lock().unwrap(), &path);
    if let Some(d) = f.parent() {
        let _ = fs::create_dir_all(d);
    }
    let tmp = f.with_extension("tmp");
    if fs::write(&tmp, json).is_ok() {
        let _ = fs::rename(tmp, f);
    }
}

#[tauri::command]
fn sub_move(from: String, to: String, st: S) {
    let s = st.lock().unwrap();
    let (a, b) = (sub_file(&s, &from), sub_file(&s, &to));
    if a.exists() {
        if let Some(d) = b.parent() {
            let _ = fs::create_dir_all(d);
        }
        let _ = fs::rename(a, b);
    }
}

/// Subtitle files that sit next to the video with the same name (`movie.srt`, `movie.en.srt` ...).
fn siblings(path: &str) -> Vec<String> {
    let p = os_path(path);
    let (dir, stem) = match (p.parent(), p.file_stem()) {
        (Some(d), Some(s)) => (d.to_path_buf(), s.to_string_lossy().to_lowercase()),
        _ => return vec![],
    };
    let mut v: Vec<String> = fs::read_dir(&dir)
        .map(|rd| {
            rd.flatten()
                .filter(|e| e.path().is_file())
                .filter(|e| {
                    let n = e.file_name().to_string_lossy().to_lowercase();
                    n.starts_with(&format!("{stem}."))
                        && ["srt", "vtt", "ass", "ssa"].contains(&scan::ext_of(&e.path()).as_str())
                })
                .map(|e| scan::norm(&e.path()))
                .collect()
        })
        .unwrap_or_default();
    v.sort_by_key(|n| n.len());
    v
}

#[tauri::command]
fn sub_siblings(path: String) -> Vec<String> {
    siblings(&path)
}

/// Which of these videos have a subtitle next to them or one the user added (drives the SRT badge).
#[tauri::command]
fn sub_extra(paths: Vec<String>, st: S) -> Vec<String> {
    let s = st.lock().unwrap();
    paths
        .into_iter()
        .filter(|p| {
            !siblings(p).is_empty()
                || fs::read_to_string(sub_file(&s, p))
                    .ok()
                    .and_then(|j| serde_json::from_str::<Value>(&j).ok())
                    .map_or(false, |v| v["files"].as_array().map_or(false, |a| !a.is_empty()))
        })
        .collect()
}

fn enc(t: &str) -> String {
    let mut o = String::new();
    for b in t.bytes() {
        if b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.' || b == b'~' {
            o.push(b as char);
        } else {
            o.push_str(&format!("%{:02X}", b));
        }
    }
    o
}

fn http_bytes(url: &str, json: bool) -> Result<Vec<u8>, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(25))
        .user_agent("QuodePaletteVideo/1.0")
        .build();
    let resp = agent
        .get(url)
        .set("Accept", if json { "application/json" } else { "*/*" })
        .call()
        .map_err(|e| match e {
            ureq::Error::Status(c, r) => {
                // keep what the server said (SubDL answers with a JSON error), so a bad key and a blocked request can be told apart
                let body: String = r.into_string().unwrap_or_default().chars().filter(|ch| !ch.is_control()).take(160).collect();
                if body.is_empty() { format!("HTTP {c}") } else { format!("HTTP {c}: {body}") }
            }
            o => o.to_string(),
        })?;
    let mut buf = Vec::new();
    resp.into_reader().take(40_000_000).read_to_end(&mut buf).map_err(|e| e.to_string())?;
    Ok(buf)
}

/// Quit completely: mpv and every other child process go with it, and the process is ended even if something is stuck.
#[tauri::command]
fn app_quit(app: tauri::AppHandle) {
    app.exit(0);
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_millis(2500));
        std::process::exit(0);
    });
}

#[tauri::command]
async fn sub_search(q: String, lang: String, season: u32, episode: u32, year: u32, key: String) -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<Vec<Value>, String> {
        let mut u = format!(
            "https://api.subdl.com/api/v1/subtitles?subs_per_page=30&api_key={}&film_name={}&languages={}",
            enc(&key), enc(&q), lang.to_uppercase()
        );
        if season > 0 && episode > 0 {
            u.push_str(&format!("&type=tv&season_number={season}&episode_number={episode}"));
        } else {
            u.push_str("&type=movie");
            if year > 0 {
                u.push_str(&format!("&year={year}"));
            }
        }
        let body = http_bytes(&u, true)?;
        let j: Value = serde_json::from_slice(&body).map_err(|e| e.to_string())?;
        if j["status"].as_bool() == Some(false) {
            return Err(format!("api: {}", j["error"].as_str().unwrap_or("request failed")));
        }
        let first = j["results"].get(0);
        let title = first.and_then(|f| f["name"].as_str()).unwrap_or(&q).to_string();
        let yr = first.and_then(|f| f["year"].as_i64()).unwrap_or(0);
        let mut out = Vec::new();
        for d in j["subtitles"].as_array().map(|a| a.as_slice()).unwrap_or(&[]).iter().take(40) {
            out.push(json!({
                "id": d["url"].as_str().unwrap_or(""), "title": title,
                "year": if yr > 0 { yr.to_string() } else { String::new() },
                "lang": d["lang"].as_str().unwrap_or(""),
                "rel": d["release_name"].as_str().or(d["name"].as_str()).unwrap_or("")
            }));
        }
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Downloads a subtitle (unzipping it; season packs prefer the right episode) and returns it base64-encoded.
#[tauri::command]
async fn sub_fetch(path: String, ep_tag: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let url = if path.starts_with("http") {
            path.clone()
        } else if path.starts_with('/') {
            format!("https://dl.subdl.com{path}")
        } else {
            format!("https://dl.subdl.com/{path}")
        };
        let raw = http_bytes(&url, false)?;
        let best: Option<Vec<u8>> = if raw.len() > 4 && raw[0] == b'P' && raw[1] == b'K' {
            let mut z = zip::ZipArchive::new(std::io::Cursor::new(raw)).map_err(|e| e.to_string())?;
            let (mut best, mut rank) = (None, -1i32);
            for i in 0..z.len() {
                let mut f = match z.by_index(i) {
                    Ok(f) => f,
                    Err(_) => continue,
                };
                let n = f.name().to_lowercase();
                if !(n.ends_with(".srt") || n.ends_with(".ass") || n.ends_with(".ssa") || n.ends_with(".vtt")) {
                    continue;
                }
                let r = (if !ep_tag.is_empty() && n.contains(&ep_tag) { 2 } else { 0 }) + (if n.ends_with(".srt") { 1 } else { 0 });
                if r > rank {
                    let mut b = Vec::new();
                    if f.read_to_end(&mut b).is_ok() {
                        rank = r;
                        best = Some(b);
                    }
                }
            }
            best
        } else {
            Some(raw)
        };
        match best {
            Some(b) => Ok(base64::engine::general_purpose::STANDARD.encode(b)),
            None => Err("empty".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- hidden-files PIN
// PBKDF2-HMAC-SHA256 (60k rounds). 5 wrong tries lock it for 30 s, doubling per further miss up to 15 min.

fn pin_hash(pin: &str, salt: &[u8]) -> String {
    let mut out = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<sha2::Sha256>(pin.as_bytes(), salt, 60_000, &mut out);
    base64::engine::general_purpose::STANDARD.encode(out)
}

fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |d, (x, y)| d | (x ^ y)) == 0
}

#[tauri::command]
fn pin_set(st: S) -> bool {
    st.lock().unwrap().dir.join("hid.json").exists()
}

#[tauri::command]
fn pin_save(pin: String, st: S) -> bool {
    let mut salt = [0u8; 16];
    if getrandom::getrandom(&mut salt).is_err() {
        return false;
    }
    let o = json!({
        "salt": base64::engine::general_purpose::STANDARD.encode(salt),
        "hash": pin_hash(&pin, &salt), "fails": 0, "until": 0i64
    });
    let f = st.lock().unwrap().dir.join("hid.json");
    let tmp = f.with_extension("tmp");
    fs::write(&tmp, o.to_string()).is_ok() && fs::rename(tmp, f).is_ok()
}

/// "ok" | "bad" | "wait:<seconds>"
#[tauri::command]
fn pin_check(pin: String, st: S) -> String {
    let s = st.lock().unwrap(); // held for the whole check: attempts are serialised
    let f = s.dir.join("hid.json");
    let mut o: Value = match fs::read_to_string(&f).ok().and_then(|t| serde_json::from_str(&t).ok()) {
        Some(o) => o,
        None => return "bad".into(),
    };
    let t = now();
    let until = o["until"].as_i64().unwrap_or(0);
    if until > t {
        return format!("wait:{}", until - t);
    }
    let salt = base64::engine::general_purpose::STANDARD.decode(o["salt"].as_str().unwrap_or("")).unwrap_or_default();
    if same(&pin_hash(&pin, &salt), o["hash"].as_str().unwrap_or("")) {
        o["fails"] = json!(0);
        o["until"] = json!(0);
        let _ = fs::write(&f, o.to_string());
        "ok".into()
    } else {
        let fails = o["fails"].as_i64().unwrap_or(0) + 1;
        o["fails"] = json!(fails);
        if fails >= 5 {
            o["until"] = json!(t + (30i64 << (fails - 5).min(5)).min(900));
        }
        let _ = fs::write(&f, o.to_string());
        "bad".into()
    }
}

// ---------------------------------------------------------------- codec engine (ffmpeg)

struct Ff(Option<stream::Tools>);

fn tools(ff: &Ff) -> Result<stream::Tools, String> {
    ff.0.clone().ok_or_else(|| "ffmpeg is not installed".to_string())
}

/// Streams, codecs and duration of a file; the UI decides from this whether the WebView can play it directly.
#[tauri::command]
async fn probe(path: String, ff: State<'_, Ff>) -> Result<Value, String> {
    let t = tools(&ff)?;
    tauri::async_runtime::spawn_blocking(move || -> Result<Value, String> {
        let p = stream::probe(&t, &path)?;
        Ok(json!({
            "dur": p.dur, "container": p.container, "v": p.has_video, "vcodec": p.vcodec, "vprofile": p.vprofile,
            "vpix": p.vpix, "w": p.vw, "h": p.vh,
            "audios": p.audios.iter().map(|a| json!({ "i": a.ord, "codec": a.codec, "ch": a.channels, "lang": a.lang, "title": a.title, "def": a.default })).collect::<Vec<_>>(),
            "subs": p.subs.iter().map(|s| json!({ "i": s.ord, "codec": s.codec, "lang": s.lang, "title": s.title, "text": stream::is_text_sub(&s.codec) })).collect::<Vec<_>>()
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Embedded text subtitle track converted to SRT text.
#[tauri::command]
async fn sub_extract(path: String, idx: u32, ff: State<'_, Ff>) -> Result<String, String> {
    let t = tools(&ff)?;
    tauri::async_runtime::spawn_blocking(move || stream::extract_sub(&t, &path, idx))
        .await
        .map_err(|e| e.to_string())?
}

/// Thumbnail + metadata for a file the WebView cannot open (AVI, WMV, HEVC ...). Returns {dur (ms), w, h, ok}.
#[tauri::command]
async fn ff_thumb(id: i64, path: String, ff: State<'_, Ff>, st: S<'_>) -> Result<Value, String> {
    let t = tools(&ff)?;
    let out = st.lock().unwrap().cache.join("thumbs");
    let _ = fs::create_dir_all(&out);
    tauri::async_runtime::spawn_blocking(move || -> Result<Value, String> {
        let p = stream::probe(&t, &path)?;
        let at = if p.dur > 20.0 { (p.dur * 0.1).min(90.0) } else { p.dur / 3.0 };
        let ok = p.has_video && stream::make_thumb(&t, &path, &out.join(format!("{id}.jpg")), at).is_ok();
        Ok(json!({ "dur": (p.dur * 1000.0) as u64, "w": p.vw, "h": p.vh, "ok": ok }))
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------- window

#[tauri::command]
fn win_fullscreen(on: bool, window: tauri::WebviewWindow) {
    let _ = window.set_fullscreen(on);
}

#[tauri::command]
fn win_is_fullscreen(window: tauri::WebviewWindow) -> bool {
    window.is_fullscreen().unwrap_or(false)
}

/// No screen capture while the Hidden files page is open (the desktop twin of Android's FLAG_SECURE).
#[tauri::command]
fn win_secure(on: bool, window: tauri::WebviewWindow) {
    let _ = window.set_content_protected(on);
}

#[tauri::command]
fn win_title(title: String, window: tauri::WebviewWindow) {
    let _ = window.set_title(&title);
}

/// Picture-in-picture: a small always-on-top window in the bottom-right corner; `on = false` restores the old size/place.
#[tauri::command]
fn win_pip(on: bool, w: u32, h: u32, window: tauri::WebviewWindow, st: S) {
    let mut s = st.lock().unwrap();
    if on {
        if s.pip.is_none() {
            if let (Ok(p), Ok(z)) = (window.outer_position(), window.outer_size()) {
                s.pip = Some((p.x, p.y, z.width, z.height, window.is_maximized().unwrap_or(false)));
            }
        }
        let _ = window.set_fullscreen(false);
        let _ = window.unmaximize();
        let _ = window.set_min_size(None::<tauri::LogicalSize<f64>>);
        let _ = window.set_always_on_top(true);
        let (cw, ch) = (w.max(240) as f64, h.max(135) as f64);
        let _ = window.set_size(tauri::LogicalSize::new(cw, ch));
        if let Ok(Some(m)) = window.current_monitor() {
            let sf = m.scale_factor();
            let (mp, ms) = (m.position(), m.size());
            let x = mp.x + ms.width as i32 - (cw * sf) as i32 - 24;
            let y = mp.y + ms.height as i32 - (ch * sf) as i32 - 72;
            let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
        }
    } else {
        let _ = window.set_always_on_top(false);
        let _ = window.set_min_size(Some(tauri::LogicalSize::new(560.0, 420.0)));
        if let Some((x, y, cw, ch, max)) = s.pip.take() {
            let _ = window.set_size(tauri::PhysicalSize::new(cw, ch));
            let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
            if max {
                let _ = window.maximize();
            }
        }
    }
}

// ---------------------------------------------------------------- app

fn video_arg(args: &[String]) -> Option<String> {
    args.iter()
        .skip(1)
        .find(|a| {
            let p = std::path::Path::new(a.as_str());
            p.is_file() && scan::is_video_ext(&scan::ext_of(p))
        })
        .map(|a| scan::norm_str(a))
}

pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    let app = tauri::Builder::default()
        // must be first: a second launch (double-clicking another video) hands its file to the running window
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
                if let Some(p) = video_arg(&argv) {
                    let js = format!("window.__JOERL_OPEN__&&window.__JOERL_OPEN__({})", serde_json::to_string(&p).unwrap_or_default());
                    let _ = w.eval(&js);
                }
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(Mutex::new(Store::default()))
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Moved(_) | tauri::WindowEvent::Focused(true) | tauri::WindowEvent::ScaleFactorChanged { .. }) {
                mpv::on_window(window);
            }
        })
        .setup(move |app| {
            mpv::kill_children_with_app();
            let dir = app.path().app_data_dir()?;
            let cache = app.path().app_cache_dir()?;
            let _ = fs::create_dir_all(&dir);
            let _ = fs::create_dir_all(cache.join("thumbs"));
            let exe_dir = std::env::current_exe().ok().and_then(|p| p.parent().map(|d| d.to_path_buf()));
            let tools = stream::find_tools(exe_dir.as_deref());
            let server = tools.clone().and_then(|t| stream::start_server(t).ok());
            app.manage(Ff(tools));
            let mpv_found = mpv::find(exe_dir.as_deref());
            let mpv_on = mpv_found.is_some();
            app.manage(mpv::Mpv::new(mpv_found));
            let boot;
            {
                let st = app.state::<Mutex<Store>>();
                let mut s = st.lock().unwrap();
                s.prog = fs::read_to_string(dir.join("progress.json")).ok()
                    .and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
                s.kv = fs::read_to_string(dir.join("store.json")).ok()
                    .and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
                s.index = fs::read_to_string(dir.join("library.json")).ok()
                    .and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
                s.dir = dir.clone();
                s.cache = cache.clone();
                let roots = effective_roots(app.handle(), &custom_roots(&s));
                s.roots = roots.clone();
                boot = json!({
                    "cache": scan::norm(&cache), "open": video_arg(&args).unwrap_or_default(),
                    "roots": roots, "pin": dir.join("hid.json").exists(), "ver": env!("CARGO_PKG_VERSION"),
                    "ff": server.is_some(), "mpv": mpv_on,
                    "port": server.as_ref().map(|s| s.0).unwrap_or(0), "tok": server.as_ref().map(|s| s.1.clone()).unwrap_or_default()
                });
            }
            // the window is created here (not from tauri.conf.json) so the UI can read this boot data synchronously
            let cfg = app.config().app.windows.first().cloned().ok_or("no window in tauri.conf.json")?;
            let mut win = tauri::WebviewWindowBuilder::from_config(app.handle(), &cfg)?
                .initialization_script(&format!("window.__JOERL_BOOT__ = {};", boot));
            if mpv_on {
                // mpv draws the picture in a window behind the page, so the page itself must be see-through
                win = win.transparent(true).background_color(tauri::window::Color(0, 0, 0, 0));
            }
            win.build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            sync_library, query, save_progress, get_progress, kv_get, kv_set,
            roots_get, scan, save_thumb, set_meta, delete_videos, rename_video,
            sub_get, sub_put, sub_move, sub_siblings, sub_extra, sub_search, sub_fetch,
            probe, sub_extract, ff_thumb,
            pin_set, pin_save, pin_check,
            win_fullscreen, win_is_fullscreen, win_secure, win_title, win_pip,
            app_quit, mpv::mpv_open, mpv::mpv_cmd, mpv::mpv_stop, mpv::mpv_info, mpv::mpv_latest, mpv::mpv_update
        ])
        .build(tauri::generate_context!())
        .expect("error while building Quode Palette Video");
    app.run(|app, event| {
        if let tauri::RunEvent::Exit = event {
            app.state::<mpv::Mpv>().shutdown();
            let st = app.state::<Mutex<Store>>();
            let mut s = st.lock().unwrap();
            flush_index(&mut s);
        }
    });
}
