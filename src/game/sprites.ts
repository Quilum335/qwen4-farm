// Procedural pixel-art bakery, 16px tile scale. Detailed sprites: hue-shifted outlines,
// multi-tone shading, organic silhouettes. No detached parts, no flat squares.
import { PAL } from './palette';
import { mulberry32, hash2, type RNG } from './rng';
import { CROPS, type CropId } from './data';

export const TILE = 16;
type Cv = HTMLCanvasElement;
const mk = (w: number, h: number): [Cv, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
  return [c, g];
};
const px = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const dot = (g: CanvasRenderingContext2D, x: number, y: number, col: string) => px(g, x, y, 1, 1, col);
const blob = (g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy))); px(g, x - w, y + dy, w * 2 + 1, 1, col); }
};

// ---- terrain ----
function grassTile(variant: number): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 0, 0, TILE, TILE, PAL.gM);
  const r = mulberry32(1000 + variant * 77);
  for (let i = 0; i < 6; i++) {
    const x = (r() * 14) | 0, y = (r() * 14) | 0, col = r() < .5 ? PAL.gL : PAL.gD;
    dot(g, x, y, col); dot(g, x + 1, y, col); dot(g, x, y + 1, col);
    if (r() < .5) dot(g, x + 1, y + 1, col); if (r() < .4) dot(g, x + 2, y, col);
  }
  for (let i = 0; i < 18; i++) dot(g, (r() * TILE) | 0, (r() * TILE) | 0, r() < .5 ? PAL.gL : PAL.gS);
  for (let i = 0; i < 3; i++) {
    const x = 2 + ((r() * 11) | 0), y = 4 + ((r() * 9) | 0);
    px(g, x, y, 1, 3, PAL.gD); px(g, x - 1, y + 1, 1, 2, PAL.gD); px(g, x + 1, y + 1, 1, 2, PAL.gD);
    dot(g, x, y - 1, PAL.gL); dot(g, x - 1, y, PAL.gL); dot(g, x + 1, y, PAL.gL);
  }
  if (variant === 1) { dot(g, 4, 5, PAL.cream); dot(g, 11, 9, PAL.yellow); dot(g, 12, 3, PAL.cream); }
  if (variant === 2) { dot(g, 7, 3, PAL.pink); dot(g, 12, 12, PAL.cream); dot(g, 3, 12, PAL.pink); }
  if (variant === 4) { dot(g, 5, 10, PAL.t1); dot(g, 6, 10, PAL.t2); }
  return c;
}
function soilTile(watered: boolean): Cv {
  const [c, g] = mk(TILE, TILE);
  const base = watered ? PAL.wM : PAL.sM, dark = watered ? PAL.wD : PAL.sD, light = watered ? PAL.wL : PAL.sM;
  px(g, 0, 0, TILE, TILE, base);
  for (let y = 1; y < TILE; y += 3) for (let x = 0; x < TILE; x += 2) {
    if ((x + y) % 5 === 0) continue;
    px(g, x, y, 1, 1, dark); px(g, x, y + 1, 1, 1, light);
  }
  const r = mulberry32(watered ? 77 : 55);
  for (let i = 0; i < 14; i++) { const x = (r() * TILE) | 0, y = (r() * TILE) | 0; dot(g, x, y, r() < .5 ? dark : light); if (r() < .4) dot(g, x + 1, y, dark); }
  px(g, 0, 0, TILE, 1, light); px(g, 0, TILE - 1, TILE, 1, dark);
  return c;
}
function pathTile(mask: number): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 0, 0, TILE, TILE, PAL.pM);
  const r = mulberry32(300 + mask);
  for (let i = 0; i < 16; i++) dot(g, (r() * TILE) | 0, (r() * TILE) | 0, r() < .5 ? PAL.pL : PAL.pD);
  for (let i = 0; i < 3; i++) { const x = (r() * 12) | 0, y = (r() * 12) | 0; dot(g, x, y, PAL.pS); dot(g, x + 1, y, PAL.pD); }
  const edge = (x: number, y: number, w: number, h: number) => px(g, x, y, w, h, PAL.pD);
  const hi = (x: number, y: number, w: number, h: number) => px(g, x, y, w, h, PAL.pL);
  if (!(mask & 1)) { edge(0, 0, TILE, 1); hi(0, 1, TILE, 1); }
  if (!(mask & 2)) edge(TILE - 1, 0, 1, TILE);
  if (!(mask & 4)) { edge(0, TILE - 1, TILE, 1); px(g, 0, TILE - 2, TILE, 1, PAL.pS); }
  if (!(mask & 8)) { edge(0, 0, 1, TILE); hi(1, 0, 1, TILE); }
  if (!(mask & 1) && !(mask & 8)) { dot(g, 0, 0, PAL.gM); dot(g, 1, 0, PAL.pD); dot(g, 0, 1, PAL.pD); }
  if (!(mask & 1) && !(mask & 2)) { dot(g, TILE - 1, 0, PAL.gM); dot(g, TILE - 2, 0, PAL.pD); dot(g, TILE - 1, 1, PAL.pD); }
  if (!(mask & 4) && !(mask & 8)) { dot(g, 0, TILE - 1, PAL.gM); dot(g, 1, TILE - 1, PAL.pD); dot(g, 0, TILE - 2, PAL.pD); }
  if (!(mask & 4) && !(mask & 2)) { dot(g, TILE - 1, TILE - 1, PAL.gM); dot(g, TILE - 2, TILE - 1, PAL.pD); dot(g, TILE - 1, TILE - 2, PAL.pD); }
  return c;
}

