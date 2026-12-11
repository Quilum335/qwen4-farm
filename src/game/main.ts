import { Renderer } from './render';
import { newState, W, H, T, idx, inB, blocked, till, clearDebris, plant, water, harvest, fertilize, newDay, orderComplete, craft, canCraft, placeBuilding, sellPrice, seedPrice, addInv, takeInv, type State } from './world';
import { CROPS, BUILDINGS, UPGRADES, RECIPES, ITEM_NAME, START, CROP_LIST, type BuildingId, type CropId, type ItemId } from './data';
import { initInput, pollAxes, consumeEdges, input, setTouch, isTouch } from './input';
import { SFX, music, unlockAudio } from './audio';
import { save, load, reset, exportSave, importSave } from './save';
import { toast, openModal, closeModal, modalOpen, modalBody, updateHUD, renderHotbar, setHint, type SlotView } from './ui';
import { TILE } from './sprites';
import { iconSVG } from './icons';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const PARAMS = new URLSearchParams(location.search);
const DEV = PARAMS.has('dev');
const AUTO = PARAMS.has('auto') || PARAMS.has('demo') || DEV;

// visible error banner (dev aid + honest bug-fix chapter)
function showErr(msg: string) {
  let el = document.getElementById('err-banner');
  if (!el) { el = document.createElement('div'); el.id = 'err-banner'; el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#8a2b1e;color:#fff;font:12px monospace;padding:6px 10px;white-space:pre-wrap;'; document.body.appendChild(el); }
  el.textContent = '⚠ ' + msg;
}
window.addEventListener('error', e => showErr(e.message + (e.error && e.error.stack ? '\n' + String(e.error.stack).split('\n').slice(0, 4).join('\n') : '')));
window.addEventListener('unhandledrejection', e => showErr(String((e as PromiseRejectionEvent).reason)));

let s: State = load() || newState();
if (DEV) { s.coins += 5000; for (const c of CROP_LIST) s.seeds[c.id] = 20; s.fertilizer = 10; }
if (PARAMS.has('demo')) setupDemo(s);
if (PARAMS.has('night')) s.time = START.dayLengthSec * 0.92;
const renderer = new Renderer(canvas);

// showcase: developed farm + evening light (also useful as "Day 145" B-roll seed)
function setupDemo(st: State) {
  st.day = 145; st.coins = 12345; st.time = START.dayLengthSec * 0.74; st.weather = 'sun';
  for (const c of CROP_LIST) st.seeds[c.id] = 99;
  st.cleared = 320; st.harvested = 480; st.earned = 20000; st.reputation = 6;
  const clearArea = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = idx(x, y); if (st.debris[i] && st.debris[i] !== 'tree') st.debris[i] = null; }
  };
  clearArea(14, 14, 26, 13);
  const put = (id: BuildingId, x: number, y: number) => { if (!st.buildings.some(b => b.id === id)) placeBuilding(st, id, x, y); };
  put('coop', 15, 15); put('mill', 30, 19); put('bakery', 36, 19); put('barrel', 26, 19); put('sprinkler', 22, 21);
  for (let k = 0; k < 4; k++) st.chickens.push({ x: (16 + k) * T, y: 18 * T, dir: k % 2 ? 1 : -1, frame: 0, t: k * .3, fed: true });
  const rows: CropId[] = ['radish', 'wheat', 'tomato', 'strawberry', 'flowerA', 'flowerB'];
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < 6; c++) {
    const x = 15 + c, y = 20 + r;
    if (st.terrain[idx(x, y)] !== 2) till(st, x, y);
    if (plant(st, x, y, rows[r])) {
      const cr = st.crops[idx(x, y)]!;
      cr.progress = CROPS[rows[r]].need * (c % 3 === 0 ? 1 : c % 3 === 1 ? .6 : .3);
      cr.watered = c % 2 === 0; st.wet[idx(x, y)] = c % 2 === 0;
    }
  }
  // pumpkin 2x2
  till(st, 26, 20); till(st, 27, 20); till(st, 26, 21); till(st, 27, 21);
  if (plant(st, 26, 20, 'pumpkin')) st.crops[idx(26, 20)]!.progress = CROPS.pumpkin.need;
  st.fertilizer = 6; st.organic = 4; st.coopEggs = 3;
  st.inv = { egg: 6, flour: 3, bread: 2, pie: 1, bouquet: 1, wheat: 8 };
}

