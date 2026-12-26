// The guided tour: a pointing finger that moves from button to button, a spotlight that dims the
// rest of the screen, and a bubble that says what the button is for. Used for the first-run tour
// of the main menu and for the single prompts that follow it (play the story, the first street race).
// tour(steps, { t }) resolves with how it ended: 'done', 'skip', or the id of the button pressed.
// A step is { el: '#id' or element, title, text, next: 'NEXT' label, buttons: [{ id, label, primary }], noSkip }.

const HAND = `<svg viewBox="0 0 64 80" aria-hidden="true"><path d="M27 6c0-3.3 2.7-6 6-6s6 2.7 6 6v26l2.2-.6c3.2-.8 6.4 1.1 7.3 4.3l.2.7 2-.5c3.2-.8 6.4 1.1 7.3 4.3l.3 1.1 1-.2c3.2-.6 6.3 1.5 6.9 4.7.1.5.1 1 .1 1.4V54c0 14.4-11.6 26-26 26h-4c-8.7 0-16.6-4.9-20.5-12.7L5.2 53.6c-1.5-3-.3-6.6 2.7-8.1 2.6-1.3 5.7-.6 7.5 1.6L27 59V6Z" /></svg>`;

let root = null;
function build() {
  root = document.createElement('div'); root.id = 'tour'; root.className = 'tour hidden'; root.dataset.noi18n = '';
  root.innerHTML = `<div class="tour-spot"></div><div class="tour-hand">${HAND}</div>
    <div class="tour-tip" role="dialog" aria-live="polite"><div class="tiny tour-k"></div><h3 class="tour-h"></h3><p class="tour-p"></p><div class="row tour-row"></div></div>`;
  document.body.appendChild(root);
  // nothing under the tour can be pressed: the tour decides where you go
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest('.tour-tip')) e.preventDefault(); });
}

export const tourOn = () => !!root && !root.classList.contains('hidden');

export function tour(steps, { t = (s) => s, click = () => {} } = {}) {
  if (!root) build();
  const spot = root.querySelector('.tour-spot'), hand = root.querySelector('.tour-hand'), tip = root.querySelector('.tour-tip');
  let i = 0, target = null;
  return new Promise((resolve) => {
    const place = () => {
      if (!target || !target.isConnected) return;
      const r = target.getBoundingClientRect(), W = innerWidth, H = innerHeight, pad = 6;
      Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      // the bubble's size first: the finger and the bubble go above or below the button, where there is room
      const tw = Math.min(H < 480 ? 520 : 340, W - 24); tip.style.width = tw + 'px';   // wider and shorter on a short screen
      const th = tip.offsetHeight, cx = r.left + r.width / 2, below = H - r.bottom - 10, above = r.top - 10;
      let hs = Math.max(44, Math.min(64, H * 0.11));
      const fits = (room) => room >= hs * 1.25 + th + 8;
      let up = fits(below) ? (fits(above) ? r.top + r.height / 2 < H * 0.5 : true) : fits(above) ? false : null;
      const sideL = r.left - 16 - tw, sideR = r.right + 16;
      if (up === null && (sideR + tw < W - 8 || sideL > 8)) {
        // no room above or below, but beside the button there is: the bubble there, the finger under or over it
        up = below >= above; hs = Math.max(30, Math.min(hs, ((up ? below : above) - 4) / 1.25));
        tip.style.left = (sideR + tw < W - 8 ? sideR : sideL) + 'px'; tip.style.top = Math.max(8, Math.min(H - th - 8, r.top + r.height / 2 - th / 2)) + 'px';
      } else {
        if (up === null) { up = below >= above; hs = Math.max(30, Math.min(hs, ((up ? below : above) - th - 8) / 1.25)); }   // tight: a smaller finger
        tip.style.left = Math.max(12, Math.min(W - tw - 12, cx - tw / 2)) + 'px';
        tip.style.top = Math.max(8, Math.min(H - th - 8, up ? r.bottom + hs * 1.25 + 8 : r.top - hs * 1.25 - th - 8)) + 'px';
      }
      // the finger: its tip (at 52% of the drawing's width) on the middle of the button's edge
      hand.style.width = hs + 'px'; hand.style.height = hs * 1.25 + 'px';
      hand.style.left = cx - hs * 0.52 + 'px'; hand.style.top = (up ? r.bottom + 2 : r.top - 2 - hs * 1.25) + 'px';
      hand.classList.toggle('down', !up);
    };
    const finish = (how) => { removeEventListener('resize', onResize); clearInterval(watch); root.classList.add('hidden'); resolve(how); };
    const draw = () => {
      const st = steps[i]; target = typeof st.el === 'string' ? document.querySelector(st.el) : st.el;
      if (!target || !target.offsetParent && getComputedStyle(target).position !== 'fixed') { if (++i < steps.length) draw(); else finish('done'); return; }   // that button is not on this screen
      root.querySelector('.tour-k').textContent = steps.length > 1 ? `${t('GUIDE')} · ${i + 1} / ${steps.length}` : t('GUIDE');
      root.querySelector('.tour-h').textContent = t(st.title); root.querySelector('.tour-p').textContent = t(st.text);
      const row = root.querySelector('.tour-row'); row.innerHTML = '';
      const btn = (label, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = t(label); b.onclick = (e) => { e.stopPropagation(); click(); fn(); }; row.appendChild(b); };
      if (!st.noSkip && i < steps.length - 1) btn('SKIP', 'grow', () => finish('skip'));
      if (st.buttons) for (const b of st.buttons) btn(b.label, 'grow' + (b.primary ? ' primary' : ''), () => finish(b.id));
      else btn(st.next || (i < steps.length - 1 ? 'NEXT' : 'GOT IT'), 'grow primary', () => { if (++i < steps.length) draw(); else finish('done'); });
      root.classList.remove('hidden'); tip.classList.remove('pop'); void tip.offsetWidth; tip.classList.add('pop');
      place();
    };
    const onResize = () => place(); addEventListener('resize', onResize);
    const watch = setInterval(place, 400);   // the menu may still be fitting itself to the screen
    draw();
  });
}