// ---- debris (detailed organic) ----
function weed(): Cv {
  const [c, g] = mk(TILE, TILE); const r = mulberry32(11);
  px(g, 3, 14, 10, 1, PAL.gS);
  for (let b = 0; b < 7; b++) {
    const x = 3 + ((r() * 10) | 0), h = 6 + ((r() * 6) | 0), lean = r() < .5 ? -1 : 1;
    for (let i = 0; i < h; i++) dot(g, x + ((i * lean) / 4 | 0), 14 - i, i > h - 3 ? PAL.gL : (i % 2 ? PAL.gD : PAL.l3));
    const tx = x + ((h * lean) / 4 | 0), ty = 14 - h;
    dot(g, tx, ty, PAL.yellow); dot(g, tx - 1, ty + 1, PAL.goldD); dot(g, tx + 1, ty + 1, PAL.goldD);
  }
  for (let i = 0; i < 4; i++) dot(g, 4 + ((r() * 8) | 0), 12 + ((r() * 2) | 0), PAL.l2);
  return c;
}
function bush(): Cv {
  const [c, g] = mk(TILE, TILE); const r = mulberry32(22);
  px(g, 3, 14, 10, 1, PAL.gS);
  for (let b = 0; b < 8; b++) {
    const x = 2 + ((r() * 12) | 0), h = 7 + ((r() * 6) | 0);
    for (let i = 0; i < h; i++) dot(g, x + (i % 2), 14 - i, i % 3 ? PAL.w3 : PAL.w4);
    dot(g, x, 14 - h, PAL.dryD); dot(g, x + 1, 14 - h + 1, PAL.dry);
    if (r() < .5) { dot(g, x - 1, 14 - h + 2, PAL.w3); dot(g, x + 1, 14 - h + 3, PAL.w4); }
  }
  for (let i = 0; i < 6; i++) dot(g, 3 + ((r() * 10) | 0), 8 + ((r() * 6) | 0), i % 2 ? PAL.l3 : PAL.l2);
  dot(g, 5, 9, PAL.red); dot(g, 10, 11, PAL.red);
  return c;
}
function rock(): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 3, 14, 11, 1, PAL.gS);
  blob(g, 8, 10, 5, PAL.t2);
  blob(g, 7, 8, 3, PAL.t1);
  px(g, 4, 12, 9, 2, PAL.t3);
  px(g, 10, 8, 3, 4, PAL.t3);
  dot(g, 6, 6, PAL.white); dot(g, 7, 6, PAL.white); dot(g, 5, 7, PAL.t1);
  dot(g, 9, 11, PAL.t3); dot(g, 6, 11, PAL.t3);
  dot(g, 4, 13, PAL.l3); dot(g, 5, 13, PAL.l2); // moss
  return c;
}
function stump(): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 3, 14, 11, 1, PAL.gS);
  px(g, 4, 8, 9, 6, PAL.w3); px(g, 4, 8, 2, 6, PAL.w2); px(g, 11, 8, 2, 6, PAL.w4);
  px(g, 4, 13, 9, 1, PAL.w4);
  blob(g, 8, 7, 4, PAL.w1);
  blob(g, 8, 7, 2, PAL.w2);
  dot(g, 8, 7, PAL.w3); dot(g, 7, 6, PAL.w1);
  px(g, 10, 5, 2, 1, PAL.w4); // axe notch
  dot(g, 4, 12, PAL.l3); dot(g, 12, 12, PAL.l2);
  return c;
}
function branch(): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 3, 14, 11, 1, PAL.gS);
  for (let i = 0; i < 11; i++) { dot(g, 3 + i, 12 - (i / 2 | 0), i % 2 ? PAL.w3 : PAL.w2); dot(g, 3 + i, 13 - (i / 2 | 0), PAL.w4); }
  dot(g, 7, 9, PAL.w3); dot(g, 8, 8, PAL.w2); dot(g, 8, 7, PAL.w3);
  dot(g, 10, 8, PAL.w2); dot(g, 11, 7, PAL.w3);
  dot(g, 5, 11, PAL.w4); dot(g, 4, 10, PAL.w3);
  dot(g, 9, 6, PAL.l2); dot(g, 12, 6, PAL.l3);
  return c;
}

