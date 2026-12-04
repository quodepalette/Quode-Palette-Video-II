/* Quode Palette Video for Windows: desktop extras. Loaded after app.js.
 *
 *   1. tooltips      instant, styled hover labels instead of the browser's slow, unreliable `title` ones
 *   2. right-click   a menu inside the player: play/pause, stop, previous, next, add to playlist, remove from queue, info, delete, quit
 *   3. E key         tap = one frame forward (Shift+E = one back), hold = play, release = stop on that frame
 */
(function () {
  'use strict';
  const J = window.JoErl;
  if (!J || !J.desktop) return;                       // desktop only (the phone app shares this UI)
  const $ = s => document.querySelector(s);
  const inv = (c, a) => window.__TAURI__.core.invoke(c, a);
  const toast = m => window.__toast && window.__toast(m);
  const player = () => window.__v || $('#v');
  const Q = () => window.__qpv;
  const playerOn = () => { const q = Q(), P = $('#player'); return !!(q && q.open && q.cur && P && !P.hidden); };

  /* ---------------------------------------------------------------- 1. tooltips */
  const BYCLASS = { dots: 'More options', rm: 'Remove from queue', dh: 'Drag to reorder' };
  const tip = document.createElement('div');
  tip.id = 'qtip'; document.body.append(tip);
  let tipEl = null, tipTimer = 0;

  function labelOf(el) {
    if (el.hasAttribute('title')) { el.dataset.tip = el.getAttribute('title'); el.removeAttribute('title'); }   // silence the native tooltip
    if (el.dataset.tip) return el.dataset.tip;
    const l = window.__tipLabel && window.__tipLabel(el);
    if (l) return l;
    if (el.tagName === 'BUTTON') { for (const c in BYCLASS) if (el.classList.contains(c)) return BYCLASS[c]; return el.getAttribute('aria-label') || ''; }
    return '';
  }
  function hideTip() { tipEl = null; clearInterval(tipTimer); tip.classList.remove('on'); }
  function showTip(el, text) {
    const m = /^(.*?)\s*\(([^()]{1,14})\)\s*$/.exec(text);          // "Fullscreen (F)" -> label + key chip
    tip.textContent = '';
    const s = document.createElement('span'); s.textContent = m ? m[1] : text; tip.append(s);
    if (m) { const k = document.createElement('kbd'); k.textContent = m[2]; tip.append(k); }
    tip.style.transform = 'translate(-9999px,0)'; tip.classList.add('on');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, M = 8;
    const x = Math.max(M, Math.min(innerWidth - w - M, r.left + r.width / 2 - w / 2));
    let y = r.top - h - 10; if (y < M) y = Math.min(innerHeight - h - M, r.bottom + 10);
    tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    clearInterval(tipTimer);
    tipTimer = setInterval(() => {                                   // the button went away, or the player controls faded out
      const u = el.closest('#ui');
      if (!el.isConnected || !el.offsetParent || (u && !u.classList.contains('show'))) hideTip();
    }, 250);
  }
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest('[data-tip],[title],button');
    if (!el) { hideTip(); return; }
    if (el === tipEl) return;
    const t = labelOf(el);
    if (!t || el.disabled) { hideTip(); return; }
    tipEl = el; showTip(el, t);
  }, true);
  document.addEventListener('pointerout', e => { if (tipEl && !tipEl.contains(e.relatedTarget)) hideTip(); }, true);
  ['pointerdown', 'wheel', 'keydown', 'contextmenu', 'scroll', 'blur'].forEach(n => window.addEventListener(n, hideTip, true));

  /* ---------------------------------------------------------------- 2. right-click menu in the player */
  const menu = document.createElement('div');
  menu.id = 'qctx'; menu.setAttribute('role', 'menu'); document.body.append(menu);
  let mItems = [], mFocus = -1;

  function entries() {
    const q = Q(), v = player(); if (!q || !q.cur || !v) return [];
    const many = q.queue.length > 1;
    return [
      { l: v.paused ? 'Play' : 'Pause', k: 'Space', f: () => $('#cPlay').click() },
      { l: 'Stop', f: () => { v.pause(); v.currentTime = 0; window.__showUI && window.__showUI(); } },
      '-',
      { l: 'Previous', k: 'P', f: () => q.prev() },
      { l: 'Next', k: 'N', off: !q.hasNext(), f: () => q.next() },
      '-',
      { l: 'Add to playlist', f: () => q.plPicker([q.cur.path]) },
      { l: 'Remove from queue', off: !many, f: () => q.removeFromQueue(q.qi) },
      '-',
      { l: 'Info', f: () => q.infoDlg([q.cur]) },
      { l: 'Delete', dn: true, f: () => q.delCurrent() },
      '-',
      { l: 'Quit', dn: true, f: () => inv('app_quit') }
    ];
  }
  function closeMenu() { menu.classList.remove('on'); mFocus = -1; }
  function focusItem(d) {
    const b = [...menu.querySelectorAll('button:not([disabled])')]; if (!b.length) return;
    mFocus = (mFocus + d + b.length) % b.length;
    b.forEach((x, i) => x.classList.toggle('f', i === mFocus));
  }
  function openMenu(x, y) {
    mItems = entries(); if (!mItems.length) return;
    menu.textContent = '';
    mItems.forEach((it, i) => {
      if (it === '-') { menu.append(document.createElement('hr')); return; }
      const b = document.createElement('button'); b.dataset.i = i; b.disabled = !!it.off; if (it.dn) b.className = 'dn';
      const s = document.createElement('span'); s.textContent = it.l; b.append(s);
      if (it.k) { const k = document.createElement('kbd'); k.textContent = it.k; b.append(k); }
      menu.append(b);
    });
    menu.style.transform = 'translate(-9999px,0)'; menu.classList.add('on'); mFocus = -1;
    const w = menu.offsetWidth, h = menu.offsetHeight, M = 8;
    menu.style.transform = `translate(${Math.max(M, Math.min(innerWidth - w - M, x))}px,${Math.max(M, Math.min(innerHeight - h - M, y))}px)`;
    hideTip();
  }
  menu.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const it = mItems[+b.dataset.i]; closeMenu(); if (it && it.f) it.f();
  });
  menu.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerdown', e => { if (menu.classList.contains('on') && !menu.contains(e.target)) closeMenu(); }, true);
  window.addEventListener('blur', closeMenu);
  window.addEventListener('resize', closeMenu);
  document.addEventListener('contextmenu', e => {
    const P = $('#player');
    if (!P || !P.contains(e.target) || !playerOn() || e.target.closest('#plPanel,#ccPanel,#pop')) return;
    e.preventDefault(); e.stopPropagation();
    if (Q().locked) return;
    openMenu(e.clientX, e.clientY);
  }, true);
  document.addEventListener('keydown', e => {
    if (!menu.classList.contains('on')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); focusItem(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter' && mFocus >= 0) { e.preventDefault(); e.stopPropagation(); const b = menu.querySelectorAll('button:not([disabled])')[mFocus]; if (b) b.click(); }
  }, true);

  /* ---------------------------------------------------------------- 3. E: frame by frame */
  let ek = null;
  const HOLD_MS = 260;                                  // held longer than this = "play while held"
  function step(dir) {
    if (J.xpStep) return J.xpStep(dir);                 // mpv: exact frame step
    const v = player(); if (!v) return;                 // fallback: ~one frame at 24 fps
    v.pause(); v.currentTime = Math.max(0, v.currentTime + dir / 24);
  }
  const typing = e => !!(e.target && e.target.closest && e.target.closest('input,textarea,select'));
  document.addEventListener('keydown', e => {
    if (e.key !== 'e' && e.key !== 'E') return;
    if (e.ctrlKey || e.altKey || e.metaKey || typing(e) || !playerOn() || ($('#ov') && $('#ov').classList.contains('on')) || menu.classList.contains('on')) return;
    e.preventDefault();
    if (e.repeat || ek) return;                         // auto-repeat of a held key: ignore, the timer decides
    const s = ek = { back: e.shiftKey, hold: false, t: 0 };
    s.t = setTimeout(() => { if (ek !== s) return; s.hold = true; const v = player(); if (v) v.play(); }, HOLD_MS);
  }, true);
  function releaseE() {
    if (!ek) return;
    const s = ek; ek = null; clearTimeout(s.t);
    if (s.hold) { const v = player(); if (v) v.pause(); } // let go: stop on the frame that is showing
    else step(s.back ? -1 : 1);                         // quick tap: one frame
  }
  document.addEventListener('keyup', e => { if (e.key === 'e' || e.key === 'E') releaseE(); }, true);
  window.addEventListener('blur', () => { if (ek && ek.hold) { const v = player(); if (v) v.pause(); } if (ek) { clearTimeout(ek.t); ek = null; } });
})();
