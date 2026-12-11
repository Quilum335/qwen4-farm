// Warm cozy palette inspired by the reference art (no acid colors).
export const PAL = {
  // grass
  gL: '#a9c47f', gM: '#8fb56a', gD: '#6f9a52', gS: '#5c8544',
  // path / dirt
  pL: '#e0c08c', pM: '#d2ab72', pD: '#b98f5c', pS: '#a07a4a',
  // soil
  sL: '#9a6b45', sM: '#7d5233', sD: '#5f3d26',
  wL: '#6b4a30', wM: '#543823', wD: '#402a1a',
  // wood
  w1: '#c08b52', w2: '#a9743f', w3: '#8a5a30', w4: '#6d4526',
  // roof
  r1: '#c96a3b', r2: '#b5502e', r3: '#93402a',
  // leaf / tree
  l1: '#7fb069', l2: '#5f9a4e', l3: '#47823c', l4: '#35662c',
  // stone
  t1: '#c2c2b8', t2: '#9a9a90', t3: '#7c7c72',
  // misc
  cream: '#f2e8d5', ink: '#3a2a1e', white: '#f7f3ea',
  skin: '#e8b48a', skinD: '#c98f66',
  blue: '#4a7fb5', blueD: '#33608f',
  hat: '#d9b380', hatD: '#b98f5c',
  comb: '#d94f3d', beak: '#e8a33d',
  gold: '#e8c33d', goldD: '#c9a02e', goldL: '#f6e27a',
  pink: '#e88fa8', purple: '#9a7fc9', yellow: '#e8c33d', red: '#d94f3d',
  water: '#7ec8e3', waterD: '#3d8fb5',
  night: '#1a2340',
  dry: '#c9b28c', dryD: '#a8946f',
} as const;
export type PalKey = keyof typeof PAL;
export const C = (k: PalKey) => PAL[k];
