//! Library scanner: walks the chosen folders and lists video files.
//! Pure `std` on purpose (no Tauri, no serde) so it can be unit-tested anywhere.

use std::{
    collections::HashSet,
    fs,
    io::Read,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

pub const VIDEO_EXT: &[&str] = &[
    "mp4", "m4v", "mkv", "webm", "mov", "avi", "wmv", "flv", "f4v", "mpg", "mpeg", "3gp", "3g2",
    "ogv", "vob", "divx", "asf", "ts", "mts", "m2ts",
];

/// Always skipped, wherever they appear.
const SKIP_ALWAYS: &[&str] = &["$recycle.bin", "system volume information", "appdata", "node_modules"];
/// Skipped only directly under a drive root (a user who picks `C:\` as library folder).
const SKIP_AT_DRIVE_ROOT: &[&str] = &["windows", "program files", "program files (x86)", "programdata", "recovery"];

pub struct Found {
    pub path: String, // forward slashes, e.g. C:/Users/me/Videos/a.mp4
    pub name: String, // file name without extension
    pub size: u64,
    pub mtime: i64, // unix seconds
    pub added: i64, // creation time (falls back to mtime)
}

/// Windows path -> the forward-slash form the UI uses everywhere.
pub fn norm(p: &Path) -> String {
    let s = p.to_string_lossy().replace('\\', "/");
    if let Some(rest) = s.strip_prefix("//?/UNC/") {
        return format!("//{}", rest);
    }
    match s.strip_prefix("//?/") {
        Some(r) => r.to_string(),
        None => s,
    }
}

pub fn norm_str(s: &str) -> String {
    let mut n = norm(Path::new(s));
    while n.len() > 3 && n.ends_with('/') {
        n.pop();
    }
    n
}

pub fn ext_of(p: &Path) -> String {
    p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default()
}

pub fn is_video_ext(ext: &str) -> bool {
    VIDEO_EXT.contains(&ext)
}

/// `.ts` is also TypeScript: only accept it when it really is an MPEG transport stream.
fn looks_like_ts(p: &Path, size: u64) -> bool {
    if size < 1_000_000 {
        return false;
    }
    let mut f = match fs::File::open(p) {
        Ok(f) => f,
        Err(_) => return false,
    };
    let mut b = [0u8; 380];
    if f.read_exact(&mut b).is_err() {
        return false;
    }
    b[0] == 0x47 && b[188] == 0x47
}

fn secs(t: std::io::Result<std::time::SystemTime>) -> i64 {
    t.ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_secs() as i64).unwrap_or(0)
}

pub fn scan_roots(roots: &[PathBuf]) -> Vec<Found> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    for r in roots {
        walk(r, 0, &mut out, &mut seen);
    }
    out
}

fn walk(dir: &Path, depth: u32, out: &mut Vec<Found>, seen: &mut HashSet<String>) {
    if depth > 16 {
        return;
    }
    let at_drive_root = depth == 0 && dir.parent().is_none();
    let rd = match fs::read_dir(dir) {
        Ok(r) => r,
        Err(_) => return,
    };
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name.starts_with('$') {
            continue;
        }
        let ft = match e.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        let p = e.path();
        if ft.is_dir() {
            let low = name.to_lowercase();
            if SKIP_ALWAYS.contains(&low.as_str()) || (at_drive_root && SKIP_AT_DRIVE_ROOT.contains(&low.as_str())) {
                continue;
            }
            walk(&p, depth + 1, out, seen);
        } else if ft.is_file() {
            let ext = ext_of(&p);
            if !is_video_ext(&ext) {
                continue;
            }
            let md = match e.metadata() {
                Ok(m) => m,
                Err(_) => continue,
            };
            let size = md.len();
            if size == 0 || (ext == "ts" && !looks_like_ts(&p, size)) {
                continue;
            }
            let path = norm(&p);
            if !seen.insert(path.to_lowercase()) {
                continue; // overlapping library folders
            }
            let mtime = secs(md.modified());
            let added = match secs(md.created()) {
                0 => mtime,
                c => c,
            };
            let stem = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| name.clone());
            out.push(Found { path, name: stem, size, mtime, added });
        }
    }
}

