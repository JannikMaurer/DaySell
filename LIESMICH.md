# Ausgaben – Planer für Laptop, iPad und Handy

Planer mit Kalender, Aufgaben, Finanzen und eigenen Bereichen (React Native mit Expo).
Alle Daten bleiben auf deinem Gerät, und die App läuft auch ohne Internet.

- **Menü und Größen:** Auf Laptop und iPad quer steht links das Menü mit den Abteilungen Mein Headquarter, Finanzen,
  Lifestyle, Mein Leben, Ziele & Wachstum und Ausbildung. Es lässt sich einklappen. Auf dem iPad hochkant ist es eine
  schmale Leiste, auf dem Handy öffnet es sich über den Knopf oben, dazu gibt es unten die Tab-Leiste.
- **Start:** Begrüßung mit Namen, „Meine Bereiche“ als Ordner, Vorschlag für eine Pause. Darunter zwei Abteilungen:
  „Ausbildung“ mit Arbeit, Berufsschule oder Urlaub samt Ort aus dem Kalender und „Privat“ mit eigenen Karten für
  Termine, Aufgaben, Finanzen und Gewohnheiten. Am Laptop stehen sie nebeneinander, am iPad zu zweit, am Handy untereinander.
- **Ordner umstellen:** Neben „Meine Bereiche“ auf „Ordnen“ tippen, dann einen Ordner gedrückt halten und an seinen Platz
  ziehen, oder ihn antippen und zum Beispiel „Ganz nach vorne“ wählen. Am Handy und iPad geht auch gleich langes Drücken.
  Am iPad und Laptop stehen die ersten drei groß da. Die Reihenfolge gilt mit dem Abgleich auf allen Geräten, steht in der
  Sicherung und lässt sich mit „Wie am Anfang“ zurücksetzen.
- **Assistent:** Auf Start einen Satz ansagen (Mikrofon der Tastatur) oder tippen, etwa „Klausur Mathe am
  3. Februar um 9 Uhr“. Die App erkennt Art, Tag, Uhrzeit, Ort und Wiederholung, auch mehrere Termine auf
  einmal, und zeigt alles vor dem Eintragen. Das läuft auf dem Gerät, ohne Internet.
- **Heute:** ein Tagesblatt mit den drei wichtigsten Dingen, Stundenplan, Aufgaben, Gewohnheiten und Ausgaben.
- **Wochenplaner:** die Woche als Doppelseite mit Wochenzielen, umschaltbar auf den Stundenplan.
- **Suche:** findet Termine, Aufgaben, Reisen, Bücher und mehr, am Laptop auch mit Strg K oder ⌘ K.
- **Kalender:** Jahr, Monat, Woche, Tag und Liste. Im Monat steht auf jedem Feld, was ansteht. Die Tage sind
  getönt: Berufsschule rosa, Arbeit blau, Seminar gelb, Urlaub grün. Termine mit Uhrzeit, ganztägig oder über mehrere
  Tage, mit Kategorie, Ort, Notiz und Wiederholung (auch „alle 2 Wochen“ oder „am letzten
  Donnerstag“). Bei Serien lässt sich ein einzelner Termin, alle ab einem Tag oder die ganze
  Serie ändern. Der Kalender zeigt auch Feiertage (Hessen, in den Einstellungen änderbar), Aufgaben, Rechnungen, Reisen,
  Gewohnheiten und Ausgaben des Tages.
- **Ausbildung:** eigener Kalender für Berufsschule, Arbeit, Seminare und Prüfungen. Ein Plan lässt
  sich als Datei einlesen und mit einem Tipp komplett eintragen, ein neuer Stand ersetzt den alten.
- **Mitteilungen:** Der Planer meldet sich auf iPhone, iPad und Laptop, auch wenn er zu ist: Termine am Abend vorher und
  eine Stunde vorher, Aufgaben, Rechnungen, Seminare und Prüfungen, und wenn Berufsschule oder Arbeit anfängt und endet.
  Auch der Timer meldet sich, 5 Minuten vorher und am Ende. Einmal einrichten, siehe unten. Ohne Internet erinnert der
  iPhone-Kalender, wenn du ihm die Einträge übergibst.
  **Urlaub** trägst du über das Plus ein, er ersetzt an diesen Tagen die Arbeit.
