# Version B

Eigenständige App: **https://jannikmaurer.github.io/DaySell/version-b/**

Entstanden als Kopie von Version A im Hauptordner, seitdem unabhängig. Die beiden Apps haben keine Verbindung zueinander:

| | Version A | Version B |
| --- | --- | --- |
| Dateien | Hauptordner | nur `version-b/` |
| Name | Ausgaben | Planer B |
| Einträge auf dem Gerät | `ausgaben:` | `planer-b:` |
| Offline-Speicher | `ausgaben-v…` | `planer-b-v…` |
| Fotos | `ausgaben-fotos` | `planer-b-fotos` |
| Sicherungen und kopierte Daten | nur in Version A lesbar | nur in Version B lesbar |

`tests/separate.test.ts` prüft das hier und im Hauptordner.

**Stand:** Sieht aus wie Version A, aber in Blau statt Pink, auch das Logo. Alle Farben stehen in `src/theme.ts`. Die Farben der
Termine, der Ausbildung und der Konten haben eine Bedeutung und sind gleich geblieben. Dienste im Internet (Mitteilungen über Cloudflare, Abgleich
über GitHub) sind noch aus, alles bleibt auf dem Gerät. Der Schalter dafür ist `SERVICES` in `src/services.ts`.

**Regeln**

1. Alles für Version B liegt nur in diesem Ordner. Sie benutzt keine Dateien aus dem Hauptordner.
2. Das Repository ist öffentlich. Keine privaten Daten, Zugänge oder Sicherungen hier ablegen.

**Bauen und prüfen**, in diesem Ordner:

```bash
npm ci
npx tsc --noEmit
npm test
EXPO_BASE_URL=/DaySell/version-b npx expo export --platform web
```

Änderungen auf dem Hauptzweig gehen von selbst online (`.github/workflows/pages.yml`). Version A wird dabei nicht neu gebaut.