/// Folder shown in "Folders" mode: the library folder's own name, then the path below it.
/// `C:/Users/me/Videos/Movies/Action` with root `C:/Users/me/Videos` -> `Videos/Movies/Action`.
pub fn rel_with(dir: &str, roots: &[String]) -> String {
    let mut best: Option<&String> = None;
    for r in roots {
        if (dir == r || dir.starts_with(&format!("{}/", r.trim_end_matches('/')))) && best.map_or(true, |b| r.len() > b.len()) {
            best = Some(r);
        }
    }
    let parts = |s: &str| -> Vec<String> { s.split('/').filter(|x| !x.is_empty()).map(|x| x.to_string()).collect() };
    match best {
        Some(r) => {
            let r = r.trim_end_matches('/');
            let mut base = parts(r).pop().unwrap_or_default();
            if base.ends_with(':') {
                base.pop(); // "C:" -> "C"
            }
            let mut v = vec![base];
            v.extend(parts(&dir[r.len().min(dir.len())..]));
            v.join("/")
        }
        None => {
            let mut v = parts(dir);
            if v.first().map_or(false, |p| p.len() == 2 && p.ends_with(':')) {
                v.remove(0);
            }
            v.join("/")
        }
    }
}

/// Stable 64-bit FNV-1a, used for file names of per-video sidecar data.
pub fn fnv(s: &str) -> u64 {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in s.to_lowercase().bytes() {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    h
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rel_roots() {
        let roots = vec!["C:/Users/me/Videos".to_string(), "D:/".to_string()];
        assert_eq!(rel_with("C:/Users/me/Videos", &roots), "Videos");
        assert_eq!(rel_with("C:/Users/me/Videos/Movies/Action", &roots), "Videos/Movies/Action");
        assert_eq!(rel_with("D:/Films", &roots), "D/Films");
        assert_eq!(rel_with("E:/x/y", &roots), "x/y");
        assert_eq!(rel_with("C:/Users/me/VideosExtra", &roots), "Users/me/VideosExtra");
    }

    #[test]
    fn norm_paths() {
        assert_eq!(norm(Path::new(r"\\?\C:\a\b.mp4")), "C:/a/b.mp4");
        assert_eq!(norm_str("C:\\Users\\me\\Videos\\"), "C:/Users/me/Videos");
        assert_eq!(norm_str("C:\\"), "C:/");
    }

    #[test]
    fn walk_finds_videos() {
        let base = std::env::temp_dir().join(format!("qpv_scan_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(base.join("Movies/Action")).unwrap();
        fs::create_dir_all(base.join(".hidden")).unwrap();
        fs::create_dir_all(base.join("node_modules")).unwrap();
        fs::write(base.join("a.mp4"), b"xxxx").unwrap();
        fs::write(base.join("Movies/Action/b.MKV"), b"xxxx").unwrap();
        fs::write(base.join("Movies/c.txt"), b"xxxx").unwrap();
        fs::write(base.join("Movies/code.ts"), b"export const x = 1;").unwrap(); // TypeScript, not video
        fs::write(base.join(".hidden/h.mp4"), b"xxxx").unwrap();
        fs::write(base.join("node_modules/n.mp4"), b"xxxx").unwrap();
        fs::write(base.join("empty.mp4"), b"").unwrap();
        let mut f = scan_roots(&[base.clone(), base.join("Movies")]); // overlapping roots are de-duplicated
        f.sort_by(|a, b| a.path.cmp(&b.path));
        let names: Vec<&str> = f.iter().map(|x| x.name.as_str()).collect();
        assert_eq!(names, vec!["b", "a"], "{:?}", f.iter().map(|x| x.path.clone()).collect::<Vec<_>>());
        assert!(f[0].mtime > 0 && f[0].size == 4);
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn fnv_stable_and_case_insensitive() {
        assert_eq!(fnv("C:/A.mp4"), fnv("c:/a.mp4"));
        assert_ne!(fnv("a"), fnv("b"));
    }
}