- **Aufgaben:** für heute, später oder irgendwann, mit Gruppen und Wiederholung.
- **Finanzen:** Tagesbudget, Umschläge, Ausgaben erfassen und durchsuchen, Rechnungen, Schulden,
  Sparziele und Rückblick.
- **Konten:** jedes mit eigenem Stand, zum Beispiel Bank, Sparkonto und Bargeld. Einnahmen, Ausgaben und Umbuchungen
  rechnet die App mit. Eine Ausgabe zählt gleichzeitig im Umschlag und auf dem Konto. Rechnungen gehen beim Abhaken von
  ihrem Konto ab, wählbar im Budget für jede Fixkosten-Zeile und bei der Rechnung selbst. Was vor dem eingetragenen Stand war, steckt darin schon. Die App ist mit keiner Bank verbunden.
  **Was bleibt nach den Rechnungen?** Auf der Seite Rechnungen hat jedes Konto seine eigene Karte. Darunter rechnet die App
  vor: Kontostand jetzt, minus fällige Rechnungen, bleibt übrig. Abgezogen wird eine Rechnung erst ab ihrem Tag, vorher steht
  nur dabei, was noch kommt. Ohne Tag zählt sie ab Monatsanfang. Derselbe Betrag steht in der Finanz-Übersicht und beim Konto.
  **Einen Monat aussetzen:** Rechnung antippen, „Im … ausfallen lassen“. In dem Monat zählt sie dann nirgends mit, weder bei den
  Konten noch im Gehaltsplan, im Kalender oder bei den Erinnerungen. Danach geht es von selbst weiter. Gespeichert wird das
  bei den bezahlten Rechnungen als `aus:id@JJJJ-MM`.
  **Unterkonten** wie Tagesgeld oder Flexgeld stehen bei ihrer Bank. Geht Geld vom Tagesgeld zu einer anderen Bank,
  läuft es über das normale Konto. Jeder Schritt ist auf seinem Konto zu sehen, eingetragen wird es nur einmal.
- **Gehaltsplan:** Ist das Gehalt eingetragen, zieht die App alle Fixkosten bis zum nächsten Gehalt ab und zeigt, was zum
  Planen bleibt. Dazu gibt es einen Vorschlag, wie viel in jeden Spartopf passt: zuerst der Notgroschen (drei
  Monatsausgaben), dann Sparziele mit Datum, dann der Rest. Jeder Betrag lässt sich ändern. Beim Verteilen trägt die App
  die Umbuchungen und Einzahlungen ein, zurücknehmen geht auch. Kommt eine Rechnung nicht jeden Monat, zählt der Anteil,
  bis sie fällig ist. Verteiltes wird an der Kennung `gehalt:<Gehalt>:<Topf>` erkannt, eigene Daten braucht es dafür nicht.
- **Zeit für mich:** Timer mit Wochenziel. Die App schlägt vor, wann heute Luft ist. Mit Mitteilungen darf der Bildschirm
  dabei ausgehen: Auf dem Sperrbildschirm steht dann, bis wann der Timer läuft. Auf Handy und iPad läuft dort auch die
  Restzeit mit, und am Ende klingelt es, beides ohne Internet.
- **Reisen:** mit Titelbild, Countdown, Packliste, eigenen Fotos und Reisebudget. Die Kosten einer Reise zählen nur
  dort, nicht im Monatsbudget.
- **Bucketlist, Wunschliste, Buchliste:** Einträge abhaken, mit Bild, Link und Notiz, Wünsche mit Preis, Bücher mit
  Autor, Sternen und Reihe. „Mehrere auf einmal“ übernimmt eine eingefügte Liste, zum Beispiel aus den Notizen,
  bei Büchern samt Reihen und Haken. „Cover holen“ sucht die Buchcover bei Open Library. Nur dabei gehen Titel und
  Autor ins Internet, und nur auf Knopfdruck. Die Bilder liegen danach auf dem Gerät.