let sel = 0;
let currentSeed: CropId = 'radish';
let placing: BuildingId | null = null;
const TOOLS = ['hoe', 'can', 'seed', 'hand', 'fert'];

function hotbar() {
  const slots: SlotView[] = [
    { icon: 'hoe' }, { icon: 'can', count: s.water },
    { icon: 'seed', count: s.seeds[currentSeed] || 0 },
    { icon: 'hand' }, { icon: 'fert', count: s.fertilizer },
  ];
  renderHotbar(renderer.bank, slots, sel, i => {
    if (i === 2) { openSeedPicker(); return; }
    sel = i; SFX.ui(); hotbar();
  });
}

function playerTile() { return { x: Math.floor(s.px / T), y: Math.floor(s.py / T) }; }
function facingTile() {
  const p = playerTile();
  if (s.dir === 'down') return { x: p.x, y: p.y + 1 };
  if (s.dir === 'up') return { x: p.x, y: p.y - 1 };
  return { x: p.x + (s.flip ? -1 : 1), y: p.y };
}
function pointerTile() {
  const wx = renderer.camX + input.pointer.x / renderer.zoom;
  const wy = renderer.camY + input.pointer.y / renderer.zoom;
  return { x: Math.floor(wx / T), y: Math.floor(wy / T) };
}
function inReach(tx: number, ty: number) {
  const dx = (tx + .5) * T - s.px, dy = (ty + .5) * T - s.py;
  return Math.hypot(dx, dy) <= 2.6 * T;
}

function applyTool(tx: number, ty: number) {
  if (!inB(tx, ty)) return;
  if (!inReach(tx, ty)) { toast('Слишком далеко'); return; }
  const cx = (tx + .5) * T, cy = (ty + .5) * T;
  const tool = TOOLS[sel];
  if (tool === 'hoe') {
    if (till(s, tx, ty)) { SFX.till(); renderer.burst(cx, cy, '#7d5233', 6); renderer.shake = 1; }
    else SFX.error();
  } else if (tool === 'can') {
    if (water(s, tx, ty)) { SFX.water(); renderer.burst(cx, cy, '#7ec8e3', 8); renderer.spawn({ x: cx, y: cy, kind: 'ring', col: '#7ec8e3', life: .4, max: .4 }); }
    else { SFX.error(); if (s.water <= 0) toast('Лейка пуста — набери у колодца (E)'); }
  } else if (tool === 'seed') {
    if (plant(s, tx, ty, currentSeed)) { SFX.plant(); renderer.burst(cx, cy, '#5f9a4e', 5); }
    else { SFX.error(); if ((s.seeds[currentSeed] || 0) < 1) toast('Нет семян — купи в лавке'); }
  } else if (tool === 'hand') {
    if (s.debris[idx(tx, ty)]) {
      if (clearDebris(s, tx, ty)) { SFX.clear(); renderer.burst(cx, cy, '#6f9a52', 8); renderer.text(cx, cy - 6, '+органика'); }
      else SFX.error();
    } else {
      const got = harvest(s, tx, ty);
      if (got) { SFX.harvest(); renderer.burst(cx, cy, '#e8c33d', 8); renderer.text(cx, cy - 6, '+1 ' + ITEM_NAME[got]); }
      else SFX.error();
    }
  } else if (tool === 'fert') {
    if (fertilize(s, tx, ty)) { SFX.plant(); renderer.burst(cx, cy, '#8a5a30', 6); renderer.text(cx, cy - 6, '+удобрение'); }
    else SFX.error();
  }
  hotbar();
}

function nearestBuilding() {
  let best = null as null | { id: BuildingId; d: number };
  for (const b of s.buildings) {
    const def = BUILDINGS[b.id];
    const cx = (b.x + def.w / 2) * T, cy = (b.y + def.h / 2) * T;
    const d = Math.hypot(cx - s.px, cy - s.py);
    if (d < 2.4 * T && (!best || d < best.d)) best = { id: b.id, d };
  }
  return best?.id || null;
}