// ---- crops (detailed) ----
function cropTile(id: CropId, stage: number): Cv {
  const def = CROPS[id]; const S = def.size * TILE;
  const [c, g] = mk(S, S);
  const cx = S / 2, soilY = S - 3;
  px(g, cx - 4, soilY, 8, 2, PAL.sD); dot(g, cx - 3, soilY, PAL.sM);
  const leaf = (x: number, y: number, dir: number) => {
    px(g, x, y, 2, 1, PAL.l2); dot(g, x + (dir > 0 ? 2 : -1), y, PAL.l1); dot(g, x, y + 1, PAL.l3);
  };
  if (stage === 0) {
    px(g, cx - 1, soilY - 3, 1, 3, PAL.l2);
    leaf(cx - 3, soilY - 3, -1); leaf(cx + 1, soilY - 4, 1);
    return c;
  }
  const h = stage === 1 ? 6 : stage === 2 ? 9 : 11;
  for (let i = 0; i < h; i++) { dot(g, cx - 1 + (i % 2), soilY - 1 - i, PAL.l3); if (i % 3 === 0) dot(g, cx - 2 + (i % 2), soilY - 1 - i, PAL.l2); }
  leaf(cx - 4, soilY - 3, -1); leaf(cx + 1, soilY - 4, 1);
  if (stage >= 2) { leaf(cx - 5, soilY - 6, -1); leaf(cx + 2, soilY - 7, 1); leaf(cx - 4, soilY - 8, -1); }
  if (stage >= 3) {
    const fruit = (x: number, y: number, col: string, hi: string) => { px(g, x, y, 3, 3, col); dot(g, x, y, hi); dot(g, x + 2, y + 2, PAL.ink); dot(g, x + 1, y - 1, PAL.l3); };
    switch (id) {
      case 'radish':
        px(g, cx - 2, soilY - 2, 4, 3, PAL.red); dot(g, cx - 2, soilY - 2, PAL.pink); dot(g, cx + 1, soilY, PAL.ink);
        px(g, cx - 1, soilY - 4, 2, 2, PAL.l1); leaf(cx - 4, soilY - 4, -1); leaf(cx + 2, soilY - 5, 1); break;
      case 'wheat':
        for (let i = 0; i < 5; i++) { const y = soilY - h + i * 2; px(g, cx - 2, y, 3, 1, PAL.gold); dot(g, cx - 3, y, PAL.goldD); dot(g, cx + 1, y, PAL.goldD); dot(g, cx - 1, y - 1, PAL.goldL); }
        px(g, cx - 1, soilY - h - 2, 1, 2, PAL.gold); break;
      case 'tomato':
        fruit(cx - 4, soilY - 6, PAL.red, PAL.pink); fruit(cx + 1, soilY - 8, PAL.red, PAL.pink); fruit(cx - 1, soilY - 4, PAL.red, PAL.pink);
        dot(g, cx - 3, soilY - 7, PAL.l1); dot(g, cx + 2, soilY - 9, PAL.l1); break;
      case 'pumpkin':
        px(g, cx - 6, soilY - 8, 12, 8, PAL.beak);
        px(g, cx - 6, soilY - 8, 12, 2, PAL.gold);
        px(g, cx - 3, soilY - 8, 1, 8, PAL.goldD); px(g, cx, soilY - 8, 1, 8, PAL.goldD); px(g, cx + 3, soilY - 8, 1, 8, PAL.goldD);
        px(g, cx - 6, soilY - 1, 12, 1, PAL.w4);
        px(g, cx - 1, soilY - 10, 2, 2, PAL.l3); dot(g, cx + 1, soilY - 11, PAL.l2); dot(g, cx + 3, soilY - 10, PAL.l1);
        dot(g, cx - 5, soilY - 7, PAL.goldL); break;
      case 'strawberry':
        fruit(cx - 4, soilY - 5, PAL.red, PAL.pink); fruit(cx + 1, soilY - 7, PAL.red, PAL.pink);
        dot(g, cx - 3, soilY - 4, PAL.cream); dot(g, cx - 2, soilY - 3, PAL.cream); dot(g, cx + 2, soilY - 6, PAL.cream);
        dot(g, cx - 4, soilY - 6, PAL.l1); dot(g, cx + 1, soilY - 8, PAL.l1); break;
      default: {
        const col = id === 'flowerA' ? PAL.cream : id === 'flowerB' ? PAL.purple : PAL.pink;
        const cy = soilY - h;
        dot(g, cx - 1, cy - 2, col); dot(g, cx - 3, cy - 1, col); dot(g, cx + 1, cy - 1, col);
        dot(g, cx - 3, cy + 1, col); dot(g, cx + 1, cy + 1, col); dot(g, cx - 1, cy + 2, col);
        dot(g, cx - 1, cy, PAL.gold); dot(g, cx - 2, cy, PAL.goldD);
        leaf(cx - 4, soilY - 4, -1); leaf(cx + 2, soilY - 5, 1);
        if (id === 'flowerB') { px(g, cx - 2, cy - 1, 3, 2, col); dot(g, cx - 1, cy + 1, PAL.cream); }
      }
    }
  }
  return c;
}
function withered(): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 4, 13, 8, 1, PAL.dry);
  for (let i = 0; i < 7; i++) dot(g, 6 + (i % 3), 12 - i, i % 2 ? PAL.dryD : PAL.dry);
  dot(g, 9, 8, PAL.dryD); dot(g, 5, 9, PAL.dry); dot(g, 10, 10, PAL.dryD);
  px(g, 5, 12, 2, 1, PAL.dryD); px(g, 9, 12, 2, 1, PAL.dryD);
  return c;
}