- **Vision Board, Ziele, Projekte, Lernen, Challenges, Listen und Gewohnheiten.**
- **Sicherung:** alles zusammen, auch Fotos, als eine Datei speichern und wieder einlesen.

## Als App auf dem iPhone-Home-Bildschirm (kostenlos, empfohlen)

Die App läuft als Web-App in Safari: eigenes Symbol, Vollbild, funktioniert auch
ohne Internet. Kein PC und kein Apple-Entwicklerkonto nötig.

**Adresse der App:** https://jannikmaurer.github.io/DaySell/
GitHub veröffentlicht jede Änderung am Code automatisch dort
(`.github/workflows/pages.yml`).

**Alternativ auf Netlify (falls das Repository privat bleiben soll):**
1. Auf https://app.netlify.com kostenlos registrieren, am einfachsten mit „Sign up with GitHub“.
2. **Add new project → Import an existing project → GitHub** wählen und Netlify den
   Zugriff auf das Repository `DaySell` erlauben.
3. `DaySell` auswählen. Die Einstellungen kommen automatisch aus `netlify.toml`,
   einfach auf **Deploy** tippen.
4. Nach 1–2 Minuten steht oben eine Adresse wie `https://irgendwas.netlify.app`.
   Unter **Project configuration → Change project name** kannst du einen schöneren
   Namen wählen, z. B. `meine-ausgaben`.

**Auf dem iPhone:**
1. Die Adresse in **Safari** öffnen (nicht in Chrome).
2. Unten auf **Teilen** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Ab jetzt die App immer über das Symbol öffnen.

Jede Änderung am Code auf GitHub veröffentlicht Netlify automatisch neu. Die App
holt sich die neue Version beim nächsten Öffnen mit Internet.

**Auf dem Laptop:** Die Adresse im Browser öffnen, am besten als Lesezeichen. In Chrome und Edge lässt sie sich auch
als App installieren.

**Handy, iPad und Laptop gleich halten (Abgleich):** Ohne Einrichtung hat jedes Gerät seine eigenen Daten. So zeigen alle dasselbe:
1. Auf dem Gerät mit den meisten Einträgen: **Einstellungen → Abgleich einrichten → GitHub öffnen**. Dort anmelden, prüfen,
   dass unter „Permissions“ die Erlaubnis „Gists“ mit „Read and write“ steht, **Generate token** antippen, den Schlüssel
   kopieren, in der App einfügen, **Verbinden**.
2. **Code kopieren** und dir selbst schicken (AirDrop, Notizen). Wer den Code hat, kann alles lesen.
3. Auf jedem weiteren Gerät: **Einstellungen → Abgleich einrichten → Weiteres Gerät**, Code einfügen, **Verbinden**.
   Was dort schon steht, bleibt und kommt dazu, doppelte Einträge werden zusammengefasst.

Eine Änderung ist nach wenigen Sekunden auf den anderen Geräten, wenn dort die App offen ist, sonst beim nächsten Öffnen.
Offline läuft alles weiter und wird nachgeholt. Ändern zwei Geräte dieselbe Stelle, gilt die spätere Änderung.
Die Daten liegen verschlüsselt (AES-256) in geheimen Gists im eigenen GitHub-Konto, „Mein Planer: Abgleich“ und
„Mein Planer: Fotos“. Bitte dort nicht löschen. Den Schlüssel zum Lesen kennen nur die verbundenen Geräte. Er steht nicht in der Sicherung.
Nicht abgeglichen werden Aussehen, Menü und ein gerade laufender Timer.

**Wichtig zu deinen Daten:** Ohne Abgleich liegen sie nur in der Home-Bildschirm-App auf dem
iPhone. Wenn du das Symbol löschst, sind sie weg. In Safari selbst (ohne Symbol)
siehst du andere Daten als in der App. Deshalb:

