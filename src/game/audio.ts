import { zzfx, ZZFX } from 'zzfx';

// Procedural SFX via ZzFX (no audio files). Params: [volume,randomness,frequency,attack,decay,sustain,release,shape,shapeCurve,slide,deltaSlide,pitchJump,delay,noise,modulation,bitCrush,delayTime,modulationPhase]
// Soft, rounded SFX: sine/triangle waves, gentle attacks & releases, low volume,
// slight downward slide — no harsh square-wave clicks.
export const SFX = {
  step:   () => zzfx(...[.10, , 110, .02, .08, .02, .06, 0, , , , , , .1]),
  till:   () => zzfx(...[.22, , 150, .02, .15, .05, .10, 1, , , , , , .2]),
  clear:  () => zzfx(...[.20, , 240, .02, .12, .04, .10, 1, , , , , , .2]),
  water:  () => zzfx(...[.18, , 500, .05, .25, .10, .20, 0, , , , , , .15, , , .12]),
  refill: () => zzfx(...[.20, , 320, .05, .30, .10, .25, 0, , 3]),
  plant:  () => zzfx(...[.16, , 300, .03, .12, .05, .10, 1, , 2]),
  harvest:() => zzfx(...[.20, , 560, .02, .15, .06, .12, 1, , 4]),
  coin:   () => zzfx(...[.18, , 880, .01, .12, .05, .15, 0, , 8]),
  cluck:  () => zzfx(...[.15, , 620, .02, .08, .03, .08, 1, , 6]),
  rain:   () => zzfx(...[.06, , 220, .30, .60, .20, .40, 0, , , , , , .3]),
  sleep:  () => zzfx(...[.18, , 220, .10, .50, .20, .50, 0, , -4]),
  dawn:   () => zzfx(...[.18, , 420, .10, .40, .20, .40, 0, , 4]),
  ui:     () => zzfx(...[.10, , 720, .01, .05, .02, .06, 0, , 3]),
  error:  () => zzfx(...[.16, , 160, .02, .15, .05, .12, 1, , -3]),
  craft:  () => zzfx(...[.18, , 360, .03, .20, .08, .18, 1, , 4]),
};

// Cozy procedural lo-fi music: warm pad chords + soft arpeggio, day/night variation.
export class Music {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  timer: number | null = null;
  night = false;
  enabled = true;
  step = 0;
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = .12; this.master.connect(this.ctx.destination);
    const loop = () => { this.tick(); this.timer = window.setTimeout(loop, 480); };
    loop();
  }
  stop() { if (this.timer) clearTimeout(this.timer); this.timer = null; this.ctx?.suspend(); }
  setEnabled(on: boolean) { this.enabled = on; if (this.master) this.master.gain.value = on ? .12 : 0; }
  private note(freq: number, dur: number, type: OscillatorType, vol: number, when = 0) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
  }
  private tick() {
    // chord progression (Cmaj7 / Am7 / Fmaj7 / G) warm; night -> slower minor
    const chords = this.night
      ? [[220, 261.6, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 311.1]]
      : [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2]];
    const bar = Math.floor(this.step / 8) % 4;
    const ch = chords[bar];
    if (this.step % 8 === 0) for (const f of ch) this.note(f / 2, 1.8, 'sine', .25); // pad
    const arp = ch[this.step % ch.length];
    this.note(arp * (this.step % 2 ? 2 : 1), .5, 'triangle', .12); // arpeggio
    if (this.step % 4 === 2) this.note(ch[0] * 4, .3, 'sine', .05); // sparkle
    this.step++;
  }
}
export const music = new Music();
export function unlockAudio() { try { ZZFX.volume = .4; } catch {} music.start(); }
