import { CROPS, CROP_LIST, BUILDINGS, ITEM_SELL, RECIPES, START, type CropId, type ItemId, type BuildingId } from './data';
import { mulberry32, ri, pick, chance, hash2, type RNG } from './rng';
import { createNoise2D } from 'simplex-noise';

export const W = 48, H = 36;
export const T = 16;

export interface Crop { id: CropId; progress: number; harvestsLeft: number; watered: boolean; fert: boolean; dry: number; over: number; withered: boolean; }
export interface Order { id: string; npc: string; req: Partial<Record<ItemId, number>>; reward: number; days: number; }
export interface Chicken { x: number; y: number; dir: number; frame: number; t: number; fed: boolean; }
export interface Building { id: BuildingId; x: number; y: number; }

export interface State {
  seed: number; day: number; time: number; weather: 'sun' | 'rain';
  coins: number; water: number; waterMax: number;
  fertilizer: number; organic: number; compost: number;
  inv: Record<string, number>; seeds: Record<string, number>;
  upgrades: Record<string, number>; reputation: number;
  terrain: number[]; debris: (string | null)[]; crops: (Crop | null)[]; wet: boolean[];
  fence: boolean[]; buildings: Building[]; occ: (number | null)[];
  px: number; py: number; dir: 'down' | 'up' | 'side'; flip: boolean; moving: boolean; anim: number;
  chickens: Chicken[]; coopEggs: number;
  orders: Order[];
  cleared: number; harvested: number; earned: number;
  barrelWater: number;
}

export const idx = (x: number, y: number) => y * W + x;
export const inB = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;

const NPC = ['Фермер Эл', 'Бабушка', 'Пекарь', 'Соседка', 'Рыбак'];

export function newState(seed = Date.now() % 1e9): State {
  const r = mulberry32(seed);
  const noise = createNoise2D(mulberry32(seed ^ 0x9e37));
  const s: State = {
    seed, day: 0, time: START.dayLengthSec * 0.25, weather: 'sun',
    coins: START.coins, water: START.canBase, waterMax: START.canBase,
    fertilizer: 0, organic: 0, compost: 0,
    inv: {}, seeds: { ...START.seeds } as Record<string, number>,
    upgrades: {}, reputation: 0,
    terrain: new Array(W * H).fill(0), debris: new Array(W * H).fill(null),
    crops: new Array(W * H).fill(null), wet: new Array(W * H).fill(false),
    fence: new Array(W * H).fill(false), buildings: [], occ: new Array(W * H).fill(null),
    px: 24 * T, py: 20 * T, dir: 'down', flip: false, moving: false, anim: 0,
    chickens: [], coopEggs: 0, orders: [],
    cleared: 0, harvested: 0, earned: 0, barrelWater: 0,
  };
  // border fence + trees outside
  for (let x = 0; x < W; x++) { s.fence[idx(x, 1)] = true; s.fence[idx(x, H - 2)] = true; }
  for (let y = 1; y < H - 1; y++) { s.fence[idx(1, y)] = true; s.fence[idx(W - 2, y)] = true; }
  // paths: from house door down and across
  const path = (x: number, y: number) => { if (inB(x, y)) s.terrain[idx(x, y)] = 1; };
  for (let y = 16; y < 30; y++) path(24, y);
  for (let x = 12; x < 40; x++) path(x, 24);
  for (let y = 12; y < 24; y++) path(34, y);
  // buildings fixed
  const place = (id: BuildingId, x: number, y: number) => {
    const b = BUILDINGS[id]; const bi = s.buildings.length;
    s.buildings.push({ id, x, y });
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) s.occ[idx(x + dx, y + dy)] = bi;
  };
  place('house', 22, 12); place('well', 36, 26); place('board', 30, 16);
  place('stall', 36, 16); place('compost', 27, 21);
  // starter tilled patch
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) s.terrain[idx(21 + dx, 20 + dy)] = 2;
  // debris ~70% of inner grass
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = idx(x, y);
    if (s.terrain[i] !== 0 || s.occ[i] !== null || s.fence[i]) continue;
    const n = noise(x / 7, y / 7);
    const nearStart = Math.abs(x - 23) < 5 && Math.abs(y - 21) < 5;
    const p = nearStart ? 0 : n > 0.15 ? 0.9 : n > -0.05 ? 0.55 : 0.12;
    if (chance(r, p)) {
      s.debris[i] = pick(r, ['weed', 'weed', 'weed', 'bush', 'bush', 'rock', 'stump', 'branch']);
    }
  }
  // framing tree ring just inside the fence (skip paths/buildings)
  const treeAt = (tx: number, ty: number) => {
    const i = idx(tx, ty);
    if (inB(tx, ty) && s.terrain[i] === 0 && s.occ[i] === null && !s.fence[i] && !s.debris[i]) s.debris[i] = 'tree';
  };
  for (let x = 3; x < W - 3; x += 3) { treeAt(x, 3); treeAt(x, H - 4); }
  for (let y = 6; y < H - 6; y += 3) { treeAt(3, y); treeAt(W - 4, y); }
  for (const [tx, ty] of [[8, 8], [40, 30], [12, 28], [38, 8]]) treeAt(tx, ty);
  rollOrders(s, r);
  return s;
}