**Sicherung:** Auf **Start** über das Zahnrad ganz unten auf **Sicherung speichern**
tippen und **In Dateien sichern** wählen, am besten in iCloud Drive. Zum
Wiederherstellen (z. B. auf einem neuen iPhone) dort **Datei einlesen** und die
Datei auswählen. Alles kommt zu deinen vorhandenen Daten dazu, nichts wird doppelt. Sicherungen aus älteren Versionen der App funktionieren weiter. Das Budget wird durch das aus der Sicherung ersetzt. Ist die letzte
Sicherung länger als 30 Tage her, erinnert dich die Übersicht daran.

**Schutz vor Datenverlust:** Die App bittet den Browser, die Einträge dauerhaft zu behalten. Lässt sich ein gespeicherter Teil
einmal nicht lesen, gilt er nicht als gelöscht: Mit Abgleich kommt er von selbst zurück, sonst weist die App auf die Sicherung hin.
Fotos bleiben so lange liegen, und der alte Text wird aufgehoben (`src/storage.ts`).

**Mitteilungen:** Eine Web-App kann sich nicht selbst melden, wenn sie zu ist. Deshalb schaut ein kleiner Dienst
(`mitteilungen/dienst.ts`) auf die Uhr. Er läuft kostenlos im eigenen Konto bei Cloudflare. Einrichten in der App unter
**Einstellungen → Mitteilungen einrichten**:

1. **Cloudflare öffnen**, anmelden oder kostenloses Konto anlegen, GitHub verbinden, das neue Repository
   `planer-mitteilungen` nennen und bereitstellen.
2. Die Adresse, die auf `workers.dev` endet, öffnen und kopieren.
3. In der App einfügen, **Verbinden**, dann **Mitteilungen einschalten**.

Auf jedem weiteren Gerät genügt **Mitteilungen einschalten**, wenn der Abgleich läuft, sonst vorher den Code einfügen. Auf
iPhone und iPad geht das nur in der App vom Home-Bildschirm und ab iOS 16.4. Der Dienst kennt nur Uhrzeiten und
verschlüsselte Texte, lesen kann sie nur das Gerät. Geplant sind immer die nächsten 120 Tage, der Plan wird bei jedem Öffnen
und nach jeder Änderung erneuert. Was unterwegs ohne Internet eingetragen wird, kommt beim nächsten Mal mit.

Der Timer liegt neben dem Plan und meldet sich nur auf dem Gerät, auf dem er läuft. „Timer läuft bis …“ zeigt das Gerät beim
Weglegen selbst an, auch ohne Internet.

**Restzeit auf dem Sperrbildschirm:** Der Timer spielt dafür einen Ton ab: Stille, so lang wie der Timer, danach eine Glocke
(`src/sound.ts`, `src/chime.web.ts`). Das iPhone zeigt ihn wie ein Lied an. Andere Musik hält so lange an, deshalb lässt er
sich beim Timer ausschalten.

**Erinnern ohne Internet, aus der eigenen App:** Unter „Mitteilungen“ lässt sich an Handy
und iPad einschalten, dass der Planer im Hintergrund wach bleibt. Er spielt dafür einen Ton, den man nicht hört, und zeigt fällige
Mitteilungen selbst (`src/guard.web.ts`). Auf dem Sperrbildschirm steht so lange, was als Nächstes kommt. Mit Internet hat der
Dienst Vorrang, es kommt nichts doppelt. Wischt man die App weg, ist das Erinnern aus, bis man es wieder einschaltet.

**Zettel auf dem Sperrbildschirm:** Beim Schließen der App steht dort ohne Ton, was heute noch ansteht. Das geht immer ohne Internet.

**iPhone-Kalender, auch ohne Internet:** Auf derselben Seite unter **An den Kalender übergeben**: Termine, Aufgaben mit einem Tag,
Rechnungen und Raten gehen über Safari in den iPhone-Kalender, der dann erinnert. Aufgaben und Rechnungen
lassen sich dort ausschalten. Was danach neu ist oder sich ändert, zeigt die App mit einem Hinweis an.
Was in der App abgehakt, bezahlt oder gelöscht wird, bleibt im iPhone-Kalender stehen.
Die Übergabeseite liegt in `public/kalender/`. Die Termine stehen dabei nur in der Adresse hinter „#“,
an einen Server gehen sie nicht.

## Mit Expo Go testen (braucht den PC)

