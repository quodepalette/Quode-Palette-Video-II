/* Quode Palette Video for Windows: desktop bridge.
 *
 * The Android build talks to Kotlin through `window.JoErl`. This file provides the same object on the PC,
 * backed by the Rust commands in src-tauri/src/lib.rs, so app.js keeps the exact same behaviour.
 * It must load before app.js. Everything PC-specific lives here (keyboard, mouse, fullscreen, mini player,
 * folder management, thumbnails, media keys); nothing in here runs on Android.
 */
(() => {
'use strict';
const T = window.__TAURI__;
if (!T || !T.core) return;
const inv = (c, a) => T.core.invoke(c, a);
const $ = s => document.querySelector(s);
const furl = p => T.core.convertFileSrc(p, 'asset');
const B = window.__JOERL_BOOT__ || { cache:'', open:'', roots:[], pin:false };
const VEXT = /\.(mp4|m4v|mkv|webm|mov|avi|wmv|flv|f4v|mpg|mpeg|3gp|3g2|ogv|vob|divx|asf|ts|mts|m2ts)$/i;
const normP = p => String(p).replace(/\\/g, '/');
const toast = t => window.__toast ? window.__toast(t) : 0;

let roots = (B.roots || []).slice(), custom = false, byId = new Map(), last = [], openPath = B.open || '';
let vol = 1, bri = 1, pipOn = false, msTitle = '';
try { const s = parseFloat(localStorage.getItem('joerl.vol')); if (s > 0 && s <= 1) vol = s; } catch (_) {}
const vEl = () => $('#v') || window.__v || null;   // window.__v = app.js's player object when the native (mpv) engine replaces <video>

/* ---------- library folders ---------- */
const rel = d => {   // "Folders" view: library folder name first, then the path below it (mirrors rel_with in scan.rs)
  let best = '';
  for (const r of roots) { const rr = r.replace(/\/+$/, ''); if ((d === rr || d.startsWith(rr + '/')) && rr.length > best.length) best = rr; }
  const parts = s => s.split('/').filter(Boolean);
  if (!best) { const a = parts(d); if (/^[A-Za-z]:$/.test(a[0] || '')) a.shift(); return a.join('/'); }
  let base = parts(best).pop() || ''; if (base.endsWith(':')) base = base.slice(0, -1);
  return [base, ...parts(d.slice(best.length))].join('/');
};
let scanning = false, again = false, lastScan = 0;
async function scan() {
  if (scanning) { again = true; return; }
  scanning = true;
  try {
    const rg = await inv('roots_get'); roots = rg.roots; custom = rg.custom;
    const list = await inv('scan', { roots: custom ? roots : [] });
    last = list; byId = new Map(list.map(x => [x.id, x]));
    emptyState(list.length);
    if (window.__onScan) await window.__onScan(list);
  } catch (e) { console.error('scan failed', e); }
  finally { scanning = false; lastScan = Date.now(); if (again) { again = false; scan(); } }
}
function emptyState(n) {   // nothing found: reuse the "allow access" screen as "choose a folder"
  const p = $('#perm'); if (!p) return;
  if (!p.dataset.dk) { p.dataset.dk = 1; p.querySelector('h3').textContent = 'Add your video folders';
    p.querySelector('p').textContent = 'Pick a folder and Quode Palette Video will find every video inside it.'; p.querySelector('#allow').textContent = 'Choose folder'; }
  p.hidden = n > 0;
}
async function saveRoots(list) { await inv('kv_set', { key:'roots', value:JSON.stringify(list) }); roots = list; await scan(); }
async function addFolder() {
  try {
    const r = await T.dialog.open({ directory:true, multiple:false, title:'Choose a folder with videos' });
    if (!r) return;
    const p = normP(r).replace(/\/+$/, '') || normP(r);
    const cur = custom ? roots : roots.slice();
    if (!cur.includes(p)) await saveRoots([...cur, p]); else toast('Already in your library');
  } catch (e) { console.error(e); toast('Could not open the folder picker'); }
  paintRoots();
}
function paintRoots() {
  const L = $('#dkRoots'); if (!L) return;
  L.innerHTML = roots.map((r, i) => `<div class="sl dkroot"><span title="${r.replace(/"/g, '&quot;')}">${r.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;')}</span>` +
    `<button class="ib sm" data-rm="${i}" title="Remove from library"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`).join('');
}
/* ---------- "Video engine": which mpv is installed, is a newer build out, update it ---------- */
const mpe = { info:null, latest:null, at:0, busy:false };
async function engineCheck(force) {
  if (!B.mpv) return;
  try {
    mpe.info = await inv('mpv_info');
    if (force || !mpe.latest || Date.now() - mpe.at > 6 * 3600e3) { mpe.latest = await inv('mpv_latest'); mpe.at = Date.now(); mpe.err = ''; }
  } catch (e) { mpe.err = String(e); }
  paintEngine();
}
const engNewer = () => !!(mpe.latest && mpe.info && mpe.info.managed && (!mpe.info.version || String(mpe.latest.tag) > String(mpe.info.version)));
function paintEngine() {
  const t = $('#dkEngTxt'), b = $('#dkEngBtn'); if (!t || !b) return;
  const i = mpe.info || {}, l = mpe.latest;
  t.textContent = mpe.busy ? (mpe.msg || 'Updating...')
    : !i.found ? 'mpv was not found'
    : mpe.err && !l ? 'mpv ' + (i.version || '(version unknown)') + ' · could not check for updates'
    : !i.managed ? 'mpv from your PATH (updates are up to you)'
    : !l ? 'mpv ' + (i.version || '(version unknown)') + ' · checking...'
    : engNewer() ? 'mpv ' + (i.version || '(version unknown)') + ' · newer build ' + l.tag + ' available'
    : 'mpv ' + i.version + ' · up to date';
  b.disabled = mpe.busy; b.hidden = !!(i.found && !i.managed);
  b.lastChild.textContent = engNewer() ? ' Update to ' + l.tag : ' Check for updates';
}
async function engineUpdate() {
  if (mpe.busy) return;
  mpe.busy = true; mpe.msg = 'Starting...'; paintEngine();
  try { const tag = await inv('mpv_update'); toast('mpv updated to ' + tag); mpe.info = await inv('mpv_info'); }
  catch (e) { toast('Update failed: ' + e); }
  mpe.busy = false; paintEngine();
}
function engineBlock(sh) {
  sh.insertAdjacentHTML('beforeend', '<h4>Video engine</h4><div class="cl"><div class="sl"><span id="dkEngTxt">mpv</span></div></div>' +
    '<button class="btn ghost" id="dkEngBtn" style="margin:0"><svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg> Check for updates</button>');
  $('#dkEngBtn').onclick = () => engNewer() ? engineUpdate() : engineCheck(true);
  T.event.listen('mpv-update', e => { const p = e.payload || {};
    mpe.msg = p.phase === 'download' ? 'Downloading mpv ' + (p.total ? Math.round(100 * p.done / p.total) + '%' : Math.round(p.done / 1048576) + ' MB')
      : p.phase === 'extract' ? 'Unpacking...' : p.phase === 'install' ? 'Installing...' : mpe.msg; paintEngine(); });
  new MutationObserver(() => { if (sh.classList.contains('on')) engineCheck(false); }).observe(sh, { attributes:true, attributeFilter:['class'] });
  paintEngine();
}
// once a day, quietly: tell the person when a newer mpv exists (the sheet above does the update)
function engineNudge() {
  if (!B.mpv) return;
  setTimeout(async () => {
    let seen = ''; try { seen = localStorage.getItem('qpv.mpvnote') || ''; } catch (_) {}
    const day = new Date().toISOString().slice(0, 10); if (seen === day) return;
    await engineCheck(true);
    if (engNewer() && mpe.info.version) { try { localStorage.setItem('qpv.mpvnote', day); } catch (_) {} toast('A newer mpv is available - View options > Video engine'); }
  }, 20000);
}

function sheetBlock() {
  const sh = $('#viewSheet'); if (!sh || $('#dkRoots')) return;
  sh.insertAdjacentHTML('beforeend', '<h4>Library folders</h4><div class="cl" id="dkRoots"></div>' +
    '<button class="btn ghost" id="dkAdd" style="margin:0"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add folder</button>');
  $('#dkAdd').onclick = addFolder;
  if (B.mpv) engineBlock(sh);
  $('#dkRoots').onclick = async e => { const b = e.target.closest('[data-rm]'); if (!b) return;
    const next = roots.filter((_, i) => i !== +b.dataset.rm); await saveRoots(next); paintRoots(); };
  new MutationObserver(() => { if (sh.classList.contains('on')) paintRoots(); }).observe(sh, { attributes:true, attributeFilter:['class'] });
}

/* ---------- thumbnails + metadata (captured from the video itself, 2 at a time) ---------- */
const tq = [], tSeen = new Set(); let tAct = 0, tDirty = false, tTimer = 0;
function thumbs(json) {
  let ids; try { ids = JSON.parse(json); } catch (_) { return; }
  for (const id of ids) {
    const x = byId.get(id); if (!x || tSeen.has(id)) continue;
    if (x.th) { if (x.dur > 0 || x.tried) continue; } else if (x.tried && !(x.dur > 0)) continue;   // unplayable files are not retried every launch
    tSeen.add(id); tq.push(x);
  }
  pump();
}
function pump() {
  while (tAct < 2 && tq.length) {
    const x = tq.shift(); tAct++;
    grab(x).then(() => { tAct--; pump(); if (!tq.length && !tAct && tDirty) { clearTimeout(tTimer); tTimer = setTimeout(flushMeta, 900); } });
  }
}
function flushMeta() { tDirty = false; if (window.__onScan) window.__onScan(last); }   // durations/resolutions arrived: redraw the list
function grab(x) {
  return new Promise(resolve => {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.playsInline = true;
    let done = false, meta = null;
    const end = async () => {
      if (done) return; done = true; clearTimeout(to); v.onloadedmetadata = v.onseeked = v.onerror = null;
      try { v.removeAttribute('src'); v.load(); } catch (_) {}
      if (FF && !x.th) {   // AVI, WMV, HEVC ... the webview could not decode a frame: ask ffmpeg
        try { const r = await inv('ff_thumb', { id:x.id, path:x.path });
          if (r.dur > 0 || r.w > 0) meta = { dur:r.dur, w:r.w, h:r.h };
          if (r.ok) { x.th = true; window.__thumb && window.__thumb(x.id); } } catch (_) {}
      }
      try { await inv('set_meta', { id:x.id, dur:meta ? meta.dur : 0, w:meta ? meta.w : 0, h:meta ? meta.h : 0 }); } catch (_) {}
      if (meta) { x.dur = meta.dur; x.w = meta.w; x.h = meta.h; tDirty = true; }
      x.tried = true; resolve();
    };
    const to = setTimeout(end, 12000);
    v.onloadedmetadata = () => {
      const d = v.duration;
      meta = { dur:isFinite(d) && d > 0 ? Math.round(d * 1000) : 0, w:v.videoWidth, h:v.videoHeight };
      if (x.th || !meta.w) return end();   // thumbnail already there, or audio-only
      v.currentTime = isFinite(d) && d > 0 ? Math.min(d * .1, 90) : 0;
    };
    v.onseeked = async () => {
      try {
        const W = 480, c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * v.videoHeight / v.videoWidth) || 270;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        const u = c.toDataURL('image/jpeg', .8);
        if (await inv('save_thumb', { id:x.id, data:u.slice(u.indexOf(',') + 1) })) { x.th = true; window.__thumb && window.__thumb(x.id); }
      } catch (_) {}
      end();
    };
    v.onerror = end;
    v.src = furl(x.path);
  });
}

/* ---------- codec engine: everything the webview cannot play is streamed through ffmpeg (stream.rs) ---------- */
const FF = !!B.ff && B.port > 0;
const mse = s => { try { return !!(window.MediaSource && MediaSource.isTypeSupported(s)); } catch (_) { return false; } };
const HEVC8 = mse('video/mp4; codecs="hvc1.1.6.L93.B0"'), HEVC10 = mse('video/mp4; codecs="hvc1.2.4.L93.B0"'), AV1 = mse('video/mp4; codecs="av01.0.05M.08"');
const probeCache = new Map();
const probe = path => { if (!probeCache.has(path)) probeCache.set(path, inv('probe', { path }).catch(() => null)); return probeCache.get(path); };
const EP = HTMLMediaElement.prototype, dCT = Object.getOwnPropertyDescriptor(EP, 'currentTime'), dSK = Object.getOwnPropertyDescriptor(EP, 'seeking'), dBUF = Object.getOwnPropertyDescriptor(EP, 'buffered');
function plan(p, ext, aSel) {
  const eight = /^yuvj?420p$/.test(p.vpix), ten = /^yuv420p10/.test(p.vpix);
  const vcopy = !p.v || (p.vcodec === 'h264' && eight) || (p.vcodec === 'hevc' && ((eight && HEVC8) || (ten && HEVC10))) || (p.vcodec === 'vp9' && eight) || (p.vcodec === 'av1' && AV1 && (eight || ten));
  const a = p.audios[aSel], aNative = !a || /^(aac|mp3|opus|vorbis|flac)$/.test(a.codec), acopy = !!a && (a.codec === 'mp3' || (a.codec === 'aac' && !/^(ts|mts|m2ts)$/.test(ext)));   // AAC inside MPEG-TS is ADTS-framed: MP4 cannot take it as a straight copy (ffmpeg aborts, the player gets nothing), so it is re-encoded
  const vNative = vcopy || (p.vcodec === 'vp8' && ext === 'webm');
  const box = /^(mp4|m4v|mov|webm)$/.test(ext) || (ext === 'mkv' && /^(h264|vp8|vp9|av1)$/.test(p.vcodec));
  return { native: vNative && aNative && box && aSel === 0, vcopy, acopy, hevc: p.vcodec === 'hevc' };
}
let es = null, esSeq = 0;
const dflt = p => { const i = p.audios.findIndex(a => a.def); return i > 0 ? i : 0; };
/* video copy can only start on a keyframe. So a seek asks the engine (/k) for the keyframe at or before the target and starts the copy THERE (instant, no CPU, no gap; it lands up to one GOP early, like most players). If that lookup fails, the video is re-encoded from the exact time as before. */
const eng = r => `http://127.0.0.1:${B.port}/${r}?k=${B.tok}`;
const streamUrl = (m, t, copy) => `${eng('s')}&p=${encodeURIComponent(m.path)}&t=${t.toFixed(3)}&a=${m.p.audios.length ? m.aSel : ''}` +
  `&v=${copy ? 'copy' : 'enc'}&ac=${m.pl.acopy ? 'copy' : 'enc'}&hevc=${m.pl.hevc ? 1 : 0}`;
async function snap(m, t) {
  if (!m.pl.vcopy) return { t, copy:false };
  if (t < .5) return { t, copy:true };
  try { const r = await fetch(`${eng('k')}&p=${encodeURIComponent(m.path)}&t=${t.toFixed(3)}`), k = parseFloat(await r.text()); if (r.ok && k >= 0 && k <= t + .001) return { t:k, copy:true }; } catch (_) {}
  return { t, copy:false };
}
function wrap(m) {   // virtual timeline: the stream starts at `base`, so currentTime/duration/buffered are shifted back to file time
  const v = m.v;
  Object.defineProperties(v, {
    currentTime:{ configurable:true, get() { return m.seeking ? m.want : m.base + dCT.get.call(v); }, set(t) { seekTo(m, +t || 0); } },
    duration:{ configurable:true, get() { return m.p.dur || NaN; } },
    seeking:{ configurable:true, get() { return m.seeking || dSK.get.call(v); } },
    buffered:{ configurable:true, get() { const b = dBUF.get.call(v); return { length:b.length, start:i => b.start(i) + m.base, end:i => b.end(i) + m.base }; } }
  });
}
function unwrap(m) { for (const k of ['currentTime', 'duration', 'seeking', 'buffered']) delete m.v[k]; }
function seekTo(m, t) {
  const v = m.v; t = Math.max(0, Math.min(t, (m.p.dur || 1e9) - .2));
  const now = m.seeking ? m.want : m.base + dCT.get.call(v);
  if (Math.abs(t - now) < .05) return;
  if (!m.seeking) { const nt = t - m.base, b = dBUF.get.call(v); for (let i = 0; i < b.length; i++) if (nt >= b.start(i) - .05 && nt <= b.end(i) - .5) { dCT.set.call(v, nt); return; } }   // already buffered: plain seek
  m.want = t; if (!m.seeking) { m.seeking = true; v.dispatchEvent(new Event('seeking')); }
  clearTimeout(m.tm); m.tm = setTimeout(() => loadStream(m, m.want, m.playing), 180);
}
function loadStream(m, t, playing) {
  const v = m.v, rate = v.playbackRate, h = v.onloadedmetadata, seq = m.ls = (m.ls || 0) + 1;
  m.want = t; m.seeking = true;   // `want` stays the requested time, so the app's own re-seek on loadedmetadata is a no-op
  if (m.started) v.onloadedmetadata = null;   // the app re-seeks to the resume position on every loadedmetadata: not on a restart
  m.started = true;
  snap(m, t).then(s => {
    if (es !== m || m.ls !== seq) return;   // a newer seek / track change took over
    m.base = s.t;
    const failed = () => fetch(eng('e')).then(r => r.text()).then(x => { if (x) toast('Playback error: ' + x); }).catch(() => {});   // ffmpeg's reason (stream.rs keeps it, and logs it to QuodePaletteVideo-ffmpeg.log in the temp folder)
    const fallback = () => {   // copied video that the webview cannot decode -> re-encode to H.264 instead
      if (es !== m || m.ls !== seq || m.noCopy || !s.copy) return false;
      m.noCopy = true; m.pl.vcopy = false; toast('This video cannot be decoded directly - switching to compatibility mode');
      loadStream(m, m.base, playing); return true;
    };
    const done = e => { v.removeEventListener('loadeddata', done); v.removeEventListener('error', done); if (e && e.type === 'error') { if (fallback()) return; failed(); } if (es !== m || m.ls !== seq) return;
      if (h) v.onloadedmetadata = h; m.seeking = false; v.dispatchEvent(new Event('seeked')); };
    v.addEventListener('loadeddata', done); v.addEventListener('error', done);
    v.src = streamUrl(m, s.t, s.copy); v.playbackRate = rate;
    if (playing) v.play().catch(err => { if (err && err.name === 'NotSupportedError') fallback(); });
    if (s.copy && playing && m.p && m.p.v && !m.noCopy) {   // watchdog: the webview may accept the video (HEVC / 10-bit), then decode nothing and raise no event
      clearTimeout(m.wd);
      m.wd = setTimeout(() => {
        if (es !== m || m.ls !== seq || m.noCopy) return;   // not `m.seeking` / `v.paused`: both can stay stuck exactly when decoding fails
        const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null;
        if (q ? q.totalVideoFrames === 0 : (!v.paused && dCT.get.call(v) < .3)) fallback();
      }, 6000);
    }
  });
}
function toStream(m, t) {
  if (m.mode !== 'stream') { m.mode = 'stream'; wrap(m); }
  m.pl = plan(m.p, m.ext, m.aSel); if (m.noCopy) m.pl.vcopy = false; m.playing = !m.v.paused; loadStream(m, t, m.playing);
}
const engineClose = () => { const m = es; if (!m) return; es = null; clearTimeout(m.tm); clearTimeout(m.wd); m.cleanup.forEach(f => f()); if (m.mode === 'stream') unwrap(m); const b = $('#cAud'); if (b) b.hidden = true; };
const engine = {
  ok:() => FF,
  open(v, cur, resumeAt) {
    engineClose();
    const m = es = { v, path:cur.path, ext:(cur.path.match(/\.([^.\\/]+)$/) || [, ''])[1].toLowerCase(), n:++esSeq, mode:'direct', cleanup:[], base:0, seeking:false, want:0, started:false, p:null, aSel:0, pl:null };
    const direct = () => { v.src = furl(cur.path); };
    probe(cur.path).then(p => {
      if (es !== m) return;
      if (!p) { direct(); return; }
      m.p = p; m.aSel = dflt(p); m.pl = plan(p, m.ext, m.aSel);
      const ab = $('#cAud'); if (ab) ab.hidden = p.audios.length < 2;
      const rate = v.playbackRate;
      if (m.pl.native) {
        direct(); v.playbackRate = rate; v.play().catch(() => {});
        const bad = () => { if (es === m && m.mode === 'direct') toStream(m, dCT.get.call(v)); };   // the webview refused it after all
        const noVideo = () => { if (p.v && v.videoWidth === 0) bad(); };
        v.addEventListener('error', bad); v.addEventListener('loadeddata', noVideo);
        m.cleanup.push(() => { v.removeEventListener('error', bad); v.removeEventListener('loadeddata', noVideo); });
      } else { m.mode = 'stream'; wrap(m); m.playing = true; loadStream(m, resumeAt || 0, true); }
    });
  },
  nextAudio() {   // cycle audio tracks (restarts the stream at the same position)
    if (mpx) return mpx.nextAudio();   // native (mpv) engine: switches tracks instantly
    const m = es; if (!m || !m.p || m.p.audios.length < 2) return null;
    const t = m.mode === 'stream' ? (m.seeking ? m.want : m.base + dCT.get.call(m.v)) : dCT.get.call(m.v);
    m.aSel = (m.aSel + 1) % m.p.audios.length; toStream(m, t);
    const a = m.p.audios[m.aSel];
    return (a.title || a.lang || 'Track ' + (m.aSel + 1)) + ' - ' + a.codec.toUpperCase() + (a.ch > 2 ? ' ' + (a.ch - 1) + '.1' : '');
  }
};

/* ---------- media keys / Windows media overlay ---------- */
function mediaSession(title, playing, posMs, durMs, speed, hasPrev, hasNext, thumb) {
  const ms = navigator.mediaSession; if (!ms) return;
  try {
    if (msTitle !== title) { msTitle = title;
      ms.metadata = new MediaMetadata({ title, artist:'Quode Palette Video', artwork:[{ src:furl(thumb), sizes:'480x270', type:'image/jpeg' }] });
      const h = { play:() => window.__media('play'), pause:() => window.__media('pause'), stop:() => window.__media('stop'),
        seekto:d => window.__media('seek', Math.floor((d.seekTime || 0) * 1000)),
        seekbackward:() => window.__seekBy(-10), seekforward:() => window.__seekBy(10) };
      for (const k in h) try { ms.setActionHandler(k, h[k]); } catch (_) {} }
    try { ms.setActionHandler('previoustrack', hasPrev ? () => window.__media('prev') : null); ms.setActionHandler('nexttrack', hasNext ? () => window.__media('next') : null); } catch (_) {}
    ms.playbackState = playing ? 'playing' : 'paused';
    if (durMs > 0) ms.setPositionState({ duration:durMs / 1000, playbackRate:speed || 1, position:Math.min(posMs, durMs) / 1000 });
  } catch (_) {}
}
const setTitle = t => inv('win_title', { title:t }).catch(() => {});

/* ---------- mini player (picture in picture) ---------- */
function pipUI(on) {
  let o = $('#dkPip');
  if (!on) { if (o) o.remove(); return; }
  if (o) return;
  o = document.createElement('div'); o.id = 'dkPip';
  o.innerHTML = '<button data-a="play" title="Play / pause"><svg viewBox="0 0 24 24"><path class="f" d="M7 4.5v15l13-7.5z"/></svg></button>' +
    '<button data-a="back" title="Back to full window"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/></svg></button>';
  o.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'back') exitPip(true); else window.__pipAct && window.__pipAct('toggle'); };
  o.ondblclick = e => { if (!e.target.closest('button')) exitPip(true); };
  document.body.append(o);
}
function exitPip(notify) { if (!pipOn) return; pipOn = false; inv('win_pip', { on:false, w:0, h:0 }).catch(() => {}); pipUI(false); if (notify && window.__pip) window.__pip(false); }