// ---- player 16x24, connected head->neck->body ----
function playerSprite(dir: 'down' | 'up' | 'side', frame: number): Cv {
  const [c, g] = mk(16, 24);
  const legOff = frame ? 1 : 0;
  px(g, 4, 22, 8, 1, 'rgba(0,0,0,.22)');
  // legs + boots
  px(g, 5, 18 + legOff, 2, 4 - legOff, PAL.blueD); px(g, 9, 18 + (1 - legOff), 2, 4 - (1 - legOff), PAL.blueD);
  px(g, 5, 21, 2, 1, PAL.w4); px(g, 9, 21, 2, 1, PAL.w4);
  // body overalls + straps + pocket
  px(g, 4, 12, 8, 7, PAL.blue); px(g, 4, 12, 8, 1, PAL.blueD);
  px(g, 5, 13, 1, 3, PAL.blueD); px(g, 10, 13, 1, 3, PAL.blueD);
  px(g, 7, 15, 2, 2, PAL.blueD); dot(g, 7, 15, PAL.gold);
  px(g, 4, 18, 8, 1, PAL.blueD);
  // arms
  px(g, 3, 13, 1, 4, PAL.skin); px(g, 12, 13, 1, 4, PAL.skin);
  dot(g, 3, 17, PAL.skinD); dot(g, 12, 17, PAL.skinD);
  // neck (connects head to body)
  px(g, 6, 10, 4, 2, PAL.skinD);
  // head
  px(g, 5, 5, 6, 6, PAL.skin); px(g, 5, 9, 6, 1, PAL.skinD);
  if (dir === 'down') { dot(g, 6, 7, PAL.ink); dot(g, 9, 7, PAL.ink); dot(g, 7, 9, PAL.skinD); }
  if (dir === 'side') { dot(g, 9, 7, PAL.ink); px(g, 10, 8, 1, 1, PAL.skinD); px(g, 5, 6, 1, 3, PAL.skinD); }
  if (dir === 'up') { px(g, 5, 5, 6, 5, PAL.w3); dot(g, 6, 6, PAL.w4); dot(g, 9, 7, PAL.w4); }
  // hat: crown + brim + band, sits ON head
  px(g, 5, 1, 6, 3, PAL.hat); px(g, 6, 1, 3, 1, PAL.pL);
  px(g, 3, 3, 10, 2, PAL.hat); px(g, 3, 4, 10, 1, PAL.hatD);
  px(g, 5, 5, 6, 1, PAL.hatD); // brim shadow on forehead
  dot(g, 2, 4, PAL.w4); dot(g, 13, 4, PAL.w4);
  return c;
}
function chicken(frame: number): Cv {
  const [c, g] = mk(16, 16);
  px(g, 4, 13, 8, 1, 'rgba(0,0,0,.22)');
  px(g, 6, 12, 1, 2, PAL.beak); px(g, 9, 12, 1, 2, PAL.beak);
  dot(g, 5, 13, PAL.beak); dot(g, 10, 13, PAL.beak);
  // plump body + shading + tail
  px(g, 3, 6, 10, 6, PAL.white); px(g, 4, 5, 8, 1, PAL.white);
  px(g, 3, 11, 10, 1, PAL.cream); px(g, 12, 7, 1, 4, PAL.cream);
  px(g, 2, 5, 2, 3, PAL.cream); dot(g, 2, 4, PAL.white); dot(g, 1, 5, PAL.cream);
  px(g, 5, 8, 4, 2, PAL.cream); dot(g, 5, 8, PAL.white);
  // head + comb + wattle + beak + eye
  const hy = frame ? 4 : 3;
  px(g, 10, hy, 4, 4, PAL.white); px(g, 10, hy + 3, 4, 1, PAL.cream);
  px(g, 11, hy - 2, 2, 2, PAL.comb); dot(g, 12, hy - 3, PAL.comb); dot(g, 10, hy - 1, PAL.comb);
  dot(g, 12, hy + 1, PAL.ink);
  px(g, 14, hy + 1, 2, 1, PAL.beak); dot(g, 14, hy + 2, PAL.goldD);
  px(g, 12, hy + 3, 1, 1, PAL.comb);
  return c;
}
function egg(): Cv { const [c, g] = mk(16, 16); px(g, 6, 7, 4, 5, PAL.white); px(g, 7, 6, 2, 1, PAL.white); px(g, 6, 11, 4, 1, PAL.cream); dot(g, 7, 8, PAL.cream); dot(g, 8, 9, PAL.white); return c; }

