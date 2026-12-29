// Was die Bildschirme über das Gerät und den Rahmen um sie herum wissen müssen.
import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import type { SectionId } from './sections';

/** phone: Leiste unten. rail: schmale Leiste links (iPad hochkant). desk: Menü links (Laptop, iPad quer). */
export type Form = 'phone' | 'rail' | 'desk';
export type Shell = {
  form: Form;
  /** Breite neben dem Menü. */ room: number;
  /** Seite aus dem Menü, die gerade zu sehen ist. null bei Unterseiten und Formularen. */ section: SectionId | null;
  bell: number; onMenu: () => void; onSearch: () => void; onToday: () => void; onBell: () => void; onNew: () => void; onLook: () => void;
};
/** Unter der Seite bleibt ein Streifen in der Farbe des Hintergrunds. Siehe fit.web.ts. */
export const ShortContext = createContext(false);
const nothing = () => {};
export const ShellContext = createContext<Shell>({ form: 'phone', room: 0, section: null, bell: 0, onMenu: nothing, onSearch: nothing, onToday: nothing, onBell: nothing, onNew: nothing, onLook: nothing });

/** Ein quer gehaltenes Handy bleibt beim Aufbau fürs Handy. */
export const formOf = (width: number, height: number): Form => (width < 700 || height < 500 ? 'phone' : width < 1000 ? 'rail' : 'desk');
export const PAGE = 1180;

/** inner: Breite für den Inhalt einer Seite. full: dasselbe für Unterseiten, die am Laptop die ganze Breite nutzen (Screen mit wide). page: Seite mit großem Kopf, also am iPad oder Laptop. */
export function useShell() {
  const s = useContext(ShellContext), all = useWindowDimensions().width;
  const room = s.room || all, wide = s.form !== 'phone', page = wide && !!s.section;
  return { ...s, room, wide, page, inner: page ? Math.min(PAGE, room - 56) : Math.min(560, room) - 28, full: wide ? Math.min(PAGE, room - 56) : Math.min(560, room) - 28 };
}
