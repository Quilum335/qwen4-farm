declare module 'zzfx' {
  export function zzfx(...parameters: (number | undefined)[]): unknown;
  export const ZZFX: { volume: number; [k: string]: any };
  export class ZZFXSound { constructor(...a: any[]); play(...a: any[]): unknown; }
}
