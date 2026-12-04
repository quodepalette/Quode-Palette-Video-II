(() => {
'use strict';
const T = window.__TAURI__, J = window.JoErl || null;
const inv = (c, a) => T.core.invoke(c, a);
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const furl = p => T.core.convertFileSrc(p, 'asset');

/* ---------- icons ---------- */
const P = {
  back:'<path d="M15 5l-7 7 7 7"/>', close:'<path d="M6 6l12 12M18 6L6 18"/>', chev:'<path d="M9 5l7 7-7 7"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  view:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  list:'<path d="M4 6h12M4 12h12M4 18h7"/><path class="f" d="M16 14v6l5-3z"/>',
  cc:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10a2 2 0 100 4M16.5 10a2 2 0 100 4"/>',
  speed:'<path d="M4.9 19a9 9 0 1114.2 0"/><path d="M12 14l4-4"/>',
  land:'<rect x="2.5" y="10.5" width="13" height="8" rx="2"/><path d="M10 6.2a8 8 0 0 1 10 3"/><path d="M20.6 5.4l-.2 4.4-4.2-1"/>', port:'<g transform="rotate(90 12 12)"><rect x="2.5" y="10.5" width="13" height="8" rx="2"/><path d="M10 6.2a8 8 0 0 1 10 3"/><path d="M20.6 5.4l-.2 4.4-4.2-1"/></g>',
  shuffle:'<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  loop:'<path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3"/>',
  loop1:'<path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3M11 10l1.5-1v6"/>',
  phones:'<path d="M4 15v-3a8 8 0 0116 0v3"/><path d="M4 15a2 2 0 002 2h1v-5H6a2 2 0 00-2 2zM20 15a2 2 0 01-2 2h-1v-5h1a2 2 0 012 2z"/>',
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  vol:'<path d="M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>',
  mute:'<path d="M11 5L6 9H3v6h3l5 4zM17 9l5 6M22 9l-5 6"/>',
  play:'<path class="f" d="M7 4.5v15l13-7.5z"/>', pause:'<path class="f" d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  next:'<path class="f" d="M6 5l9 7-9 7zM17 5h2v14h-2z"/>', prev:'<path class="f" d="M18 5l-9 7 9 7zM5 5h2v14H5z"/>',
  back10:'<path d="M11 7l-5 5 5 5M18 7l-5 5 5 5"/>', fwd10:'<path d="M6 7l5 5-5 5M13 7l5 5-5 5"/>',
  folder:'<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  film:'<rect x="3" y="4" width="18" height="16" rx="3"/><path class="f" d="M10 9v6l5-3z"/>',
  grid:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  rows:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  drag:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  file:'<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5"/>',
  lock0:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  lock1:'<rect class="f" x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  pip:'<rect x="3" y="5" width="18" height="14" rx="2"/><rect class="f" x="12" y="12" width="7" height="5" rx="1"/>',
  aspect:'<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  dots:'<circle class="f" cx="12" cy="5" r="1.8"/><circle class="f" cx="12" cy="12" r="1.8"/><circle class="f" cx="12" cy="19" r="1.8"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  pls:'<path d="M4 6h12M4 11h12M4 16h6M15 14.5v6l5-3z"/>', plist:'<path d="M4 6h12M4 12h8M4 18h8M17 13v7M13.5 16.5h7"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  checkall:'<path d="M2.5 12.5L7 17l7-9M10 16.5l1 1L21.5 7"/>',
  eye:'<path d="M2.5 12C3.5 9.2 7 5 12 5s8.5 4.2 9.5 7c-1 2.8-4.5 7-9.5 7S3.5 14.8 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18M10.6 5.1A9.6 9.6 0 0112 5c5 0 8.5 4.2 9.5 7a11.6 11.6 0 01-2.7 4M6.1 6.5C4.2 8 3 10.2 2.5 12c1 2.8 4.5 7 9.5 7 1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 004.2 4.2"/>'
};
const ic = n => `<svg viewBox="0 0 24 24">${P[n]}</svg>`;
document.querySelectorAll('[data-i]').forEach(e => e.innerHTML = ic(e.dataset.i));

/* ---------- settings ---------- */
let cfg = { mode:'all', layout:'grid', sort:'name', desc:false, qo:['speed','orient','shuffle','loop','bg','sleep','mute'],
  bg:true, speed:1, aspect:'fit', font:'default', subLang:'en', shuffle:false, loop:'off', muted:false, sub:{ size:(J && J.desktop ? 28 : 20), color:'#ffffff', bg:'none', bottom:56, font:'Montserrat' } };
let plPrev = null;   // set while the Playlists page is open (what to return to)
let hidPrev = null, hidIdx = 0;   // set while the Hidden files page is open (what to return to / its back-stack slot)
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => inv('kv_set', { key:'cfg', value:JSON.stringify(plPrev || hidPrev ? { ...cfg, mode:(plPrev || hidPrev).mode } : cfg) }), 250); };

/* ---------- helpers ---------- */
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); const h = s/3600|0, m = (s%3600)/60|0, x = String(s%60).padStart(2,'0');
  return h ? `${h}:${String(m).padStart(2,'0')}:${x}` : `${m}:${x}`; };
const fsz = b => b >= 1e9 ? (b/1e9).toFixed(2)+' GB' : (b/1e6).toFixed(b >= 1e8 ? 0 : 1)+' MB';
const res = (w, h) => { const e = Math.max(Math.min(w || 0, h || 0), Math.max(w || 0, h || 0) * 9 / 16); return !e ? '' : e >= 2000 ? '4K' : e >= 1300 ? '1440p' : e >= 1000 ? '1080p' : e >= 650 ? '720p' : e >= 420 ? '480p' : e >= 300 ? '360p' : e >= 200 ? '240p' : '144p'; };
const vib = () => { try { navigator.vibrate && navigator.vibrate(8); } catch(_){} };
let cacheDir = J ? J.cacheDir() : '';
const turl = id => furl(`${cacheDir}/thumbs/${id}.jpg`);
function toast(t) { let e = $('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; document.body.append(e); }
  e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1200); }

/* ---------- back-stack (hardware back / gestures) ---------- */
const stk = [];
const pushView = close => { stk.push(close); history.pushState({ d:stk.length + 1 }, ''); };
history.replaceState({ d:0 }, ''); history.pushState({ d:1 }, '');
addEventListener('popstate', e => {
  const d = (e.state && e.state.d) || 0;
  if (d >= 1) { while (stk.length > d - 1) stk.pop()(); return; }
  if (navUp() || closeSearch()) history.pushState({ d:1 }, ''); else if (J) J.exitApp(); 
});

/* ---------- overlays (menus / dialogs) share one back-stack entry ---------- */
let ovOpen = false, ovCb = null;
function showOv(h) { const o = $('#ov'); o.innerHTML = h;
  if (!ovOpen) { ovOpen = true; pushView(() => { ovOpen = false; o.classList.remove('on'); const c = ovCb; ovCb = null; c && setTimeout(c, 0); }); }
  requestAnimationFrame(() => o.classList.add('on')); dragSheet(); }
function dragSheet() { const sh = $('#ov .shx'), g = sh && sh.querySelector('.grab'); if (!g) return; const o = $('#ov'); let y0 = 0, dy = 0, t0 = 0, on = false;
  g.addEventListener('pointerdown', e => { on = true; y0 = e.clientY; dy = 0; t0 = Date.now(); g.setPointerCapture(e.pointerId); sh.style.animation = 'none'; sh.style.transition = 'none'; });
  g.addEventListener('pointermove', e => { if (!on) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; o.style.opacity = Math.max(.15, 1 - dy / sh.offsetHeight); });
  const end = () => { if (!on) return; on = false; sh.style.transition = 'transform .2s'; o.style.opacity = '';
    if (dy > 80 || dy / Math.max(1, Date.now() - t0) > .6) { sh.style.transform = 'translateY(110%)'; hideOv(); } else sh.style.transform = ''; };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); }
function hideOv(cb) { ovCb = cb || null; if (ovOpen) history.back(); else if (cb) cb(); }
function menu(t, items) {
  showOv(`<div class="ovc shx"><div class="grab"></div><h4>${esc(t)}</h4>${items.map((m, i) => `<button class="mi${m[3] ? ' dn' : ''}" data-n="${i}">${ic(m[0])}<span>${m[1]}</span></button>`).join('')}</div>`);
  $('#ov').onclick = e => { if (e.target.id === 'ov') return hideOv(); const b = e.target.closest('.mi'); if (b) hideOv(items[+b.dataset.n][2]); };
}
function dlg(t, body, btns) {
  showOv(`<div class="ovc dlg"><b>${esc(t)}</b><div>${body}</div><div class="dbtn">${btns.map((b, i) => `<button data-n="${i}" class="${b[2] || ''}">${b[0]}</button>`).join('')}</div></div>`);
  $('#ov').onclick = e => { if (e.target.id === 'ov') return hideOv(); const b = e.target.closest('.dbtn button'); if (b) hideOv(btns[+b.dataset.n][1]); };
  const i = $('#ov input'); if (i) setTimeout(() => { i.focus(); i.select(); }, 250);
}

/* ---------- library model: full scan list, playlists, selection ---------- */
let lib = new Map(), hlib = new Map(), scanAll = [], hid = { f:[], v:[] }, pls = [], selm = false, sel = new Set(), lpFired = false, pendingRename = null;
const savePl = () => inv('kv_set', { key:'pl', value:JSON.stringify(pls) });
const saveHid = () => inv('kv_set', { key:'hid', value:JSON.stringify(hid) });
const dir = p => p.slice(0, p.lastIndexOf('/'));
const rel = d => { if (J && J.rel) return J.rel(d); const a = d.split('/').filter(Boolean); const k = a[0] === 'storage' ? (a[1] === 'emulated' ? 3 : 2) : a[0] === 'sdcard' ? 1 : 0; return a.slice(k).join('/'); };
const byName = (a, b) => a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
const sizeStr = b => `${fsz(b)} (${Number(b).toLocaleString('en-US')} bytes)`;
const inFolder = (d, f) => cfg.mode === 'all' ? d === f : (rel(d) === f || rel(d).startsWith(f + '/'));
const folderVids = f => [...lib.values()].filter(x => inFolder(dir(x.path), f)).sort(byName);
const asItem = x => ({ ...x, ratio:0 });
const sflag = new Map(), aflag = new Set(); let libId = new Map();   // sflag: "path|size" -> 1 when the file has an embedded subtitle track; aflag: paths with added/downloaded/sibling subtitles
const extOf = p => { const m = /\.([A-Za-z0-9]{1,5})$/.exec(p || ''); return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : ''; };
const bdg = (w, h, p, sz, nw) => { const r = res(w, h), c = sflag.get(p + '|' + sz) === 1 || aflag.has(p), ex = extOf(p);
  return r || c || ex || nw ? `<div class="bd">${nw ? '<span class="nw">NEW</span>' : ''}${ex ? `<span class="rz ex">${ex}</span>` : ''}${r ? `<span class="rz">${r}</span>` : ''}${c ? '<span class="rz sb">SRT</span>' : ''}</div>` : ''; };
function paintSb(path) {   // add the SRT badge to a thumbnail that is already on screen
  document.querySelectorAll('#list .it').forEach(it => { if (it.dataset.key !== 'v:' + path) return; const th = it.querySelector('.th'); if (!th || th.querySelector('.sb')) return;
    let bd = th.querySelector('.bd'); if (!bd) { bd = document.createElement('div'); bd.className = 'bd'; th.append(bd); } bd.insertAdjacentHTML('beforeend', '<span class="rz sb">SRT</span>'); }); }
window.__subFlag = (path, size, f) => { sflag.set(path + '|' + size, f); if (f === 1) paintSb(path); };
window.__subAdd = (path, f) => { if (f === 1) { aflag.add(path); paintSb(path); } else aflag.delete(path); };

/* ---------- library ---------- */
let nav = { folder:null, path:'', pl:null }, search = '', seq = 0, data = { folders:[], files:[] };
const folderTitle = () => cfg.mode === 'all' && nav.folder ? nav.folder.split('/').pop() :
  cfg.mode === 'tree' && nav.path ? nav.path.split('/').pop() :
  cfg.mode === 'pl' ? (nav.pl ? (pls.find(p => p.id === nav.pl) || {}).name || 'Playlist' : 'Playlists') :
  cfg.mode === 'hid' ? (nav.hf ? nav.hf.split('/').pop() || 'Hidden folder' : 'Hidden files') : 'Quode Palette Video';
const canUp = () => cfg.mode === 'all' ? !!nav.folder : cfg.mode === 'tree' ? !!nav.path : cfg.mode === 'pl' || cfg.mode === 'hid';
function navUp() {
  if (cfg.mode === 'all' && nav.folder) nav.folder = null;
  else if (cfg.mode === 'tree' && nav.path) nav.path = nav.path.split('/').slice(0, -1).join('/');
  else if (cfg.mode === 'pl' && nav.pl) nav.pl = null;
  else return false;
  render(true); return true;
}
function closeSearch() { if (!$('#srow').classList.contains('on') && !search) return false;
  $('#srow').classList.remove('on'); $('#q').value = ''; $('#q').blur(); search = ''; render(true); return true; }
