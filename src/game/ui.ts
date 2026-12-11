import type { State } from './world';
import type { SpriteBank } from './sprites';
import { C } from './palette';
import { WEATHER_ICON } from './icons';

export function toast(msg: string) {
  const box = document.getElementById('toasts')!;
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 2600);
  while (box.children.length > 4) box.firstChild?.remove();
}

const modal = () => document.getElementById('modal')!;
export function openModal(title: string, html: string) {
  document.getElementById('modal-title')!.textContent = title;
  document.getElementById('modal-body')!.innerHTML = html;
  modal().classList.remove('hidden');
}
export function closeModal() { modal().classList.add('hidden'); }
export function modalOpen() { return !modal().classList.contains('hidden'); }
export function modalBody() { return document.getElementById('modal-body')!; }

let lastWeather = '';
export function updateHUD(s: State, phase: string) {
  document.getElementById('coins')!.textContent = s.coins + '¢';
  (document.getElementById('water-fill') as HTMLElement).style.width = (100 * s.water / s.waterMax) + '%';
  (document.getElementById('fert-fill') as HTMLElement).style.width = Math.min(100, s.fertilizer * 10) + '%';
  document.getElementById('day-label')!.textContent = `Day ${s.day} · ${phase}`;
  const wkey = s.weather + '|' + phase;
  if (wkey !== lastWeather) { lastWeather = wkey; document.getElementById('weather-ico')!.innerHTML = WEATHER_ICON(s.weather, phase); }
}

export interface SlotView { icon: string; count?: number; label?: string; }
export function renderHotbar(bank: SpriteBank, slots: SlotView[], sel: number, onPick: (i: number) => void) {
  const bar = document.getElementById('hotbar')!;
  bar.innerHTML = '';
  slots.forEach((sl, i) => {
    const d = document.createElement('div'); d.className = 'slot' + (i === sel ? ' sel' : '');
    const num = document.createElement('span'); num.className = 'num'; num.textContent = String(i + 1); d.appendChild(num);
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
    const g = cv.getContext('2d')!; g.imageSmoothingEnabled = false;
    const img = bank.items[sl.icon] || bank.items.seed;
    g.drawImage(img, 0, 0);
    d.appendChild(cv);
    if (sl.count !== undefined) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = String(sl.count); d.appendChild(c); }
    d.addEventListener('pointerdown', e => { e.preventDefault(); onPick(i); });
    bar.appendChild(d);
  });
}

export function setHint(text: string | null) {
  const h = document.getElementById('hint')!;
  if (!text) { h.classList.add('hidden'); return; }
  h.textContent = text; h.classList.remove('hidden');
}
