import { newState, type State } from './world';

const KEY = 'qwen4farm.save';
const VERSION = 1;

export function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, s }));
  } catch { /* quota / private mode */ }
}
export function load(): State | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || obj.v !== VERSION || !obj.s || !Array.isArray(obj.s.terrain)) return null;
    // merge onto fresh state to tolerate missing fields
    const base = newState(obj.s.seed);
    return { ...base, ...obj.s };
  } catch { return null; }
}
export function reset() { try { localStorage.removeItem(KEY); } catch {} }
export function exportSave(s: State): string { return JSON.stringify({ v: VERSION, s }, null, 2); }
export function importSave(text: string): State | null {
  try {
    const obj = JSON.parse(text);
    if (!obj || obj.v !== VERSION || !obj.s) return null;
    const base = newState(obj.s.seed);
    return { ...base, ...obj.s };
  } catch { return null; }
}
