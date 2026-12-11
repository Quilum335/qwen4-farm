// Deterministic seeded RNG (mulberry32) + helpers. Map & variations reproduce from save seed.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type RNG = () => number;
export const ri = (r: RNG, n: number) => Math.floor(r() * n);
export const pick = <T,>(r: RNG, arr: T[]): T => arr[ri(r, arr.length)];
export const chance = (r: RNG, p: number) => r() < p;
// stable per-cell hash for tile variation (no RNG state drift)
export function hash2(x: number, y: number, seed = 1): number {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
