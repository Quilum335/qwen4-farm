// All balance numbers live here. Economy in integer cents.
export type CropId = 'radish' | 'wheat' | 'tomato' | 'pumpkin' | 'strawberry' | 'flowerA' | 'flowerB' | 'flowerC';
export type ItemId = CropId | 'egg' | 'flour' | 'bread' | 'pie' | 'bouquet' | 'feed' | 'fertilizer' | 'organic';

export interface CropDef {
  id: CropId; name: string; size: 1 | 2;
  seed: number; sell: number; need: number;      // growth points required
  harvests: number; regrow: number;              // regrow points between harvests (0 = single)
  fertBonus: number;                             // extra points/day when fertilized
  flower?: boolean;
}
export const CROPS: Record<CropId, CropDef> = {
  radish:     { id: 'radish',     name: 'Редис',     size: 1, seed: 10, sell: 25,  need: 2,  harvests: 1, regrow: 0, fertBonus: .25 },
  wheat:      { id: 'wheat',      name: 'Пшеница',   size: 1, seed: 15, sell: 40,  need: 4,  harvests: 1, regrow: 0, fertBonus: .25 },
  tomato:     { id: 'tomato',     name: 'Томаты',    size: 1, seed: 40, sell: 50,  need: 6,  harvests: 3, regrow: 2, fertBonus: .25 },
  pumpkin:    { id: 'pumpkin',    name: 'Тыква',     size: 2, seed: 80, sell: 220, need: 10, harvests: 1, regrow: 0, fertBonus: .1 },
  strawberry: { id: 'strawberry', name: 'Клубника',  size: 1, seed: 90, sell: 110, need: 8,  harvests: 2, regrow: 3, fertBonus: .1 },
  flowerA:    { id: 'flowerA',    name: 'Ромашка',   size: 1, seed: 20, sell: 30,  need: 2,  harvests: 1, regrow: 0, fertBonus: .25, flower: true },
  flowerB:    { id: 'flowerB',    name: 'Колокольчик', size: 1, seed: 25, sell: 38, need: 3, harvests: 1, regrow: 0, fertBonus: .25, flower: true },
  flowerC:    { id: 'flowerC',    name: 'Космея',    size: 1, seed: 35, sell: 45,  need: 4,  harvests: 1, regrow: 0, fertBonus: .25, flower: true },
};
export const CROP_LIST = Object.values(CROPS);

export const ITEM_NAME: Record<ItemId, string> = {
  ...Object.fromEntries(CROP_LIST.map(c => [c.id, c.name])) as Record<CropId, string>,
  egg: 'Яйцо', flour: 'Мука', bread: 'Хлеб', pie: 'Ягодный пирог', bouquet: 'Букет',
  feed: 'Корм', fertilizer: 'Удобрение', organic: 'Органика',
};
export const ITEM_SELL: Record<ItemId, number> = {
  radish: 25, wheat: 40, tomato: 50, pumpkin: 220, strawberry: 110,
  flowerA: 30, flowerB: 38, flowerC: 45,
  egg: 30, flour: 60, bread: 120, pie: 300, bouquet: 120, feed: 12, fertilizer: 0, organic: 0,
};

export interface Recipe { id: string; name: string; in: Partial<Record<ItemId, number>>; out: ItemId; outN: number; station: 'mill' | 'bakery' | 'bench'; }
export const RECIPES: Recipe[] = [
  { id: 'feed',  name: 'Корм для кур',        in: { wheat: 1 },                          out: 'feed',  outN: 2, station: 'mill' },
  { id: 'flour', name: 'Мука',                in: { wheat: 1 },                          out: 'flour', outN: 1, station: 'mill' },
  { id: 'bread', name: 'Хлеб',                in: { flour: 1, egg: 1 },                  out: 'bread', outN: 1, station: 'bakery' },
  { id: 'pie',   name: 'Ягодный пирог',       in: { flour: 1, egg: 1, strawberry: 1 },   out: 'pie',   outN: 1, station: 'bakery' },
  { id: 'bouquet', name: 'Букет',             in: { flowerA: 1, flowerB: 1, flowerC: 1 }, out: 'bouquet', outN: 1, station: 'bench' },
];

export type BuildingId = 'house' | 'well' | 'board' | 'stall' | 'compost' | 'coop' | 'mill' | 'bakery' | 'barrel' | 'sprinkler';
export interface BuildingDef { id: BuildingId; name: string; w: number; h: number; cost: number; placeable: boolean; desc: string; }
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  house:    { id: 'house',    name: 'Дом',            w: 4, h: 4, cost: 0,    placeable: false, desc: 'Сон и новый день.' },
  well:     { id: 'well',     name: 'Колодец',        w: 2, h: 2, cost: 0,    placeable: false, desc: 'Пополнить лейку (E).' },
  board:    { id: 'board',    name: 'Доска заданий',  w: 2, h: 2, cost: 0,    placeable: false, desc: 'Заказы жителей.' },
  stall:    { id: 'stall',    name: 'Торговая лавка', w: 2, h: 2, cost: 0,    placeable: false, desc: 'Продажа и апгрейды.' },
  compost:  { id: 'compost',  name: 'Компостер',      w: 1, h: 1, cost: 0,    placeable: false, desc: 'Органика → удобрение.' },
  coop:     { id: 'coop',     name: 'Курятник',       w: 2, h: 2, cost: 300,  placeable: true,  desc: 'Куры: яйца + помёт.' },
  mill:     { id: 'mill',     name: 'Мельница',       w: 2, h: 2, cost: 250,  placeable: true,  desc: 'Пшеница → мука/корм.' },
  bakery:   { id: 'bakery',   name: 'Пекарня',        w: 2, h: 2, cost: 400,  placeable: true,  desc: 'Хлеб и пироги.' },
  barrel:   { id: 'barrel',   name: 'Дождевая бочка', w: 1, h: 1, cost: 120,  placeable: true,  desc: 'Копит воду в дождь.' },
  sprinkler:{ id: 'sprinkler',name: 'Автополивалка',  w: 1, h: 1, cost: 200,  placeable: true,  desc: 'Поливает соседей каждое утро.' },
};

export interface UpgradeDef { id: string; name: string; cost: number; desc: string; max: number; }
export const UPGRADES: UpgradeDef[] = [
  { id: 'can',      name: 'Лейка +10 заряда',   cost: 80,  desc: 'Больше запас воды.', max: 3 },
  { id: 'compost',  name: 'Компостер +скорость', cost: 100, desc: 'Быстрее переработка и вместимость.', max: 3 },
  { id: 'coop',     name: 'Курятник +2 места',  cost: 150, desc: 'Больше кур; на 3 ур. автокормушка.', max: 3 },
  { id: 'stall',    name: 'Лавка +наценка',     cost: 120, desc: '+5% к цене продажи за уровень.', max: 3 },
];

export const START = {
  coins: 150,
  canBase: 10,
  seeds: { radish: 6, wheat: 3 } as Partial<Record<CropId, number>>,
  dayLengthSec: 600, // 10 real minutes per game day
};