/* ---------- fullscreen ---------- */
const FS_ICON = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
async function toggleFS(force) { if (force !== false && !playerOpen()) return; const on = force != null ? force : !(await inv('win_is_fullscreen')); await inv('win_fullscreen', { on }); }
/* mouse double click on the video = full screen (the shared player used to pause there); touch keeps double tap = pause */
let lastPtr = '';
document.addEventListener('pointerup', e => { lastPtr = e.pointerType; }, true);
window.__dblCenter = () => { if (lastPtr !== 'mouse') return false; toggleFS(); return true; };
const playerOpen = () => { const p = $('#player'); return !!p && !p.hidden; };

/* ---------- the JoErl object app.js expects ---------- */
const noop = () => {};
const mpx = B.mpv && window.__makeMpvEngine ? window.__makeMpvEngine({ inv, listen:(n, f) => T.event.listen(n, f), toast, $, vol:() => vol }) : null;
window.JoErl = {
  desktop:true, version:B.ver || '',
  rel,
  cacheDir:() => B.cache,
  takeOpen:() => { const p = openPath; openPath = ''; return p; },
  takeResume:() => 0, takeQueue:() => '', pos:noop, setQueue:noop, setLoop:noop,
  hasPermission:() => true,
  requestPermission:() => addFolder(),
  scan, thumbs,
  nowPlaying:mediaSession,
  stopNotify:() => { msTitle = ''; try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch (_) {} setTitle('Quode Palette Video'); },
  // subtitles
  subGet:p => inv('sub_get', { path:p }),
  subPut:(p, j) => { inv('sub_put', { path:p, json:j }); },
  subMove:(a, b) => { inv('sub_move', { from:a, to:b }); },
  subSiblings:p => inv('sub_siblings', { path:p }).then(a => JSON.stringify(a)),
  subFlags:() => '{}',
  subProbe:noop,
  subExtra:j => { let p; try { p = JSON.parse(j); } catch (_) { return; }
    inv('sub_extra', { paths:p }).then(a => a.forEach(x => window.__subAdd && window.__subAdd(x, 1))).catch(noop); },
  engine,
  subTracks:p => { if (!FF) return setTimeout(() => window.__subTracks && window.__subTracks(p, []), 0);
    probe(p).then(pr => window.__subTracks && window.__subTracks(p, pr ? pr.subs.filter(s => s.text).map(s => ({ i:s.i, lang:s.lang || s.title || '' })) : [])); },
  subExtract:(p, i) => inv('sub_extract', { path:p, idx:i }).then(txt => window.__subCues && window.__subCues(p, i, window.__parseSubs(txt)))
    .catch(() => window.__subCues && window.__subCues(p, i, [])),
  subSearch:(tok, q, lang, season, episode, year, key) =>
    inv('sub_search', { q, lang, season, episode, year, key }).then(a => window.__subResults(tok, a, '')).catch(e => window.__subResults(tok, [], String(e))),
  subFetch:(tok, path, epTag) =>
    inv('sub_fetch', { path, epTag }).then(b => window.__subFetched(tok, b, '')).catch(e => window.__subFetched(tok, '', String(e))),
  // files
  deleteVideos:j => { const paths = JSON.parse(j).map(id => (byId.get(id) || {}).path).filter(Boolean);
    inv('delete_videos', { paths }).then(ok => window.__fileOp && window.__fileOp(!!ok)).catch(() => window.__fileOp && window.__fileOp(false)); },
  renameVideo:(id, name) => { inv('rename_video', { id, name }).then(ok => window.__fileOp && window.__fileOp(!!ok)).catch(() => window.__fileOp && window.__fileOp(false)); },
  needsAllFiles:() => false, requestAllFiles:noop,
  // hidden files (PIN; Windows Hello is milestone 3)
  hidPinSet:() => inv('pin_set'),
  hidPinSave:p => inv('pin_save', { pin:p }),
  hidPinCheck:p => inv('pin_check', { pin:p }),
  hidBioAvail:() => false, hidBio:() => setTimeout(() => window.__hidBio && window.__hidBio(0)),
  secure:on => { inv('win_secure', { on:!!on }).catch(noop); },
  // volume / brightness (brightness = a soft dim over the video)
  getVolume:() => { const v = vEl(); return v ? v.volume : vol; },
  setVolume:f => { const v = vEl(); f = Math.min(1, Math.max(0, f)); if (v) v.volume = f; if (f > 0) { vol = f; try { localStorage.setItem('joerl.vol', String(f)); } catch (_) {} } },
  getBrightness:() => bri,
  setBrightness:f => { bri = Math.min(1, Math.max(.02, f)); const d = $('#dkDim'); if (d) d.style.opacity = String(Math.min(.85, 1 - bri)); },
  briCommit:noop,
  textZoom:p => { const a = $('#app'); if (a) a.style.zoom = String((p || 100) / 100); },
  // window
  setBars:noop, setOrientation:noop, bg:noop, exitApp:() => { history.pushState({ d:1 }, ''); },   // Back at the top level does not quit a desktop app
  setImmersive:on => { if (!on && pipOn) exitPip(false); },
  setVideoSize:noop, pipRefresh:noop,
  enterPip:() => { const v = vEl(); if (pipOn) return true; pipOn = true;
    const w = 480, h = Math.round(w * ((v && v.videoHeight) || 9) / ((v && v.videoWidth) || 16));
    inv('win_pip', { on:true, w, h }).catch(noop); pipUI(true); window.__pip && window.__pip(true); return true; }
};
if (mpx) Object.assign(window.JoErl, mpx.api);   // app.js sees xpOpen and switches to its native-engine mode