function plData() {
  const p = pls.find(x => x.id === nav.pl);
  if (nav.pl && !p) nav.pl = null;
  if (p) return { files:sortV(p.paths.map(x => lib.get(x)).filter(Boolean)).map(asItem), folders:[] };
  return { files:[], folders:pls.map(q => { const vs = q.paths.map(x => lib.get(x)).filter(Boolean);
    return { path:q.id, name:q.name, count:vs.length, size:vs.reduce((a, x) => a + x.size, 0), dur:0, date:0, thumb:vs.length ? vs[0].id : 0, ratio:0, pl:1 }; }) };
}
const sortV = a => { const k = { date:x => x.date, length:x => x.dur, size:x => x.size }[cfg.sort]; a = a.slice().sort(k ? (x, y) => k(x) - k(y) : byName); return cfg.desc ? a.reverse() : a; };
function hidData(needle) {   // what the Hidden files page shows: hidden folders + individually hidden videos
  const hv = [...hlib.values()], inHid = x => hid.f.some(d => x.path.startsWith(d + '/'));
  if (needle) { const t = needle.toLowerCase().split(/\s+/).filter(Boolean); return { files:sortV(hv.filter(x => t.every(w => x.name.toLowerCase().includes(w)))).map(asItem), folders:[] }; }
  if (nav.hf) return { files:sortV(hv.filter(x => x.path.startsWith(nav.hf + '/'))).map(asItem), folders:[] };
  const folders = hid.f.map(d => { const vs = hv.filter(x => x.path.startsWith(d + '/')), b = vs.slice().sort((a, c) => c.date - a.date)[0];
    return { path:d, name:d.split('/').pop() || 'Internal storage', count:vs.length, size:vs.reduce((a, x) => a + x.size, 0), dur:0, date:b ? b.date : 0, thumb:b ? b.id : 0, ratio:0 }; });
  return { folders:folders.sort(byName), files:sortV(hv.filter(x => !inHid(x))).map(asItem) };
}
let topNext = false;   // navigation asked for a fresh list: the next redraw starts at the top, whatever refreshes land first
async function render(anim) {
  if (anim) topNext = true;
  if (cfg.mode === 'hid') { seq++; data = hidData(search.trim()); draw(anim); return; }
  if (cfg.mode === 'pl' && !search) { seq++; data = plData(); draw(anim); return; }
  const my = ++seq;
  const r = await inv('query', { q:{ mode:cfg.mode, folder:nav.folder, path:nav.path, search, sort:cfg.sort, desc:cfg.desc } });
  if (my !== seq) return;
  if (!search && !(r.folders || []).length && !(r.files || []).length && canUp() && cfg.mode !== 'pl') { navUp(); return; }   // folder emptied: step out
  data = r; draw(anim);
}
const wrap = (cls, h) => `<div class="${cls}">${h}</div>`;
const thumb = (id, dur, ratio, w, h, p, sz, nw) => `<div class="th" data-t="${id}"><div class="ph">${ic('film')}</div><img data-id="${id}" src="${turl(id)}" alt="">` +
  (dur ? `<span class="len">${fmt(dur/1000)}</span>` : '') +
  bdg(w, h, p, sz, nw) +
  (ratio > .005 ? `<div class="pg"><i style="width:${Math.min(100, ratio*100)}%"></i></div>` : '') + '</div>';
function draw(anim) {
  const L = $('#list'), top = topNext ? 0 : L.scrollTop, g = cfg.layout === 'grid', cls = g ? 'grid' : 'rows'; topNext = false;
  L.classList.toggle('na', !anim);
  let i = 0, h = '';
  const fo = data.folders || [], fi = data.files || [];
  const hs = new Set(cfg.hist || []), lpath = (cfg.hist || []).find(p => fi.some(x => x.path === p));
  const isNew = v => !(v.ratio > .005) && !hs.has(v.path) && Date.now() / 1000 - ((lib.get(v.path) || {}).added || v.date) < 604800;
    const CK = `<span class="ck">${ic('check')}</span>`, DT = `<span class="dots">${ic('dots')}</span>`;
  if (fo.length) {
    if (fi.length) h += '<div class="sec">Folders</div>';
    h += wrap(cls, fo.map((f, n) => `<button class="it fold" data-k="f" data-n="${n}" data-key="f:${esc(f.path)}" ${f.pl ? 'data-pl="1"' : ''} style="--i:${Math.min(i++, 14)}">
      <div class="th" data-t="${f.thumb}"><div class="ph">${ic('film')}</div><img data-id="${f.thumb}" src="${turl(f.thumb)}" alt="">
      ${f.pl ? DT : CK + `<span class="cnt">${f.count}</span>`}<div class="fi">${ic(f.pl ? 'list' : 'folder')}</div>${f.ratio > .005 ? `<div class="pg"><i style="width:${f.ratio*100}%"></i></div>` : ''}</div>
      <div class="info"><div class="nm">${esc(f.name || 'Internal storage')}</div><div class="mt">${f.count} video${f.count === 1 ? '' : 's'} • ${fsz(f.size)}</div></div></button>`).join(''));
  }
  if (fi.length) {
    if (fo.length) h += '<div class="sec">Videos</div>';
    h += wrap(cls, fi.map((v, n) => `<button class="it${v.path === lpath ? ' lp' : ''}" data-k="v" data-n="${n}" data-key="v:${esc(v.path)}" style="--i:${Math.min(i++, 14)}">${thumb(v.id, v.dur, v.ratio, v.w, v.h, v.path, v.size, isNew(v)).replace(/<\/div>$/, CK + DT + '</div>')}
      <div class="info"><div class="nm">${esc(v.name)}</div><div class="mt">${[res(v.w, v.h), fsz(v.size)].filter(Boolean).join(' • ')}</div></div></button>`).join(''));
  }
  if (!fo.length && !fi.length) h = `<div class="empty">${ic('film')}<div>${search ? 'No videos match your search' : cfg.mode === 'hid' ? 'Nothing hidden here.<br>Long-press videos or folders, then tap Hide.' : cfg.mode === 'pl' ? (nav.pl ? 'This playlist is empty' : 'No playlists yet.<br>Long-press videos, then tap Playlist.') : 'No videos found yet'}</div></div>`;
  L.innerHTML = h; L.scrollTop = top; observe();
  L.querySelectorAll('.it').forEach(e => e.classList.toggle('sel', sel.has(e.dataset.key)));
  if (selm) updSel(); else { $('#title').textContent = folderTitle(); $('#up').hidden = !canUp(); }
  updFab(); updPlaying();
}
/* real-time "now playing" badge on the video thumbnail and on the folder it lives in */
function updPlaying() {
  document.querySelectorAll('#list .pb').forEach(e => e.remove());
  document.querySelectorAll('#list .it.np').forEach(e => e.classList.remove('np'));
  const p = (cfg.hist || [])[0] || null; if (!p) return;   // stays after pause/close: marks the last played video / folder
  const PB = `<span class="pb">${ic('play')}</span>`;
  document.querySelectorAll('#list .it').forEach(it => {
    const k = it.dataset.key || '', id = k.slice(2);
    const hit = k[0] === 'v' ? id === p : (k[0] === 'f' && !it.dataset.pl && (cfg.mode === 'all' ? dir(p) === id : (p === id || p.startsWith(id.replace(/\/$/, '') + '/'))));
    if (hit) { it.classList.add('np'); const th = it.querySelector('.th'); if (th) th.insertAdjacentHTML('beforeend', PB); }
  });
}
/* lazy thumbnails */
const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { want.add(+e.target.dataset.t); io.unobserve(e.target); } if (want.size) setTimeout(flushThumbs, 60); }, { root:$('#list'), rootMargin:'300px' });
const want = new Set();
function flushThumbs() { if (J && want.size) { const ids = [...want]; J.thumbs(JSON.stringify(ids)); want.clear();
  const q = ids.map(i => libId.get(i)).filter(x => x && !sflag.has(x.path + '|' + x.size)).map(x => ({ p:x.path, s:x.size })); if (q.length) J.subProbe(JSON.stringify(q));
  try { const pa = ids.map(i => libId.get(i)).filter(Boolean).map(x => x.path); if (pa.length) J.subExtra(JSON.stringify(pa)); } catch (_) {} } }
const observe = () => $('#list').querySelectorAll('.th').forEach(t => io.observe(t));
document.addEventListener('load', e => e.target.tagName === 'IMG' && e.target.classList.add('ok'), true);
document.addEventListener('error', e => e.target.tagName === 'IMG' && e.target.classList.remove('ok'), true);
window.__thumb = id => document.querySelectorAll(`img[data-id="${id}"]`).forEach(im => im.src = turl(id) + '?t=' + Date.now());

$('#list').addEventListener('click', e => {
  const it = e.target.closest('.it'); if (!it) return;
  if (lpFired) { lpFired = false; return; }
  vib();
  const n = +it.dataset.n, isF = it.dataset.k === 'f';
  if (selm) { if (!it.dataset.pl) toggleSel(it); return; }
  if (e.target.closest('.dots')) { isF ? plMenu(data.folders[n]) : vidMenu(data.files[n]); return; }
  if (isF) {
    const f = data.folders[n];
    if (cfg.mode === 'pl') nav.pl = f.path; else if (cfg.mode === 'hid') nav.hf = f.path; else if (cfg.mode === 'all') nav.folder = f.path; else nav.path = f.path;
    render(true); return;
  }
  openPlayer(data.files, n);
});
$('#list').addEventListener('contextmenu', e => e.preventDefault());
/* long-press = select */
(() => { const L = $('#list'); let tm = 0, p0 = null;
  L.addEventListener('pointerdown', e => { const it = e.target.closest('.it'); if (!it || it.dataset.pl || e.target.closest('.dots')) return;
    lpFired = false; p0 = { x:e.clientX, y:e.clientY }; clearTimeout(tm);
    tm = setTimeout(() => { lpFired = true; vib(); if (!selm) enterSel(); toggleSel(it, true); }, 450); });
  L.addEventListener('pointermove', e => { if (tm && p0 && Math.hypot(e.clientX - p0.x, e.clientY - p0.y) > 10) { clearTimeout(tm); tm = 0; } });
  ['pointerup', 'pointercancel'].forEach(t => L.addEventListener(t, () => { clearTimeout(tm); tm = 0; }));
})();

/* ---------- selection mode ---------- */
function enterSel() { selm = true; $('#selbar').classList.toggle('hm', cfg.mode === 'hid'); $('#list').classList.add('selm'); $('#selbar').classList.add('on'); $('#fab').hidden = true; pushView(leaveSel); }
function leaveSel() { selm = false; sel.clear(); $('#list').classList.remove('selm'); $('#selbar').classList.remove('on');
  document.querySelectorAll('#list .it.sel').forEach(e => e.classList.remove('sel'));
  $('#up').innerHTML = ic('back'); $('#title').textContent = folderTitle(); $('#up').hidden = !canUp(); updFab(); }
function toggleSel(it, on) { const k = it.dataset.key; const add = on === true ? true : !sel.has(k);
  add ? sel.add(k) : sel.delete(k); it.classList.toggle('sel', add);
  if (!sel.size) { history.back(); return; } updSel(); }
function allSel() { const it = [...document.querySelectorAll('#list .it:not([data-pl])')]; return it.length > 0 && it.every(e => sel.has(e.dataset.key)); }
function updSel() { $('#title').textContent = sel.size + ' selected'; $('#up').hidden = false; $('#up').innerHTML = ic('close'); $('#sAllT').textContent = allSel() ? 'Deselect all' : 'Select all'; }
function selVideos() { const out = [], seen = new Set();
  const add = x => { if (x && !seen.has(x.path)) { seen.add(x.path); out.push(x); } };
  for (const k of sel) { const p = k.slice(2); if (k[0] === 'v') add(lib.get(p) || hlib.get(p) || (data.files || []).find(x => x.path === p)); else if (cfg.mode === 'hid') [...hlib.values()].filter(x => x.path.startsWith(p + '/')).sort(byName).forEach(add); else folderVids(p).forEach(add); }
  return out; }
$('#sAll').onclick = () => { const all = allSel();
  document.querySelectorAll('#list .it:not([data-pl])').forEach(e => { all ? sel.delete(e.dataset.key) : sel.add(e.dataset.key); e.classList.toggle('sel', !all); }); updSel(); };
$('#sDel').onclick = () => { const vs = selVideos(); if (vs.length) delVideos(vs, `${vs.length} video${vs.length === 1 ? '' : 's'} (${fsz(vs.reduce((a, x) => a + x.size, 0))})`); };
$('#sPlay').onclick = () => { if (!sel.size) return; const v = selVideos(); if (v.length) openPlayer(v.map(asItem), 0); };
$('#sPl').onclick = () => { if (!sel.size) return; const v = selVideos(); if (v.length) plPicker(v.map(x => x.path)); };
$('#sInfo').onclick = () => {
  if (!sel.size) return;
  const only = sel.size === 1 ? [...sel][0] : null;
  if (only && only[0] === 'v') return infoDlg([selVideos()[0]]);
  if (only) { const f = data.folders.find(x => x.path === only.slice(2)); const vs = selVideos();
    let loc = '';
    if (vs[0]) { loc = dir(vs[0].path); if (cfg.mode === 'tree') { const extra = rel(loc).split('/').length - f.path.split('/').length; if (extra > 0) loc = loc.split('/').slice(0, -extra).join('/'); } }
    return dlg(f.name || 'Folder', infoRows([['Location', loc], ['Date', fdate(f.date)], ['Total size', sizeStr(f.size)], ['Contains', vs.length + ' video' + (vs.length === 1 ? '' : 's')]]), [['Close']]); }
  infoDlg(selVideos());
};