// ---- buildings: detailed, connected roof->walls ----
function shingleRoof(g: CanvasRenderingContext2D, cx: number, top: number, halfW: number, rows: number, eaveY: number, eaveX0: number, eaveW: number) {
  for (let i = 0; i < rows; i++) {
    const y = top + i * 2;
    const w = Math.round(halfW * (i + 1) / rows);
    px(g, cx - w, y, w * 2, 2, i % 2 ? PAL.r2 : PAL.r1);
    for (let x = cx - w; x < cx + w; x += 4) dot(g, x + (i % 2 ? 2 : 0), y + 1, PAL.r3);
  }
  px(g, cx - 2, top - 1, 4, 2, PAL.r3); // ridge
  px(g, eaveX0, eaveY, eaveW, 3, PAL.r3); px(g, eaveX0, eaveY, eaveW, 1, PAL.r2);
}
function plankWall(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  px(g, x, y, w, h, PAL.w2);
  for (let yy = y + 3; yy < y + h; yy += 4) px(g, x, yy, w, 1, PAL.w3);
  for (let xx = x + 5; xx < x + w; xx += 7) px(g, xx, y, 1, h, PAL.w3);
  px(g, x, y, 2, h, PAL.w1); px(g, x + w - 2, y, 2, h, PAL.w4);
  px(g, x, y + h - 1, w, 1, PAL.w4);
}
function window_(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lit: boolean) {
  px(g, x - 1, y - 1, w + 2, h + 2, PAL.w4);
  px(g, x, y, w, h, lit ? PAL.gold : PAL.water);
  px(g, x, y, w, 1, lit ? PAL.goldL : PAL.waterD);
  px(g, x + (w / 2 | 0), y, 1, h, PAL.w4); px(g, x, y + (h / 2 | 0), w, 1, PAL.w4);
}
function house(): Cv {
  const W = 64, H = 64; const [c, g] = mk(W, H);
  px(g, 6, 58, 52, 4, 'rgba(0,0,0,.22)');
  // walls (start right under eave so roof never floats)
  plankWall(g, 10, 30, 44, 28);
  // roof
  shingleRoof(g, 32, 6, 26, 12, 28, 6, 52);
  // chimney + smoke
  px(g, 46, 2, 6, 12, PAL.t2); px(g, 46, 2, 6, 2, PAL.t3); px(g, 47, 4, 1, 8, PAL.t1);
  dot(g, 49, 0, PAL.cream); dot(g, 50, -0 + 0, PAL.cream);
  // door + panels + knob + step
  px(g, 27, 40, 10, 18, PAL.w4); px(g, 28, 41, 8, 16, PAL.w3);
  px(g, 29, 42, 6, 6, PAL.w2); px(g, 29, 50, 6, 6, PAL.w2);
  dot(g, 35, 49, PAL.gold);
  px(g, 25, 58, 14, 2, PAL.w1); px(g, 23, 60, 18, 2, PAL.w2);
  // windows
  window_(g, 15, 36, 8, 8, false); window_(g, 41, 36, 8, 8, false); window_(g, 28, 14, 8, 8, false);
  // porch posts + rail
  px(g, 12, 44, 2, 14, PAL.w3); px(g, 50, 44, 2, 14, PAL.w3);
  px(g, 12, 46, 14, 1, PAL.w2); px(g, 38, 46, 14, 1, PAL.w2);
  return c;
}
function well(): Cv {
  const [c, g] = mk(32, 32);
  px(g, 4, 28, 24, 3, 'rgba(0,0,0,.22)');
  // stone ring with mortar
  px(g, 6, 18, 20, 10, PAL.t2);
  for (let y = 18; y < 28; y += 3) for (let x = 6; x < 26; x += 5) {
    px(g, x + ((y / 3) % 2 ? 2 : 0), y, 4, 2, PAL.t1); dot(g, x + ((y / 3) % 2 ? 2 : 0) + 3, y + 1, PAL.t3);
  }
  px(g, 6, 27, 20, 1, PAL.t3);
  px(g, 8, 16, 16, 3, PAL.t3); px(g, 10, 17, 12, 2, PAL.waterD); dot(g, 12, 17, PAL.water); dot(g, 18, 18, PAL.water);
  // posts + roof + crank + rope + bucket
  px(g, 7, 6, 2, 12, PAL.w3); px(g, 23, 6, 2, 12, PAL.w3); dot(g, 7, 8, PAL.w4); dot(g, 23, 10, PAL.w4);
  shingleRoof(g, 16, 1, 12, 4, 8, 4, 24);
  px(g, 25, 12, 3, 1, PAL.w4); dot(g, 27, 13, PAL.w3);
  px(g, 15, 10, 1, 6, PAL.w4); px(g, 13, 15, 5, 4, PAL.w2); px(g, 13, 15, 5, 1, PAL.w4); px(g, 14, 16, 1, 2, PAL.w1);
  return c;
}
function board(): Cv {
  const [c, g] = mk(32, 32);
  px(g, 4, 28, 24, 3, 'rgba(0,0,0,.22)');
  px(g, 6, 20, 2, 10, PAL.w3); px(g, 24, 20, 2, 10, PAL.w3);
  px(g, 4, 6, 24, 16, PAL.w2); px(g, 4, 6, 24, 2, PAL.w1); px(g, 4, 20, 24, 2, PAL.w4);
  px(g, 3, 4, 26, 2, PAL.w3); // cap
  px(g, 6, 8, 20, 12, PAL.w3);
  const note = (x: number, y: number, w: number, h: number) => {
    px(g, x, y, w, h, PAL.cream); px(g, x, y + h - 1, w, 1, PAL.t2);
    px(g, x + 1, y + 2, w - 2, 1, PAL.t2); px(g, x + 1, y + 4, w - 3, 1, PAL.t2);
    dot(g, x + (w / 2 | 0), y, PAL.red);
  };
  note(8, 10, 6, 7); note(16, 9, 6, 8); note(11, 14, 5, 5);
  return c;
}
function stall(): Cv {
  const [c, g] = mk(32, 32);
  px(g, 3, 28, 26, 3, 'rgba(0,0,0,.22)');
  plankWall(g, 5, 18, 22, 10);
  px(g, 4, 16, 24, 3, PAL.w1); px(g, 4, 18, 24, 1, PAL.w4);
  for (let i = 0; i < 6; i++) { px(g, 4 + i * 4, 6, 4, 8, i % 2 ? PAL.cream : PAL.red); dot(g, 4 + i * 4 + 1, 13, i % 2 ? PAL.t2 : PAL.r3); }
  px(g, 4, 13, 24, 2, PAL.r3);
  px(g, 5, 6, 2, 12, PAL.w3); px(g, 25, 6, 2, 12, PAL.w3);
  px(g, 8, 14, 4, 3, PAL.red); dot(g, 8, 14, PAL.pink);
  px(g, 14, 14, 4, 3, PAL.gold); dot(g, 14, 14, PAL.goldL);
  px(g, 20, 14, 4, 3, PAL.l1); dot(g, 20, 14, PAL.l2);
  px(g, 24, 24, 6, 4, PAL.w2); px(g, 24, 24, 6, 1, PAL.w1);
  return c;
}
function compost(): Cv {
  const [c, g] = mk(16, 16);
  px(g, 2, 13, 12, 2, 'rgba(0,0,0,.22)');
  px(g, 2, 6, 12, 8, PAL.w2); px(g, 2, 6, 12, 1, PAL.w1); px(g, 2, 13, 12, 1, PAL.w4);
  for (let x = 3; x < 14; x += 3) px(g, x, 7, 1, 6, PAL.w3);
  px(g, 3, 4, 10, 3, PAL.sD);
  dot(g, 5, 4, PAL.l2); dot(g, 9, 5, PAL.dryD); dot(g, 7, 4, PAL.l3); dot(g, 11, 4, PAL.dry); dot(g, 4, 5, PAL.l1);
  return c;
}
function coop(): Cv {
  const [c, g] = mk(32, 32);
  px(g, 3, 28, 26, 3, 'rgba(0,0,0,.22)');
  plankWall(g, 6, 14, 20, 14);
  shingleRoof(g, 16, 2, 13, 5, 12, 4, 24);
  px(g, 13, 19, 6, 6, PAL.w4); px(g, 14, 20, 4, 4, PAL.ink); dot(g, 15, 21, PAL.w3);
  px(g, 12, 25, 8, 3, PAL.w1); px(g, 12, 27, 8, 1, PAL.w4);
  window_(g, 22, 17, 4, 4, false);
  return c;
}
function mill(): Cv {
  const [c, g] = mk(32, 32);
  px(g, 6, 28, 20, 3, 'rgba(0,0,0,.22)');
  plankWall(g, 10, 12, 12, 16);
  shingleRoof(g, 16, 3, 8, 4, 11, 8, 16);
  // lattice blades
  px(g, 15, 8, 2, 2, PAL.w4);
  const blade = (x: number, y: number, w: number, h: number) => { px(g, x, y, w, h, PAL.cream); for (let i = 0; i < Math.max(w, h); i += 2) { if (w > h) dot(g, x + i, y, PAL.t2); else dot(g, x, y + i, PAL.t2); } };
  blade(16, 1, 1, 7); blade(16, 10, 1, 7); blade(9, 8, 7, 1); blade(17, 8, 7, 1);
  px(g, 14, 20, 4, 8, PAL.w4); px(g, 15, 21, 2, 6, PAL.w3);
  px(g, 22, 24, 5, 4, PAL.dry); px(g, 22, 24, 5, 1, PAL.dryD);
  return c;
}
function bakery(): Cv {
  const [c, g] = mk(32, 32);
  px(g, 3, 28, 26, 3, 'rgba(0,0,0,.22)');
  plankWall(g, 6, 14, 20, 14);
  shingleRoof(g, 16, 2, 13, 5, 12, 4, 24);
  px(g, 22, 2, 4, 8, PAL.t2); px(g, 22, 2, 4, 2, PAL.t3); dot(g, 24, 0, PAL.cream);
  window_(g, 12, 18, 8, 6, true);
  px(g, 13, 19, 6, 4, PAL.gold); px(g, 14, 20, 4, 1, PAL.goldD);
  px(g, 24, 20, 4, 4, PAL.w4); px(g, 25, 21, 2, 2, PAL.gold);
  return c;
}
function barrel(): Cv {
  const [c, g] = mk(16, 16);
  px(g, 3, 13, 10, 2, 'rgba(0,0,0,.22)');
  px(g, 4, 4, 8, 10, PAL.w2);
  for (let x = 5; x < 12; x += 2) px(g, x, 4, 1, 10, PAL.w3);
  px(g, 4, 4, 8, 1, PAL.w1);
  px(g, 4, 7, 8, 1, PAL.t3); px(g, 4, 11, 8, 1, PAL.t3);
  px(g, 5, 3, 6, 2, PAL.waterD); px(g, 6, 3, 4, 1, PAL.water); dot(g, 7, 3, PAL.waterD);
  px(g, 12, 9, 2, 1, PAL.w4);
  return c;
}
function sprinkler(): Cv {
  const [c, g] = mk(16, 16);
  px(g, 6, 12, 4, 2, 'rgba(0,0,0,.22)');
  px(g, 7, 8, 2, 5, PAL.t3); px(g, 6, 6, 4, 3, PAL.t2); px(g, 6, 6, 4, 1, PAL.t1);
  dot(g, 4, 5, PAL.water); dot(g, 11, 5, PAL.water); dot(g, 3, 7, PAL.water); dot(g, 12, 7, PAL.water); dot(g, 8, 3, PAL.water); dot(g, 5, 3, PAL.waterD); dot(g, 10, 3, PAL.waterD);
  return c;
}
function fence(mask: number): Cv {
  const [c, g] = mk(TILE, TILE);
  px(g, 5, 14, 6, 1, 'rgba(0,0,0,.18)');
  const railH = (y: number) => { px(g, 0, y, TILE, 2, PAL.w2); px(g, 0, y, TILE, 1, PAL.w1); dot(g, 3, y + 1, PAL.w4); dot(g, 12, y + 1, PAL.w4); };
  const railV = (x: number) => { px(g, x, 0, 2, TILE, PAL.w2); px(g, x, 0, 1, TILE, PAL.w1); dot(g, x + 1, 3, PAL.w4); dot(g, x + 1, 12, PAL.w4); };
  if (mask & 1) railV(7);
  if (mask & 4) railV(7);
  if (mask & 2) railH(7);
  if (mask & 8) railH(7);
  if (mask === 0) railH(7);
  // post + cap + grain
  px(g, 6, 4, 4, 10, PAL.w2); px(g, 6, 4, 1, 10, PAL.w1); px(g, 9, 4, 1, 10, PAL.w4);
  px(g, 5, 3, 6, 2, PAL.w1); px(g, 5, 4, 6, 1, PAL.w3);
  dot(g, 7, 8, PAL.w4); dot(g, 8, 11, PAL.w4);
  return c;
}
// ---- trees: 4 distinct variants ----
function tree(variant: number): Cv {
  const W = 32, H = 48; const [c, g] = mk(W, H);
  const r = mulberry32(500 + variant * 31);
  px(g, 8, 44, 16, 3, 'rgba(0,0,0,.22)');
  if (variant === 1) {
    // pine: tiered triangles
    px(g, 14, 30, 4, 14, PAL.w3); px(g, 14, 30, 1, 14, PAL.w2);
    for (let t = 0; t < 4; t++) {
      const y = 8 + t * 7, w = 5 + t * 3;
      for (let i = 0; i < 6; i++) px(g, 16 - (w * i / 6 | 0), y + i, (w * i / 6 | 0) * 2 + 1, 1, i % 2 ? PAL.l3 : PAL.l4);
      px(g, 16 - w, y + 5, w * 2 + 1, 1, PAL.l4);
    }
    dot(g, 16, 6, PAL.l2);
    return c;
  }
  if (variant === 3) {
    // birch: light trunk, sparse canopy
    px(g, 14, 24, 4, 20, PAL.cream); px(g, 14, 24, 1, 20, PAL.white);
    for (let y = 26; y < 44; y += 4) px(g, 15 + (y % 8 ? 0 : 1), y, 2, 1, PAL.t3);
    blob(g, 16, 14, 9, PAL.l2); blob(g, 11, 10, 5, PAL.l1); blob(g, 21, 11, 5, PAL.l1); blob(g, 16, 8, 5, PAL.l1);
    for (let i = 0; i < 10; i++) dot(g, 8 + ((r() * 16) | 0), 5 + ((r() * 14) | 0), r() < .5 ? PAL.l3 : PAL.gL);
    return c;
  }
  // oak / bushy broad
  px(g, 13, 28, 6, 16, PAL.w3); px(g, 13, 28, 2, 16, PAL.w2); px(g, 17, 28, 2, 16, PAL.w4);
  px(g, 11, 32, 2, 3, PAL.w3); px(g, 19, 30, 2, 3, PAL.w4);
  const base = variant === 2 ? PAL.l2 : PAL.l3;
  blob(g, 16, 16, 13, base);
  blob(g, 11, 12, 8, PAL.l2); blob(g, 21, 13, 8, PAL.l2); blob(g, 16, 9, 8, PAL.l1);
  blob(g, 12, 8, 4, PAL.l1); blob(g, 20, 20, 6, PAL.l4);
  if (variant === 2) { blob(g, 8, 18, 5, PAL.l2); blob(g, 24, 17, 5, PAL.l2); }
  for (let i = 0; i < 16; i++) dot(g, 6 + ((r() * 20) | 0), 4 + ((r() * 20) | 0), r() < .5 ? PAL.l1 : PAL.l4);
  if (variant === 0) { dot(g, 10, 16, PAL.red); dot(g, 20, 12, PAL.red); dot(g, 16, 20, PAL.red); }
  if (variant === 2) { dot(g, 9, 14, PAL.pink); dot(g, 22, 16, PAL.pink); dot(g, 15, 10, PAL.cream); }
  return c;
}