/* ---------- PC input: keyboard, mouse, drag & drop ---------- */
window.__JOERL_OPEN__ = p => { openPath = normP(p); window.__openExt && window.__openExt(); };

function keys() {
  document.addEventListener('keydown', async e => {
    if (e.target.closest && e.target.closest('input,textarea,select')) { if (e.key === 'Escape') { if (e.target.id === 'q') $('#qx').click(); else e.target.blur(); } return; }
    const k = e.key, pl = playerOpen(), mod = e.ctrlKey || e.metaKey;
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();   // Space must not also "press" the focused button
    if (k === 'F5' || (mod && 'rRpPfFgGuU'.includes(k) && k.length === 1) || k === 'F7') { e.preventDefault(); if (mod && /f/i.test(k) && !pl) { const r = $('#srow'); if (!r.classList.contains('on')) $('#bSearch').click(); else $('#q').focus(); } return; }
    if (k === 'F11' || (e.altKey && k === 'Enter') || (pl && /^f$/i.test(k) && !mod)) { e.preventDefault(); toggleFS(); return; }
    if (k === 'Escape') {
      if (await inv('win_is_fullscreen')) { toggleFS(false); return; }
      if (pipOn) { exitPip(true); return; }
      if (!$('#ov').classList.contains('on') && !playerOpen() && !document.querySelector('#list.selm') && !$('#srow').classList.contains('on') && !$('#viewSheet').classList.contains('on')) return;
      history.back(); return;
    }
    if (!pl) {   // library
      if (document.querySelector('#list.selm')) {
        if (k === 'Delete') $('#sDel').click(); else if (mod && /a/i.test(k)) { e.preventDefault(); $('#sAll').click(); }
      } else if (k === '/' ) { e.preventDefault(); const r = $('#srow'); if (!r.classList.contains('on')) $('#bSearch').click(); else $('#q').focus(); }
      return;
    }
    const v = vEl(); if (!v) return;
    const show = () => window.__showUI && window.__showUI();
    switch (k) {
      case ' ': case 'k': case 'K': e.preventDefault(); $('#cPlay').click(); break;
      case 'ArrowLeft': e.preventDefault(); window.__seekBy(e.shiftKey ? -30 : -5); show(); break;
      case 'ArrowRight': e.preventDefault(); window.__seekBy(e.shiftKey ? 30 : 5); show(); break;
      case 'j': case 'J': window.__seekBy(-10); show(); break;
      case 'l': case 'L': window.__seekBy(10); show(); break;
      case 'ArrowUp': case 'ArrowDown': { e.preventDefault(); const f = Math.min(1, Math.max(0, v.volume + (k === 'ArrowUp' ? .05 : -.05)));
        if (v.muted && f > 0) document.querySelector('.qc[data-k="mute"]').click(); window.JoErl.setVolume(f); toast('Volume ' + Math.round(f * 100) + '%'); break; }
      case 'm': case 'M': document.querySelector('.qc[data-k="mute"]').click(); break;
      case 'n': case 'N': $('#cNext').click(); break;
      case 'p': case 'P': $('#cPrev').click(); break;
      case 'c': case 'C': $('#pCC').click(); break;
      case 'a': case 'A': { const l = engine.nextAudio(); toast(l ? 'Audio: ' + l : 'No other audio tracks'); break; }
      case 'i': case 'I': pipOn ? exitPip(true) : $('#cPip').click(); break;
      default: if (/^[0-9]$/.test(k) && v.duration) { v.currentTime = v.duration * (+k / 10); show(); }
    }
  });
  // browser leftovers: no zoom, no reload, no page context menu
  addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive:false });
  document.addEventListener('contextmenu', e => e.preventDefault());
}

