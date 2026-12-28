// Ziele, Reisen, Projekte, Lernen, Challenges, Listen und das Vision Board. Ohne React Native.
import { MAX_CENTS, uid } from './logic';
import { dayNum, isDay } from './calendar';

export type Kind = 'ziel' | 'reise' | 'projekt' | 'lernen' | 'challenge' | 'liste';
export type Step = { id: string; text: string; done: boolean };
export type Plan = {
  id: string; kind: Kind; title: string; note: string;
  start: string | null; end: string | null; // Reise: von bis, sonst nur „bis wann“
  money: number; // Reisebudget in Cent
  area: string; // Lebensbereich eines Ziels
  steps: Step[];
  days: number; ticks: number[]; // Challenge: Tage 1 bis days
  img: string | null; // id des Fotos
  done: boolean; t: string;
};
export type PlanDraft = Omit<Plan, 'id' | 'ticks' | 'done' | 't'>;
export type Vision = { id: string; text: string; img: string | null; t: string };

export const AREAS = ['Persönlich', 'Gesundheit', 'Beruf', 'Finanzen', 'Familie', 'Reisen', 'Lernen'];
export const KINDS: Record<Kind, { title: string; one: string; add: string; edit: string; empty: string; hint: string; ask: string; sample: string; steps: string; step: string; tag: string }> = {
  ziel: { title: 'Meine Ziele', one: 'Ziel', add: 'Ziel anlegen', edit: 'Ziel ändern', empty: 'Was willst du 2027 erreichen?', hint: 'Leg ein Ziel an und teile es in kleine Schritte.', ask: 'Was willst du erreichen?', sample: 'z. B. 10 Kilometer laufen', steps: 'Schritte', step: 'Neuer Schritt', tag: 'Ziel' },
  reise: { title: 'Reisen', one: 'Reise', add: 'Reise planen', edit: 'Reise ändern', empty: 'Wohin geht es als Nächstes?', hint: 'Mit Datum, Budget und Packliste. Die Reise steht dann auch im Kalender.', ask: 'Wohin geht es?', sample: 'z. B. Lissabon', steps: 'Packen und planen', step: 'z. B. Reisepass', tag: 'Reise' },
  projekt: { title: 'Projekte', one: 'Projekt', add: 'Projekt anlegen', edit: 'Projekt ändern', empty: 'Woran arbeitest du gerade?', hint: 'Sammle alle Schritte an einem Ort und hake sie ab.', ask: 'Wie heißt das Projekt?', sample: 'z. B. Wohnzimmer streichen', steps: 'Schritte', step: 'Neuer Schritt', tag: 'Projekt' },
  lernen: { title: 'Lernen', one: 'Thema', add: 'Thema anlegen', edit: 'Thema ändern', empty: 'Was möchtest du lernen?', hint: 'Für Kurse, Prüfungen und Bücher, mit Lernschritten zum Abhaken.', ask: 'Was willst du lernen?', sample: 'z. B. Spanisch', steps: 'Lernschritte', step: 'z. B. Kapitel 1', tag: 'Lernen' },
  challenge: { title: 'Challenges', one: 'Challenge', add: 'Challenge starten', edit: 'Challenge ändern', empty: 'Bereit für eine Challenge?', hint: 'Bleib Tag für Tag dran und hake jeden Tag ab.', ask: 'Was ist die Challenge?', sample: 'z. B. 30 Tage ohne Zucker', steps: '', step: '', tag: 'Challenge' },
  liste: { title: 'Listen', one: 'Liste', add: 'Liste anlegen', edit: 'Liste ändern', empty: 'Was willst du nicht vergessen?', hint: 'Einkauf, Wünsche, Bücher: für alles eine eigene Liste.', ask: 'Wie heißt die Liste?', sample: 'z. B. Wunschliste', steps: 'Einträge', step: 'Neuer Eintrag', tag: 'Liste' },
};

export const newPlan = (d: PlanDraft, now = new Date()): Plan => ({ ...d, title: d.title.trim(), note: d.note.trim(), id: uid(), ticks: [], done: false, t: now.toISOString() });
export const newStep = (text: string): Step => ({ id: uid(), text: text.trim(), done: false });

