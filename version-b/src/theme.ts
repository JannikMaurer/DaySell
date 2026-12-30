import { createContext, useContext } from 'react';
import { Platform, useColorScheme } from 'react-native';

// Königsblau auf zartem Himmelblau, Glasflächen. Überziehen in Orangerot, damit es sich vom Blau abhebt.
// Die Farben der Termine und der Ausbildung haben eine Bedeutung. Alle Paare sind geprüft, auch für Farbfehlsichtige.
const light = {
  dark: false,
  bg: '#E2EBF8',
  ink: '#061F42',
  muted: '#1C4275',
  faint: 'rgba(6,31,66,0.45)',
  accent: '#1A60CC',
  red: '#B2390B',
  glass: 'rgba(255,255,255,0.42)',
  edge: 'rgba(255,255,255,0.75)',
  bar: 'rgba(243,248,255,0.95)',
  field: 'rgba(255,255,255,0.65)',
  track: 'rgba(6,31,66,0.10)',
  btn: '#1A6ADF',
  btnText: '#FFFFFF',
  tint: 'rgba(26,96,204,0.12)',
  tintEdge: 'rgba(26,96,204,0.18)',
  today: 'rgba(26,96,204,0.26)',
  rest: 'rgba(26,96,204,0.42)',
  sel: '#062854',
  selText: '#FFFFFF',
  blobs: ['#90BEFF', '#A6E0F0', '#B4C6F8', '#B0CEFA'],
  // Liquid Glass: heller Schimmer von oben links, Lichtkante oben, weicher Schatten.
  sheen: 'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42) 45%, rgba(255,255,255,0.58))',
  glow: 'inset 0px 1.5px 1px rgba(255,255,255,0.95), inset 0px -1px 1px rgba(255,255,255,0.35), 0px 10px 26px rgba(11,46,100,0.10)',
  // Leiste und Buchrahmen in Nachtblau.
  wine: '#113979',
  wineGlass: 'linear-gradient(160deg, rgba(26,76,149,0.94), rgba(12,47,104,0.96))',
  page: 'rgba(255,252,250,0.88)',
  tab: 'rgba(166,193,232,0.62)',
  // Einträge aus anderen Bereichen im Kalender: neutral, das Wort daneben sagt, was es ist.
  extra: '#66778E',
  // Farben der Termine. Alle Paare sind auch bei Farbfehlsichtigkeit unterscheidbar.
  cat: { privat: '#278CAE', arbeit: '#2046B4', gesund: '#316026', familie: '#9657E8', freizeit: '#B16F23', geburtstag: '#A8324A' },
  // Ausbildung: tönt im Kalender die ganzen Tage.
  phase: { schule: '#8E3BA8', arbeit: '#2F6BE0', seminar: '#E3AE00', urlaub: '#3FA66B', pruefung: '#8E2330' },
  wash: { schule: '#8E3BA840', arbeit: '#2F6BE033', seminar: '#F5C80080', urlaub: '#3FA66B47', pruefung: '#8E233040' },
};

const dark: typeof light = {
  dark: true,
  bg: '#061121',
  ink: '#E8F1FC',
  muted: '#ACC5E7',
  faint: 'rgba(232,241,252,0.45)',
  accent: '#7CB2FF',
  red: '#FFA375',
  glass: 'rgba(255,255,255,0.07)',
  edge: 'rgba(255,255,255,0.14)',
  bar: 'rgba(11,32,59,0.95)',
  field: 'rgba(255,255,255,0.08)',
  track: 'rgba(255,255,255,0.12)',
  btn: '#1B69E3',
  btnText: '#FFFFFF',
  tint: 'rgba(124,178,255,0.14)',
  tintEdge: 'rgba(124,178,255,0.22)',
  today: 'rgba(124,178,255,0.28)',
  rest: 'rgba(124,178,255,0.42)',
  sel: '#E8F1FC',
  selText: '#061121',
  blobs: ['#0D4E9F', '#1D5A70', '#1E3C86', '#1A4C98'],
  sheen: 'linear-gradient(135deg, rgba(255,255,255,0.17), rgba(255,255,255,0.07) 45%, rgba(255,255,255,0.11))',
  glow: 'inset 0px 1.5px 1px rgba(255,255,255,0.28), inset 0px -1px 1px rgba(255,255,255,0.08), 0px 10px 26px rgba(0,0,0,0.28)',
  wine: '#2D5D9D',
  wineGlass: 'linear-gradient(160deg, rgba(19,64,126,0.95), rgba(7,36,78,0.97))',
  page: 'rgba(20,44,74,0.86)',
  tab: 'rgba(58,102,154,0.5)',
  extra: '#8E9EB4',
  cat: { privat: '#30ACC6', arbeit: '#096ACB', gesund: '#477B3B', familie: '#9172FE', freizeit: '#D2865B', geburtstag: '#D13B66' },
  phase: { schule: '#B45CCB', arbeit: '#3B7DF0', seminar: '#BE9012', urlaub: '#1F8560', pruefung: '#E0686F' },
  wash: { schule: '#B45CCB66', arbeit: '#3B7DF066', seminar: '#D9A81A80', urlaub: '#1F8560A6', pruefung: '#E0686F66' },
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

/** Klare, kräftige Schrift für Überschriften und Begrüßung. Sie liegt der App bei. */
export const TITLE = 'Titel';
export const type = {
  h1: { fontFamily: TITLE, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  h2: { fontFamily: TITLE, fontSize: 18, lineHeight: 24 },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  num: { fontVariant: ['tabular-nums' as const] },
};

/** Farbe eines Eintrags im Kalender. Was aus anderen Bereichen stammt, ist neutral. */
export const colorOf = (t: Theme, ev: { kind?: string; art?: string; cat: keyof Theme['cat'] }) => (ev.kind ? t.extra : ev.art && ev.art in t.phase ? t.phase[ev.art as keyof Theme['phase']] : t.cat[ev.cat]);