/* ---------- context menus, info, rename, delete ---------- */
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fdate = sec => { const d = new Date(sec * 1000); return String(d.getDate()).padStart(2, '0') + '/' + MON[d.getMonth()] + '/' + d.getFullYear(); };
const infoRows = r => r.map(([k, v]) => `<div class="ir"><span>${k}</span><b>${esc(v)}</b></div>`).join('');
function infoDlg(vs) {
  if (vs.length === 1) { const x = vs[0], fn = x.path.split('/').pop(), ex = fn.includes('.') ? fn.split('.').pop().toUpperCase() : '—';
    return dlg('Info', infoRows([['File name', fn], ['Location', dir(x.path)], ['Size', sizeStr(x.size)], ['Date', fdate(x.date)],
      ['Format', ex], ['Resolution', x.w && x.h ? `${x.w} × ${x.h}` : '—'], ['Length', fmt(x.dur / 1000)]]), [['Close']]); }
  const tot = vs.reduce((a, x) => a + x.size, 0);
  dlg('Info', infoRows([['Contains', vs.length + ' videos'], ['Total size', sizeStr(tot)]]), [['Close']]);
}
function vidMenu(x) {
  if (cfg.mode === 'hid') return menu(x.name, [['info', 'Info', () => infoDlg([x])], ['eye', 'Unhide', () => unhide(['v:' + x.path])]]);
  const inPl = cfg.mode === 'pl' && nav.pl;
  menu(x.name, [['edit', 'Rename', () => renameDlg(x)], ['info', 'Info', () => infoDlg([x])], ['plist', 'Add to playlist', () => plPicker([x.path])],
    ...(inPl ? [['close', 'Remove from playlist', () => { const p = pls.find(q => q.id === nav.pl); p.paths = p.paths.filter(q => q !== x.path); savePl(); render(false); }]] : []),
    ['eyeoff', 'Hide', () => hideItems([x.path], [])],
    ['trash', J && J.desktop ? 'Move to Recycle Bin' : 'Delete from phone', () => delDlg(x), 1]]);
}
function renameDlg(x) {
  dlg('Rename', `<input id="inp" value="${esc(x.name)}" autocomplete="off" spellcheck="false">`, [['Cancel'], ['Rename', () => {
    const n = $('#inp').value.trim().replace(/[\/\\:*?"<>|]/g, '_'); if (!n || n === x.name) return;
    if (!J) return toast('Not supported here'); pendingRename = { id:x.id, old:x.path }; J.renameVideo(x.id, n); }, 'pri']]);
}
function delVideos(vs, label) {
  const tip = J && J.needsAllFiles();
  dlg(J && J.desktop ? 'Move to Recycle Bin?' : 'Delete from phone?', `<p>${label} will be ${J && J.desktop ? 'moved to the Recycle Bin' : 'permanently deleted from your phone'}.</p>` +
    (tip ? '<p style="margin-top:10px;font-size:11.5px">Tired of the system confirmation each time? Tap Enable and allow “All files access” to delete directly.</p>' : ''),
    [['Cancel'], ...(tip ? [['Enable', () => J.requestAllFiles()]] : []), [J && J.desktop ? 'Delete' : 'Delete', () => { J && J.deleteVideos(JSON.stringify(vs.map(x => x.id))); }, 'dn']]);
}
const delDlg = x => delVideos([x], `“${esc(x.name)}”`);
window.__fileOp = ok => { toast(ok ? 'Done' : 'Could not complete'); if (ok && selm) history.back(); if (ok && J) J.scan(); else pendingRename = null; };

/* ---------- playlists ---------- */
function addTo(p, paths) { const have = new Set(p.paths); let n = 0; for (const x of paths) if (!have.has(x)) { p.paths.push(x); n++; }
  savePl(); toast(`${n} added to “${p.name}”`); if (selm) history.back(); }
function newPl(paths) {
  dlg('New playlist', `<input id="inp" placeholder="Playlist name" autocomplete="off" spellcheck="false">`, [['Cancel'], ['Create', () => {
    const p = { id:'p' + Date.now(), name:$('#inp').value.trim() || 'Playlist ' + (pls.length + 1), paths:[] }; pls.push(p); addTo(p, paths); }, 'pri']]);
}
function plPicker(paths) {
  showOv(`<div class="ovc shx"><div class="grab"></div><h4>Add to playlist</h4><button class="mi" data-n="new">${ic('plus')}<span>New playlist</span></button>` +
    pls.map((p, i) => `<button class="mi" data-n="${i}">${ic('list')}<span>${esc(p.name)}</span></button>`).join('') + '</div>');
  $('#ov').onclick = e => { if (e.target.id === 'ov') return hideOv(); const b = e.target.closest('.mi'); if (!b) return;
    hideOv(b.dataset.n === 'new' ? () => newPl(paths) : () => addTo(pls[+b.dataset.n], paths)); };
}
function plMenu(f) {
  menu(f.name, [['edit', 'Rename', () => dlg('Rename playlist', `<input id="inp" value="${esc(f.name)}" autocomplete="off">`, [['Cancel'], ['Save', () => {
      const n = $('#inp').value.trim(); if (n) { pls.find(p => p.id === f.path).name = n; savePl(); render(false); } }, 'pri']])],
    ['trash', 'Delete playlist', () => { pls = pls.filter(p => p.id !== f.path); savePl(); render(false); }, 1]]);
}

/* ---------- floating "continue" button ---------- */
function lastTarget() {
  const pl = cfg.mode === 'pl' && nav.pl ? pls.find(p => p.id === nav.pl) : null;
  const inF = (cfg.mode === 'all' && nav.folder) || (cfg.mode === 'tree' && nav.path);
  for (const p of cfg.hist || []) { const x = lib.get(p); if (!x) continue;
    if (pl) { if (pl.paths.includes(p)) return x; continue; }
    if (!inF) return x;
    if (inFolder(dir(p), cfg.mode === 'all' ? nav.folder : nav.path)) return x; }
  // nothing played here yet: fall back to the first video of this screen so the button is always there
  if (pl) return pl.paths.map(p => lib.get(p)).find(Boolean) || null;
  if (inF) return (data.files && data.files[0]) || folderVids(cfg.mode === 'all' ? nav.folder : nav.path)[0] || null;
  return (data.files && data.files[0]) || [...lib.values()].sort(byName)[0] || null;
}
function updFab() { $('#fab').hidden = selm || open || cfg.mode === 'hid' || !$('#perm').hidden || !lastTarget(); }
$('#fab').onclick = () => { const x = lastTarget(); if (!x) return; vib();
  if (bgPlay && cur && cur.path === x.path) return reopenBg();
  let q;
  if ((data.files || []).some(f => f.path === x.path)) q = data.files;
  else if (cfg.mode === 'pl' && nav.pl) q = plData().files;
  else q = [...lib.values()].filter(f => dir(f.path) === dir(x.path)).sort(byName);
  openPlayer(q.map(asItem), Math.max(0, q.findIndex(f => f.path === x.path))); };
$('#up').onclick = () => history.back();

/* playlists page: header icon, with its own way back */
function exitPl() { if (!plPrev) return; cfg.mode = plPrev.mode; nav = plPrev.nav; plPrev = null; render(true); }
function plBack() { if (plPrev && cfg.mode === 'pl' && nav.pl) { nav.pl = null; render(true); setTimeout(() => pushView(plBack), 0); } else exitPl(); }
$('#bPl').onclick = () => { if (selm || plPrev || hidPrev) return; closeSearch(); plPrev = { mode:cfg.mode, nav:{ ...nav } }; cfg.mode = 'pl'; nav = { folder:null, path:'', pl:null }; pushView(plBack); render(true); };
/* ---------- hidden files: hide videos/folders in this app; opening them needs PIN + fingerprint ---------- */
const askPin = (title, msg) => new Promise(res => dlg(title, (msg ? `<p>${msg}</p>` : '') + '<input id="inp" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="PIN" autocomplete="off">',
  [['Cancel', () => res(null)], ['OK', () => res($('#inp').value.trim()), 'pri']]));
let bioRes = null;
window.__hidBio = ok => { const r = bioRes; bioRes = null; r && r(!!ok); };
const askBio = () => new Promise(res => { bioRes = res; J.hidBio(); });
async function ensurePin() {   // first time only: create the PIN
  if (await J.hidPinSet()) return true;
  const a = await askPin('Set a PIN', 'Choose 4–8 digits. Opening Hidden files will need this PIN' + (J && J.desktop ? '.' : ' and your fingerprint.')); if (a == null) return false;
  if (!/^\d{4,8}$/.test(a)) { toast('PIN must be 4–8 digits'); return false; }
  const b = await askPin('Confirm PIN'); if (b !== a) { if (b != null) toast('PINs did not match'); return false; }
  return J.hidPinSave(a);
}
async function authHid() {   // fingerprint alone when "use fingerprint instead" is ticked (no dialog at all); otherwise PIN, then fingerprint
  if (!J) { toast('Not supported here'); return false; }
  if (!(await J.hidPinSet())) { toast('Nothing hidden yet'); return false; }
  const bioOk = J.hidBioAvail();
  if (bioOk && cfg.hidBio) { if (!(await askBio())) { toast('Fingerprint not confirmed'); return false; } return true; }
  const pin = await askPin('Hidden files', 'Enter your PIN'); if (pin == null) return false;
  const r = await J.hidPinCheck(pin);
  if (r !== 'ok') { toast(r.startsWith('wait') ? `Too many attempts. Try again in ${r.slice(5)}s` : 'Wrong PIN'); return false; }
  if (bioOk) { if (!(await askBio())) { toast('Fingerprint not confirmed'); return false; } }
  else if (!J.desktop) toast('No fingerprint set up on this phone: PIN only');
  return true;
}
function splitLib() {   // visible videos feed the normal library; hidden ones live only on the Hidden files page
  const hv = new Set(hid.v), isH = x => hv.has(x.path) || hid.f.some(d => x.path.startsWith(d + '/')), vis = [], hd = [];
  for (const x of scanAll) (isH(x) ? hd : vis).push(x);
  lib = new Map(vis.map(x => [x.path, x])); hlib = new Map(hd.map(x => [x.path, x])); libId = new Map(scanAll.map(x => [x.id, x]));
  return vis;
}
async function applyHidden() { const vis = splitLib(); await inv('sync_library', { videos:vis }); render(false); }
function absDirs(p) {   // a folder row -> the real directories on disk (tree mode shows storage-relative paths)
  if (cfg.mode === 'all') return [p];
  const out = new Set(), n = p.split('/').length;
  for (const v of folderVids(p)) { let d = dir(v.path); const extra = rel(d).split('/').length - n; if (extra > 0) d = d.split('/').slice(0, -extra).join('/'); out.add(d); }
  return [...out];
}
async function hideItems(vp, fd) {
  if (!J) return toast('Not supported here');
  if (!(await ensurePin())) return;
  for (const d of fd) if (!hid.f.includes(d)) hid.f.push(d);
  for (const x of vp) if (!hid.v.includes(x)) hid.v.push(x);
  saveHid(); if (selm) history.back(); await applyHidden(); toast('Hidden');
}
$('#sHide').onclick = () => { if (!sel.size) return; const vp = [], fd = new Set();
  for (const k of sel) { const x = k.slice(2); if (k[0] === 'v') vp.push(x); else absDirs(x).forEach(d => fd.add(d)); }
  hideItems(vp, [...fd]); };
function unhide(keys) {
  let n = 0, blocked = false;
  for (const k of keys) { const x = k.slice(2);
    if (k[0] === 'f') { hid.f = hid.f.filter(d => d !== x); n++; }
    else if (hid.f.some(d => x.startsWith(d + '/'))) blocked = true;
    else { hid.v = hid.v.filter(q => q !== x); n++; } }
  if (!n) return toast('This video is in a hidden folder. Unhide the folder instead.');
  saveHid(); if (selm) history.back(); applyHidden(); toast(blocked ? 'Some videos are in a hidden folder. Unhide the folder.' : 'Unhidden');
}
$('#sUnh').onclick = () => { if (sel.size) unhide([...sel]); };
function dropHid() { if (hidPrev) { hidPrev = null; J && J.secure(false); } }
function exitHid() { if (!hidPrev) return; cfg.mode = hidPrev.mode; nav = hidPrev.nav; dropHid(); render(true); }
function hidBack() { if (hidPrev && cfg.mode === 'hid' && nav.hf) { nav.hf = null; render(true); setTimeout(() => pushView(hidBack), 0); } else exitHid(); }
function openHid() { if (hidPrev) return; closeSearch(); hidPrev = { mode:cfg.mode, nav:{ ...nav } }; cfg.mode = 'hid'; nav = { folder:null, path:'', pl:null, hf:null };
  pushView(hidBack); hidIdx = stk.length; J && J.secure(true); render(true); }
function lockHid() { if (!hidPrev) return; nav.hf = null; const n = stk.length + 1 - hidIdx; if (n > 0) history.go(-n); else exitHid(); }   // pops every overlay above the page too
window.__bg = () => { if (hidPrev && !open) lockHid(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && hidPrev && !open) lockHid(); });
$('#hidBio').onchange = e => { cfg.hidBio = e.target.checked; save(); };
function afterSheet(fn) { const go = () => { removeEventListener('popstate', go); setTimeout(fn, 0); }; addEventListener('popstate', go); history.back(); }
const FZ = { default:100, large:115, xl:130 };
const applyFont = () => { J && J.textZoom(FZ[cfg.font] || 100); };
/* search */
$('#bSearch').onclick = () => { const r = $('#srow'); r.classList.toggle('on'); if (r.classList.contains('on')) $('#q').focus(); else closeSearch(); };
let raf = 0; $('#q').oninput = e => { search = e.target.value; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => render(false)); };
$('#qx').onclick = () => { closeSearch(); };