function interact() {
  const id = nearestBuilding();
  if (!id) { toast('Рядом нет объектов для взаимодействия'); return; }
  SFX.ui();
  switch (id) {
    case 'well': s.water = s.waterMax; SFX.refill(); toast('Лейка наполнена'); renderer.burst(s.px, s.py - 8, '#7ec8e3', 8); hotbar(); break;
    case 'barrel': if (s.barrelWater > 0) { s.water = Math.min(s.waterMax, s.water + s.barrelWater); toast(`+${s.barrelWater} воды из бочки`); s.barrelWater = 0; SFX.refill(); hotbar(); } else toast('Бочка пуста (наполняется в дождь)'); break;
    case 'house': doSleep(); break;
    case 'board': openBoard(); break;
    case 'stall': openShop(); break;
    case 'compost': openCompost(); break;
    case 'coop': openCoop(); break;
    case 'mill': openCraft('mill'); break;
    case 'bakery': openCraft('bakery'); break;
    case 'sprinkler': toast('Автополивалка: поливает соседей каждое утро'); break;
  }
}

let sleeping = false;
function doSleep() {
  if (sleeping) return;
  sleeping = true;
  SFX.sleep();
  const nf = document.getElementById('night-fade')!;
  document.getElementById('night-icon')!.innerHTML = iconSVG('moon', 48);
  document.getElementById('night-label')!.textContent = 'Ночь…';
  nf.classList.add('on');
  setTimeout(() => {
    newDay(s);
    document.getElementById('night-label')!.textContent = `День ${s.day}`;
    document.getElementById('night-icon')!.innerHTML = iconSVG(s.weather === 'rain' ? 'rain' : 'sun', 48);
    SFX.dawn();
    setTimeout(() => {
      nf.classList.remove('on');
      sleeping = false;
      toast(`День ${s.day}. ${s.weather === 'rain' ? 'Идёт дождь' : 'Солнечно'}`);
      music.night = false;
      hotbar(); save(s);
    }, 550);
  }, 700);
}
function initIcons() {
  const q = (sel: string) => document.querySelector(sel) as HTMLElement;
  q('#hud-left .ico.coin').innerHTML = iconSVG('coin', 16);
  q('#hud-left .ico.water').innerHTML = iconSVG('water', 16);
  q('#hud-left .ico.fert').innerHTML = iconSVG('fert', 16);
  q('#btn-sleep').innerHTML = iconSVG('moon', 20);
  q('#btn-shot').innerHTML = iconSVG('camera', 20);
  q('#btn-settings').innerHTML = iconSVG('gear', 20);
  q('#btn-action').innerHTML = iconSVG('hand', 24);
  q('#start-title').innerHTML = iconSVG('sprout', 22) + ' Qwen 4 Farm';
}