### 1. Einmalig vorbereiten

1. Auf dem **iPhone** die kostenlose App **Expo Go** aus dem App Store installieren.
2. Auf dem **Windows-PC** **Node.js** installieren: https://nodejs.org → Version „LTS“.
3. Den Code auf den PC holen: auf GitHub im Repository `DaySell` den richtigen Branch
   wählen, dann **Code → Download ZIP**, und die ZIP entpacken
   (zum Beispiel nach `Dokumente\DaySell`).
4. PC und iPhone müssen im **selben WLAN** sein.

### 2. App auf dem iPhone starten

1. Im entpackten Ordner doppelt auf **`einrichten.bat`** klicken.
   Beim ersten Mal installiert das Skript ein paar Minuten lang die nötigen Pakete.
2. Am Ende erscheint ein **QR-Code**. Mit der normalen **iPhone-Kamera** scannen und
   „In Expo Go öffnen“ tippen. Die App lädt und startet in Expo Go.
3. Beim nächsten Mal reicht wieder ein Doppelklick auf `einrichten.bat`.
   In Expo Go steht die App dann auch unter „Recently opened“.

Die App läuft in Expo Go, solange das Fenster mit dem QR-Code auf dem PC offen ist.
Deine Ausgaben speichert sie auf dem iPhone, die gehen beim Beenden nicht verloren.

**Wenn das iPhone den PC nicht findet:**
- Wenn Windows fragt, ob Node.js ins Netzwerk darf: **Privates Netzwerk erlauben**.
- Sonst im Ordner eine Eingabeaufforderung öffnen und `npx expo start --tunnel` eingeben.
  Das geht auch, wenn PC und iPhone in verschiedenen Netzen sind.

## Als eigenständige native App (App Store / TestFlight)

Mit Expo Go läuft die App nur, solange der PC sie bereitstellt. Für eine
eigenständige App mit eigenem Symbol:

- **Android (kostenlos):**
  1. Kostenloses Konto auf https://expo.dev anlegen.
  2. Im Projektordner: `npx eas-cli login`, dann
     `npx eas-cli build -p android --profile preview`.
  3. Nach etwa 15 Minuten gibt es einen Link zu einer `.apk`-Datei. Auf dem Handy öffnen
     und installieren.
- **iPhone:** Apple verlangt dafür ein **Apple-Entwicklerkonto (99 € pro Jahr)**.
  Dann: `npx eas-cli build -p ios` und die App über TestFlight installieren.
  Einen Mac brauchst du dafür nicht, Expo baut in der Cloud.

## Was im Code steckt

