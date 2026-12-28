// Pick your first car: three very different cheap cars, one of them free. Tapping a card shows that car in
// the showroom behind the cards; TAKE IT confirms. Resolves with the chosen car's id.
import { CARS } from './specs.js';
import { STARTERS } from './career.js';
import { t } from './i18n.js';

const NOTE = {
  golfo: 'The honest all-rounder. A small turbo, forgiving front-wheel drive, cheap to run and cheap to tune.',
  drei: 'The quickest of the three. Rear-wheel drive: it slides and needs care, and it takes a turbo kit best.',
  d250: 'Heavy, but the turbo diesel pulls hard, and it is built like a tank: half the damage. A taxi, and taxi work comes to those who drive one.',
};
let root = null;
export const starterOn = () => !!root;

/** show the picker; preview(id) is called when a card is chosen, so the car can be shown behind */
export function pickStarter({ gift = false, preview, click } = {}) {
  return new Promise((resolve) => {
    root = document.createElement('div'); root.className = 'starter'; root.dataset.noi18n = '';
    const cars = STARTERS.map((id) => CARS.find((c) => c.id === id));
    root.innerHTML = `<div class="st-box"><div class="tiny">${gift ? t('NEW · A FREE CAR FOR YOU') : t('YOUR FIRST CAR')}</div>
      <h2>${t('Pick one of three')}</h2><div class="muted st-lead">${t(gift ? 'Every car now drives like the real one, and prices went up: the fast cars are a long climb. Here is a cheap one to start from, on the house.' : 'Everyone starts at the bottom. Choose the car you will grind in, then tune it and work your way up.')}</div>
      <div class="st-cards">${cars.map((c) => `<button class="st-card" data-id="${c.id}"><b>${c.name}</b><small>${t(c.sub)}</small>
        <div class="st-specs"><span><i>${c.ps}</i>PS</span><span><i>${c.zeroTo100.toFixed(1)}</i>0–100 s</span><span><i>${c.vmax}</i>km/h</span></div>
        <div class="st-drive">${t(c.awd ? 'all-wheel drive' : c.fwd ? 'front-wheel drive' : 'rear-wheel drive')}</div><p>${t(NOTE[c.id])}</p></button>`).join('')}</div>
      <button class="primary st-take" disabled>${t('TAKE IT')}</button></div>`;
    document.body.appendChild(root); document.body.classList.add('st-open');
    let pick = null; const take = root.querySelector('.st-take');
    for (const b of root.querySelectorAll('.st-card')) b.onclick = () => {
      click?.(); pick = b.dataset.id; for (const o of root.querySelectorAll('.st-card')) o.classList.toggle('on', o === b);
      take.disabled = false; take.textContent = t('TAKE IT') + ' · ' + CARS.find((c) => c.id === pick).name; preview?.(pick);
    };
    take.onclick = () => { if (!pick) return; click?.(); root.remove(); root = null; document.body.classList.remove('st-open'); resolve(pick); };
  });
}