// ---- panels ----
function openSeedPicker() {
  const rows = CROP_LIST.map(c => `<div class="line"><span>${c.name} ${c.size === 2 ? '(2×2)' : ''} · ${seedPrice(s, c.id)}¢</span><span><button data-seed="${c.id}">Выбрать (${s.seeds[c.id] || 0})</button></span></div>`).join('');
  openModal('Семена', rows + `<p class="dim">Покупка семян — в торговой лавке.</p>`);
}
function openBoard() {
  const rows = s.orders.map(o => {
    const req = Object.entries(o.req).map(([it, n]) => `${ITEM_NAME[it as ItemId]}×${n}`).join(', ');
    const have = Object.entries(o.req).every(([it, n]) => (s.inv[it] || 0) >= (n || 0));
    return `<div class="line"><span><b>${o.npc}</b>: ${req}<br><small>награда ${o.reward}¢ · ${o.days} дн.</small></span><button data-order="${o.id}" ${have ? '' : 'disabled'}>Сдать</button></div>`;
  }).join('') || '<p>Заказов пока нет.</p>';
  openModal('Доска заданий', rows);
}
function openShop() {
  const sell = Object.entries(s.inv).filter(([, n]) => n > 0).map(([it, n]) => `<div class="line"><span>${ITEM_NAME[it as ItemId]} ×${n}</span><button data-sell="${it}">Продать 1 (${sellPrice(s, it as ItemId)}¢)</button></div>`).join('') || '<p>Нечего продавать.</p>';
  const seeds = CROP_LIST.map(c => `<div class="line"><span>${c.name}</span><button data-buyseed="${c.id}">Купить 1 (${seedPrice(s, c.id)}¢)</button></div>`).join('');
  const ups = UPGRADES.map(u => { const lvl = s.upgrades[u.id] || 0; return `<div class="line"><span>${u.name} [${lvl}/${u.max}]<br><small>${u.desc}</small></span><button data-up="${u.id}" ${lvl >= u.max ? 'disabled' : ''}>${u.cost}¢</button></div>`; }).join('');
  const builds = (Object.values(BUILDINGS).filter(b => b.placeable)).map(b => `<div class="line"><span>${b.name}<br><small>${b.desc}</small></span><button data-build="${b.id}">${b.cost}¢</button></div>`).join('');
  openModal('Торговая лавка', `<h3>Продажа</h3>${sell}<h3>Семена</h3>${seeds}<h3>Апгрейды</h3>${ups}<h3>Постройки</h3>${builds}<h3>Репутация</h3><p>Лояльность: ${s.reputation} (скидка на семена ${Math.min(4, s.reputation) * 5}%). Дари продукцию через заказы.</p>`);
}
function openCompost() {
  openModal('Компостер', `<p>Органика: <b>${s.organic}</b> → Удобрение: <b>${s.fertilizer}</b></p><p>3 органики = 1 удобрение в день (ур. ${(s.upgrades.compost || 0) + 1}). Органика поступает автоматически от расчистки, увядших культур и куриного помёта.</p><p>Применяй удобрение слотом 5 на грядку с культурой.</p>`);
}
function openCoop() {
  const cap = 2 + 2 * (s.upgrades.coop || 0);
  const rows = `<p>Куры: ${s.chickens.length}/${cap} · Яйца в курятнике: <b>${s.coopEggs}</b></p>
    <div class="line"><span>Купить курицу</span><button data-chicken="1" ${s.chickens.length >= cap ? 'disabled' : ''}>100¢</button></div>
    <div class="line"><span>Покормить всех (корм×${s.chickens.length})</span><button data-feed="1">Покормить</button></div>
    <div class="line"><span>Собрать яйца</span><button data-eggs="1">Собрать (${s.coopEggs})</button></div>
    <p class="dim">Корм = пшеница на мельнице. Сытая курица несёт яйцо и даёт помёт в компостер. На 3 ур. курятника — автокормушка.</p>`;
  openModal('Курятник', rows);
}
function openCraft(station: 'mill' | 'bakery') {
  const rows = RECIPES.filter(r => r.station === station).map(r => {
    const ing = Object.entries(r.in).map(([it, n]) => `${ITEM_NAME[it as ItemId]}×${n}`).join(' + ');
    return `<div class="line"><span>${r.name}<br><small>${ing} → ${r.outN}×${ITEM_NAME[r.out]}</small></span><button data-craft="${r.id}" ${canCraft(s, r.id) ? '' : 'disabled'}>Сделать</button></div>`;
  }).join('');
  const bench = station === 'mill' ? '' : `<div class="line"><span>Букет (верстак)<br><small>3 цветка → букет</small></span><button data-craft="bouquet" ${canCraft(s, 'bouquet') ? '' : 'disabled'}>Сделать</button></div>`;
  openModal(station === 'mill' ? 'Мельница' : 'Пекарня', rows + bench);
}
function openSettings() {
  const dev = DEV ? `<h3>Дев-режим</h3><div class="line"><span>+30 дней</span><button data-dev="days">+30</button></div><div class="line"><span>+2000¢</span><button data-dev="coins">+2000</button></div><div class="line"><span>Дождь</span><button data-dev="rain">toggle</button></div>` : '';
  openModal('Настройки', `
    <div class="line"><span>Сенсорное управление</span><button data-set="touch">${isTouch ? 'Вкл' : 'Выкл'}</button></div>
    <div class="line"><span>Музыка</span><button data-set="music">${music.enabled ? 'Вкл' : 'Выкл'}</button></div>
    <div class="line"><span>Экспорт сейва</span><button data-set="export">Скачать JSON</button></div>
    <div class="line"><span>Импорт сейва</span><button data-set="import">Выбрать файл</button></div>
    <div class="line"><span>Сброс прогресса</span><button data-set="reset">Сбросить</button></div>
    ${dev}`);
}