/* ---------- view sheet ---------- */
const seg = (el, items, cur, fn) => { el.innerHTML = items.map(([k, l, i]) => `<button data-k="${k}" class="${k === cur ? 'on' : ''}">${i ? ic(i) : ''}${l}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.k); buildSheet(); } }; };
const DIRS = { name:['A → Z','Z → A'], date:['Oldest first','Newest first'], length:['Shortest first','Longest first'], size:['Smallest first','Largest first'], played:['Least played','Farthest played'] };
function buildSheet() {
  seg($('#sgMode'), [['all', 'All folders'], ['files', 'Files'], ['tree', 'Folders']], cfg.mode, k => { plPrev = null; dropHid(); cfg.mode = k; nav = { folder:null, path:'', pl:null }; save(); render(true); });
  seg($('#sgLayout'), [['list', 'List', 'rows'], ['grid', 'Grid', 'grid']], cfg.layout, k => { cfg.layout = k; save(); draw(true); });
  seg($('#sgSort'), [['name', 'A–Z'], ['date', 'Date'], ['length', 'Length'], ['size', 'Size'], ['played', 'Played time']], cfg.sort, k => { cfg.sort = k; save(); render(true); });
  seg($('#sgDir'), [['a', DIRS[cfg.sort][0]], ['d', DIRS[cfg.sort][1]]], cfg.desc ? 'd' : 'a', k => { cfg.desc = k === 'd'; save(); render(true); });
  seg($('#sgHid'), [['u', 'Unhide', 'eye']], null, () => afterSheet(async () => { if (await authHid()) openHid(); }));
  const hb = J && J.hidBioAvail(); $('#hidBioL').hidden = !hb; $('#hidBio').checked = !!(hb && cfg.hidBio);
  seg($('#sgFont'), [['default', 'Default'], ['large', 'Large'], ['xl', 'Extra large']], cfg.font, k => { cfg.font = k; save(); applyFont(); });
}
function sheet(on) { $('#viewSheet').style.transition = ''; $('#viewSheet').style.transform = ''; $('#viewSheet').classList.toggle('on', on); $('#scrim').classList.toggle('on', on); }
$('#bView').onclick = () => { buildSheet(); sheet(true); pushView(() => sheet(false)); };
$('#scrim').onclick = () => history.back();
(() => { const sh = $('#viewSheet'), g = sh.querySelector('.grab'); let y0 = 0, dy = 0, t0 = 0, on = false;
  g.addEventListener('pointerdown', e => { on = true; y0 = e.clientY; dy = 0; t0 = Date.now(); g.setPointerCapture(e.pointerId); sh.style.transition = 'none'; });
  g.addEventListener('pointermove', e => { if (!on) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; $('#scrim').style.opacity = Math.max(0, 1 - dy / sh.offsetHeight); });
  const end = () => { if (!on) return; on = false; $('#scrim').style.opacity = ''; sh.style.transition = '';
    if (dy > 80 || dy / Math.max(1, Date.now() - t0) > .6) history.back(); else sh.style.transform = ''; };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); })();

/* ---------- sortable (drag to reorder) ----------
   Never moves the dragged element itself (that would drop touch capture and freeze the drag);
   it moves its neighbours instead. Works for vertical lists and wrapped rows. */
let sorting = false;
function sortable(root, itemSel, handleSel, axis, delay, done) {
  root.addEventListener('pointerdown', e => {
    const h = e.target.closest(handleSel); if (!h || sorting) return;
    const el = h.closest(itemSel); if (!el) return;
    const sx = e.clientX, sy = e.clientY; let on = false, gx = 0, gy = 0, px = sx, py = sy, tm = 0, raf = 0;
    const vis = n => n.getBoundingClientRect().width > 0;
    const ctr = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const sibling = (n, back) => { do n = back ? n.previousElementSibling : n.nextElementSibling; while (n && !(n.matches(itemSel) && vis(n))); return n; };
    const update = () => {
      el.style.transform = '';
      const [nx0, ny0] = ctr(el); const wx = axis === 'y' ? nx0 : px - gx, wy = py - gy;
      for (let k = 0; k < 40; k++) {
        let best = el, bd = Infinity;
        for (const n of root.querySelectorAll(itemSel)) { if (!vis(n)) continue; const [cx, cy] = ctr(n); const d = Math.hypot(cx - wx, cy - wy); if (d < bd - 0.5) { bd = d; best = n; } }
        if (best === el) break;
        const after = el.compareDocumentPosition(best) & 4;           // best follows el
        const n = sibling(el, !after); if (!n) break;
        after ? root.insertBefore(n, el) : root.insertBefore(n, el.nextSibling);
      }
      const [cx, cy] = ctr(el); el.style.transform = `translate(${axis === 'y' ? 0 : wx - cx}px,${wy - cy}px)`;
    };
    const tick = () => { if (!on) return;
      if (axis === 'y') { const r = root.getBoundingClientRect(), t = root.scrollTop;
        if (py < r.top + 56) root.scrollTop -= 12; else if (py > r.bottom - 56) root.scrollTop += 12;
        if (root.scrollTop !== t) update(); }
      raf = requestAnimationFrame(tick); };
    const start = () => { on = true; sorting = true; el.classList.add('drag'); el.style.transform = '';
      const [cx, cy] = ctr(el); gx = sx - cx; gy = sy - cy; vib(); raf = requestAnimationFrame(tick); };
    const mv = ev => { if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY;
      if (!on) { if (Math.hypot(px - sx, py - sy) > 10) end(false); return; }
      ev.preventDefault(); update(); };
    const end = commit => {
      clearTimeout(tm); cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel);
      if (!on) return; on = false; sorting = false; el.classList.remove('drag'); el.style.transform = '';
      if (commit) { const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
        root.addEventListener('click', stop, { capture:true, once:true }); setTimeout(() => root.removeEventListener('click', stop, true), 120);
        done([...root.querySelectorAll(itemSel)].map(n => n.dataset.k)); }
    };
    const up = () => end(true), cancel = () => end(true);
    window.addEventListener('pointermove', mv, { passive:false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
    if (delay) tm = setTimeout(start, delay); else start();
  });
}

/* ---------- player ---------- */
/* Native video engine: a drop-in stand-in for the <video> element, backed by ExoPlayer (see NativePlayer.kt) */
function makeNV() {
  const L = {}, S = { t:0, d:0, b:0, w:0, h:0, st:0, pl:false, sk:false }, o = {}, fitM = { contain:0, fill:1, cover:2, none:0 };
  let at = 0, paused = true, rate = 1, ended = false, meta = false, ticks = 0, cmdAt = 0, muted = false, loop = false, vol = 1, seq = 0, wasPl = false;
  const fire = n => { try { o['on' + n] && o['on' + n](); } catch (_) {} (L[n] || []).slice().forEach(f => { try { f(); } catch (_) {} }); };
  const pos = () => S.pl && !S.sk ? Math.min(S.d || 1e12, S.t + (Date.now() - at) * rate) : S.t;
  const style = new Proxy({}, { set(t, k, val) { t[k] = val;
    if (k === 'objectFit') J.xpFit(fitM[val] || 0);
    else if (k === 'transform') { const m = /scale\(([\d.]+)\)/.exec(val); J.xpScale(m ? +m[1] : 1); }
    return true; } });
  Object.defineProperties(o, {
    currentTime:{ get:() => pos() / 1000, set:x => { S.t = Math.max(0, +x || 0) * 1000; at = Date.now(); S.sk = true; ended = false; J.xpSeek(Math.floor(S.t), ++seq); setTimeout(() => fire('seeking')); } },
    paused:{ get:() => paused }, ended:{ get:() => ended }, seeking:{ get:() => S.sk },
    duration:{ get:() => S.d ? S.d / 1000 : NaN },
    buffered:{ get:() => ({ length:S.b > 0 ? 1 : 0, start:() => 0, end:() => S.b / 1000 }) },
    videoWidth:{ get:() => S.w }, videoHeight:{ get:() => S.h }, readyState:{ get:() => S.st === 3 || S.st === 4 ? 4 : 1 },
    playbackRate:{ get:() => rate, set:r => { rate = r; J.xpRate(r); setTimeout(() => fire('ratechange')); } },
    muted:{ get:() => muted, set:m => { muted = !!m; J.xpMute(muted); } },
    volume:{ get:() => vol, set:f => { vol = f; J.xpVol(f); } },
    loop:{ get:() => loop, set:b => { loop = !!b; J.xpLoop(loop); } },
    src:{ get:() => '', set:() => {} }, style:{ value:style } });
  o.play = () => { if (paused) { paused = false; cmdAt = Date.now(); J.xpPlay(true); setTimeout(() => fire('play')); } return Promise.resolve(); };
  o.pause = () => { if (!paused) { paused = true; cmdAt = Date.now(); J.xpPlay(false); setTimeout(() => fire('pause')); } };
  o.addEventListener = (n, f) => { (L[n] = L[n] || []).push(f); };
  o.removeAttribute = a => { if (a === 'src') { J.xpStop(); meta = false; S.pl = false; } };
  o.load = () => {};
  o.open = path => { Object.assign(S, { t:0, d:0, b:0, w:0, h:0, st:0, pl:false, sk:false }); meta = false; ended = false; ticks = 0; seq = 0; paused = false; cmdAt = Date.now(); at = Date.now(); J.xpOpen(path, rate, loop, muted); setTimeout(() => fire('play')); };
  window.__xp = s => {
    if (s.err) { toast('This video could not be played'); return; }
    ticks++; const wasSk = S.sk, sk = s.sq < seq;
    Object.assign(S, { d:s.d, b:s.b, w:s.w, h:s.h, st:s.st, pl:s.pl }); if (!sk) { S.t = s.t; at = Date.now(); } S.sk = sk;
    if (Date.now() - cmdAt > 700 && s.pw === paused) { paused = !s.pw; fire(paused ? 'pause' : 'play'); }
    if (!meta && s.st >= 3 && (S.w > 0 || ticks > 4)) { meta = true; fire('loadedmetadata'); fire('durationchange'); }
    if (wasSk && !sk) fire('seeked');
    if (s.pl && !wasPl) fire('playing'); else if (s.st === 2 && !s.pl && wasPl) fire('waiting'); wasPl = s.pl;
    if (s.st === 4 && !ended) { ended = true; fire('ended'); } else if (s.st !== 4) ended = false;
    fire('timeupdate'); fire('progress');
  };
  return o;
}
const NV = !!(J && J.xpOpen), v = NV ? makeNV() : $('#v'), ui = $('#ui');
if (NV) { document.documentElement.classList.add('nv'); $('#v').remove();
  new MutationObserver(() => document.documentElement.classList.toggle('pl', !$('#player').hidden)).observe($('#player'), { attributes:true, attributeFilter:['hidden'] }); }
let zoom = 1, bgPlay = false, askRs = false, firstLoad = false, locked = false, sliding = false, pipOn = false, aspect = 'fit', holding = false;
let Q = [], qi = 0, cur = null, uid = 0, ori = 'landscape', hideT, resumeAt = 0, forceRs = 0, lastSave = 0, dragging = false, panel = null, playedSet = new Set(), open = false;
const sleep = { end:0, eov:false, t:null };

function openPlayer(list, idx) {
  const wasOpen = open;
  Q = list.map(x => ({ ...x, _k:++uid })); qi = idx; playedSet = new Set();
  if (bgPlay) { bgPlay = false; persist(); }
  $('#player').hidden = false; open = true; firstLoad = true; $('#fab').hidden = true; J && (J.setImmersive(true), J.bg(cfg.bg));
  if (cfg.muted) { cfg.preVol = sysVol() || cfg.preVol; setVol(0); v.muted = true; }
  if (!wasOpen) pushView(closePlayer); applySub(); buildQuick(); load(); showUI();
  startSubLoop();
}
function closePlayer() {
  persist(); open = false; endHold(); setLock(false, true); askRs = false; pipOn = false; $('#player').classList.remove('pip');
  ['#plPanel', '#ccPanel'].forEach(s => $(s).classList.remove('on')); $('#pop').classList.remove('on'); panel = null; ui.classList.remove('show');
  if (J) { J.setImmersive(false); J.setOrientation('auto'); }
  if (cfg.bg && !v.paused && cur) { bgPlay = true; $('#player').hidden = true; sync(); render(false); return; }   // keep playing audio
  stopBg(); render(false);
}
function stopBg() {
  bgPlay = false; if (cfg.muted) setVol(cfg.preVol > 0 ? cfg.preVol : .5);
  fbStop(); tsStop(); v.pause(); v.removeAttribute('src'); v.load(); pvClear(); $('#player').hidden = true;
  clearSleep(); subs = []; cur = null; oriUser = false; J && J.stopNotify(); updPlaying();
}
function reopenBg() {
  bgPlay = false; open = true; $('#player').hidden = false; $('#fab').hidden = true;
  if (J) { J.setImmersive(true); J.bg(cfg.bg); J.setOrientation(oriUser ? ori : v.videoWidth >= v.videoHeight ? 'landscape' : 'portrait'); }
  pushView(closePlayer); applySub(); buildQuick(); showUI(); startSubLoop();
}
async function load() {
  if (cur) persist();
  cur = Q[qi]; playedSet.add(cur._k); updPlaying();
  $('#pTitle').textContent = cur.name; subs = []; $('#sub').style.display = 'none';
  const pr = await inv('get_progress', { path:cur.path });
  resumeAt = forceRs || (pr && pr.pos > 5000 && pr.pos < pr.dur - 8000 ? pr.pos / 1000 : 0); forceRs = 0;
  if (J) { try { J.setQueue(JSON.stringify(Q.map(x => ({ p:x.path, n:x.name, i:x.id, t:`${cacheDir}/thumbs/${x.id}.jpg` }))), qi); J.setLoop && J.setLoop(cfg.loop || 'off'); } catch (_) {} }   // lets the notification keep playing natively if the app is closed
  setAspect(cfg.aspect || 'fit'); $('#rs').classList.remove('on');
  cfg.hist = [cur.path, ...(cfg.hist || []).filter(p => p !== cur.path)].slice(0, 300); save();
  firstLoad = false; askRs = false;
  fbStop(); tsStop(); if (NV) v.open(cur.path); else if (J && J.engine && J.engine.ok()) J.engine.open(v, cur, resumeAt && !askRs ? resumeAt : 0); else if (!(isTs(cur.path) && tsStart(cur.path, cur.size, cur.dur))) v.src = furl(cur.path); v.playbackRate = cfg.speed; v.muted = cfg.muted; v.loop = cfg.loop === 'one'; pvLoad();
  v.play().catch(() => {});
  autoSub(); renderPlaylist(); sync();
}
function persist() { if (cur && v.duration) inv('save_progress', { path:cur.path, pos:Math.floor(v.currentTime*1000), dur:Math.floor(v.duration*1000) }); }
const hasNext = () => cfg.loop === 'all' || cfg.shuffle ? Q.length > 1 : qi < Q.length - 1;
const hasPrev = () => cfg.loop === 'all' ? Q.length > 1 : qi > 0;
function next(auto) {
  if (cfg.shuffle && Q.length > 1) {
    let c = Q.map((_, i) => i).filter(i => !playedSet.has(Q[i]._k));
    if (!c.length) { if (!auto || cfg.loop === 'all') { playedSet = new Set([cur._k]); c = Q.map((_, i) => i).filter(i => i !== qi); } else return false; }
    qi = c[Math.random()*c.length|0];
  } else if (qi < Q.length - 1) qi++; else if (cfg.loop === 'all') qi = 0; else return false;
  load(); return true;
}
function prev() { if (v.currentTime > 3 || !hasPrev()) { v.currentTime = 0; return; } qi = qi > 0 ? qi - 1 : Q.length - 1; load(); }
const toggle = () => v.paused ? v.play() : (noResume = true, v.pause());

v.onloadedmetadata = () => {
  if (resumeAt && !askRs) v.currentTime = resumeAt;
  J && J.setVideoSize(v.videoWidth, v.videoHeight);
  if (J && open && !oriUser) { ori = v.videoWidth >= v.videoHeight ? 'landscape' : 'portrait'; J.setOrientation(ori); buildQuick(); }
  $('#tDur').textContent = fmt(v.duration); sync();
};
let oriUser = false, noResume = false;
const playUI = () => { $('#cPlay').innerHTML = ic(v.paused ? 'play' : 'pause'); if (pipOn && J) try { J.pipRefresh(!v.paused); } catch (_) {} sync(); if (v.paused) persist(); showUI(); };
/* MPEG-TS (.ts/.mts/.m2ts): the WebView cannot demux it, so it is remuxed to fragmented MP4 on the fly (mux.js) and fed through MediaSource */
const isTs = p => /\.(ts|mts|m2ts)$/i.test(p || '');
let tsS = null;
const tsStop = () => { if (tsS) { tsS.dead = true; tsS.gen++; try { URL.revokeObjectURL(tsS.url); } catch (_) {} tsS = null; } };
const tsIdle = sb => sb.updating ? new Promise(r => sb.addEventListener('updateend', r, { once:true })) : 0;
const tsAp = async (sb, buf) => { await tsIdle(sb); await new Promise((res, rej) => { const f = () => { sb.removeEventListener('updateend', f); res(); }; sb.addEventListener('updateend', f); try { sb.appendBuffer(buf); } catch (e) { sb.removeEventListener('updateend', f); rej(e); } }); };
function tsStart(path, size, durMs) {
  tsStop(); if (!window.muxjs) return false;
  const S = tsS = { dead:false, gen:0, ms:new MediaSource(), sb:null, run:null, size, dur:durMs / 1000, mime:'' };
  S.url = URL.createObjectURL(S.ms); v.src = S.url;
  const ahead = () => { for (let i = 0; i < v.buffered.length; i++) if (v.currentTime >= v.buffered.start(i) - .3 && v.currentTime <= v.buffered.end(i)) return v.buffered.end(i) - v.currentTime; return 0; };
  const feed = async (gen, t0, tries, aim) => {
    if (aim == null) aim = Math.max(0, t0 - 3);
    const rate = S.dur ? size / S.dur : 0;   // bytes per second (rough: the stream is VBR, so a seek is refined below)
    let off = Math.max(0, Math.floor((t0 > 0 && rate ? aim * rate : 0) / 188)) * 188, first = true; const q = [];
    const tm = new muxjs.mp4.Transmuxer({ keepOriginalTimestamps:true });
    tm.on('data', seg => { const i = seg.info || {}, hx = n => (n & 255).toString(16).padStart(2, '0');
      const vc = 'avc1.' + hx(i.profileIdc) + hx(i.profileCompatibility) + hx(i.levelIdc), b = new Uint8Array(seg.initSegment.byteLength + seg.data.byteLength);
      b.set(seg.initSegment, 0); b.set(seg.data, seg.initSegment.byteLength);
      let st = null; try { st = muxjs.mp4.probe.startTime(muxjs.mp4.probe.timescale(seg.initSegment), seg.data); } catch (_) {}
      q.push({ type:seg.type, vc, buf:b, st }); });
    while (off < size && gen === S.gen && !S.dead) {
      while (ahead() > 40 && gen === S.gen && !S.dead) await new Promise(r => setTimeout(r, 500));
      if (gen !== S.gen || S.dead) break;
      const r = await fetch(furl(path), { headers:{ Range:`bytes=${off}-${Math.min(size, off + 188 * 12000) - 1}` } });
      const buf = new Uint8Array(await r.arrayBuffer()); if (!buf.length) break; off += (buf.length - buf.length % 188) || buf.length;
      tm.push(buf); tm.flush();
      while (q.length && gen === S.gen && !S.dead) { const x = q.shift();
        if (S.base == null && x.st != null) S.base = x.st;   // the stream's own start time: everything is shifted so the file starts at 0
        const at = x.st != null && S.base != null ? x.st - S.base : null;
        if (first && at != null && t0 > 0 && tries < 3 && rate && at > t0 + .2) return feed(gen, t0, tries + 1, Math.max(0, aim - (at - (t0 - 3))));   // landed after the target: aim earlier using the measured error
        if (!S.sb) { const m = x.type === 'audio' ? 'mp4a.40.2' : x.type === 'combined' ? x.vc + ',mp4a.40.2' : x.vc;
          S.sb = S.ms.addSourceBuffer(`video/mp4; codecs="${m}"`); S.sb.mode = 'segments'; }
        try { await tsIdle(S.sb); S.sb.timestampOffset = -(S.base || 0); await tsAp(S.sb, x.buf); } catch (e) { if (S.sb && v.currentTime > 10) { try { S.sb.remove(0, v.currentTime - 8); await tsIdle(S.sb); } catch (_) {} } }
        if (first && t0 > 0 && v.buffered.length && v.currentTime < v.buffered.start(0)) v.currentTime = v.buffered.start(0) + .05;   // the first keyframe is after the target: start there instead of freezing
        first = false;
        if (v.currentTime > 60 && !S.sb.updating) { try { S.sb.remove(0, v.currentTime - 30); } catch (_) {} } } }
    if (off >= size && gen === S.gen && !S.dead) { try { await tsIdle(S.sb); if (S.ms.readyState === 'open') S.ms.endOfStream(); } catch (_) {} }
  };
  const go = async t => { const g = ++S.gen; await S.run; if (g !== S.gen || S.dead) return;
    if (S.sb) { try { await tsIdle(S.sb); S.sb.abort(); S.sb.remove(0, Infinity); await tsIdle(S.sb); } catch (_) {} }
    S.run = feed(g, t, 0).catch(() => {}); };
  S.ms.addEventListener('sourceopen', () => { if (S.started) return; S.started = true; if (S.dur) S.ms.duration = S.dur; go(0); });
  let skT = null;
  v.addEventListener('seeking', () => { if (S.dead || tsS !== S) return; clearTimeout(skT); skT = setTimeout(() => {
    if (S.dead || tsS !== S) return; const t = v.currentTime; for (let i = 0; i < v.buffered.length; i++) if (t >= v.buffered.start(i) && t <= v.buffered.end(i)) return; go(t); }, 200); });
  return true;
}
/* MKV (or any file) whose audio the WebView cannot decode: play that track through the device decoders, kept in sync with the video */
let fbOn = false, fbT = null, fbLast = 0;
const fbStop = () => { clearInterval(fbT); fbT = null; if (fbOn) { fbOn = false; try { J.audStop(); } catch (_) {} } };
function fbCheck(tag) { if (!J || !J.audStart || fbOn || !cur || tag !== cur._k) return;
  if (v.paused || v.muted || v.currentTime < .8 || v.webkitAudioDecodedByteCount !== 0) return;   // 0 bytes decoded while playing = silent in the WebView
  fbOn = true; try { J.audStart(cur.path, Math.floor(v.currentTime * 1000), v.playbackRate || 1, true); } catch (_) { fbOn = false; return; }
  fbT = setInterval(() => { try { if (!fbOn || v.paused || v.seeking || v.readyState < 3) return; const ap = J.audPos(), d = ap - v.currentTime * 1000; if (ap >= 0 && Math.abs(d) > 1500 && Date.now() - fbLast > 6000) { fbLast = Date.now(); J.audSeek(Math.floor(v.currentTime * 1000)); } } catch (_) {} }, 2000); }
function fbSync(e) { if (!fbOn) return; try { J.audPlay(!v.paused); if (e && e.type === 'seeked') J.audSeek(Math.floor(v.currentTime * 1000)); if (e && e.type === 'ratechange') J.audRate(v.playbackRate || 1); } catch (_) {} }
v.addEventListener('playing', () => { const t = cur && cur._k; setTimeout(() => fbCheck(t), 1400); setTimeout(() => fbCheck(t), 3500); fbSync(); });
v.addEventListener('waiting', () => { if (fbOn) try { J.audPlay(false); } catch (_) {} });
['pause', 'seeked', 'ratechange'].forEach(e => v.addEventListener(e, fbSync));
v.onplay = () => { noResume = false; if (!scrubbing) playUI(); };
// the WebView can pause video when the app is backgrounded: if we did not ask for it, resume (background play / PiP)
v.onpause = () => { if (scrubbing) return; if (document.hidden && !noResume && !v.ended && (bgPlay || (open && cfg.bg) || pipOn)) { v.play().catch(() => {}); return; } playUI(); };
v.onseeked = () => { if (scrubbing && seekWant >= 0 && Math.abs(seekWant - v.currentTime) > .05) v.currentTime = seekWant; sync(); };
v.onratechange = sync;
v.onended = () => { if (sleep.eov) { clearSleep(); buildQuick(); showUI(); return; } if (!next(true)) { if (bgPlay) stopBg(); else showUI(); } };
v.ontimeupdate = () => {
  if (!seekDrag) setSeek(v.currentTime / (v.duration || 1));
  const n = Date.now(); if (n - lastSave > 2500) { lastSave = n; persist(); if (J && (open || bgPlay)) try { J.pos(Math.floor(v.currentTime*1000)); } catch (_) {} }
};
v.onprogress = () => { try { if (v.buffered.length) $('#sBuf').style.width = v.buffered.end(v.buffered.length - 1) / v.duration * 100 + '%'; } catch(_){} };
let syncT = 0, syncH = 0;
function sync() { const n = Date.now(); if (n - syncT < 400) { clearTimeout(syncH); syncH = setTimeout(sync, 400 - (n - syncT)); return; } syncT = n;
  if (J && cur && (open || bgPlay)) J.nowPlaying(cur.name, !v.paused, Math.floor(v.currentTime*1000), Math.floor((v.duration||0)*1000), v.playbackRate || 1, hasPrev(), hasNext(), `${cacheDir}/thumbs/${cur.id}.jpg`); }
window.__media = (a, ms) => ({ play:() => v.play(), pause:() => { noResume = true; v.pause(); }, next:() => next(false), prev, seek:() => v.currentTime = ms/1000,
  stop:() => { noResume = true; if (open) { v.pause(); J && J.stopNotify(); } else stopBg(); } }[a] || (() => {}))();
document.addEventListener('visibilitychange', () => { if (!document.hidden && subPicking) pickDone();
  if (document.hidden && open && !cfg.bg && !pipOn && !subPicking) { noResume = true; v.pause(); }
  else if (!document.hidden && (open || bgPlay) && !noResume && v.paused && (cfg.bg || bgPlay) && !v.ended) v.play().catch(() => {}); });

/* overlay show / auto-hide (3s) */
function showUI() { if (locked) return; ui.classList.add('show'); clearTimeout(hideT); if (!v.paused) hideT = setTimeout(hideUI, 3000); }
function hideUI() { if (v.paused) return;   // paused: overlays stay until playback resumes (or the user taps)
  if (panel || seekDrag || sliding || sorting || $('#pop').classList.contains('on') || dragging) { hideT = setTimeout(hideUI, 1500); return; } ui.classList.remove('show'); }
window.__parseSubs = parseSubs; window.__showUI = showUI; window.__uiShown = () => ui.classList.contains('show'); window.__toast = toast; window.__v = v;
// what the desktop player's right-click menu needs (see extras.js)
window.__qpv = { get cur() { return cur; }, get open() { return open; }, get queue() { return Q; }, get qi() { return qi; }, get locked() { return !!(typeof locked !== 'undefined' && locked); },
  hasNext, hasPrev, next:() => next(false), prev, removeFromQueue, delCurrent, plPicker, infoDlg, closePlayer };
//   // used by desktop.js
// landscape: status bar shows with the overlays (like MX), hides with them; video always stays clear of the cutout
const barSync = () => { if (J && open) J.setBars(innerWidth > innerHeight && ui.classList.contains('show')); };
addEventListener('resize', barSync);
// whenever overlays hide: collapse the extra buttons; whenever they toggle: move subtitle above / back below the seek bar
new MutationObserver(() => { if (!ui.classList.contains('show')) { $('#qrow').classList.remove('all'); $('#qmore').classList.remove('open'); } applySub(); barSync(); })
  .observe(ui, { attributes:true, attributeFilter:['class'] });
document.addEventListener('pointerdown', e => { if (open && ui.classList.contains('show') && e.target.closest('#ui button,#seek')) showUI(); }, true);

/* gestures: tap = overlays, double tap = seek / play-pause (instant), hold = 2x, drag = seek, pinch = fill / fit */
const G = $('#gest'), ptrs = new Map();
let lastTap = 0, wasShown = false, chainSide = 0, chainT = 0, accum = 0, chainOn = false, g = null;
const frac = e => { const r = G.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
const fxAt = el => { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); };
function act(side) {
  if (!side) { if (window.__dblCenter && window.__dblCenter()) { chainOn = false; return; }   // desktop: a mouse double click toggles full screen
    toggle(); const f = $('#fxc'); f.innerHTML = ic(v.paused ? 'pause' : 'play'); fxAt(f); chainOn = false; vib(); return; }
  const now = Date.now(); accum = chainOn && chainSide === side && now - chainT < 700 ? accum + 10 : 10; chainSide = side; chainT = now; chainOn = true;
  v.currentTime = Math.min(v.duration || 0, Math.max(0, v.currentTime + side * 10));
  const f = $(side < 0 ? '#fxl' : '#fxr'); f.innerHTML = `<div>${ic(side < 0 ? 'back10' : 'fwd10')}${accum} sec</div>`; fxAt(f); vib();
}
function tap(x) {
  if (locked) return;
  if (panel) { history.back(); return; }
  const now = Date.now(), side = x < .35 ? -1 : x > .65 ? 1 : 0;
  if (side && chainOn && chainSide === side && now - chainT < 700) { act(side); return; }   // keep tapping = keep skipping
  if (now - lastTap < 280) { lastTap = 0; if (wasShown) showUI(); else { clearTimeout(hideT); ui.classList.remove('show'); } act(side); return; }
  lastTap = now; wasShown = ui.classList.contains('show');
  if (wasShown) { clearTimeout(hideT); ui.classList.remove('show'); } else showUI();
}
function startHold() { if (!g || g.mode) return; g.mode = 'hold'; holding = true; v.playbackRate = 2; $('#hold').classList.add('on'); vib(); }
function endHold() { if (!holding) return; holding = false; v.playbackRate = cfg.speed; $('#hold').classList.remove('on'); }
const fillRatio = () => { const W = G.clientWidth, H = G.clientHeight, vw = v.videoWidth || 16, vh = v.videoHeight || 9; const a = W / vw, b = H / vh; return Math.max(a, b) / Math.min(a, b); };
const baseScale = () => aspect === 'orig' ? 1 / (devicePixelRatio || 1) : 1;
function setAspect(m) {
  aspect = m; zoom = 1; const st = v.style; st.transition = ''; st.objectFit = { fit:'contain', stretch:'fill', crop:'cover', orig:'none' }[m];
  if (m === 'orig') { const d = devicePixelRatio || 1, W = G.clientWidth, H = G.clientHeight;
    st.width = W * d + 'px'; st.height = H * d + 'px'; st.left = (W - W * d) / 2 + 'px'; st.top = (H - H * d) / 2 + 'px'; st.transform = `scale(${1 / d})`; }
  else { st.width = st.height = '100%'; st.left = st.top = '0'; st.transform = ''; }
}
addEventListener('resize', () => aspect === 'orig' && setAspect('orig'));
const hud = h => { const e = $('#shud'); e.innerHTML = h; e.classList.add('on'); };
G.addEventListener('pointerdown', e => {
  if (locked) return;
  G.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if (ptrs.size === 2) { endHold(); if (g) clearTimeout(g.tm); const [a, b] = [...ptrs.values()]; g = { mode:'pinch', d0:Math.hypot(a.x - b.x, a.y - b.y) || 1, z0:zoom, z:zoom }; return; }
  if (ptrs.size === 1) g = { x:e.clientX, y:e.clientY, t:Date.now(), mode:'', tm:setTimeout(startHold, 350) };
});
G.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p || !g) return; p.x = e.clientX; p.y = e.clientY;
  if (g.mode === 'pinch') { if (ptrs.size < 2) return; const [a, b] = [...ptrs.values()];
    g.z = Math.min(2, Math.max(.25, g.z0 * Math.hypot(a.x - b.x, a.y - b.y) / g.d0)); v.style.transition = ''; v.style.transform = `scale(${g.z * baseScale()})`;
    hud(Math.round(g.z * 100) + '%'); return; }
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.mode && Math.hypot(dx, dy) > 14) { clearTimeout(g.tm); if (Math.abs(dx) > Math.abs(dy) * 1.3 && v.duration) { g.mode = 'seek'; g.base = v.currentTime; }
    else if (Math.abs(dy) > Math.abs(dx)) { g.mode = g.x < G.getBoundingClientRect().left + G.clientWidth / 2 ? 'bri' : 'vol'; g.base = g.mode === 'bri' ? (J ? J.getBrightness() : .5) : (cfg.muted ? 0 : sysVol()); }
    else g.mode = 'ignore'; }
  if (g.mode === 'bri' || g.mode === 'vol') {
    const f = Math.min(1, Math.max(0, g.base - dy / (G.clientHeight * .7)));
    if (g.mode === 'bri') J && J.setBrightness(Math.max(.02, f)); else { if (cfg.muted && f > 0) { cfg.muted = false; v.muted = false; buildQuick(); } setVol(f); }
    hud(`<span style="display:flex;gap:10px;align-items:center">${ic(g.mode === 'bri' ? 'sun' : f ? 'vol' : 'mute')}${Math.round(f * 100)}%</span>`);
  }
  if (g.mode === 'seek') {
    g.target = Math.min(v.duration, Math.max(0, g.base + dx / G.clientWidth * 120));
    const d = Math.round(g.target - g.base), sg = `${d < 0 ? '−' : '+'}${fmt(Math.abs(d))}`;
    liveSeek(g.target); if (pvReady()) pvShow(g.target, 'sw', 0, sg);
    const h = $('#shud'); h.innerHTML = `${sg}<small>${fmt(g.target)} / ${fmt(v.duration)}</small>`; h.classList.add('on', 'low');
  }
});
const upG = e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (!g) return; clearTimeout(g.tm);
  if (g.mode === 'pinch') { if (ptrs.size < 2) { zoom = g.z; $('#shud').classList.remove('on'); g = { mode:'ignore' }; if (!ptrs.size) g = null; } return; }
  if (ptrs.size) return;
  const m = g.mode;
  if (m === 'hold') endHold();
  else if (m === 'bri' || m === 'vol') { $('#shud').classList.remove('on'); if (m === 'bri') J && J.briCommit(); }
  else if (m === 'seek') { scrubEnd(); $('#shud').classList.remove('on', 'low'); pvHide(); }
  else if (!m && e.type === 'pointerup' && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 14 && Date.now() - g.t < 500) tap(frac(e));
  g = null;
};
G.addEventListener('pointerup', upG); G.addEventListener('pointercancel', upG);

/* ---------- live frame preview while seeking (second muted decoder -> small canvas) ---------- */
const pv = $('#pv'), pvw = $('#pvw'), pvc = $('#pvc'), pvx = pvc.getContext('2d'), pvt = $('#pvt');
let pvOk = false, pvBusy = false, pvWant = -1, pvTO = 0;
function pvLoad() { pvOk = false; pvWant = -1; pvBusy = false; pv.src = furl(cur.path); }
function pvClear() { pvHide(); pvOk = false; pv.removeAttribute('src'); pv.load(); }
const pvReady = () => pvOk && pv.readyState >= 1 && !!pv.videoWidth;
pv.onloadedmetadata = () => { pvOk = true; const r = pv.videoWidth / pv.videoHeight || 1.78; let h = r < 1 ? 128 : 92, w = Math.round(h * r); if (w > 170) { w = 170; h = Math.round(w / r); }
  pvc.width = w; pvc.height = h; pvc.style.width = w + 'px'; pvc.style.height = h + 'px'; };
pv.onerror = () => { pvOk = false; };
pv.onseeked = () => { pvBusy = false; clearTimeout(pvTO); try { pvx.drawImage(pv, 0, 0, pvc.width, pvc.height); } catch (_) {} if (pvWant >= 0) pvStep(); };
function pvStep() { if (pvBusy || pvWant < 0 || Math.abs(pvWant - pv.currentTime) < .05) return;
  pvBusy = true; pv.currentTime = pvWant; clearTimeout(pvTO); pvTO = setTimeout(() => { pvBusy = false; pvStep(); }, 900); }
function pvShow(t, mode, x, label) {
  pvWant = t; pvt.textContent = (label ? label + '  •  ' : '') + fmt(t); pvw.className = 'on ' + mode;
  if (mode === 'bar') { const gr = G.getBoundingClientRect(), sr = seekEl.getBoundingClientRect(), w = pvw.offsetWidth || 170;
    pvw.style.left = Math.min(gr.width - w / 2 - 8, Math.max(w / 2 + 8, x - gr.left)) + 'px'; pvw.style.bottom = (gr.bottom - sr.top + 6) + 'px'; pvw.style.top = ''; }
  else { pvw.style.left = '50%'; pvw.style.top = 'calc(var(--st, 0px) + 12px)'; pvw.style.bottom = ''; }
  pvStep();
}
function pvHide() { pvWant = -1; pvw.className = ''; }

/* controls */
$('#pBack').onclick = () => history.back();
$('#cPlay').onclick = toggle; $('#cNext').onclick = () => next(false); $('#cPrev').onclick = prev;
$('#c10b').onclick = () => v.currentTime = Math.max(0, v.currentTime - 10);
$('#c10f').onclick = () => v.currentTime = Math.min(v.duration, v.currentTime + 10);
const seekEl = $('#seek'); let seekDrag = false;
const setSeek = f => { f = Math.min(1, Math.max(0, f || 0)); $('#sFill').style.width = f*100 + '%'; $('#sKnob').style.left = f*100 + '%'; $('#tCur').textContent = fmt(f * v.duration); };
const seekTo = e => { const r = seekEl.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width; setSeek(f); return f; };
// the player itself shows frames while you drag (live seek, audio held), and the small preview follows the finger
let seekWant = -1, scrubbing = false, scrubResume = false;
function liveSeek(t) { if (!scrubbing) { scrubbing = true; scrubResume = !v.paused; if (scrubResume) v.pause(); }
  seekWant = t; if (!v.seeking) v.currentTime = t; }
function scrubEnd() { if (!scrubbing) return; if (seekWant >= 0 && Math.abs(seekWant - v.currentTime) > .03) v.currentTime = seekWant;
  seekWant = -1; scrubbing = false; if (scrubResume) { scrubResume = false; v.play().catch(() => {}); } }
const scrub = e => { const f = Math.min(1, Math.max(0, seekTo(e))); if (!v.duration) return; const t = f * v.duration;
  liveSeek(t); if (pvReady()) pvShow(t, 'bar', e.clientX); };
seekEl.onpointerdown = e => { seekDrag = true; seekEl.classList.add('drag'); seekEl.setPointerCapture(e.pointerId); scrub(e); };
seekEl.onpointermove = e => seekDrag && scrub(e);
seekEl.onpointerup = e => { if (!seekDrag) return; scrub(e); seekDrag = false; seekEl.classList.remove('drag'); scrubEnd(); pvHide(); showUI(); };
seekEl.onpointercancel = () => { seekDrag = false; seekEl.classList.remove('drag'); scrubEnd(); pvHide(); };

/* volume / brightness sliders, instant mute (native stream volume: no audio-buffer lag) */
const sysVol = () => J ? J.getVolume() : v.volume;
const setVol = f => { if (J) J.setVolume(f); else v.volume = f; };
function setMute(m) { if (m === cfg.muted) return; cfg.muted = m; v.muted = m;
  if (m) { const c = sysVol(); if (c > 0) cfg.preVol = c; setVol(0); } else setVol(cfg.preVol > 0 ? cfg.preVol : .5);
}

/* lock / aspect / pip */
function setLock(on, quiet) { if (on === locked) return; locked = on; $('#player').classList.toggle('locked', on);
  if (on) { endHold(); clearTimeout(hideT); ui.classList.remove('show'); } else if (!quiet) showUI();
  if (!quiet) toast(on ? 'Screen locked' : 'Unlocked'); }
$('#cLock').onclick = () => setLock(true); $('#lk').onclick = () => setLock(false);
const ASP = [['fit', 'Fit to screen'], ['stretch', 'Stretch'], ['crop', 'Crop (fill)'], ['orig', '100%']];
$('#cAsp').onclick = () => pop('Aspect ratio', ASP.map(([k, l]) => [l, aspect === k, () => { setAspect(k); cfg.aspect = k; }]));
$('#cPip').onclick = () => { if (!J) return toast('Picture in picture unavailable'); J.setVideoSize(v.videoWidth, v.videoHeight); if (!J.enterPip()) toast('Picture in picture not supported'); };
window.__pip = on => { pipOn = on; $('#player').classList.toggle('pip', on); applySub(); if (!on) showUI(); };
window.__pipAct = a => { if (!open) return; if (a === 'prev') prev(); else if (a === 'next') next(false); else if (v.paused) v.play().catch(() => {}); else { noResume = true; v.pause(); } };
window.__seekBy = d => { if (open && v.duration) v.currentTime = Math.min(v.duration, Math.max(0, v.currentTime + d)); };

/* quick icons row: 4 visible + ">" ; long-press & drag to reorder */
const QB = {
  speed:{ i:() => 'speed', act:() => cfg.speed !== 1, badge:() => cfg.speed !== 1 ? cfg.speed + 'x' : '', tap:() => pop('Playback speed', [.5, .75, 1, 1.25, 1.5, 2].map(s => [s + 'x', cfg.speed === s, () => { cfg.speed = s; v.playbackRate = s; }])) },
  orient:{ i:() => ori === 'landscape' ? 'land' : 'port', act:() => false, tap:() => { oriUser = true; ori = ori === 'landscape' ? 'portrait' : 'landscape'; J && J.setOrientation(ori); toast(ori === 'landscape' ? 'Landscape' : 'Portrait'); } },
  shuffle:{ i:() => 'shuffle', act:() => cfg.shuffle, tap:() => { cfg.shuffle = !cfg.shuffle; playedSet = new Set([cur._k]); toast('Shuffle ' + (cfg.shuffle ? 'on' : 'off')); } },
  loop:{ i:() => cfg.loop === 'one' ? 'loop1' : 'loop', act:() => cfg.loop !== 'off', tap:() => { cfg.loop = { off:'all', all:'one', one:'off' }[cfg.loop]; v.loop = cfg.loop === 'one'; J && J.setLoop && J.setLoop(cfg.loop); toast({ off:'Loop off', all:'Loop playlist', one:'Loop this video' }[cfg.loop]); } },
  bg:{ i:() => 'phones', act:() => cfg.bg, tap:() => { cfg.bg = !cfg.bg; J && J.bg(cfg.bg); if (!cfg.bg && !open) stopBg(); toast('Background play ' + (cfg.bg ? 'on' : 'off')); } },
  sleep:{ i:() => 'timer', act:() => !!(sleep.end || sleep.eov), badge:() => sleep.eov ? 'end' : sleep.end ? Math.ceil((sleep.end - Date.now()) / 60000) + 'm' : '',
    tap:() => pop('Sleep timer', [['Off', !sleep.end && !sleep.eov, () => clearSleep()], ...[5, 10, 15, 30, 60].map(m => [m + ' min', false, () => setSleep(m)]), ['End of video', sleep.eov, () => { clearSleep(); sleep.eov = true; slpUI(); }]]) },
  mute:{ i:() => cfg.muted ? 'mute' : 'vol', act:() => cfg.muted, tap:() => setMute(!cfg.muted) }
};
if (J && J.desktop) delete QB.orient;   // no screen rotation on a PC
function buildQuick() {
  if (sorting) return;
  const row = $('#qrow'); const all = row.classList.contains('all');
  row.innerHTML = cfg.qo.filter(k => QB[k]).map(k => { const b = QB[k], t = b.badge ? b.badge() : '';
    return `<button class="qc${b.act() ? ' act' : ''}" data-k="${k}">${ic(b.i())}${t ? `<small>${t}</small>` : ''}</button>`; }).join('');
  row.classList.toggle('all', all);
}
$('#qrow').addEventListener('click', e => { const b = e.target.closest('.qc'); if (!b) return; vib(); QB[b.dataset.k].tap(); save(); buildQuick(); showUI(); });
$('#qmore').onclick = () => { $('#qrow').classList.toggle('all'); $('#qmore').classList.toggle('open'); showUI(); };
sortable($('#qrow'), '.qc', '.qc', 'x', 350, order => { cfg.qo = order; save(); });
setInterval(() => open && buildQuick(), 30000);

/* sleep timer */
let slpI = 0;
function slpUI() {   // countdown pill under the quick buttons
  const el = $('#slp'), on = !!(sleep.end || sleep.eov); el.hidden = !on;
  if (!on) { clearInterval(slpI); slpI = 0; return; }
  const set = () => { el.innerHTML = ic('timer') + `<span>${sleep.eov ? 'Stops after this video' : fmt(Math.max(0, Math.ceil((sleep.end - Date.now()) / 1000)))}</span>`; };
  set(); if (!slpI) slpI = setInterval(() => { if (sleep.end || sleep.eov) set(); else slpUI(); }, 1000); }
function clearSleep() { clearTimeout(sleep.t); sleep.end = 0; sleep.eov = false; slpUI(); }
function setSleep(m) { clearSleep(); sleep.end = Date.now() + m * 60000; sleep.t = setTimeout(() => { const s = v.volume; let k = 0;
  const f = setInterval(() => { v.volume = Math.max(0, s - s * (++k / 10)); if (k >= 10) { clearInterval(f); noResume = true; v.pause(); v.volume = s; clearSleep(); buildQuick(); } }, 150); }, m * 60000); slpUI(); toast('Sleep in ' + m + ' min'); }

/* popup picker */
function pop(title, opts) {
  $('#popT').textContent = title;
  $('#popO').innerHTML = opts.map(([l, on], i) => `<button data-n="${i}" class="${on ? 'on' : ''}">${l}</button>`).join('');
  $('#popO').onclick = e => { const b = e.target.closest('button'); if (!b) return; opts[+b.dataset.n][2](); save(); history.back(); buildQuick(); };
  $('#pop').classList.add('on'); pushView(() => $('#pop').classList.remove('on'));
}
$('#pop').onclick = e => { if (e.target.id === 'pop') history.back(); };

/* panels */
function openPanel(id) {
  const el = $(id), close = () => { el.classList.remove('on'); panel = null; };
  if (panel) { $(panel).classList.remove('on'); stk[stk.length - 1] = close; } else pushView(close);
  panel = id; el.classList.add('on'); showUI();
}
$('#pList').onclick = () => { if (panel === '#plPanel') history.back(); else { renderPlaylist(); openPanel('#plPanel'); } };
$('#pCC').onclick = () => { if (panel === '#ccPanel') history.back(); else { buildCC(); openPanel('#ccPanel'); } };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => history.back());

/* playlist */
function removeFromQueue(i) {
  Q.splice(i, 1);
  if (i === qi) { qi = Math.min(qi, Q.length - 1); load(); } else { if (i < qi) qi--; renderPlaylist(); }
}
// delete the video that is playing: move on first (that also makes the player let go of the file), then send it to the Recycle Bin
function delCurrent() {
  const x = cur; if (!x) return;
  dlg(J && J.desktop ? 'Move to Recycle Bin?' : 'Delete from phone?', `<p>“${esc(x.name)}” will be ${J && J.desktop ? 'moved to the Recycle Bin' : 'permanently deleted from your phone'}.</p>`,
    [['Cancel'], ['Delete', () => {
      const id = x.id;
      if (Q.length > 1) removeFromQueue(qi); else { v.pause(); closePlayer(); }
      setTimeout(() => { J && J.deleteVideos(JSON.stringify([id])); }, 500);
    }, 'dn']]);
}
function renderPlaylist() {
  if (sorting) { setTimeout(renderPlaylist, 300); return; }
  $('#plCount').textContent = Q.length + ' videos';
  $('#plList').innerHTML = Q.map((q, i) => `<div class="pi${i === qi ? ' cur' : ''}" data-k="${q._k}">
    <button class="ib sm dh">${ic('drag')}</button><div class="th" style="width:92px" data-t="${q.id}"><div class="ph">${ic('film')}</div><img data-id="${q.id}" src="${turl(q.id)}" alt=""><span class="len">${fmt(q.dur/1000)}</span></div>
    <div class="info"><div class="nm">${esc(q.name)}</div></div><button class="ib sm rm">${ic('trash')}</button></div>`).join('');
  $('#plList').querySelectorAll('.th').forEach(t => want.add(+t.dataset.t)); flushThumbs();
}
$('#plList').addEventListener('click', e => {
  const row = e.target.closest('.pi'); if (!row || e.target.closest('.dh')) return;
  const i = Q.findIndex(q => q._k == row.dataset.k);
  if (e.target.closest('.rm')) {
    if (Q.length === 1) { history.back(); return; }
    removeFromQueue(i);
    return;
  }
  if (i === qi) return;               // already playing: do nothing
  qi = i; load();
});
sortable($('#plList'), '.pi', '.dh', 'y', 0, order => {
  const k = Q[qi]._k; Q = order.map(o => Q.find(q => q._k == o)); qi = Q.findIndex(q => q._k === k); renderPlaylist();
});

/* ---------- subtitles ----------
   Remembered per video (stored natively): the selected track (off / embedded / sibling file / added file)
   and every subtitle file the user added. Embedded text tracks are extracted natively (MediaExtractor). */
let subs = [], subEl = $('#sub'), subRun = false, lastCue = -2, subDrag = false;
let subList = { emb:[], ext:[] }, subStore = { sel:null, files:[] };
const tsec = (h, m, s, f) => (+h || 0) * 3600 + +m * 60 + +s + parseFloat('0.' + (f || '0'));
const decodeSub = buf => { const u = new Uint8Array(buf);
  if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(u);
  if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(u);
  try { return new TextDecoder('utf-8', { fatal:true }).decode(u); } catch (_) { return new TextDecoder('windows-1252').decode(u); } };
function parseSubs(t) {
  t = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const out = [];
  const clean = x => x.replace(/\{[^}]*\}/g, '').replace(/<[^>]*>/g, '').replace(/\\N/gi, '\n').replace(/&nbsp;/g, ' ').trim();
  if (/^\s*\[Script Info\]/im.test(t)) {
    let ev = false, f = null;
    for (const l of t.split('\n')) {
      if (/^\s*\[/.test(l)) ev = /^\s*\[Events\]/i.test(l);
      if (!ev) continue;
      if (/^Format:/i.test(l)) { f = l.slice(7).split(',').map(x => x.trim().toLowerCase()); continue; }
      if (!/^Dialogue:/i.test(l)) continue;
      const p = l.slice(9).split(','), si = f ? f.indexOf('start') : 1, ei = f ? f.indexOf('end') : 2, ti = f ? f.indexOf('text') : 9;
      if (si < 0 || ei < 0 || ti < 0 || p.length <= ti) continue;
      const raw = p.slice(ti).join(','); if (/\{[^}]*\\p[1-9]/.test(raw)) continue;   // vector drawings
      const a = p[si].match(/(\d+):(\d+):(\d+)[.](\d+)/), b = p[ei].match(/(\d+):(\d+):(\d+)[.](\d+)/), tx = clean(raw); if (!a || !b || !tx) continue;
      out.push({ s:tsec(a[1], a[2], a[3], a[4]), e:tsec(b[1], b[2], b[3], b[4]), t:tx });
    }
  } else for (const blk of t.split(/\n\s*\n/)) {
    const ln = blk.split('\n'), i = ln.findIndex(l => l.includes('-->')); if (i < 0) continue;
    const m = ln[i].match(/(?:(\d+):)?(\d+):(\d+)[.,](\d+)\s*-->\s*(?:(\d+):)?(\d+):(\d+)[.,](\d+)/); if (!m) continue;
    const tx = clean(ln.slice(i + 1).join('\n')); if (tx) out.push({ s:tsec(m[1], m[2], m[3], m[4]), e:tsec(m[5], m[6], m[7], m[8]), t:tx });
  }
  return out.sort((a, b) => a.s - b.s);
}
const fetchSub = async p => { const r = await fetch(furl(p)); if (!r.ok) throw 0; return decodeSub(await r.arrayBuffer()); };
function saveSub() { if (J && cur) try { J.subPut(cur.path, JSON.stringify(subStore)); if (subStore.files.length) { aflag.add(cur.path); paintSb(cur.path); } } catch (_) {} }
// global default (applies only to videos with no saved choice of their own): { mode:'on'|'off', lang }
const subLangOk = (a, b) => !!a && !!b && String(a).toLowerCase().slice(0, 2) === String(b).toLowerCase().slice(0, 2);
function rememberSubPref(sel) {
  const p = cfg.subPref || {}; let lang = p.lang;
  if (sel.k === 'emb') { const t = subList.emb.find(x => x.i === sel.idx); if (t && t.lang) lang = t.lang; }
  cfg.subPref = sel.k === 'off' ? { mode:'off', lang } : { mode:'on', lang }; save();
}
function useSub(sel, user) {
  const me = cur; subStore.sel = sel; subs = []; lastCue = -2; subEl.style.display = 'none';
  const ok = (arr, msg) => { if (me !== cur || subStore.sel !== sel) return; subs = arr; lastCue = -2; if (user) toast(arr.length ? msg : 'Could not read subtitles'); };
  if (user) { saveSub(); rememberSubPref(sel); }
  if (J && J.subSel) J.subSel(sel.k === 'emb' ? sel.idx : -1);   // native engine (mpv) draws embedded subtitles itself; -1 = none
  if (sel.k === 'file') { const f = subStore.files[sel.i]; ok(f ? parseSubs(f.text) : [], 'Subtitles loaded'); }
  else if (sel.k === 'ext') fetchSub(sel.path).then(t => ok(parseSubs(t), 'Subtitles loaded')).catch(() => ok([], ''));
  else if (sel.k === 'emb') { if (J && !J.subSel) J.subExtract(me.path, sel.idx); }
  else if (user) toast('Subtitles off');
  buildCCList();
}
async function autoSub() {
  const me = cur; subs = []; lastCue = -2; subList = { emb:[], ext:[] }; subStore = { sel:null, files:[] };
  try { const s = J && await J.subGet(me.path); if (s) { const o = JSON.parse(s); subStore.files = o.files || []; if (o.sel) useSub(o.sel, false); } } catch (_) {}
  const base = me.path.replace(/\.[^./]+$/, '');
  try { subList.ext = JSON.parse((J && await J.subSiblings(me.path)) || '[]'); } catch (_) {}
  if (!subList.ext.length) for (const x of ['.srt', '.vtt', '.ass']) { try { await fetchSub(base + x); subList.ext.push(base + x); } catch (_) {} if (me !== cur) return; }
  if (me !== cur) return;
  J && J.subTracks(me.path);
  if (!subStore.sel && subList.ext.length && !(cfg.subPref && cfg.subPref.mode === 'off')) { const p = subList.ext.find(q => q.replace(/\.[^./]+$/, '') === base) || subList.ext[0]; useSub({ k:'ext', path:p }, false); }
  buildCCList();
}
window.__subTracks = (path, arr) => { if (!cur || cur.path !== path) return; subList.emb = arr;
  if (!subStore.sel && arr.length && !(cfg.subPref && cfg.subPref.mode === 'off')) { const pl = cfg.subPref && cfg.subPref.lang; useSub({ k:'emb', idx:(arr.find(t => subLangOk(t.lang, pl)) || arr[0]).i }, false); } else buildCCList(); };
window.__subCues = (path, idx, arr) => { const s = subStore.sel; if (!cur || cur.path !== path || !s || s.k !== 'emb' || s.idx !== idx) return;
  subs = arr.sort((a, b) => a.s - b.s); lastCue = -2; if (!subs.length) toast('No readable text in this subtitle track'); };
function buildCCList() {
  const sel = subStore.sel || { k:'off' }, it = [['Off', sel.k === 'off', { k:'off' }]];
  subList.emb.forEach(t => it.push([`Embedded · ${t.lang || 'Track ' + (t.i + 1)}`, sel.k === 'emb' && sel.idx === t.i, { k:'emb', idx:t.i }]));
  subList.ext.forEach(p => it.push([p.split('/').pop(), sel.k === 'ext' && sel.path === p, { k:'ext', path:p }]));
  subStore.files.forEach((f, i) => it.push([f.name + ' (added)', sel.k === 'file' && sel.i === i, { k:'file', i }]));
  const L = $('#ccList'); L.innerHTML = it.map(([l, on], n) => `<button class="sl${on ? ' on' : ''}" data-n="${n}"><i></i><span>${esc(l)}</span></button>`).join('');
  L.onclick = e => { const b = e.target.closest('.sl'); if (b) useSub(it[+b.dataset.n][2], true); };
}
// subtitle sits above the seek bar while overlays are visible, and returns to its own height when they hide
const seekLift = () => { const r = seekEl.getBoundingClientRect(); return r.height ? Math.max(0, G.clientHeight - r.top + 8) : 0; };
function applySub() {
  const s = cfg.sub, st = subEl.style, lift = ui.classList.contains('show') && !subDrag ? seekLift() : 0;
  const mini = $('#player').classList.contains('pip'), bot = mini ? 13 : s.bottom;
  st.fontSize = (mini ? 12 : s.size) + 'px'; st.color = s.color; st.background = s.bg === 'none' ? 'transparent' : s.bg === 'dim' ? '#000000a8' : '#000';
  st.fontFamily = { Montserrat:'Montserrat,sans-serif', Sans:'system-ui,sans-serif', Serif:'Georgia,serif', Mono:'monospace' }[s.font];
  st.bottom = Math.max(bot, lift) + 'px';
  if (J && J.subStyle) J.subStyle({ size:mini ? 12 : s.size, color:s.color, bg:s.bg, font:s.font, bottom:Math.max(bot, lift) });   // same look for subtitles the native engine draws
}
function startSubLoop() { if (subRun) return; subRun = true; requestAnimationFrame(subLoop); }
function subLoop() {
  if (!open) { subRun = false; return; }
  const t = v.currentTime; let txt = '';
  for (let i = 0; i < subs.length && subs[i].s <= t; i++) if (subs[i].e >= t) txt += (txt ? '\n' : '') + subs[i].t;
  if (txt !== lastCue) { lastCue = txt; subEl.textContent = txt; subEl.style.display = txt ? '' : 'none'; }
  requestAnimationFrame(subLoop);
}
function addSubFile(name, text) {
  if (!parseSubs(text).length) return toast('Could not read subtitles');
  let i = subStore.files.findIndex(x => x.name === name); if (i >= 0) subStore.files[i] = { name, text }; else i = subStore.files.push({ name, text }) - 1;
  useSub({ k:'file', i }, true); }
/* ---- online search (SubDL: free API key, pasted once) ---- */
function guessQuery(n, isFile) {
  n = n.replace(/\((\d{4})\)/g, ' $1 '); if (isFile) n = n.replace(/\.[^.]+$/, '');
  n = n.replace(/[._]+/g, ' ').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ');
  let season = 0, episode = 0, year = 0, t = n; const m = n.match(/\bS(\d{1,2})\s?E(\d{1,3})\b/i) || n.match(/\b(\d{1,2})x(\d{2,3})\b/i);
  if (m) { season = +m[1]; episode = +m[2]; t = n.slice(0, m.index); }
  else { const y = n.match(/\b(19|20)\d{2}\b/); if (y && y.index > 0) { year = +y[0]; t = n.slice(0, y.index); } }
  t = t.replace(/\b(2160p|1080p|720p|480p|360p|240p|4k|uhd|web[- ]?dl|webrip|hdrip|bluray|brrip|dvdrip|hdtv|x26[45]|h26[45]|hevc|aac|ac3|10bit)\b.*$/i, '').replace(/-+/g, ' ').replace(/\s+/g, ' ').trim();
  return { q:t || n.trim(), season, episode, year, shown:(t || n.trim()) + (m ? ` S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}` : '') };
}
const LANGS = [['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['pt', 'Portuguese'], ['de', 'German'], ['it', 'Italian'], ['ar', 'Arabic'], ['tr', 'Turkish'], ['ru', 'Russian'], ['nl', 'Dutch'], ['pl', 'Polish'], ['sv', 'Swedish'], ['hi', 'Hindi'], ['id', 'Indonesian'], ['zh', 'Chinese'], ['ja', 'Japanese'], ['ko', 'Korean']];
let osTok = 0, osPick = null, osEp = '', osChipQ = [];
$('#osL').innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
function osChips() {   // suggestion from the file name + recent searches (the field itself always starts empty)
  const g = cur ? guessQuery(cur.name, true).shown : ''; osChipQ = [...(g ? [g] : []), ...(cfg.osRecent || []).filter(x => x !== g).slice(0, 4)];
  $('#osChips').innerHTML = osChipQ.map((x, i) => `<button class="chip${i === 0 && g ? ' sug' : ''}" data-n="${i}">${esc(x)}</button>`).join('');
  $('#osClr').hidden = !(cfg.osRecent || []).length; }
$('#osClr').onclick = () => { cfg.osRecent = []; save(); osChips(); };
$('#osChips').onclick = e => { const b = e.target.closest('.chip'); if (b) { $('#osQ').value = osChipQ[+b.dataset.n]; osSearch(); } };
function osReset() { $('#ccOn').hidden = true; $('#osQ').value = ''; $('#osRes').innerHTML = ''; }
$('#ccWeb').onclick = () => { const opening = $('#ccOn').hidden; osReset(); if (opening) { $('#ccOn').hidden = false; $('#osL').value = cfg.subLang || 'en'; osChips(); } };
new MutationObserver(() => { if (!$('#ccPanel').classList.contains('on')) osReset(); }).observe($('#ccPanel'), { attributes:true, attributeFilter:['class'] });
function osSearch() {
  if (!J) return toast('Search needs the Android app');
  const raw = $('#osQ').value.trim(); if (!raw) return; if (!SUBDL_KEY) { $('#osRes').innerHTML = '<p class="hint">Online search is not set up in this build.</p>'; return; }
  const g = guessQuery(raw, false), lang = $('#osL').value; cfg.subLang = lang; cfg.osRecent = [raw, ...(cfg.osRecent || []).filter(x => x !== raw)].slice(0, 4); save();
  osEp = g.season ? `s${String(g.season).padStart(2, '0')}e${String(g.episode).padStart(2, '0')}` : '';
  osTok++; $('#osRes').innerHTML = '<p class="hint">Searching…</p>'; J.subSearch(osTok, g.q, lang, g.season, g.episode, g.year, SUBDL_KEY);
}
$('#osGo').onclick = osSearch; $('#osQ').onkeydown = e => { if (e.key === 'Enter') osSearch(); };
const osErr = e => /can'?t find|not found|no (movie|result)/i.test(e) ? "Can't find movie or show. Try typing something else." : /HTTP (401|403)|api.?key|invalid|unauthor/i.test(e) ? 'SubDL did not accept the request: ' + e.replace(/^api: /, '').slice(0, 110) + ' (the API key is set in ui/keys.js; rebuild after changing it)' : /HTTP 429|limit/i.test(e) ? 'Daily search limit reached. Try again tomorrow.'
  : /resolve|timed out|connect|network|SSL|socket/i.test(e) ? 'Could not reach the internet.' : 'Subtitle service error: ' + e.slice(0, 90);
window.__subResults = (tok, arr, err) => { if (tok !== osTok) return; const L = $('#osRes');
  if (err) { L.innerHTML = `<p class="hint">${esc(osErr(err))}</p>`; return; }
  if (!arr.length) { L.innerHTML = '<p class="hint">No subtitles found. Try a shorter title or another language.</p>'; return; }
  L.innerHTML = arr.map((r, i) => `<button class="sr" data-i="${i}"><b>${esc(r.title || 'Subtitle')}${r.year ? ' (' + esc(r.year) + ')' : ''}</b><small>${esc(r.lang || '')}${r.rel ? ' · ' + esc(r.rel) : ''}</small></button>`).join('');
  L.onclick = e => { const b = e.target.closest('.sr'); if (!b) return; const r = arr[+b.dataset.i]; osPick = { tok:++osTok, name:`${r.title || 'Subtitle'} · ${r.lang || ''} (online).srt` }; toast('Downloading…'); J.subFetch(osPick.tok, r.id, osEp); };
};
window.__subFetched = (tok, b64, err) => { if (!osPick || tok !== osPick.tok) return; const nm = osPick.name; osPick = null;
  if (err || !b64) return toast('Download failed');
  try { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); addSubFile(nm, decodeSub(u.buffer)); } catch (_) { toast('Download failed'); } };
let subPicking = false;   // the file picker is another activity: keep audio running through it, even with background play off
const pickDone = () => setTimeout(() => { if (!subPicking) return; subPicking = false; J && J.bg(cfg.bg); }, 500);
$('#ccOpen').onclick = () => { subPicking = true; J && J.bg(true); $('#subfile').click(); };
$('#subfile').addEventListener('cancel', pickDone);
$('#subfile').onchange = e => { pickDone(); const f = e.target.files[0]; e.target.value = ''; if (!f || !cur) return;
  f.arrayBuffer().then(b => addSubFile(f.name, decodeSub(b))).catch(() => toast('Could not open file')); };
function buildCC() {
  const s = cfg.sub; buildCCList(); $('#rSize').value = s.size; $('#rBot').value = s.bottom; $('#vSize').textContent = s.size + 'px'; $('#vBot').textContent = s.bottom + 'px';
  seg($('#ccFont'), ['Montserrat', 'Sans', 'Serif', 'Mono'].map(f => [f, f]), s.font, k => { s.font = k; applySub(); save(); buildCC(); });
  seg($('#ccBg'), [['none', 'Transparent'], ['dim', 'Dim'], ['solid', 'Solid']], s.bg, k => { s.bg = k; applySub(); save(); buildCC(); });
  $('#ccColor').innerHTML = ['#ffffff', '#ffe14d', '#3ec3ee', '#7dff8a', '#ff7ab8'].map(c => `<button data-c="${c}" class="${c === s.color ? 'on' : ''}" style="background:${c}"></button>`).join('');
  $('#ccColor').onclick = e => { const b = e.target.closest('button'); if (b) { s.color = b.dataset.c; applySub(); save(); buildCC(); } };
}
$('#rSize').oninput = e => { cfg.sub.size = +e.target.value; $('#vSize').textContent = e.target.value + 'px'; applySub(); save(); };
$('#rBot').oninput = e => { cfg.sub.bottom = +e.target.value; $('#vBot').textContent = e.target.value + 'px'; applySub(); save(); };
// subtitle is draggable up/down only (always horizontally centred)
subEl.addEventListener('pointerdown', e => {
  if (locked) return;
  let y0 = e.clientY, b0 = cfg.sub.bottom; const t0 = Date.now(); let moved = false; dragging = true; subEl.setPointerCapture(e.pointerId);
  const mv = ev => { if (!moved && Math.abs(ev.clientY - y0) > 6) { moved = true; subDrag = true; subEl.style.transition = 'none'; b0 = parseFloat(subEl.style.bottom) || b0; y0 = ev.clientY; }
    if (moved) { cfg.sub.bottom = Math.round(Math.min(innerHeight - 80, Math.max(0, b0 - (ev.clientY - y0)))); applySub(); } };
  const up = ev => { dragging = false; subDrag = false; subEl.style.transition = ''; subEl.removeEventListener('pointermove', mv); subEl.removeEventListener('pointerup', up); subEl.removeEventListener('pointercancel', up);
    if (moved) { save(); applySub(); } else if (ev.type === 'pointerup' && Date.now() - t0 < 500) tap(frac(ev)); };
  subEl.addEventListener('pointermove', mv); subEl.addEventListener('pointerup', up); subEl.addEventListener('pointercancel', up);
});

/* ---------- boot ---------- */
window.__onScan = async list => {
  scanAll = list; const vis = splitLib();
  if (pendingRename) { const nx = list.find(y => y.id === pendingRename.id), old = pendingRename.old;
    if (nx && nx.path !== old) { pendingRename = null;
      const pr = await inv('get_progress', { path:old }); if (pr) await inv('save_progress', { path:nx.path, pos:pr.pos, dur:pr.dur });
      J && J.subMove(old, nx.path); cfg.hist = (cfg.hist || []).map(p => p === old ? nx.path : p); pls.forEach(p => p.paths = p.paths.map(q => q === old ? nx.path : q)); savePl(); save(); } }
  await inv('sync_library', { videos:vis }); render(false); runExt(); if (J) J.thumbs(JSON.stringify(vis.slice(0, 24).map(x => x.id))); };
let pendingExt = '';
function runExt() { const p = pendingExt; if (!p) return; pendingExt = '';
  try { const fr = J && J.takeResume ? J.takeResume() : 0; if (fr > 0) forceRs = fr / 1000; } catch (_) {}
  const x = lib.get(p) || { id:0, path:p, name:p.split('/').pop().replace(/\.[^.]+$/, ''), size:0, dur:0, w:0, h:0, date:0 };
  // app reopened over native playback: bring back the exact queue that was playing
  try { const qj = J && J.takeQueue ? J.takeQueue() : ''; if (qj) { const nq = JSON.parse(qj), qq = nq.map(e => lib.get(e.p) || { id:e.i || 0, path:e.p, name:e.n, size:0, dur:0, w:0, h:0, date:0 }), at = qq.findIndex(f => f.path === p);
    if (at >= 0) { openPlayer(qq.map(asItem), at); return; } } } catch (_) {}
  const sib = lib.get(p) ? [...lib.values()].filter(f => dir(f.path) === dir(p)).sort(byName) : [x];
  openPlayer(sib.map(asItem), Math.max(0, sib.findIndex(f => f.path === p))); }
window.__showPlayer = () => { if (cur && !open && bgPlay) reopenBg(); };
window.__openExt = () => { const p = J && J.takeOpen(); if (!p) return; pendingExt = p; if (lib.size) runExt(); else setTimeout(runExt, 1200); };
window.__libChanged = () => J && J.hasPermission() && J.scan();
window.__resume = () => { if (J && J.hasPermission()) { $('#perm').hidden = true; J.scan(); } };
window.__onPerm = ok => { if (ok) { $('#perm').hidden = true; J.scan(); } };
$('#allow').onclick = () => J && J.requestPermission();

(async () => {
  if (J) try { const o = JSON.parse(J.subFlags() || '{}'); for (const k in o) sflag.set(k, o[k]); } catch (_) {}
  try { const s = await inv('kv_get', { key:'cfg' }); if (s) { const c = JSON.parse(s); cfg = { ...cfg, ...c, sub:{ ...cfg.sub, ...(c.sub || {}) } }; if (!c.bgAuto) { cfg.bg = true; cfg.bgAuto = true; }
    const miss = Object.keys(QB).filter(k => !cfg.qo.includes(k)); cfg.qo = cfg.qo.filter(k => QB[k]).concat(miss); } } catch (_) {}
  if (cfg.mode === 'pl' || cfg.mode === 'hid') cfg.mode = 'all'; applyFont();
  try { const h = await inv('kv_get', { key:'hid' }); if (h) hid = { f:[], v:[], ...JSON.parse(h) }; } catch (_) {}
  try { const p = await inv('kv_get', { key:'pl' }); if (p) pls = JSON.parse(p); } catch (_) {}
  if (J) { if (J.hasPermission()) J.scan(); else $('#perm').hidden = false; }
  window.__openExt();
  const sp = $('#splash'); setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 600); }, 1700);
})();

/* ---------- long-press tooltips for buttons ---------- */
(() => {
  const BYID = { up:'Back', bPl:'Playlists', bSearch:'Search', bView:'View options', qx:'Clear search', fab:'Play',
    sAll:'Select all', sPl:'Add to playlist', sPlay:'Play selected', sHide:'Hide', sUnh:'Unhide', sDel:'Delete', sInfo:'Info',
    pBack:'Back', pList:'Now playing', pCC:'Subtitles', qmore:'More controls', cPrev:'Previous video', c10b:'Back 10 seconds',
    c10f:'Forward 10 seconds', cNext:'Next video', cAsp:'Aspect ratio', cPip:'Picture in picture' };
  const QL = { speed:'Playback speed', orient:'Rotate screen', shuffle:'Shuffle', loop:'Loop', bg:'Background play', sleep:'Sleep timer', mute:'Mute' };
  const label = b => {
    if (b.id === 'cPlay') return v.paused ? 'Play' : 'Pause';
    if (b.id === 'cLock' || b.id === 'lk') return locked ? 'Unlock controls' : 'Lock controls';
    if (b.classList.contains('qc')) return QL[b.dataset.k];
    if (b.dataset.close !== undefined) return 'Close';
    return BYID[b.id] || (b.id === 'allow' ? '' : '');
  };
  let tip, tm = 0, p0 = null, hideT2 = 0;
  const hide = () => { clearTimeout(tm); tm = 0; if (tip) tip.classList.remove('on'); };
  const show = (b, t) => {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip); }
    tip.textContent = t; tip.classList.add('on');
    const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    let y = r.top - h - 10; if (y < 8) y = r.bottom + 10;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    vib(); clearTimeout(hideT2); hideT2 = setTimeout(hide, 1600);
  };
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('button.ib, button.qc, #selbar button'); hide();
    if (!b) return; p0 = { x:e.clientX, y:e.clientY };
    tm = setTimeout(() => { tm = 0; if (b.classList.contains('drag')) return; const t = label(b); if (t) { show(b, t); shown = b; } }, 420);
  }, true);
  document.addEventListener('pointermove', e => { if (tm && p0 && Math.hypot(e.clientX - p0.x, e.clientY - p0.y) > 10) hide(); }, true);
  let shown = null;
  document.addEventListener('click', e => { if (shown && e.target.closest('button') === shown) { e.stopPropagation(); e.preventDefault(); } shown = null; }, true);
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { clearTimeout(tm); tm = 0; clearTimeout(hideT2); hideT2 = setTimeout(hide, 700); }, true));
  document.addEventListener('contextmenu', e => { if (e.target.closest('button')) e.preventDefault(); }, true);
})();
})();
