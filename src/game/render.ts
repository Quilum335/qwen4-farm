import { PAL } from './palette';
import { bakeAll, TILE, type SpriteBank } from './sprites';
import { W, H, T, idx, type State, stageOf, mature } from './world';
import { hash2, mulberry32 } from './rng';
import { BUILDINGS } from './data';

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; kind: 'dot' | 'text' | 'ring' | 'coin'; text?: string; }

export class Renderer {
  bank: SpriteBank;
  cv: HTMLCanvasElement; g: CanvasRenderingContext2D;
  light: HTMLCanvasElement; lg: CanvasRenderingContext2D;
  zoom = 3; dpr = 1; cssW = 0; cssH = 0;
  camX = 0; camY = 0;
  particles: Particle[] = [];
  rain: { x: number; y: number; s: number }[] = [];
  flies: { x: number; y: number; p: number }[] = [];
  shake = 0;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv; this.g = cv.getContext('2d')!;
    this.bank = bakeAll();
    this.light = document.createElement('canvas'); this.lg = this.light.getContext('2d')!;
    const r = mulberry32(99);
    for (let i = 0; i < 90; i++) this.rain.push({ x: r(), y: r(), s: .6 + r() * .8 });
    for (let i = 0; i < 14; i++) this.flies.push({ x: r() * W * T, y: r() * H * T, p: r() * 6.28 });
    this.resize();
  }
  resize() {
    this.dpr = Math.max(1, Math.min(2, Math.round(window.devicePixelRatio || 1)));
    this.cssW = this.cv.clientWidth; this.cssH = this.cv.clientHeight;
    this.cv.width = Math.round(this.cssW * this.dpr); this.cv.height = Math.round(this.cssH * this.dpr);
    this.light.width = this.cv.width; this.light.height = this.cv.height;
    // target ~40 tiles wide on desktop, integer zoom for crisp pixels
    this.zoom = Math.max(2, Math.min(4, Math.round(this.cssW / 640)));
    this.g.imageSmoothingEnabled = false; this.lg.imageSmoothingEnabled = false;
  }
  spawn(p: Partial<Particle> & { x: number; y: number }) {
    this.particles.push({ vx: 0, vy: 0, life: .6, max: .6, col: PAL.cream, kind: 'dot', ...p });
  }
  burst(x: number, y: number, col: string, n = 8) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 20 + Math.random() * 40; this.spawn({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, col, life: .5, max: .5 }); }
  }
  text(x: number, y: number, text: string, col = PAL.goldL) { this.spawn({ x, y, vy: -22, life: .9, max: .9, col, kind: 'text', text }); }

  darkness(s: State): number {
    const f = s.time / 600;
    if (f < .18) return .5 * (1 - f / .18);        // pre-dawn
    if (f < .68) return 0;                          // day
    if (f < .82) return .5 * ((f - .68) / .14);     // sunset->night
    return .5;                                      // night
  }
  phase(s: State): string {
    const f = s.time / 600;
    if (f < .18) return 'Night'; if (f < .35) return 'Morning'; if (f < .68) return 'Day'; if (f < .82) return 'Evening'; return 'Night';
  }

  draw(s: State, dt: number, t: number) {
    const g = this.g, z = this.zoom, d = this.dpr;
    // camera follow
    const vw = this.cssW / z, vh = this.cssH / z;
    let cx = s.px - vw / 2, cy = s.py - vh / 2;
    cx = Math.max(0, Math.min(W * T - vw, cx)); cy = Math.max(0, Math.min(H * T - vh, cy));
    if (W * T < vw) cx = (W * T - vw) / 2; if (H * T < vh) cy = (H * T - vh) / 2;
    this.camX = cx; this.camY = cy;
    this.shake = Math.max(0, this.shake - dt * 8);
    const shx = this.shake ? (Math.random() - .5) * this.shake : 0, shy = this.shake ? (Math.random() - .5) * this.shake : 0;

    g.setTransform(d * z, 0, 0, d * z, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = PAL.gS; g.fillRect(0, 0, vw + 2, vh + 2);
    g.translate(-Math.round(cx + shx), -Math.round(cy + shy));

    const x0 = Math.max(0, Math.floor(cx / T) - 1), x1 = Math.min(W - 1, Math.ceil((cx + vw) / T) + 1);
    const y0 = Math.max(0, Math.floor(cy / T) - 1), y1 = Math.min(H - 1, Math.ceil((cy + vh) / T) + 1);
    const B = this.bank;

    // terrain
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = idx(x, y), ter = s.terrain[i];
      if (ter === 1) {
        let m = 0;
        if (y > 0 && s.terrain[idx(x, y - 1)] === 1) m |= 1;
        if (x < W - 1 && s.terrain[idx(x + 1, y)] === 1) m |= 2;
        if (y < H - 1 && s.terrain[idx(x, y + 1)] === 1) m |= 4;
        if (x > 0 && s.terrain[idx(x - 1, y)] === 1) m |= 8;
        g.drawImage(B.path[m], x * T, y * T);
      } else if (ter === 2) {
        g.drawImage(s.wet[i] ? B.watered : B.soil, x * T, y * T);
      } else {
        g.drawImage(B.grass[Math.floor(hash2(x, y, s.seed) * B.grass.length)], x * T, y * T);
      }
    }
    // fence
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!s.fence[idx(x, y)]) continue;
      let m = 0;
      if (y > 0 && s.fence[idx(x, y - 1)]) m |= 1;
      if (x < W - 1 && s.fence[idx(x + 1, y)]) m |= 2;
      if (y < H - 1 && s.fence[idx(x, y + 1)]) m |= 4;
      if (x > 0 && s.fence[idx(x - 1, y)]) m |= 8;
      g.drawImage(B.fence[m], x * T, y * T);
    }
    // debris (flat) + crops
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = idx(x, y);
      const dbr = s.debris[i];
      if (dbr && dbr !== 'tree') {
        const img = B.debris[dbr];
        if (hash2(x + 3, y + 5, s.seed) < .5) { g.save(); g.translate(x * T + T, y * T); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore(); }
        else g.drawImage(img, x * T, y * T);
      }
      const c = s.crops[i];
      if (c) {
        // draw only at anchor (top-left of crop) to avoid dup for 2x2: check left/up same crop
        const left = x > 0 ? s.crops[idx(x - 1, y)] : null;
        const up = y > 0 ? s.crops[idx(x, y - 1)] : null;
        if (left === c || up === c) continue;
        const st = stageOf(c);
        const sway = Math.sin(t * 2 + (x * 7 + y * 13)) * (st >= 1 ? 1 : 0);
        if (st === -1) g.drawImage(B.withered, x * T, y * T);
        else g.drawImage(B.crops[c.id][st], x * T + sway, y * T);
        if (mature(c)) { g.fillStyle = 'rgba(255,255,200,.15)'; g.fillRect(x * T, y * T, T * (c.id === 'pumpkin' ? 2 : 1), T); }
        if (!c.withered && !c.watered && c.dry >= 1 && !mature(c)) { g.fillStyle = 'rgba(217,79,61,.25)'; g.fillRect(x * T, y * T, T, T); }
      }
    }

    // Y-sorted tall objects
    type Ent = { y: number; draw: () => void };
    const ents: Ent[] = [];
    for (const b of s.buildings) {
      const def = BUILDINGS[b.id];
      const img = B.buildings[b.id];
      ents.push({ y: (b.y + def.h) * T, draw: () => g.drawImage(img, b.x * T, (b.y + def.h) * T - img.height) });
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (s.debris[idx(x, y)] === 'tree') ents.push({
        y: (y + 1) * T, draw: () => {
          const img = B.trees[Math.floor(hash2(x, y, s.seed) * B.trees.length)];
          const yTop = (y + 1) * T - img.height + 16;
          g.save();
          if (hash2(x + 7, y, s.seed) < .5) { g.translate(x * T + 8, 0); g.scale(-1, 1); g.drawImage(img, -16, yTop); }
          else g.drawImage(img, x * T - 8, yTop);
          g.restore();
        }
      });
    }
    for (const ch of s.chickens) {
      const f = Math.floor(ch.t * 4) % 2;
      ents.push({ y: ch.y + 8, draw: () => { g.save(); if (ch.dir < 0) { g.translate(ch.x + 8, 0); g.scale(-1, 1); g.drawImage(B.chicken[f], -8, ch.y - 8); } else g.drawImage(B.chicken[f], ch.x - 8, ch.y - 8); g.restore(); } });
    }
    // player
    const pf = s.moving ? Math.floor(s.anim * 8) % 2 : 0;
    const pimg = B.player[s.dir][pf];
    ents.push({
      y: s.py + 10, draw: () => {
        g.save();
        if (s.dir === 'side' && s.flip) { g.translate(s.px + 8, 0); g.scale(-1, 1); g.drawImage(pimg, -8, s.py - 14); }
        else g.drawImage(pimg, s.px - 8, s.py - 14);
        g.restore();
      }
    });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.draw();

    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt; if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'dot' ? 60 : 0) * dt;
      const a = p.life / p.max;
      if (p.kind === 'text') { g.globalAlpha = a; g.fillStyle = p.col; g.font = 'bold 7px monospace'; g.fillText(p.text || '', p.x, p.y); g.globalAlpha = 1; }
      else if (p.kind === 'ring') { g.globalAlpha = a * .6; g.strokeStyle = p.col; g.beginPath(); g.arc(p.x, p.y, (1 - a) * 6 + 1, 0, 6.28); g.stroke(); g.globalAlpha = 1; }
      else { g.globalAlpha = a; g.fillStyle = p.col; g.fillRect(p.x | 0, p.y | 0, 1, 1); g.globalAlpha = 1; }
    }

    // rain
    if (s.weather === 'rain') {
      g.strokeStyle = 'rgba(160,200,230,.5)'; g.lineWidth = 1;
      for (const rd of this.rain) {
        rd.y += rd.s * dt * 3; if (rd.y > 1) { rd.y = 0; rd.x = Math.random(); }
        const rx = cx + rd.x * vw, ry = cy + rd.y * vh;
        g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 1, ry + 4); g.stroke();
      }
    }

    // lighting overlay
    const dark = this.darkness(s);
    if (dark > 0.02) {
      const lg = this.lg;
      lg.setTransform(1, 0, 0, 1, 0, 0);
      lg.globalCompositeOperation = 'source-over';
      lg.clearRect(0, 0, this.light.width, this.light.height);
      lg.fillStyle = `rgba(20,26,58,${dark})`;
      lg.fillRect(0, 0, this.light.width, this.light.height);
      lg.globalCompositeOperation = 'destination-out';
      const hole = (wx: number, wy: number, r: number, str: number) => {
        const sx = (wx - cx) * z * d, sy = (wy - cy) * z * d, sr = r * z * d;
        const gr = lg.createRadialGradient(sx, sy, 0, sx, sy, sr);
        gr.addColorStop(0, `rgba(0,0,0,${str})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        lg.fillStyle = gr; lg.beginPath(); lg.arc(sx, sy, sr, 0, 6.28); lg.fill();
      };
      hole(s.px, s.py, 46 + Math.sin(t * 6) * 2, .9 + Math.sin(t * 7.3) * .06); // flickering lantern
      for (const b of s.buildings) if (b.id === 'house') hole(b.x * T + 32, b.y * T + 40, 44, .8);
      lg.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(this.light, 0, 0);
      g.setTransform(d * z, 0, 0, d * z, 0, 0); g.translate(-Math.round(cx), -Math.round(cy));
      // warm window glow + fireflies
      g.globalCompositeOperation = 'lighter';
      const glow = .2 + .08 * Math.abs(Math.sin(t * 1.7));
      for (const b of s.buildings) if (b.id === 'house') { g.fillStyle = `rgba(255,190,90,${glow})`; g.fillRect(b.x * T + 15, b.y * T + 36, 8, 8); g.fillRect(b.x * T + 41, b.y * T + 36, 8, 8); }
      // twinkling stars specks over dark ground (night ambience)
      for (let i = 0; i < 20; i++) {
        const sx = cx + hash2(i, 3, 7) * vw, sy = cy + hash2(i, 9, 7) * vh;
        const tw = Math.abs(Math.sin(t * 1.3 + i));
        g.fillStyle = `rgba(220,230,255,${.25 * tw * dark})`; g.fillRect(sx | 0, sy | 0, 1, 1);
      }
      for (const f of this.flies) {
        f.p += dt; const fx = f.x + Math.sin(f.p * .7) * 10, fy = f.y + Math.cos(f.p * .9) * 6;
        const tw = .4 + .6 * Math.abs(Math.sin(f.p * 2));
        g.fillStyle = `rgba(220,255,140,${.5 * tw})`; g.fillRect(fx | 0, fy | 0, 1, 1);
      }
      g.globalCompositeOperation = 'source-over';
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // clean world snapshot for sharing (no HUD), with stats plaque
  snapshot(s: State): HTMLCanvasElement {
    const scale = 2;
    const out = document.createElement('canvas');
    out.width = W * T * scale; out.height = H * T * scale + 24 * scale;
    const g = out.getContext('2d')!; g.imageSmoothingEnabled = false;
    // reuse draw by temporarily pointing renderer at out? simpler: draw current main canvas world region
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.drawImage(this.cv, 0, 0, this.cv.width, this.cv.height, 0, 0, this.cssW, this.cssH);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = 'rgba(40,28,18,.85)'; g.fillRect(0, H * T, W * T, 24);
    g.fillStyle = PAL.cream; g.font = 'bold 10px monospace';
    const pct = Math.round(100 * s.cleared / Math.max(1, s.cleared + countDebris(s)));
    g.fillText(`Day ${s.day}  ·  ${s.coins}¢  ·  ${s.chickens.length} кур  ·  ${pct}% расчищено`, 8, H * T + 15);
    return out;
  }
}
function countDebris(s: State) { let n = 0; for (const d of s.debris) if (d && d !== 'tree') n++; return n; }
