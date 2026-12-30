// Das Menü: alle Abteilungen und ihre Seiten. Ohne React Native.
export type SectionId =
  | 'home' | 'today' | 'week' | 'month' | 'year' | 'tasks' | 'einkauf' | 'timer'
  | 'overview' | 'accounts' | 'salary' | 'setup' | 'list' | 'bills' | 'goals' | 'debts' | 'review'
  | 'ziel' | 'vision' | 'habits' | 'training' | 'lernen'
  | 'bucket' | 'wunsch' | 'buch' | 'liste' | 'reise' | 'projekt' | 'challenge' | 'settings';
export type GroupId = 'hq' | 'geld' | 'life' | 'leben' | 'ziele' | 'schule';
/** icon: Name einer Zeichnung aus ui.tsx, short: Beschriftung in der schmalen Leiste. */
export type Section = { id: SectionId; label: string; title: string; sub: string; icon: string; short?: string };

export const GROUPS: { id: GroupId; label: string; items: Section[] }[] = [
  { id: 'hq', label: 'Mein Headquarter', items: [
    { id: 'home', label: 'Home', title: 'Headquarter', sub: 'Alles Wichtige auf einen Blick', icon: 'home', short: 'Home' },
    { id: 'today', label: 'Heute', title: 'Heute', sub: 'Was heute zählt', icon: 'sun', short: 'Heute' },
    { id: 'week', label: 'Wochenplaner', title: 'Wochenplaner', sub: 'Deine Woche auf einer Doppelseite', icon: 'week', short: 'Woche' },
    { id: 'month', label: 'Monatskalender', title: 'Monatskalender', sub: 'Termine, Schule, Arbeit und Feiertage', icon: 'calendar', short: 'Monat' },
    { id: 'year', label: 'Jahresübersicht', title: 'Jahresübersicht', sub: 'Zwölf Monate auf einen Blick', icon: 'grid', short: 'Jahr' },
    { id: 'tasks', label: 'To-Dos', title: 'To-Dos', sub: 'Abhaken und Kopf frei bekommen', icon: 'tasks', short: 'To-Dos' },
    { id: 'einkauf', label: 'Einkaufsliste', title: 'Einkaufsliste', sub: 'Was noch fehlt, zum Abhaken im Laden', icon: 'cart', short: 'Einkauf' },
    { id: 'timer', label: 'Fokus-Timer', title: 'Fokus-Timer', sub: 'Zeit nur für dich oder für eine Sache', icon: 'timer', short: 'Fokus' },
  ] },
  { id: 'geld', label: 'Finanzen', items: [
    { id: 'overview', label: 'Übersicht', title: 'Finanzen', sub: 'Wo dein Geld diesen Monat hingeht', icon: 'wallet', short: 'Finanzen' },
    { id: 'accounts', label: 'Konten', title: 'Konten', sub: 'Wie viel gerade wo liegt', icon: 'bank' },
    { id: 'salary', label: 'Gehaltsplan', title: 'Gehaltsplan', sub: 'Was nach den Fixkosten bleibt und wie viel du sparen kannst', icon: 'share' },
    { id: 'setup', label: 'Budget', title: 'Budget', sub: 'Einnahmen, Fixkosten und Umschläge', icon: 'sliders' },
    { id: 'list', label: 'Ausgaben', title: 'Ausgaben', sub: 'Alles, was du ausgegeben hast', icon: 'receipt' },
    { id: 'bills', label: 'Rechnungen', title: 'Rechnungen', sub: 'Miete, Verträge und Abos', icon: 'repeat' },
    { id: 'goals', label: 'Sparziele', title: 'Sparziele', sub: 'Worauf du sparst', icon: 'coin' },
    { id: 'debts', label: 'Schulden', title: 'Schulden', sub: 'Was du abbezahlst', icon: 'trend' },
    { id: 'review', label: 'Rückblick', title: 'Rückblick', sub: 'So lief der Monat', icon: 'chart' },
  ] },
  { id: 'life', label: 'Lifestyle', items: [
    { id: 'reise', label: 'Meine Reisen', title: 'Meine Reisen', sub: 'Mit Bildern, Budget und Packliste', icon: 'plane', short: 'Reisen' },
    { id: 'projekt', label: 'Meine Projekte', title: 'Meine Projekte', sub: 'Woran du gerade arbeitest', icon: 'folder' },
    { id: 'challenge', label: 'Meine Challenges', title: 'Meine Challenges', sub: 'Tag für Tag dranbleiben', icon: 'flame' },
  ] },
  { id: 'leben', label: 'Mein Leben', items: [
    { id: 'bucket', label: 'Bucketlist', title: 'Bucketlist', sub: 'Was du einmal erleben willst', icon: 'star' },
    { id: 'wunsch', label: 'Wunschliste', title: 'Wunschliste', sub: 'Was du dir gönnen willst', icon: 'gift', short: 'Wünsche' },
    { id: 'buch', label: 'Buchliste', title: 'Buchliste', sub: 'Gelesen, angefangen, vorgemerkt', icon: 'book', short: 'Bücher' },
    { id: 'liste', label: 'Listen', title: 'Listen', sub: 'Geschenke, Filme und alles andere', icon: 'list' },
  ] },
  { id: 'ziele', label: 'Ziele & Wachstum', items: [
    { id: 'ziel', label: 'Meine Ziele', title: 'Meine Ziele', sub: 'Schritt für Schritt', icon: 'goal', short: 'Ziele' },
    { id: 'vision', label: 'Vision Board', title: 'Vision Board', sub: 'Bilder und Sprüche, die dich antreiben', icon: 'image' },
    { id: 'habits', label: 'Gewohnheiten', title: 'Gewohnheiten', sub: 'Kleine Dinge, jeden Tag', icon: 'habits' },
  ] },
  { id: 'schule', label: 'Ausbildung', items: [
    { id: 'training', label: 'Ausbildungsplan', title: 'Ausbildung', sub: 'Berufsschule, Arbeit und Seminare', icon: 'cap', short: 'Ausbildung' },
    { id: 'lernen', label: 'Lernen', title: 'Lernen', sub: 'Kurse, Prüfungen und Themen', icon: 'pen' },
  ] },
];
export const SETTINGS: Section = { id: 'settings', label: 'Einstellungen', title: 'Einstellungen', sub: 'Name, Aussehen und Sicherung', icon: 'gear' };
export const SECTIONS: Section[] = [...GROUPS.flatMap((g) => g.items), SETTINGS];
export const sectionById = (id: SectionId) => SECTIONS.find((s) => s.id === id)!;
export const groupOf = (id: SectionId) => GROUPS.find((g) => g.items.some((s) => s.id === id))?.id ?? null;
/** Beim ersten Mal zugeklappt, damit das Menü übersichtlich bleibt. */
export const CLOSED: GroupId[] = ['geld', 'ziele', 'schule'];

/** „Lenas Planer“, „Jonas’ Planer“ */
export const planerName = (name: string) => { const n = name.trim(); return !n ? 'Mein Planer' : /[sßxz]$/i.test(n) ? `${n}’ Planer` : `${n}s Planer`; };