| Datei | Inhalt |
|---|---|
| `App.tsx` | Steuerung: welcher Bildschirm, Laden und Speichern |
| `src/logic.ts` | Budget: Tagesbudget, Umschläge, Beträge lesen und formatieren |
| `src/calendar.ts` | Kalender: Wiederholungen, Serien ändern, Feiertage, Suche |
| `src/assistant.ts`, `src/assistantCard.tsx` | Assistent: Sätze verstehen, Feld auf Start |
| `src/training.ts` | Ausbildung: Phasen, Urlaub, was heute ist, Nachrichten zum Wechsel, Plan einlesen |
| `src/planSheet.tsx` | Eingelesenen Plan zeigen und eintragen |
| `src/reminders.ts`, `src/ics.ts`, `src/handoff*.ts` | Erinnerungen, Kalenderdatei, Übergabe ans iPhone |
| `src/messages.ts`, `src/push.ts`, `src/webpush.ts` | Mitteilungen: was wann kommt, Plan zum Dienst bringen, verschlüsseln |
| `src/usePush.ts`, `src/pushStore*.ts`, `src/pushScreen.tsx` | Mitteilungen: im Hintergrund aktuell halten, Gerät anmelden, einrichten |
| `mitteilungen/dienst.ts`, `wrangler.jsonc` | der Dienst, der die Mitteilungen verschickt (Cloudflare Worker) |
| `src/tasks.ts`, `src/plans.ts`, `src/money.ts`, `src/timer.ts` | Aufgaben, Pläne, Rechnungen und Schulden, Timer |
| `src/accounts.ts`, `src/accountScreens.tsx`, `src/entryScreen.tsx` | Konten: Stand rechnen, Seiten, Ausgabe, Einnahme und Umbuchung eintragen |
| `src/derived.ts` | was aus anderen Bereichen im Kalender mit auftaucht |
| `src/folders.ts` | Reihenfolge der Ordner in „Meine Bereiche“ |
| `src/drag.web.ts` | Ordner mit Finger oder Maus ziehen |
| `src/salary.ts`, `src/salaryScreen.tsx` | Gehaltsplan: Fixkosten abziehen, Sparen vorschlagen, verteilen |
| `src/habits.ts`, `src/goals.ts`, `src/stats.ts` | Gewohnheiten, Sparziele, Rückblick und Suche |
| `src/menu.tsx`, `src/sections.ts`, `src/shellContext.ts` | Menü, Abteilungen, Aufteilung für Handy, iPad und Laptop |
| `src/todayScreen.tsx`, `src/weekBook.tsx`, `src/book.tsx`, `src/days.ts` | Heute, Wochenplaner, Tages- und Wochennotizen |
| `src/tripScreens.tsx`, `src/pictures.tsx`, `assets/bilder/` | Reisen und Bilder |
| `src/collection.ts`, `src/itemScreens.tsx` | Bucketlist, Wunschliste, Buchliste |
| `src/covers.ts` | Buchcover bei Open Library suchen |
| `src/search.ts`, `src/searchSheet.tsx` | Suche über alles |
| `src/donut.tsx`, `src/prefs.ts` | Ringdiagramm, Aussehen und Menü merken |
| `src/homeScreen.tsx`, `src/areas.tsx`, `src/script.ts` | Start, Ordner, Größe der Schreibschrift |
| `src/credits.ts` | Bildnachweis für alle Fotos |
| `src/screens.tsx`, `src/moneyScreens.tsx`, `src/reviewScreen.tsx` | Finanzen und Begrüßung |
| `src/calendarScreen.tsx`, `src/timeline.tsx`, `src/eventScreens.tsx`, `src/when.tsx` | Kalender, Stundenplan, Termine, Datum und Uhrzeit wählen |
| `src/*Screen.tsx`, `src/*Screens.tsx` | die anderen Bereiche |
| `src/ui.tsx`, `src/theme.ts` | Bausteine und Farben für hell und dunkel |
| `assets/ordner/`, `assets/fonts/` | Ordner mit echten Fellfotos (Herkunft aller Fotos in `assets/ordner/BILDNACHWEIS.md`), Schriften mit Lizenz |
| `src/storage.ts` | Speichern auf dem Gerät |
| `src/sync.ts`, `src/syncBox.ts`, `src/syncEngine.ts` | Abgleich: Stände zusammenführen, verschlüsseln, mit GitHub austauschen |
| `src/useSync.ts`, `src/syncStore*.ts`, `src/syncScreen.tsx` | Abgleich: im Hintergrund laufen lassen, Zugang merken, einrichten |
| `src/backupData.ts` | Inhalt der Sicherung erzeugen und prüfen |
| `src/backup.ts`, `src/backup.web.ts` | Sicherungsdatei speichern und öffnen (App bzw. Browser) |
| `tests/` | Tests der Rechenlogik, `npm run check` prüft alles |
| `public/` | Web-App: Symbol, Manifest, Offline-Speicher (`sw.js`) |
| `.github/workflows/pages.yml` | Prüfen und Veröffentlichen auf GitHub Pages |
| `app.config.js` | Unterordner für die Web-Version (`EXPO_BASE_URL`) |
| `netlify.toml` | Einstellungen für die Veröffentlichung auf Netlify |

Hell und dunkel folgen der Einstellung des Geräts, in den Einstellungen lässt sich eins fest wählen.
Auf dem iPhone sind die Flächen weichgezeichnetes Glas, auf Android etwas dichter
und ohne Weichzeichner, weil Android das nicht überall gleich gut kann.

## Hinweis

Die Daten aus der Web-Version auf claude.ai werden nicht übernommen.