function mouse() {
  const L = $('#list');
  // right-click: video -> its menu; folder -> start selecting it. Ctrl+click = select (like long-press on the phone)
  const longPress = (it, e) => { const o = { bubbles:true, clientX:e.clientX, clientY:e.clientY, pointerId:1, pointerType:'mouse', button:0 };
    it.dispatchEvent(new PointerEvent('pointerdown', o));
    setTimeout(() => { it.dispatchEvent(new PointerEvent('pointerup', o)); it.dispatchEvent(new MouseEvent('click', { bubbles:true })); }, 480); };
  L.addEventListener('contextmenu', e => { const it = e.target.closest('.it'); if (!it || it.dataset.pl) return;
    if (L.classList.contains('selm')) { it.click(); return; }
    if (it.dataset.k === 'v') { const d = it.querySelector('.dots'); if (d) d.click(); } else longPress(it, e); }, true);
  L.addEventListener('click', e => { const it = e.target.closest('.it'); if (!it || !(e.ctrlKey || e.metaKey) || it.dataset.pl || L.classList.contains('selm')) return;
    e.stopPropagation(); e.preventDefault(); longPress(it, e); }, true);

  // player: moving the mouse brings the controls back, the wheel changes the volume, the cursor hides with the controls
  const P = $('#player'); let mx = 0, my = 0, lastClick = 0;
  P.addEventListener('pointerdown', () => { lastClick = Date.now(); }, true);
  P.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !window.__showUI) return;
    const d = Math.hypot(e.clientX - mx, e.clientY - my); mx = e.clientX; my = e.clientY;
    if (d > 3 && Date.now() - lastClick > 700 && !pipOn && !(window.__uiShown && window.__uiShown())) window.__showUI(); });
  P.addEventListener('wheel', e => { if (!e.target.closest('#gest')) return; e.preventDefault();
    const v = vEl(); if (!v) return; const f = Math.min(1, Math.max(0, v.volume + (e.deltaY < 0 ? .05 : -.05)));
    if (v.muted && f > 0) document.querySelector('.qc[data-k="mute"]').click(); window.JoErl.setVolume(f); toast('Volume ' + Math.round(f * 100) + '%'); }, { passive:false });

  // hover captions (the phone shows these on long-press)
  const BYID = { up:'Back', bPl:'Playlists', bSearch:'Search (Ctrl+F)', bView:'View options', qx:'Clear search', fab:'Play', sAll:'Select all (Ctrl+A)', sPl:'Add to playlist',
    sPlay:'Play selected', sHide:'Hide', sUnh:'Unhide', sDel:'Delete (Del)', sInfo:'Info', pBack:'Back (Esc)', pList:'Now playing', pCC:'Subtitles (C)', qmore:'More controls',
    cPrev:'Previous (P)', c10b:'Back 10 seconds (J)', cPlay:'Play / pause (Space)', c10f:'Forward 10 seconds (L)', cNext:'Next (N)', cAsp:'Aspect ratio', cPip:'Mini player (I)', cFs:'Fullscreen (F)', cAud:'Audio track (A)', cLock:'Lock controls', lk:'Unlock controls' };
  const QL = { speed:'Playback speed', shuffle:'Shuffle', loop:'Loop', bg:'Keep playing when minimised', sleep:'Sleep timer', mute:'Mute (M)' };
  window.__tipLabel = b => b.classList.contains('qc') ? QL[b.dataset.k] : BYID[b.id];   // extras.js shows these as instant custom tooltips (no native `title`)
}

