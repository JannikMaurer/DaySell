import { createContext, useContext } from 'react';
import { Platform, useColorScheme } from 'react-native';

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
  blobs: ['#F59CC4', '#FFC7A3', '#DDB2F0', '#FBB4CE'],
  // Liquid Glass: heller Schimmer von oben links, Lichtkante oben, weicher Schatten.
  sheen: 'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42) 45%, rgba(255,255,255,0.58))',
  glow: 'inset 0px 1.5px 1px rgba(255,255,255,0.95), inset 0px -1px 1px rgba(255,255,255,0.35), 0px 10px 26px rgba(90,13,47,0.10)',
  // Leiste und Buchrahmen in Weinrot.
  wine: '#6D1138',
  wineGlass: 'linear-gradient(160deg, rgba(134,34,82,0.94), rgba(94,11,46,0.96))',
  page: 'rgba(255,252,250,0.88)',
  tab: 'rgba(233,170,193,0.62)',
  // Einträge aus anderen Bereichen im Kalender: neutral, das Wort daneben sagt, was es ist.
  extra: '#8A6B7A',
  // Farben der Termine. Alle Paare sind auch bei Farbfehlsichtigkeit unterscheidbar.
  cat: { privat: '#C8186C', arbeit: '#2046B4', gesund: '#316026', familie: '#9657E8', freizeit: '#B16F23', geburtstag: '#278CAE' },
  // Ausbildung: tönt im Kalender die ganzen Tage.
  phase: { schule: '#D43C9C', arbeit: '#2F6BE0', seminar: '#E3AE00', urlaub: '#3FA66B', pruefung: '#6D1138' },
  wash: { schule: '#D43C9C47', arbeit: '#2F6BE033', seminar: '#F5C80080', urlaub: '#3FA66B47', pruefung: '#6D113847' },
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
  blobs: ['#8C1C5B', '#7A3A2C', '#4F2C78', '#8A1D4C'],
  sheen: 'linear-gradient(135deg, rgba(255,255,255,0.17), rgba(255,255,255,0.07) 45%, rgba(255,255,255,0.11))',
  glow: 'inset 0px 1.5px 1px rgba(255,255,255,0.28), inset 0px -1px 1px rgba(255,255,255,0.08), 0px 10px 26px rgba(0,0,0,0.28)',
  wine: '#8E3A68',
  wineGlass: 'linear-gradient(160deg, rgba(112,28,72,0.95), rgba(70,10,38,0.97))',
  page: 'rgba(66,28,52,0.86)',
  tab: 'rgba(138,74,120,0.5)',
  extra: '#B093A2',
  cat: { privat: '#E8478F', arbeit: '#096ACB', gesund: '#477B3B', familie: '#9172FE', freizeit: '#D2865B', geburtstag: '#30ACC6' },
  phase: { schule: '#E66AB6', arbeit: '#3B7DF0', seminar: '#BE9012', urlaub: '#1F8560', pruefung: '#C98BA8' },
  wash: { schule: '#E66AB673', arbeit: '#3B7DF066', seminar: '#D9A81A80', urlaub: '#1F8560A6', pruefung: '#C98BA873' },
};

export type Theme = typeof light;
/** Von Hand gewähltes Aussehen. null: wie das Gerät. */
export const LookContext = createContext<'light' | 'dark' | null>(null);
export function useTheme(): Theme {
  const system = useColorScheme(), own = useContext(LookContext);
  return (own ?? system) === 'dark' ? dark : light;
}

/** Verlauf als Hintergrund. Browser und App nennen die Eigenschaft verschieden. */
export const gradient = (css: string): any => (Platform.OS === 'web' ? { backgroundImage: css } : { experimental_backgroundImage: css });

/** Überschriften in Serifenschrift, die Begrüßung und Monatsnamen in Schreibschrift. Beide liegen der App bei. */
export const SERIF = 'Titel', SCRIPT = 'Pinyon';
export const type = {
  h1: { fontFamily: SERIF, fontSize: 28, lineHeight: 34, letterSpacing: -0.2 },
  h2: { fontFamily: SERIF, fontSize: 19, lineHeight: 25 },
  script: { fontFamily: SCRIPT, fontSize: 34, lineHeight: 46 },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  num: { fontVariant: ['tabular-nums' as const] },
};

/** Farbe eines Eintrags im Kalender. Was aus anderen Bereichen stammt, ist neutral. */
export const colorOf = (t: Theme, ev: { kind?: string; art?: string; cat: keyof Theme['cat'] }) => (ev.kind ? t.extra : ev.art && ev.art in t.phase ? t.phase[ev.art as keyof Theme['phase']] : t.cat[ev.cat]);
