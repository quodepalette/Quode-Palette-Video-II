# Quode Palette Video for Windows

The same dark, fast video player as the Android app - same Rust + Tauri 2 core, same UI, same logo and colours - as a responsive Windows desktop app with an `.exe` installer built by **NSIS (`makensis`)**.

<p align="center">
  <img src="docs/Screenshot.png" alt="Quode Palette Screenshot" width="100%">
  <b>Screenshot</b>
</p>

```
build.bat   ->   dist\Quode-Palette-Video-Setup-1.0.0.0.exe      (installer with the Quode Palette logo)
```

## Build

You need, once: **Rust** (<https://rustup.rs>, MSVC toolchain + "Desktop development with C++" build tools) and **NSIS** (`winget install NSIS.NSIS`). Then double-click `build.bat`. It installs the Tauri CLI on first run, builds the release exe, and runs `makensis` on `installer\installer.nsi`.

The installer is per-user (no admin prompt), uses `icon.ico` (the Quode Palette logo) for the installer, uninstaller, shortcuts, Add/Remove Programs and the app exe, shows logo artwork on the wizard pages, adds Start-menu + desktop shortcuts, registers "Open with → Quode Palette Video" for common video types, and downloads the WebView2 runtime only if the PC lacks it (Windows 10/11 normally have it).

## How it is put together

The UI (`ui/`) is the Android UI, untouched in look and behaviour. On Android it talks to Kotlin through a `window.JoErl` object. On Windows `ui/desktop.js` provides the **same object**, backed by Rust commands, so `app.js` needed only a handful of one-line changes (listed below).

| Android (Kotlin) | Windows |
|---|---|
| MediaStore scan | `src-tauri/src/scan.rs` walks your library folders (default: Videos, Downloads, Desktop; add/remove in the *View* sheet → *Library folders*) |
| Thumbnails, duration, resolution | captured from the video itself by `desktop.js` (2 at a time), ffmpeg for files the webview can't open; saved by Rust, cached |
| ExoPlayer | WebView2 `<video>` for what it can decode (fast path, hardware decoding) + the **ffmpeg codec engine** for everything else (see below) |
| Delete (permanent) | **Recycle Bin** |
| Rename / subtitles / SubDL search / PIN | Rust (`lib.rs`): same JSON formats, PBKDF2 PIN with lock-out |
| FLAG_SECURE | window content protection while *Hidden files* is open |
| Picture-in-picture | small always-on-top mini window (hover for buttons, double-click to restore) |
| Media notification | Windows media overlay + keyboard media keys (Media Session API) |
| Brightness swipe | soft dim over the video |
| Share/open-with intent | file argument, "Open with", drag & drop, single-instance hand-off |

Changes to `app.js` vs the APK (all guarded by `J.desktop`, so Android behaviour is unchanged): folder-relative `rel()`, five `await`s on bridge calls that are asynchronous on desktop, "Recycle Bin" wording, no fingerprint wording, no *rotate* quick button, bigger default subtitle size, and three exports (`__showUI`, `__uiShown`, `__toast`).

## Plays everything (the codec engine)

`build.bat` downloads ffmpeg once and the installer puts it next to the app. When you open a video the app asks ffprobe what is inside:

- **WebView2 can play it** (H.264/VP9/AV1 + AAC/MP3/Opus/Vorbis/FLAC in MP4/MKV/WebM/MOV, HEVC when Windows has the extension) → played directly, as before.
- **Anything else** (AVI, WMV, FLV, MPEG/TS/M2TS, VOB, 3GP, 10-bit H.264, HEVC without the extension, AC3/E-AC3/DTS/TrueHD/WMA audio ...) → ffmpeg turns it into a live MP4 stream on a localhost-only server (random port + secret token, video files only) and the same player plays that. H.264 video is *copied* (no quality loss, almost no CPU) and only the audio is converted; other video is re-encoded to H.264 (capped at 1080p wide). 5.1 audio is mixed down to stereo.
- Seeking, speed, resume, subtitles, mini player, media keys all work the same in both modes. If a "playable" file fails in the webview it automatically switches to the engine.
- **Several audio tracks:** press **A** (or the speaker button that appears) to cycle them; playback continues from the same spot.
- **Embedded subtitles** (SRT/ASS/SSA/MOV_TEXT/WebVTT inside MKV/MP4) appear in the Subtitles list as *Embedded · lang*. Picture-based subtitles (PGS/DVD) are not supported.
- Thumbnails, duration and resolution for AVI/WMV/etc. come from ffmpeg too.

Without ffmpeg (e.g. you deleted the `ffmpeg` folder) the app still works, with webview-only formats. 4K HEVC re-encoding is CPU-heavy on slow PCs; H.264 sources are never re-encoded. The bundled build is ffmpeg "essentials" from gyan.dev (GPL, run as a separate program; its LICENSE is installed beside it).

## The mpv engine (VLC-level playback)

If `mpv.exe` is found (`mpv\` next to the app, `src-tauri\mpv` while developing, or on PATH) the app plays **every** video with an embedded mpv instead of WebView2 + ffmpeg: MKV, TS, HEVC 10-bit, AV1, E-AC3/DTS/TrueHD, ... with GPU decoding, instant seeking and no transcoding. `build.bat` runs `get-mpv.ps1` once to download it and the installer puts it in `mpv\` next to the app (about +100 MB).

- `src-tauri/src/mpv.rs` starts one mpv process (kept idle between videos so the next file opens instantly), creates a borderless window for mpv to draw into and keeps it glued directly behind the main window (Windows shows other top-level windows, but not child windows, through a transparent window), and relays mpv's JSON IPC (named pipe `\\.\pipe\qpv-mpv-*`) to the UI as `mpv` events. The main window is created transparent (only when mpv is present) so the picture shows through the page.
- `ui/mpv.js` implements the same `xpOpen / xpPlay / xpSeek ... + window.__xp(state)` contract that the Android ExoPlayer engine uses, so `app.js` runs its existing "native engine" mode unchanged.
- mpv is a separate GPL program run as its own process; it is not linked into the app. Keep its licence files with it when you distribute.
- Log of the last mpv session: `%TEMP%\QuodePaletteVideo-mpv.log`. Set `QPV_NO_MPV=1` (or delete the `mpv` folder) to go back to WebView2 + ffmpeg.
- **Subtitles:** embedded tracks come from mpv itself, so text, styled ASS and picture formats (PGS, VobSub, DVB) all work. mpv draws them in the picture; your size / colour / background / position settings are passed on to it. External `.srt/.vtt/.ass` files and subtitles added or downloaded in the app are still drawn by the app's own overlay.
- **Updates:** *View options > Video engine* shows the installed mpv build and checks GitHub (shinchiro/mpv-winbuild-cmake) for a newer one; one click downloads it, unpacks it (pure Rust, no 7-Zip) and swaps it in. The app also mentions a newer build once a day. The installed version is stamped in `mpv\version.txt`; an mpv found on PATH is never touched.
- Thumbnails and metadata still use the app's own code and ffmpeg.

## Player extras (ui/extras.js)

- **Tooltips:** every button shows a styled label the moment the pointer is over it (with its key, e.g. *Fullscreen* `F`), instead of the browser's delayed `title` tooltips, which are removed. Labels come from `BYID` / `QL` in `desktop.js`; add `data-tip="..."` to any element for a custom one.
- **Right-click in the player:** Play/Pause, Stop (pause at the start), Previous, Next, Add to playlist, Remove from queue, Info, Delete (to the Recycle Bin; the file is released first), Quit.
- **Quit** ends the whole app. A Windows job object (`mpv::kill_children_with_app`) also makes sure mpv, ffmpeg and any other child process die with the app however it ends, so nothing is left in Task Manager.
- **E key:** tap = one frame forward, Shift+E tap = one frame back, hold E = play, release = stop on that frame (mpv `frame-step`).

## PC behaviour

The app opens maximized. Fullscreen (F / F11 / Alt+Enter) works only inside the player and ends when you leave it. Version is `1.0.0.0` (the installer shows four parts; `tauri.conf.json` keeps the three-part `1.0.0` that Tauri requires). Installing this build does not replace an older "JoErl Video" install; uninstall that one from Settings → Apps.

Responsive from 560 px wide up: grid grows with the window (4–8 columns), list view becomes two columns, bottom sheets become centred cards, selection bar floats centred, scrollbar and hover states appear. Below 700 px it is the phone layout.

| Keys / mouse | Action |
|---|---|
| Space / K | play / pause |
| ← → · Shift+← → · J / L | seek 5 s · 30 s · 10 s |
| ↑ ↓ · mouse wheel | volume |
| M · F / F11 / Alt+Enter · I | mute · fullscreen · mini player |
| N / P · C · A · 0–9 | next / previous · subtitles · audio track · jump to 0–90 % |
| Esc | leave fullscreen / mini player / close panel / go back |
| Ctrl+F or `/` · Ctrl+A · Del | search · select all · delete (in selection mode) |
| Right-click | video menu (folders: start selecting) |
| Ctrl+click | start selecting (the long-press) |
| Drag a file onto the window | play it |

## Milestones

- [x] **M1 – Port + installer (this drop).** Rust core, `JoErl` desktop bridge, responsive UI, PC controls, library folders, thumbnails, subtitles (sidecar + online), PIN-protected hidden files, Recycle Bin delete, rename, mini player, media keys, single instance, `build.bat` + NSIS installer with the logo.
- [ ] **M2 – First real-PC pass.** Run `build.bat` on Windows and fix whatever the first compile and click-through turn up (the Rust here was written but not compiled on Windows - see *Status*). Then: remember window size/position/fullscreen, taskbar progress, resume-on-launch (`takeResume`), high-DPI and multi-monitor check, Windows 10 + 11 install/uninstall test.
- [x] **M3 – Play every format (done, in this drop).** ffmpeg codec engine: direct play when possible, live remux/transcode stream otherwise, audio-track switching, embedded text subtitles, ffmpeg thumbnails/metadata, automatic fallback.
- [ ] **M4 – Windows extras.** Hardware encoders (NVENC/QuickSV/AMF) for the transcode path, scrubbing preview for engine files, embedded-subtitle badge in the list, bitmap subtitles (PGS) burn-in, Windows Hello instead of fingerprint for *Hidden files* (`hidBioAvail` / `hidBio`), live folder watching (`notify`), library roots as tree roots across drives, code signing + auto-update, optional "set as default player" page.

## Status - read this

Verified here: the scanner/path logic and the **whole codec engine against a real ffmpeg** (`stream.rs` tests: AVI→H.264/AAC stream, seek restart, second audio track, 10-bit→8-bit, embedded subtitle extraction, thumbnails for AVI, token/403/404 handling), `desktop.js` + `app.js` syntax, and the UI end-to-end in headless Chromium against a mock of the Rust commands (library, views, thumbnails, playback, keyboard, mini player, rename, delete, subtitle search, PIN, 420 / 760 / 1280 px layouts, plus an AVI streaming through an ffmpeg server: seek, audio switch, direct play unchanged).

**Not** verified here: the Tauri-facing Rust (`lib.rs` commands, window setup) and the NSIS script - the build sandbox has no crates.io, no Windows and no `makensis`, so those were not compiled. `scan.rs` and `stream.rs` are plain `std` and were. Expect that the first `build.bat` may need a small compile fix; send me the first error and it is quick to resolve. The engine's Windows-only parts (no console window flash, `ffmpeg\` lookup next to the exe) are untested on Windows.

## Folders

```
ui/             UI (shared with Android) + desktop.js (bridge) + desktop.css (PC layout)
src-tauri/      Rust: lib.rs (commands), scan.rs (library scanner), stream.rs (ffmpeg engine), tauri.conf.json, icons/
                (ffmpeg\ is downloaded here by build.bat)
installer/      installer.nsi, icon.ico, header.bmp, welcome.bmp
build.bat       one-click build -> dist\Quode-Palette-Video-Setup-<version>.exe
```

Data lives in `%APPDATA%\com.joerl.video` (settings, progress, subtitles, PIN) and `%LOCALAPPDATA%\com.joerl.video` (thumbnails); uninstalling keeps it.


## Fonts

The font is under the SIL Open Font License.

## License

Released under the [PolyForm Noncommercial License 1.0.0](LICENSE). You are free to use, modify and share it for personal, educational and other noncommercial purposes. For commercial use, please get in touch.
[Email Us](mailto:hello@quodepalette.com)