export function rollOrders(s: State, r: RNG = mulberry32(s.seed + s.day)) {
  const unlocked: ItemId[] = ['radish', 'wheat', 'egg'];
  if (s.buildings.some(b => b.id === 'mill')) unlocked.push('flour', 'feed');
  if (s.buildings.some(b => b.id === 'bakery')) unlocked.push('bread', 'pie');
  if (s.buildings.some(b => b.id === 'coop')) unlocked.push('egg');
  unlocked.push('tomato', 'strawberry', 'pumpkin', 'flowerA', 'flowerB', 'flowerC', 'bouquet');
  s.orders = [];
  for (let k = 0; k < 3; k++) {
    const item = pick(r, unlocked);
    const n = 1 + ri(r, 3);
    const base = ITEM_SELL[item] * n;
    s.orders.push({
      id: 'o' + s.day + '_' + k, npc: pick(r, NPC),
      req: { [item]: n }, reward: Math.round(base * 1.6) + 10, days: 3 + ri(r, 5),
    });
  }
  // guaranteed cheap early order
  if (s.day < 4) s.orders[0] = { id: 'o' + s.day + '_cheap', npc: 'Соседка', req: { radish: 3 }, reward: 90, days: 4 };
}

export const stageOf = (c: Crop) => {
  const need = CROPS[c.id].need;
  if (c.withered) return -1;
  if (c.progress >= need) return 3;
  return Math.min(2, Math.floor((c.progress / need) * 3));
};
export const mature = (c: Crop) => !c.withered && c.progress >= CROPS[c.id].need;

export function blocked(s: State, x: number, y: number): boolean {
  if (!inB(x, y)) return true;
  const i = idx(x, y);
  if (s.fence[i]) return true;
  if (s.occ[i] !== null) return true;
  if (s.debris[i] === 'tree' || s.debris[i] === 'rock') return true;
  return false;
}

export function addOrganic(s: State, n: number) { s.organic += n; }
export function addInv(s: State, id: ItemId, n: number) { s.inv[id] = (s.inv[id] || 0) + n; }
export function takeInv(s: State, id: ItemId, n: number): boolean {
  if ((s.inv[id] || 0) < n) return false; s.inv[id] -= n; return true;
}
export function sellPrice(s: State, id: ItemId) { return Math.round(ITEM_SELL[id] * (1 + 0.05 * (s.upgrades.stall || 0))); }
export function seedPrice(s: State, id: CropId) { return Math.max(1, Math.round(CROPS[id].seed * (1 - 0.05 * Math.min(4, s.reputation)))); }

// ---- actions ----
export function till(s: State, x: number, y: number): boolean {
  const i = idx(x, y);
  if (!inB(x, y) || s.terrain[i] !== 0 || s.debris[i] || s.occ[i] !== null || s.fence[i]) return false;
  s.terrain[i] = 2; return true;
}
export function clearDebris(s: State, x: number, y: number): boolean {
  const i = idx(x, y); const d = s.debris[i];
  if (!d || d === 'tree') return false;
  s.debris[i] = null; s.cleared++;
  if (d === 'rock') return true;
  addOrganic(s, d === 'bush' ? 2 : 1); return true;
}
export function plant(s: State, x: number, y: number, id: CropId): boolean {
  const def = CROPS[id];
  for (let dy = 0; dy < def.size; dy++) for (let dx = 0; dx < def.size; dx++) {
    const i = idx(x + dx, y + dy);
    if (!inB(x + dx, y + dy) || s.terrain[i] !== 2 || s.crops[i] || s.debris[i] || s.occ[i] !== null) return false;
  }
  if ((s.seeds[id] || 0) < 1) return false;
  s.seeds[id]--;
  const crop: Crop = { id, progress: 0, harvestsLeft: def.harvests, watered: false, fert: false, dry: 0, over: 0, withered: false };
  for (let dy = 0; dy < def.size; dy++) for (let dx = 0; dx < def.size; dx++) s.crops[idx(x + dx, y + dy)] = crop;
  return true;
}
export function water(s: State, x: number, y: number): boolean {
  const i = idx(x, y);
  if (!inB(x, y) || s.terrain[i] !== 2 || s.water <= 0) return false;
  if (s.wet[i]) return false;
  s.wet[i] = true; s.water--;
  const c = s.crops[i]; if (c) c.watered = true;
  return true;
}
export function harvest(s: State, x: number, y: number): ItemId | null {
  const i = idx(x, y); const c = s.crops[i];
  if (!c) return null;
  if (c.withered) { // clear withered -> organic
    for (let k = 0; k < s.crops.length; k++) if (s.crops[k] === c) s.crops[k] = null;
    addOrganic(s, 1); return null;
  }
  if (!mature(c)) return null;
  addInv(s, c.id, 1); s.harvested++;
  c.harvestsLeft--;
  if (c.harvestsLeft <= 0) { for (let k = 0; k < s.crops.length; k++) if (s.crops[k] === c) s.crops[k] = null; }
  else { c.progress = CROPS[c.id].need - CROPS[c.id].regrow; c.over = 0; }
  return c.id;
}
export function fertilize(s: State, x: number, y: number): boolean {
  const i = idx(x, y); const c = s.crops[i];
  if (!c || c.fert || s.fertilizer <= 0) return false;
  c.fert = true; s.fertilizer--; return true;
}

