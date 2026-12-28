import { useColorScheme } from 'react-native';

// Beerenpink auf zartem Rosé, Glasflächen. Überziehen in Orangerot, damit es sich vom Pink abhebt.
const light = {
  dark: false,
  bg: '#F8E4EE',
  ink: '#3A0B24',
  muted: '#6A2549',
  faint: 'rgba(58,11,36,0.45)',
  accent: '#B8155F',
  red: '#B2390B',
  glass: 'rgba(255,255,255,0.42)',
  edge: 'rgba(255,255,255,0.75)',
  bar: 'rgba(255,244,249,0.95)',
  field: 'rgba(255,255,255,0.65)',
  track: 'rgba(58,11,36,0.10)',
  btn: '#C8186C',
  btnText: '#FFFFFF',
  tint: 'rgba(184,21,95,0.12)',
  tintEdge: 'rgba(184,21,95,0.18)',
  today: 'rgba(184,21,95,0.26)',
  rest: 'rgba(184,21,95,0.42)',
  sel: '#4A0D2E',
  selText: '#FFFFFF',
  blobs: ['#F38DBB', '#FBCFE2', '#E9A0CF'],
  // Farben der Termine. Alle Paare sind auch bei Farbfehlsichtigkeit unterscheidbar.
  cat: { privat: '#C8186C', arbeit: '#2046B4', gesund: '#316026', familie: '#9657E8', freizeit: '#B16F23', geburtstag: '#278CAE' },
};

const dark: typeof light = {
  dark: true,
  bg: '#1D0915',
  ink: '#FCEAF3',
  muted: '#E6B1CB',
  faint: 'rgba(252,234,243,0.45)',
  accent: '#FF7EB9',
  red: '#FFA375',
  glass: 'rgba(255,255,255,0.07)',
  edge: 'rgba(255,255,255,0.14)',
  bar: 'rgba(52,18,39,0.95)',
  field: 'rgba(255,255,255,0.08)',
  track: 'rgba(255,255,255,0.12)',
  btn: '#D81B73',
  btnText: '#FFFFFF',
  tint: 'rgba(255,126,185,0.14)',
  tintEdge: 'rgba(255,126,185,0.22)',
  today: 'rgba(255,126,185,0.28)',
  rest: 'rgba(255,126,185,0.42)',
  sel: '#FCEAF3',
  selText: '#1D0915',
  blobs: ['#8C1C5B', '#4B0F34', '#6E1749'],
  cat: { privat: '#E8478F', arbeit: '#096ACB', gesund: '#477B3B', familie: '#9172FE', freizeit: '#D2865B', geburtstag: '#30ACC6' },
};

export type Theme = typeof light;
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const type = {
  h1: { fontSize: 29, lineHeight: 32, fontWeight: '800' as const, letterSpacing: -0.6 },
  h2: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  num: { fontVariant: ['tabular-nums' as const] },
};
