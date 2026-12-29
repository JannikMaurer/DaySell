// Einkaufsliste. Sie ist eine ganz normale Liste mit fester Kennung, so nehmen Abgleich und Sicherung sie mit. Ohne React Native.
import { newPlan, newStep, type Plan } from './plans';

export const SHOP = 'einkauf';
const NAME = /^(meine?\s+)?einkauf(en|s|sliste|szettel)?$/i;
/** Die Einkaufsliste. Wer schon selbst eine Liste „Einkauf“ angelegt hat, behält die. */
export const shopOf = (plans: Plan[]): Plan | undefined => plans.find((p) => p.id === SHOP) ?? plans.find((p) => p.kind === 'liste' && NAME.test(p.title.trim()));

const low = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const LINK = /\s(für|mit|ohne|zum|zur|von|aus|in|im|oder)\s/i;
const words = (s: string) => s.trim().split(/\s+/).filter((w) => !/^[\d.,/½¼]+\S{0,2}$/.test(w)).length;
/** „Milch, Eier und Brot“ sind drei Sachen, „Tee für Mama und Papa“ ist eine. */
export function things(text: string): string[] {
  const parts = text.replace(/(\d),(\d)/g, '$1\u0001$2').split(/[,;\n•]+/), many = parts.filter((x) => x.trim()).length > 1, out: string[] = [];
  for (const part of parts) {
    const two = part.split(/\s+(?:und|&)\s+/i), split = two.length > 1 && (many || (!LINK.test(part) && two.every((x) => words(x) <= 2)));
    for (const x of split ? two : [part]) {
      const s = x.replace(/\u0001/g, ',').replace(/^\s*(?:[-*–]\s+|und\s+|noch\s+)+/i, '').trim().replace(/[.!]+$/, '').slice(0, 300).trim();
      if (s && !out.some((y) => low(y) === low(s))) out.push(s[0].toUpperCase() + s.slice(1));
    }
  }
  return out;
}

/** Schreibt Sachen auf. Was schon draufsteht, kommt nicht doppelt dazu, und Abgehaktes fehlt dann wieder. */
export function addThings(plans: Plan[], list: string[], now = new Date()): Plan[] {
  const shop = shopOf(plans) ?? { ...newPlan({ kind: 'liste', title: 'Einkaufsliste', note: '', start: null, end: null, money: 0, area: 'Persönlich', steps: [], days: 0, img: null, cover: '' }, now), id: SHOP };
  const steps = [...shop.steps];
  for (const x of list) {
    const i = steps.findIndex((s) => low(s.text) === low(x));
    if (i < 0) steps.push(newStep(x)); else if (steps[i].done) steps[i] = { ...steps[i], done: false };
  }
  const next = { ...shop, steps };
  return plans.some((p) => p.id === shop.id) ? plans.map((p) => (p.id === shop.id ? next : p)) : [...plans, next];
}
/** Räumt weg, was schon im Wagen ist. */
export const clearThings = (p: Plan): Plan => ({ ...p, steps: p.steps.filter((s) => !s.done) });

const LIST = '(?:einkaufs?\\s?-?\\s?(?:liste|zettel))', PUT = '(?:setzen|schreiben|packen|tun|hinzufügen|eintragen|notieren|dazu|hinzu|drauf)';
const FORMS = [
  new RegExp(`^(?:bitte\\s+)?(?:auf|in|zu)\\s+(?:die|den|der|meine|meiner|meinen|unsere)\\s+${LIST}\\s*[:,]?\\s+(.+)$`, 'i'),
  new RegExp(`^(?:meine\\s+)?${LIST}\\s*[:,–-]?\\s+(.+)$`, 'i'), new RegExp(`^${LIST}\\s*:\\s*(.+)$`, 'i'), /^(?:einkaufen|einkauf|kaufen)\s*:\s*(.+)$/i,
  new RegExp(`^(.+?)\\s+(?:auf|in|zu|zur)\\s+(?:(?:die|den|der|meine|meiner|meinen|unsere)\\s+)?${LIST}$`, 'i'),
];
/** Erkennt eine Ansage für die Einkaufsliste, etwa „Milch und Eier auf die Einkaufsliste“. null: Sie meint etwas anderes. */
export function shopping(text: string): string[] | null {
  const s = text.trim().replace(/[.!]+$/, '').replace(new RegExp(`\\s+(?:bitte\\s+)?${PUT}$`, 'i'), '');
  for (const re of FORMS) {
    const m = re.exec(s);
    if (!m) continue;
    const l = things(m[1].replace(/^(?:bitte\s+)?(?:(?:kannst|könntest)\s+du\s+)?(?:(?:setze?|schreibe?|packe?|tue?|füge?|mache?|notiere?|nimm)\s+)?(?:(?:mir|uns|bitte|noch|mal)\s+)*/i, ''));
    if (l.length) return l;
  }
  return null;
}