function dropZone() {
  const z = document.createElement('div'); z.id = 'dkDrop'; z.innerHTML = '<div>Drop a video to play it</div>'; document.body.append(z);
  const L = T.event && T.event.listen; if (!L) return;
  L('tauri://drag-enter', () => z.classList.add('on'));
  L('tauri://drag-leave', () => z.classList.remove('on'));
  L('tauri://drag-drop', e => { z.classList.remove('on');
    const p = ((e.payload && e.payload.paths) || []).map(normP).find(x => VEXT.test(x)); if (p) window.__JOERL_OPEN__(p); else toast('That is not a video file'); });
}

function ready() {
  document.documentElement.classList.add('desk');
  const P = $('#player');
  const dim = document.createElement('div'); dim.id = 'dkDim'; const sub = $('#sub'); sub ? P.insertBefore(dim, sub) : P.append(dim);
  const v = vEl(); if (v) v.volume = vol;
  // fullscreen button next to the mini-player button
  const pip = $('#cPip'); if (pip) { const b = document.createElement('button'); b.className = 'ib'; b.id = 'cFs'; b.innerHTML = FS_ICON; b.onclick = () => toggleFS(); pip.before(b); }
  const aud = document.createElement('button'); aud.className = 'ib'; aud.id = 'cAud'; aud.hidden = true;
  aud.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
  aud.onclick = () => { const l = engine.nextAudio(); toast(l ? 'Audio: ' + l : 'No other audio tracks'); }; const fsb = $('#cFs'); fsb ? fsb.before(aud) : 0;
  const rs = $('#rSize'); if (rs) rs.max = 80; const rb = $('#rBot'); if (rb) rb.max = 500;
  sheetBlock(); keys(); mouse(); dropZone(); engineNudge();
  // pick up changes made outside the app when the window regains focus
  addEventListener('focus', () => { if (Date.now() - lastScan > 8000) scan(); });
  // fullscreen belongs to the player only: leaving the player leaves fullscreen
  new MutationObserver(() => { if (!playerOpen()) inv('win_is_fullscreen').then(f => { if (f) inv('win_fullscreen', { on:false }); }).catch(() => {}); })
    .observe($('#player'), { attributes:true, attributeFilter:['hidden','class','style'] });
  // keep the window title in step with what is playing
  new MutationObserver(() => { const t = $('#pTitle'); setTitle(playerOpen() && t && t.textContent ? t.textContent + ' - Quode Palette Video' : 'Quode Palette Video'); })
    .observe($('#pTitle'), { childList:true, characterData:true, subtree:true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