export function canCraft(s: State, rid: string): boolean {
  const r = RECIPES.find(x => x.id === rid)!;
  if (!s.buildings.some(b => b.id === r.station)) return false;
  return Object.entries(r.in).every(([it, n]) => (s.inv[it] || 0) >= (n || 0));
}
export function craft(s: State, rid: string): boolean {
  const r = RECIPES.find(x => x.id === rid)!;
  if (!canCraft(s, rid)) return false;
  for (const [it, n] of Object.entries(r.in)) takeInv(s, it as ItemId, n || 0);
  addInv(s, r.out, r.outN); return true;
}

export function newDay(s: State) {
  const r = mulberry32(s.seed + s.day * 7919);
  s.day++; s.time = START.dayLengthSec * 0.2;
  s.weather = chance(r, 0.28) ? 'rain' : 'sun';
  const rain = s.weather === 'rain';
  // sprinklers water neighbors
  for (const b of s.buildings) if (b.id === 'sprinkler') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = idx(b.x + dx, b.y + dy);
      if (inB(b.x + dx, b.y + dy) && s.terrain[i] === 2) { s.wet[i] = true; const c = s.crops[i]; if (c) c.watered = true; }
    }
  }
  if (rain) { s.barrelWater = Math.min(40, s.barrelWater + 10); for (let i = 0; i < s.wet.length; i++) if (s.terrain[i] === 2) { s.wet[i] = true; const c = s.crops[i]; if (c) c.watered = true; } }
  // crops growth / wither
  const seen = new Set<Crop>();
  for (const c of s.crops) {
    if (!c || seen.has(c)) continue; seen.add(c);
    if (c.withered) continue;
    if (mature(c)) { c.over++; if (c.over > 3) c.withered = true; }
    else if (c.watered) { c.progress += 1 + (c.fert ? CROPS[c.id].fertBonus : 0); c.dry = 0; }
    else { c.dry++; if (c.dry >= 2) c.withered = true; }
    c.watered = false;
  }
  for (let i = 0; i < s.wet.length; i++) s.wet[i] = false;
  // chickens
  const autoFeed = (s.upgrades.coop || 0) >= 3;
  for (const ch of s.chickens) {
    if (ch.fed || autoFeed) { s.coopEggs++; addOrganic(s, 1); }
    ch.fed = false;
  }
  if (autoFeed) { /* consumes feed automatically if present */ takeInv(s, 'feed', s.chickens.length); }
  // compost: 3 organic -> 1 fertilizer per day (speed upgrade)
  const speed = 1 + (s.upgrades.compost || 0);
  let conv = Math.min(speed, Math.floor(s.organic / 3));
  s.organic -= conv * 3; s.fertilizer += conv;
  // orders deadline
  for (const o of s.orders) o.days--;
  s.orders = s.orders.filter(o => o.days > 0);
  while (s.orders.length < 3) rollOrdersOne(s, r);
  s.water = s.waterMax; // morning dew refill small? keep can refill at well; give partial
}
function rollOrdersOne(s: State, r: RNG) {
  const pool: ItemId[] = ['radish', 'wheat', 'tomato', 'egg', 'flowerA'];
  if (s.buildings.some(b => b.id === 'bakery')) pool.push('bread', 'pie');
  const item = pick(r, pool); const n = 1 + ri(r, 3);
  s.orders.push({ id: 'o' + s.day + '_' + s.orders.length, npc: pick(r, NPC), req: { [item]: n }, reward: Math.round(ITEM_SELL[item] * n * 1.6) + 10, days: 3 + ri(r, 5) });
}

export function orderComplete(s: State, o: Order): boolean {
  for (const [it, n] of Object.entries(o.req)) if ((s.inv[it] || 0) < (n || 0)) return false;
  for (const [it, n] of Object.entries(o.req)) takeInv(s, it as ItemId, n || 0);
  s.coins += o.reward; s.earned += o.reward; s.reputation++;
  s.orders = s.orders.filter(x => x.id !== o.id);
  return true;
}

export function placeBuilding(s: State, id: BuildingId, x: number, y: number): boolean {
  const b = BUILDINGS[id];
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
    const i = idx(x + dx, y + dy);
    if (!inB(x + dx, y + dy) || s.occ[i] !== null || s.fence[i] || s.debris[i] || s.terrain[i] === 1) return false;
  }
  const bi = s.buildings.length; s.buildings.push({ id, x, y });
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) s.occ[idx(x + dx, y + dy)] = bi;
  return true;
}
export function buildingAt(s: State, x: number, y: number): Building | null {
  const i = idx(x, y); const bi = s.occ[i]; return bi === null ? null : s.buildings[bi];
}
