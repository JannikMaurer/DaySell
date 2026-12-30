// Ziehen mit Finger oder Maus gibt es nur im Browser, siehe drag.web.ts. Umstellen geht überall auch durch Antippen.
import type { RefObject } from 'react';

export type Drag = {
  /** Ordnen ist an. Aus: Nur langes Drücken mit dem Finger hebt einen Ordner an und schaltet es ein. */ on: boolean;
  /** Reihenfolge der Kinder von box. */ order: string[];
  /** Dieses Kind hängt jetzt am Finger. null: Es liegt wieder. */ onLift: (at: number | null) => void;
  /** Das Kind an Stelle from soll an Stelle to. */ onDrop: (from: number, to: number) => void;
};
/** Gibt zurück, was vor jedem anderen Umstellen aufzurufen ist, damit die Ordner sichtbar an ihren Platz gleiten. */
export function useDrag(_box: RefObject<unknown>, _drag: Drag): () => void { return () => {}; }
