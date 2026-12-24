// Every menu fits every screen, automatically. Whenever the window changes size, a screen opens, a tab switches or
// a list fills in, each visible panel is measured against the space its screen gives it. A panel that is too tall or
// too wide is scaled down (CSS zoom, which also shrinks its layout box, so nothing overlaps) just enough to fit,
// down to 70 % so text stays readable; anything still bigger than that scrolls inside its screen as before.
const MIN = 0.7;
let queued = false;

function fitOne(panel) {
  const scr = panel.closest('.screen') || document.body;
  const cs = getComputedStyle(scr);
  const availH = scr.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const availW = scr.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  // other things sharing the screen (headers, the street hub's footer) keep their room
  let others = 0;
  if (cs.flexDirection === 'column') for (const sib of scr.children) if (sib !== panel && sib.offsetParent && getComputedStyle(sib).position !== 'absolute' && getComputedStyle(sib).position !== 'fixed') others += sib.getBoundingClientRect().height;
  panel.style.zoom = '';
  const h = Math.max(panel.scrollHeight, panel.getBoundingClientRect().height), w = Math.max(panel.scrollWidth, panel.getBoundingClientRect().width);
  if (!h || !w) return;
  const k = Math.min(1, (availH - others - 2) / h, (availW - 2) / w);
  if (k < 0.995) panel.style.zoom = Math.max(MIN, Math.floor(k * 1000) / 1000);
}

export function fitPanels() {
  queued = false;
  for (const p of document.querySelectorAll('.screen .panel')) {
    if (p.parentElement.closest('.panel')) continue;   // panels inside panels go with their parent
    if (!p.offsetParent) { if (p.style.zoom) p.style.zoom = ''; continue; }
    fitOne(p);
  }
}
// cheap check first: while driving no menu is open, and measuring would cost a layout pass every frame
const anyOpen = () => { for (const s of document.querySelectorAll('.screen')) if (!s.classList.contains('hidden')) return true; return false; };
export function scheduleFit() { if (!queued && anyOpen()) { queued = true; requestAnimationFrame(fitPanels); } }

export function initFit() {
  addEventListener('resize', scheduleFit); addEventListener('orientationchange', () => setTimeout(scheduleFit, 250));
  // screens opening and contents changing (only structure and classes: watching styles would loop on our own zoom)
  new MutationObserver(scheduleFit).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  if (document.fonts?.ready) document.fonts.ready.then(scheduleFit);
  scheduleFit();
}
