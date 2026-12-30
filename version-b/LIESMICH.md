# Version B

Eigener Bereich für die zweite Version der App, klar getrennt von Version A im Hauptordner.

**Regeln**

1. Alles für Version B liegt nur in diesem Ordner, auch Bilder, Tests und Einstellungen.
2. Version B benutzt keine Dateien aus dem Hauptordner. Was sie von dort braucht, wird hierher kopiert.
3. Version B bekommt eine eigene Adresse, einen eigenen Namen und einen eigenen Speicher auf dem Gerät. Die Namen aus
   Version A sind vergeben: `ausgaben:` für die Einträge (`src/storage.ts`) und `ausgaben-v…` für den Offline-Speicher
   (`public/sw.js`). Sonst würden sich beide Versionen gegenseitig die Einträge überschreiben.
4. Das Repository ist öffentlich. Keine privaten Daten, Zugänge oder Sicherungen hier ablegen.

**Stand:** noch leer und nicht veröffentlicht.