// ---- items ----
function item(kind: string): Cv {
  const [c, g] = mk(16, 16);
  switch (kind) {
    case 'hoe': for (let i = 0; i < 9; i++) { dot(g, 4 + i, 12 - i, PAL.w2); dot(g, 4 + i, 13 - i, PAL.w4); } px(g, 10, 3, 4, 2, PAL.t2); px(g, 10, 3, 4, 1, PAL.t1); px(g, 12, 5, 2, 2, PAL.t3); break;
    case 'can': px(g, 4, 7, 7, 6, PAL.l2); px(g, 4, 7, 7, 1, PAL.l1); px(g, 4, 12, 7, 1, PAL.l3); px(g, 11, 8, 3, 1, PAL.l2); px(g, 13, 7, 1, 2, PAL.l2); px(g, 5, 5, 4, 2, PAL.l3); dot(g, 14, 9, PAL.water); dot(g, 15, 10, PAL.water); break;
    case 'seed': px(g, 5, 6, 6, 7, PAL.dry); px(g, 5, 6, 6, 1, PAL.dryD); px(g, 6, 4, 4, 2, PAL.dryD); px(g, 5, 12, 6, 1, PAL.dryD); dot(g, 7, 9, PAL.l2); dot(g, 8, 10, PAL.l3); dot(g, 8, 8, PAL.l1); break;
    case 'fert': px(g, 5, 6, 6, 7, PAL.w3); px(g, 5, 6, 6, 1, PAL.w4); px(g, 6, 4, 4, 2, PAL.w4); px(g, 5, 12, 6, 1, PAL.w4); dot(g, 7, 9, PAL.l1); dot(g, 8, 10, PAL.gold); break;
    case 'hand': px(g, 6, 6, 5, 6, PAL.skin); px(g, 5, 7, 1, 3, PAL.skin); px(g, 11, 7, 1, 3, PAL.skin); px(g, 6, 12, 5, 1, PAL.skinD); dot(g, 7, 6, PAL.skinD); dot(g, 9, 6, PAL.skinD); break;
    case 'egg': return egg();
    case 'flour': px(g, 5, 5, 6, 8, PAL.cream); px(g, 5, 5, 6, 1, PAL.t2); px(g, 6, 3, 4, 2, PAL.t2); px(g, 5, 12, 6, 1, PAL.t2); dot(g, 7, 9, PAL.l2); dot(g, 8, 9, PAL.l3); break;
    case 'bread': px(g, 4, 7, 8, 5, PAL.gold); px(g, 4, 7, 8, 2, PAL.goldD); px(g, 5, 6, 6, 1, PAL.gold); dot(g, 6, 8, PAL.goldD); dot(g, 9, 8, PAL.goldD); dot(g, 5, 7, PAL.goldL); break;
    case 'pie': px(g, 3, 8, 10, 4, PAL.gold); px(g, 4, 6, 8, 2, PAL.red); px(g, 3, 8, 10, 1, PAL.goldD); for (let x = 4; x < 12; x += 2) dot(g, x, 6, PAL.gold); dot(g, 6, 7, PAL.pink); dot(g, 9, 7, PAL.pink); break;
    case 'bouquet': px(g, 7, 9, 2, 5, PAL.l3); dot(g, 5, 6, PAL.pink); dot(g, 8, 5, PAL.purple); dot(g, 10, 7, PAL.cream); dot(g, 6, 8, PAL.yellow); dot(g, 5, 5, PAL.pink); dot(g, 8, 4, PAL.purple); px(g, 6, 9, 4, 2, PAL.dry); px(g, 6, 10, 4, 1, PAL.dryD); break;
    case 'coin': px(g, 5, 5, 6, 6, PAL.gold); px(g, 6, 4, 4, 1, PAL.gold); px(g, 6, 11, 4, 1, PAL.goldD); px(g, 6, 6, 2, 2, PAL.goldL); px(g, 10, 6, 1, 4, PAL.goldD); break;
    case 'feed': px(g, 5, 6, 6, 7, PAL.dry); px(g, 6, 4, 4, 2, PAL.dryD); px(g, 5, 12, 6, 1, PAL.dryD); dot(g, 7, 9, PAL.gold); dot(g, 8, 10, PAL.goldD); dot(g, 8, 8, PAL.gold); break;
    case 'organic': px(g, 4, 10, 8, 3, PAL.sD); dot(g, 5, 9, PAL.l2); dot(g, 8, 9, PAL.dryD); dot(g, 10, 10, PAL.l3); dot(g, 6, 10, PAL.l1); dot(g, 9, 11, PAL.dry); break;
    default: px(g, 4, 4, 8, 8, PAL.t2);
  }
  return c;
}

