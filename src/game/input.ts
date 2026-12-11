import nipplejs from 'nipplejs';

export interface InputState {
  ax: number; ay: number;
  action: boolean; interact: boolean;
  slot: number | null;
  pointer: { x: number; y: number; tapped: boolean };
  sleep: boolean;
}
export const input: InputState = { ax: 0, ay: 0, action: false, interact: false, slot: null, pointer: { x: 0, y: 0, tapped: false }, sleep: false };

const keys = new Set<string>();
let joy = { x: 0, y: 0 };
export let isTouch = false;

export function initInput(canvas: HTMLCanvasElement, onSlot: (n: number) => void) {
  isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || new URLSearchParams(location.search).has('touch');
  if (isTouch) document.body.classList.add('touch');

  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'e') input.interact = true;
    if (k === ' ') { input.action = true; e.preventDefault(); }
    if (k >= '1' && k <= '5') { input.slot = +k - 1; onSlot(+k - 1); }
    if (k === 'escape') window.dispatchEvent(new CustomEvent('farm-close-modal'));
  });
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    input.pointer.x = e.clientX - r.left; input.pointer.y = e.clientY - r.top; input.pointer.tapped = true;
    if (!isTouch) input.action = true;
  });

  // touch joystick (only on touch devices)
  if (isTouch) {
    const zone = document.getElementById('touch-zone')!;
    const manager = nipplejs.create({ zone, mode: 'static', position: { left: '70px', bottom: '70px' }, color: '#a9743f', size: 110 });
    manager.on('move', (_e, d) => { const v = d.vector || { x: 0, y: 0 }; joy.x = v.x; joy.y = -v.y; });
    manager.on('end', () => { joy.x = 0; joy.y = 0; });
  }

  const bind = (id: string, fn: () => void) => {
    const el = document.getElementById(id)!;
    el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  };
  bind('btn-action', () => { input.action = true; });
  bind('btn-interact', () => { input.interact = true; });
}

export function setTouch(on: boolean) {
  isTouch = on; document.body.classList.toggle('touch', on);
}

export function pollAxes() {
  let ax = 0, ay = 0;
  if (keys.has('a') || keys.has('arrowleft')) ax -= 1;
  if (keys.has('d') || keys.has('arrowright')) ax += 1;
  if (keys.has('w') || keys.has('arrowup')) ay -= 1;
  if (keys.has('s') || keys.has('arrowdown')) ay += 1;
  if (ax === 0 && ay === 0) { ax = joy.x; ay = joy.y; }
  const m = Math.hypot(ax, ay); if (m > 1) { ax /= m; ay /= m; }
  input.ax = ax; input.ay = ay;
}
export function consumeEdges() {
  const e = { action: input.action, interact: input.interact, slot: input.slot, tapped: input.pointer.tapped, sleep: input.sleep };
  input.action = false; input.interact = false; input.slot = null; input.pointer.tapped = false; input.sleep = false;
  return e;
}
