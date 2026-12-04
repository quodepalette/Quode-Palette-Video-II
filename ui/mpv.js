/* Quode Palette Video for Windows: embedded mpv engine (UI side).
 *
 * app.js already knows a "native video engine" (the Android ExoPlayer one): it calls JoErl.xpOpen / xpPlay / xpSeek ...
 * and receives the player state through window.__xp({ t, d, b, w, h, st, pl, pw, sq }). This file implements that
 * same contract on top of mpv (see src-tauri/src/mpv.rs), so app.js needs no changes beyond exporting its player.
 *
 *   st: 1 = loading, 2 = buffering, 3 = ready, 4 = ended      pl: actually playing      pw: wants to play
 *   t / d / b: position, duration, buffered-to (ms)           sq: number of the last seek that has finished
 *
 * Loaded before desktop.js. Used only when the app found mpv.exe (boot data `mpv: true`).
 */
window.__makeMpvEngine = function (D) {
  'use strict';
  const { inv, listen, toast, $, vol } = D;                 // vol(): the saved volume, 0..1
  const noop = () => {};
  const cmd = (...a) => inv('mpv_cmd', { args: a }).catch(noop);
  const fresh = () => ({ t: 0, d: 0, b: 0, w: 0, h: 0, pause: false, pcache: false, eof: false, loaded: false, err: false, ack: 0, want: 0, tracks: [], sid: -1, path: '' });
  let S = fresh(), open = false, timer = 0, seekTm = 0;

  const audios = () => S.tracks.filter(t => t && t.type === 'audio');
  function audioUI() { const b = $('#cAud'); if (b) b.hidden = audios().length < 2; }

  /* ---- embedded subtitles: every track mpv finds (text, ASS, and picture formats like PGS / VobSub) ---- */
  const KIND = { hdmv_pgs_subtitle: 'PGS', dvd_subtitle: 'VobSub', dvb_subtitle: 'DVB', dvb_teletext: 'Teletext', xsub: 'XSUB' };
  const subTracks = () => S.tracks.filter(t => t && t.type === 'sub' && !t.external).map(t => {
    const name = [t.lang, t.title && t.title !== t.lang && String(t.title).length < 24 ? t.title : ''].filter(Boolean).join(' · ') || 'Track ' + t.id;
    return { i: t.id - 1, lang: name + (KIND[t.codec] ? ' (' + KIND[t.codec] + ')' : '') };   // i = 0-based position, the same numbering the ffprobe list used
  });
  function emitSubs() { if (open && S.loaded && S.tracks.length && window.__subTracks && S.path) window.__subTracks(S.path, subTracks()); }   // only once mpv has actually reported its tracks
  function applySid() { if (S.loaded && S.sid !== undefined) cmd('set_property', 'sid', S.sid >= 0 ? S.sid + 1 : 'no'); }

  /* the app's subtitle size / colour / background / position settings, translated for mpv (its sizes are in 720p-scaled pixels) */
  let sty = null, sent = {};
  const FONTS = { Montserrat: 'Montserrat', Sans: 'Segoe UI', Serif: 'Georgia', Mono: 'Consolas' };
  const hex = c => { c = String(c || '').trim(); let r = /^#([0-9a-f]{3})$/i.exec(c); if (r) return '#' + r[1].split('').map(x => x + x).join(''); if (/^#[0-9a-f]{6}$/i.test(c)) return c; r = /^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(c); return r ? '#' + [1, 2, 3].map(i => (+r[i]).toString(16).padStart(2, '0')).join('') : null; };
  function applyStyle(force) {
    if (!sty) return;
    const H = window.innerHeight || 720, k = 720 / H, p = {
      'sub-font-size': Math.max(12, Math.round(sty.size * k)),
      'sub-margin-y': Math.max(0, Math.round(sty.bottom * k)),
      'sub-back-color': sty.bg === 'none' ? '#00000000' : sty.bg === 'dim' ? '#A8000000' : '#FF000000',
      'sub-border-style': sty.bg === 'none' ? 'outline-and-shadow' : 'background-box',
      'sub-font': FONTS[sty.font] || 'sans-serif'
    };
    const col = hex(sty.color); if (col) p['sub-color'] = col;
    for (const n in p) if (force || sent[n] !== p[n]) { sent[n] = p[n]; cmd('set_property', n, p[n]); }
  }

  function push() {
    if (!open || !window.__xp) return;
    const st = !S.loaded ? 1 : S.eof ? 4 : S.pcache ? 2 : 3;
    const o = { t: Math.round(S.t * 1000), d: Math.round(S.d * 1000), b: Math.round(S.b * 1000), w: S.w, h: S.h, st, pl: st === 3 && !S.pause, pw: !S.pause, sq: S.ack };
    if (S.err) { o.err = 1; S.err = false; }
    window.__xp(o);
  }

  function onEvent(m) {
    if (!m || !open) return;
    switch (m.event) {
      case 'property-change': {
        const d = m.data;
        switch (m.name) {
          case 'time-pos': if (typeof d === 'number') S.t = d; return;           // the 250 ms timer reports it
          case 'demuxer-cache-time': if (typeof d === 'number') S.b = d; return;
          case 'duration': S.d = +d || 0; break;
          case 'pause': S.pause = !!d; break;
          case 'eof-reached': S.eof = !!d && S.loaded; break;
          case 'paused-for-cache': S.pcache = !!d; break;
          case 'video-params': if (d && typeof d === 'object') { S.w = d.dw || d.w || 0; S.h = d.dh || d.h || 0; } break;
          case 'track-list': S.tracks = Array.isArray(d) ? d : []; audioUI(); emitSubs(); return;
          default: return;
        }
        push(); return;
      }
      case 'file-loaded': S.loaded = true; applySid(); applyStyle(true); emitSubs(); push(); return;
      case 'playback-restart': S.ack = S.want; push(); return;             // a seek (or the first start) is done
      case 'end-file': if (m.reason === 'error') { S.err = true; push(); } return;
      case 'qpv-exit': S.err = true; push(); open = false; clearInterval(timer); return;   // mpv itself died
    }
  }

  const label = (t, i) => (t.title || t.lang || 'Track ' + (i + 1)) + (t.codec ? ' - ' + String(t.codec).toUpperCase() : '') + (t['demux-channels'] ? ' ' + String(t['demux-channels']).replace(/\(.*\)/, '') : '');

  const api = {
    xpOpen(path, rate, loop, muted) {
      S = fresh(); S.path = path; open = true; clearInterval(timer); timer = setInterval(push, 250); audioUI();
      inv('mpv_open', { path, rate: +rate || 1, looping: !!loop, muted: !!muted, vol: vol() })
        .catch(e => { toast(String(e)); S.err = true; push(); });
    },
    xpPlay: on => cmd('set_property', 'pause', !on),
    xpSeek(ms, seq) {
      S.want = seq; S.t = ms / 1000; S.eof = false;
      cmd('seek', ms / 1000, 'absolute+exact');
      clearTimeout(seekTm); seekTm = setTimeout(() => { if (S.ack < S.want) { S.ack = S.want; push(); } }, 2500);   // never stay "seeking" forever
    },
    xpRate: r => cmd('set_property', 'speed', r > 0 ? r : 1),
    xpMute: m => cmd('set_property', 'mute', !!m),
    xpVol: f => cmd('set_property', 'volume', Math.round(Math.min(1, Math.max(0, f)) * 100)),
    xpLoop: b => cmd('set_property', 'loop-file', b ? 'inf' : 'no'),
    xpStop() { open = false; clearInterval(timer); clearTimeout(seekTm); S = fresh(); audioUI(); inv('mpv_stop').catch(noop); },
    xpFit(m) {   // 0 = fit, 1 = stretch, 2 = fill (crop)
      cmd('set_property', 'keepaspect', m !== 1);
      cmd('set_property', 'panscan', m === 2 ? 1 : 0);
    },
    xpStep(dir) { cmd(dir < 0 ? 'frame-back-step' : 'frame-step'); setTimeout(push, 90); },   // one frame; mpv pauses
    xpScale: f => cmd('set_property', 'video-zoom', Math.log2(f > 0 ? f : 1)),
    subTracks: () => emitSubs(),                                   // app.js asks for the embedded list; also sent when mpv reports it
    subSel(idx) { S.sid = idx; applySid(); },                      // idx = 0-based embedded track, -1 = none
    subStyle(o) { sty = o; applyStyle(false); }
  };

  /* the "A" key / audio button: next audio track; returns its name, or null when there is only one */
  function nextAudio() {
    const a = audios(); if (a.length < 2) return null;
    const i = (Math.max(0, a.findIndex(t => t.selected)) + 1) % a.length;
    cmd('set_property', 'aid', a[i].id);
    a.forEach((t, k) => { t.selected = k === i; });
    return label(a[i], i);
  }

  listen('mpv', e => onEvent(e && e.payload));
  return { api, nextAudio, onEvent, push };
};