export interface SpriteBank {
  grass: Cv[]; soil: Cv; watered: Cv; path: Cv[];
  debris: Record<string, Cv>; withered: Cv;
  crops: Record<string, Cv[]>;
  player: Record<string, Cv[]>;
  chicken: Cv[]; egg: Cv;
  buildings: Record<string, Cv>;
  fence: Cv[]; trees: Cv[];
  items: Record<string, Cv>;
}
export function bakeAll(): SpriteBank {
  const crops: Record<string, Cv[]> = {};
  for (const id of Object.keys(CROPS) as CropId[]) crops[id] = [0, 1, 2, 3].map(s => cropTile(id, s));
  const player: Record<string, Cv[]> = {
    down: [playerSprite('down', 0), playerSprite('down', 1)],
    up: [playerSprite('up', 0), playerSprite('up', 1)],
    side: [playerSprite('side', 0), playerSprite('side', 1)],
  };
  const buildings: Record<string, Cv> = {
    house: house(), well: well(), board: board(), stall: stall(), compost: compost(),
    coop: coop(), mill: mill(), bakery: bakery(), barrel: barrel(), sprinkler: sprinkler(),
  };
  const items: Record<string, Cv> = {};
  for (const k of ['hoe', 'can', 'seed', 'fert', 'hand', 'egg', 'flour', 'bread', 'pie', 'bouquet', 'coin', 'feed', 'organic']) items[k] = item(k);
  for (const id of Object.keys(CROPS)) items[id] = cropTile(id as CropId, 3);
  return {
    grass: [0, 1, 2, 3, 4, 5].map(grassTile),
    soil: soilTile(false), watered: soilTile(true),
    path: Array.from({ length: 16 }, (_, m) => pathTile(m)),
    debris: { weed: weed(), bush: bush(), rock: rock(), stump: stump(), branch: branch() },
    withered: withered(),
    crops, player,
    chicken: [chicken(0), chicken(1)], egg: egg(),
    buildings,
    fence: Array.from({ length: 16 }, (_, m) => fence(m)),
    trees: [0, 1, 2, 3].map(tree),
    items,
  };
}
export { hash2 };
