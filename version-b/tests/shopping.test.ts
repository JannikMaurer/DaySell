// Einkaufsliste: aufschreiben, abhaken, ansagen, abgleichen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP, addThings, clearThings, shopOf, shopping, things } from '../src/shopping';
import { cleanPlans, newPlan, toggleStep } from '../src/plans';
import { app, load } from './rest';

const list = (title: string) => newPlan({ kind: 'liste', title, note: '', start: null, end: null, money: 0, area: 'Persönlich', steps: [], days: 0, img: null, cover: '' });
const show = (l: ReturnType<typeof addThings>) => shopOf(l)!.steps.map((s) => (s.done ? '✓' : '') + s.text);

test('Mehrere Sachen auf einmal', () => {
  const same = (a: string, b: string[]) => assert.deepEqual(things(a), b, a);
  same('Milch', ['Milch']); same('milch, eier und brot', ['Milch', 'Eier', 'Brot']); same('Milch und Eier', ['Milch', 'Eier']); same('2 Liter Milch und 6 Eier', ['2 Liter Milch', '6 Eier']);
  same('Tee für Mama und Papa', ['Tee für Mama und Papa']); same('Quark mit Erdbeeren und Vanille', ['Quark mit Erdbeeren und Vanille']);
  same('1,5 kg Mehl, 0,5 l Sahne', ['1,5 kg Mehl', '0,5 l Sahne']); same('- Butter\n- Käse\n\n• Salz', ['Butter', 'Käse', 'Salz']); same('Brot, brot, Brot', ['Brot']); same(' , ; ', []); same('', []);
});

test('Aufschreiben, abhaken, wieder brauchen, wegräumen', () => {
  let l = addThings([], ['Milch', 'Eier']);
  assert.deepEqual([l.length, l[0].id, l[0].title, show(l)], [1, SHOP, 'Einkaufsliste', ['Milch', 'Eier']]);
  l = l.map((p) => toggleStep(p, p.steps[0].id));
  l = addThings(l, ['eier', 'Brot']); assert.deepEqual(show(l), ['✓Milch', 'Eier', 'Brot'], 'nichts doppelt');
  assert.deepEqual(show(l.map(clearThings)), ['Eier', 'Brot']);
  l = addThings(l, ['MILCH']); assert.deepEqual(show(l), ['Milch', 'Eier', 'Brot'], 'fehlt wieder');
  assert.deepEqual(cleanPlans(JSON.parse(JSON.stringify(l))), l, 'übersteht Speichern und Sicherung');
});

test('Eine eigene Liste „Einkauf“ wird weiter benutzt, andere nicht', () => {
  for (const t of ['Einkauf', 'einkaufsliste', 'Einkaufszettel', 'Einkaufen', 'Meine Einkaufsliste']) { const own = list(t), l = addThings([own], ['Milch']); assert.deepEqual([l.length, l[0].id], [1, own.id], t); }
  for (const t of ['Weihnachtseinkauf', 'Geschenke', 'Einkauf Baumarkt']) assert.equal(addThings([list(t)], ['Milch']).length, 2, t);
});

test('Zwei Geräte haben dieselbe Liste, nichts geht verloren', () => {
  const a = addThings([], ['Milch', 'Eier']), b = addThings([], ['Brot', 'milch']), out = load(app({ plans: a }), app({ plans: b }));
  assert.equal(out.plans.length, 1);
  assert.deepEqual(show(out.plans).map((x) => x.toLowerCase()).sort(), ['brot', 'eier', 'milch']);
});

test('Ansagen für die Einkaufsliste, alles andere bleibt Termin oder To-Do', () => {
  const same = (a: string, b: string[] | null) => assert.deepEqual(shopping(a), b, a);
  same('Milch und Eier auf die Einkaufsliste', ['Milch', 'Eier']); same('Setz Milch auf die Einkaufsliste.', ['Milch']); same('Schreib bitte noch Brot, Käse und Wein auf meine Einkaufsliste', ['Brot', 'Käse', 'Wein']);
  same('Einkaufsliste: Milch, Eier', ['Milch', 'Eier']); same('Einkaufsliste Butter', ['Butter']); same('Einkaufen: Nudeln', ['Nudeln']); same('Auf die Einkaufsliste Klopapier und Seife', ['Klopapier', 'Seife']);
  same('Kannst du Shampoo auf die Einkaufsliste setzen', ['Shampoo']); same('Füge Reis zur Einkaufsliste hinzu', ['Reis']); same('Tee für Mama und Papa auf den Einkaufszettel schreiben', ['Tee für Mama und Papa']); same('6 Eier in die Einkaufsliste eintragen', ['6 Eier']);
  for (const x of ['Milch kaufen', 'Einkaufen morgen um 17 Uhr', 'Einkauf am Samstag', 'Einkaufsliste', 'Einkaufsliste schreiben', 'Klausur am 5.2.', 'Auf die Einkaufsliste', '']) same(x, null);
});