export function progress(p: Plan): { done: number; all: number; pct: number } {
  if (p.kind === 'challenge') return { done: p.ticks.length, all: p.days, pct: p.days ? Math.floor((p.ticks.length / p.days) * 100) : 0 };
  if (!p.steps.length) return { done: p.done ? 1 : 0, all: 1, pct: p.done ? 100 : 0 };
  const done = p.steps.filter((x) => x.done).length;
  return { done, all: p.steps.length, pct: Math.floor((done / p.steps.length) * 100) };
}
export const isReached = (p: Plan) => progress(p).pct === 100;

export const toggleStep = (p: Plan, id: string): Plan => ({ ...p, steps: p.steps.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) });
export const toggleTick = (p: Plan, n: number): Plan => ({ ...p, ticks: p.ticks.includes(n) ? p.ticks.filter((x) => x !== n) : [...p.ticks, n].sort((a, b) => a - b) });

/** Offenes zuerst nach Datum, Erreichtes ans Ende. Vergangene Reisen gelten als erledigt. */
export function sortPlans(list: Plan[], kind: Kind, today: string): Plan[] {
  const over = (p: Plan) => (kind === 'reise' ? !!(p.end ?? p.start) && (p.end ?? p.start)! < today : kind !== 'liste' && isReached(p));
  const key = (p: Plan) => (kind === 'reise' ? p.start : p.end) ?? '9';
  return list.filter((p) => p.kind === kind).sort((a, b) => Number(over(a)) - Number(over(b)) || key(a).localeCompare(key(b)) || a.t.localeCompare(b.t));
}
/** „in 12 Tagen“, „morgen“, „läuft gerade“ */
export function countdown(p: Plan, today: string): string {
  const day = p.kind === 'reise' ? p.start : p.end;
  if (!day) return '';
  const n = dayNum(day) - dayNum(today);
  if (n > 1) return `in ${n} Tagen`;
  if (n === 1) return 'morgen';
  if (p.kind === 'reise') return (p.end ?? day) >= today ? 'läuft gerade' : 'vorbei';
  return n === 0 ? 'heute' : isReached(p) ? '' : n === -1 ? 'seit gestern fällig' : `seit ${-n} Tagen fällig`;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanPlans(v: any): Plan[] {
  const out: Plan[] = [], seen = new Set<string>();
  for (const p of Array.isArray(v) ? v : []) {
    if (!p || typeof p.id !== 'string' || !p.id || /[@:]/.test(p.id) || seen.has(p.id) || !Object.keys(KINDS).includes(p.kind) || !str(p.title, 200).trim()) continue;
    seen.add(p.id);
    const start = isDay(p.start) ? p.start : null, days = Number.isInteger(p.days) && p.days >= 1 && p.days <= 366 ? p.days : p.kind === 'challenge' ? 30 : 0;
    out.push({
      id: p.id, kind: p.kind, title: str(p.title, 200), note: str(p.note, 5000), start, end: isDay(p.end) && (!start || p.end >= start) ? p.end : null,
      money: Number.isInteger(p.money) && p.money > 0 && p.money <= MAX_CENTS ? p.money : 0, area: AREAS.includes(p.area) ? p.area : AREAS[0],
      steps: (Array.isArray(p.steps) ? p.steps : []).filter((x: any) => x && typeof x.id === 'string' && str(x.text, 300).trim()).map((x: any) => ({ id: x.id, text: str(x.text, 300), done: x.done === true })),
      days, ticks: Array.isArray(p.ticks) ? [...new Set<number>(p.ticks.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= days))].sort((a, b) => a - b) : [],
      img: typeof p.img === 'string' && p.img ? p.img : null, done: p.done === true, t: str(p.t, 40),
    });
  }
  return out;
}
export function cleanVision(v: any): Vision[] {
  return (Array.isArray(v) ? v : []).filter((x: any) => x && typeof x.id === 'string' && x.id && (str(x.text, 300).trim() || (typeof x.img === 'string' && x.img)))
    .map((x: any) => ({ id: x.id, text: str(x.text, 300), img: typeof x.img === 'string' && x.img ? x.img : null, t: str(x.t, 40) }));
}
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const isPhoto = (v: unknown): v is string => typeof v === 'string' && PHOTO.test(v);
/** Fotos liegen einzeln im Speicher. Die hier braucht niemand mehr. */
export const unusedPhotos = (ids: string[], plans: Plan[], vision: Vision[]) => { const used = new Set([...plans, ...vision].map((x) => x.img)); return ids.filter((i) => !used.has(i)); };