modalBody().addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!t) return;
  const d = t.dataset;
  if (d.seed) { currentSeed = d.seed as CropId; sel = 2; closeModal(); hotbar(); SFX.ui(); return; }
  if (d.order) { const o = s.orders.find(x => x.id === d.order); if (o && orderComplete(s, o)) { SFX.coin(); toast(`Заказ выполнен! +${o.reward}¢`); renderer.text(s.px, s.py - 12, '+' + o.reward + '¢'); openBoard(); hotbar(); save(s); } return; }
  if (d.sell) { const it = d.sell as ItemId; if (takeInv(s, it, 1)) { const p = sellPrice(s, it); s.coins += p; s.earned += p; SFX.coin(); openShop(); hotbar(); save(s); } return; }
  if (d.buyseed) { const c = d.buyseed as CropId; const p = seedPrice(s, c); if (s.coins >= p) { s.coins -= p; s.seeds[c] = (s.seeds[c] || 0) + 1; SFX.coin(); openShop(); hotbar(); save(s); } else toast('Не хватает монет'); return; }
  if (d.up) { const u = UPGRADES.find(x => x.id === d.up)!; const lvl = s.upgrades[u.id] || 0; if (lvl < u.max && s.coins >= u.cost) { s.coins -= u.cost; s.upgrades[u.id] = lvl + 1; if (u.id === 'can') { s.waterMax = START.canBase + 10 * (lvl + 1); s.water = s.waterMax; } SFX.craft(); toast(u.name + ' → ур. ' + (lvl + 1)); openShop(); hotbar(); save(s); } else toast('Не хватает монет'); return; }
  if (d.build) { const b = BUILDINGS[d.build as BuildingId]; if (s.coins >= b.cost) { placing = b.id; closeModal(); setHint(`Размещение: ${b.name} — кликни свободную клетку (Esc отмена)`); } else toast('Не хватает монет'); return; }
  if (d.chicken) { if (s.coins >= 100) { s.coins -= 100; const coop = s.buildings.find(b => b.id === 'coop'); s.chickens.push({ x: (coop!.x + 1) * T, y: (coop!.y + 2) * T, dir: 1, frame: 0, t: Math.random(), fed: false }); SFX.cluck(); openCoop(); save(s); } else toast('Не хватает монет'); return; }
  if (d.feed) { if (takeInv(s, 'feed', s.chickens.length)) { for (const c of s.chickens) c.fed = true; SFX.cluck(); toast('Куры покормлены'); openCoop(); save(s); } else toast('Нужен корм (пшеница на мельнице)'); return; }
  if (d.eggs) { if (s.coopEggs > 0) { addInv(s, 'egg', s.coopEggs); toast(`+${s.coopEggs} яиц`); s.coopEggs = 0; SFX.harvest(); openCoop(); save(s); } return; }
  if (d.craft) { if (craft(s, d.craft)) { SFX.craft(); toast('Готово!'); openCraft(d.craft === 'bouquet' ? 'bakery' : (RECIPES.find(r => r.id === d.craft)!.station as 'mill' | 'bakery')); save(s); } return; }
  if (d.set) {
    if (d.set === 'touch') { setTouch(!isTouch); openSettings(); }
    if (d.set === 'music') { music.setEnabled(!music.enabled); openSettings(); }
    if (d.set === 'export') { download('farm-save.json', exportSave(s)); }
    if (d.set === 'import') { pickFile(); }
    if (d.set === 'reset') { if (confirm('Сбросить весь прогресс?')) { reset(); s = newState(); hotbar(); closeModal(); toast('Новая ферма'); save(s); } }
    return;
  }
  if (d.dev) {
    if (d.dev === 'days') { for (let i = 0; i < 30; i++) newDay(s); toast('Day ' + s.day); }
    if (d.dev === 'coins') { s.coins += 2000; }
    if (d.dev === 'rain') { s.weather = s.weather === 'rain' ? 'sun' : 'rain'; }
    hotbar(); save(s); openSettings(); return;
  }
});

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function pickFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files?.[0]; if (!f) return; f.text().then(txt => { const st = importSave(txt); if (st) { s = st; hotbar(); closeModal(); toast('Сейв загружен'); save(s); } else toast('Битый сейв'); }); };
  inp.click();
}
function screenshot() {
  const cv = renderer.snapshot(s);
  cv.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `farm-day${s.day}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Снимок фермы сохранён');
  }, 'image/png');
}

// ---- top buttons ----
document.getElementById('btn-sleep')!.addEventListener('click', doSleep);
document.getElementById('btn-shot')!.addEventListener('click', screenshot);
document.getElementById('btn-settings')!.addEventListener('click', openSettings);
document.getElementById('modal-close')!.addEventListener('click', closeModal);
window.addEventListener('farm-close-modal', () => { closeModal(); placing = null; setHint(null); });
function begin() {
  try { unlockAudio(); } catch {}
  document.getElementById('start-overlay')!.classList.add('hidden');
  try { SFX.ui(); } catch {}
}
document.getElementById('btn-start')!.addEventListener('click', begin);
if (AUTO) begin();

// ---- movement & loop ----
function move(dt: number) {
  const sp = 62;
  const nx = s.px + input.ax * sp * dt, ny = s.py + input.ay * sp * dt;
  const r = 5;
  const free = (x: number, y: number) => !blocked(s, Math.floor((x) / T), Math.floor((y) / T));
  if (free(nx - r, s.py - r) && free(nx + r, s.py - r) && free(nx - r, s.py + r) && free(nx + r, s.py + r)) s.px = nx;
  if (free(s.px - r, ny - r) && free(s.px + r, ny - r) && free(s.px - r, ny + r) && free(s.px + r, ny + r)) s.py = ny;
  s.moving = Math.abs(input.ax) + Math.abs(input.ay) > .1;
  if (s.moving) {
    s.anim += dt;
    if (Math.abs(input.ax) > Math.abs(input.ay)) { s.dir = 'side'; s.flip = input.ax < 0; }
    else s.dir = input.ay < 0 ? 'up' : 'down';
    if (Math.random() < dt * 6) SFX.step();
  }
  s.px = Math.max(T, Math.min((W - 1) * T, s.px)); s.py = Math.max(T, Math.min((H - 1) * T, s.py));
}
function chickens(dt: number) {
  const coop = s.buildings.find(b => b.id === 'coop');
  for (const ch of s.chickens) {
    ch.t += dt;
    if (Math.random() < dt * .6) { ch.dir = Math.random() < .5 ? -1 : 1; }
    const nx = ch.x + ch.dir * 12 * dt;
    if (coop && nx > coop.x * T && nx < (coop.x + 3) * T) ch.x = nx;
    if (Math.random() < dt * .1) SFX.cluck();
  }
}

let last = performance.now(); let acc = 0; let saveT = 0; let prevPhase = '';
function frame(now: number) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  pollAxes();
  const e = consumeEdges();
  if (!modalOpen()) {
    move(dt);
    if (e.slot !== null) { sel = e.slot; hotbar(); }
    if (e.interact) interact();
    if (e.action || e.tapped) {
      const tile = e.tapped ? pointerTile() : facingTile();
      if (placing) {
        const b = BUILDINGS[placing];
        if (placeBuilding(s, placing, tile.x, tile.y)) { s.coins -= b.cost; toast(b.name + ' построена'); SFX.craft(); placing = null; setHint(null); save(s); }
        else { SFX.error(); toast('Здесь нельзя строить'); }
      } else applyTool(tile.x, tile.y);
    }
    // hint for nearest interactable
    const nb = nearestBuilding();
    setHint(nb ? `E — ${BUILDINGS[nb].name}` : null);
  }
  s.time += dt;
  if (s.time >= START.dayLengthSec) { newDay(s); SFX.dawn(); toast(`День ${s.day}`); hotbar(); save(s); }
  music.night = renderer.darkness(s) > .2;
  chickens(dt);
  renderer.draw(s, dt, now / 1000);
  const ph = renderer.phase(s);
  if (ph !== prevPhase) {
    if (ph === 'Night') { SFX.sleep(); toast('Ночь — можно лечь спать'); }
    else if (ph === 'Morning' && prevPhase) SFX.dawn();
    prevPhase = ph;
  }
  updateHUD(s, ph);
  saveT += dt; if (saveT > 5) { saveT = 0; save(s); }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('visibilitychange', () => { if (document.hidden) save(s); });
window.addEventListener('beforeunload', () => save(s));

initInput(canvas, n => { sel = n; hotbar(); });
if (PARAMS.has('touch')) setTouch(true);
initIcons();
hotbar();
updateHUD(s, renderer.phase(s));
renderer.draw(s, 0, 0); // first paint immediately (also helps headless screenshots)
requestAnimationFrame(frame);
