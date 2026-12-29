# Runenwerk

Runenwerk ist ein modulares Rollenspiel-Framework für [ArcaneMP](https://docs.arcane.mp/), den Mehrspielermod für Hogwarts Legacy. Es wird ursprünglich für unseren Server [Tunichtgut RP](https://tunichtgut-rp.de/) entwickelt, ist jedoch von Anfang an so konzipiert, dass auch andere Server es nutzen und an ihre eigenen Bedürfnisse anpassen können.

**Runenwerk ist ein früher Alpha-Stand.** Vieles ist noch nicht fertig, und manches funktioniert noch nicht so, wie es gedacht ist. Einige Module wurden bisher nur auf unserem eigenen Server ausprobiert, andere noch gar nicht im laufenden Spiel. Rechne mit Fehlern und fehlenden Teilen und damit, dass sich Schnittstellen, Einstellungen und Datenbanktabellen ohne Vorwarnung ändern. Für einen Server im Live-Betrieb ist dieser Stand noch nicht gedacht.

Das gesamte Framework ist in JavaScript geschrieben. Code und Bezeichner sind auf Englisch gehalten. Alle spielerseitigen Texte befinden sich in separaten Sprachdateien und lassen sich dadurch problemlos übersetzen.

## Entwicklungsstand

Runenwerk befindet sich derzeit auf unserem Server im Alpha-Betrieb. Der Quellcode in diesem Repository entspricht diesem Stand. Die Benutzeroberflächen bringen ein neutrales, serverübergreifend nutzbares Farbschema mit, das jeder Server an sein eigenes Erscheinungsbild anpassen kann.

Das Framework befindet sich weiterhin in aktiver Entwicklung. Funktionen, Schnittstellen und interne Abläufe können sich daher jederzeit ändern. Viele Module sind unvollständig oder noch nicht im Spielbetrieb erprobt. Eine Zusage, dass ein Modul fehlerfrei läuft, gibt es in diesem Stand nicht.

Nicht enthalten sind die serverspezifischen Inhalte von Tunichtgut RP, etwa unser Erscheinungsbild, unsere Wappen und die Bücher unserer Bibliothek. Der Bibliothek liegt stattdessen ein Beispielbuch bei.

## Dokumentation

Die Dokumentation liegt im Verzeichnis [`docs/`](docs/README.md) und ist auf Englisch verfasst. Den Einstieg mit Voraussetzungen und Installation beschreibt [Getting started](docs/getting-started.md).

## Aufbau

Runenwerk besteht aus einem schlanken Kern, einer Schnittstelle zu ArcaneMP und beliebig vielen eigenständigen Modulen.

### Der Kern (`rw-core`)

Der Kern ist vollständig unabhängig von konkreten Spielsystemen und bildet das Fundament des gesamten Frameworks.

Module können beim Kern eigene Dienste registrieren und auf die Dienste anderer Module zugreifen. Darüber hinaus übernimmt der Kern folgende Aufgaben:

- Verwaltung der modulspezifischen Einstellungen
- Zentrale Sprachverwaltung
- Begrenzung zu vieler Anfragen durch eine Drosselung
- Prüfung der Modulabhängigkeiten beim Serverstart
- Bereitstellung registrierter Dienste für andere Module

Fehlende Abhängigkeiten werden bereits beim Start erkannt und entsprechend gemeldet. Module werden erst ausgeführt, wenn alle zwingend benötigten Dienste verfügbar sind.

### Die Brücke (`rw-foundations`)

Die Brücke ist die einzige Komponente von Runenwerk, die direkt mit den Foundations von ArcaneMP kommuniziert.

Sie stellt deren Funktionen über einheitliche Dienste für die übrigen Module bereit. Dazu gehören unter anderem:

- Figuren
- Gruppen
- Geld
- Häuser
- Berufe
- Zauber
- Inventar
- Aufsicht

Durch diese Trennung bleibt das restliche Framework unabhängig von den Foundations. Sollte ArcaneMP eines Tages durch ein anderes System ersetzt werden oder eine alternative technische Grundlage zum Einsatz kommen, muss lediglich die Brücke angepasst oder ausgetauscht werden.

### Die Module

Jedes Modul ist eigenständig und kommuniziert ausschließlich über den Kern mit anderen Modulen. Direkte Abhängigkeiten zwischen einzelnen Modulen gibt es nicht.

Welche Dienste ein Modul bereitstellt, welche es zwingend benötigt und welche es optional nutzen kann, wird in seinem Manifest festgelegt. Der Kern sorgt dafür, dass ein Modul erst dann ausgeführt wird, wenn alle zwingend benötigten Abhängigkeiten verfügbar sind.

Dadurch können Module jederzeit weggelassen, ausgetauscht oder durch eigene Implementierungen ersetzt werden, ohne dass dafür andere Module angepasst werden müssen.

## Module

| Modul | Aufgabe |
| --- | --- |
| `rw-core` | Diensteverwaltung, Einstellungen, Sprache, Anfragedrosselung und Startprüfung |
| `rw-foundations` | Schnittstelle zu den Foundations von ArcaneMP |
| `rw-discord` | Zugangsbeschränkung auf Spieler mit verknüpftem Discord-Konto |
| `rw-staff` | Verwaltung von Teamrechten auf Grundlage der Discord-Rollen |
| `rw-panel` | Team-Verwaltungsoberfläche mit Spielerübersicht, Werkzeugen, Orten, Einstellungen, Hauspokal, Serververwaltung und Protokollen |
| `rw-hud` | Spielanzeige für Ort, Uhrzeit, Geld, Haus, Sprachreichweite, Zauber, Gesundheit und Neustartankündigungen |
| `rw-menu` | Haupt- und Radialmenü mit frei konfigurierbarer Belegung sowie Emote-Auswahl |
| `rw-pause` | Eigenes Esc-Menü mit Inventar, Ausrüstung, Einstellungen und Beenden des Spiels |
| `rw-handbook` | Integriertes Spielerhandbuch mit Tastenübersicht, Regeln und Hilferuf |
| `rw-arrival` | Einstieg neuer Figuren mit Bahnsteig, Zauberstab und Hauswahl |
| `rw-bank` | Bankschalter in der Spielwelt mit Einzahlungen, Auszahlungen, Überweisungen und Taschengeld |
| `rw-jobs` | Berufssystem mit Dienstzeiten und Lohnzahlungen |
| `rw-needs` | Essen und Trinken mit Hunger, Durst und gemeinsamen Mahlzeiten |
| `rw-trade` | Handel von Hand zu Hand und Ladentheken, die auch ohne Verkäufer verkaufen |
| `rw-display` | Ladenansicht, bei der die Waren als Objekte der Spielwelt vor dem Käufer stehen |
| `rw-travel` | Reisen über ein Kaminnetz und über Kutschenlinien |
| `rw-housing` | Mietunterkünfte mit Wochenmiete, Schlüsseln und Truhe |
| `rw-combat` | Ortsabhängiges Kampfsystem mit Ohnmacht statt Tod, Wiederbelebung durch andere Spieler und Versorgung im Krankenflügel |
| `rw-duel` | Duelle herausfordern, annehmen und austragen |
| `rw-club` | Duellierclub mit Saisonrangliste, Hausvergleich und Clubabenden mit Turnier |
| `rw-school` | Unterricht, Stundenpläne, Schuljahre, Prüfungen und Zeugnisse |
| `rw-homework` | Hausaufgaben aus den Büchern der Bibliothek mit Fragen und Aufsätzen |
| `rw-library` | Bibliothek mit Bücherregalen in der Spielwelt und einer Verbotenen Abteilung |
| `rw-housepoints` | Vergabe und Abzug von Hauspunkten |
| `rw-housetasks` | Wöchentliche Gemeinschaftsaufgabe der Häuser, die für den Hauspokal zählt |
| `rw-curfew` | Nachtruhe im Schloss, bei der Lehrkräfte und Vertrauensschüler Herumschleichende erwischen können |
| `rw-alchemy` | Zutaten sammeln, Tränke brauen und verkaufen |
| `rw-pets` | Haustiere zum Kaufen, Mitnehmen und Füttern sowie die Eule für die Post |
| `rw-post` | Eulenpost mit Briefen und Heulern |
| `rw-chronicle` | Chronik der Figur, die sich aus den Ereignissen der anderen Module selbst schreibt |
| `rw-paper` | Schulzeitung mit Artikeln der Spieler, Redaktion und Archiv |
| `rw-rumors` | Anonyme Zettel, Schwarze Bretter und Gerüchte, die sich weitererzählen |
| `rw-societies` | Geheimbünde mit eigenem Raum, verborgenem Eingang und Erkennungszeichen |
| `rw-pranks` | Streiche mit Ruf und Nachsitzen für alle, die sich erwischen lassen |

Dank der modularen Architektur lässt sich Runenwerk jederzeit um weitere Spielsysteme und Funktionen erweitern.

## So funktioniert ein Modul

Jedes Modul besitzt ein eigenes Manifest. Darin wird festgelegt, welche Dienste es bereitstellt, welche Dienste zwingend benötigt werden und auf welche optionalen Dienste es zurückgreifen kann.

Ein vereinfachtes Beispiel:

```json
"runenwerk": {
    "provides": {
        "weather": ["today"]
    },
    "requires": ["characters"],
    "optional": ["money"]
}
```

Im eigentlichen Skript wird zunächst der Kern eingebunden. Anschließend kann sich das Modul beim Kern registrieren und seine Dienste bereitstellen:

```javascript
const Core = Imports.get("rw-core").core;

Core.when("my-weather", ["characters"], () => {
    Core.provide("my-weather", "weather", {
        today: () => "Regen über dem Schwarzen See",
    });
});
```

Andere Module können den bereitgestellten Dienst anschließend nutzen, ohne wissen zu müssen, welches Modul dahintersteckt:

```javascript
const Weather = Core.service("weather");

Weather.today();
```

Auf diese Weise bleiben alle Module voneinander unabhängig und kommunizieren ausschließlich über die zentrale Schnittstelle des Kerns.

## Sprachsystem

Die Sprache wird zentral für den jeweiligen Server festgelegt. Jedes Modul bringt seine eigenen Sprachdateien mit und stellt diese im Verzeichnis `locales/` bereit.

Mitgeliefert werden Deutsch (`locales/de.json`) und Englisch (`locales/en.json`). Die englische Sprachdatei dient als Grundlage: Fehlt ein Text in der gewählten Sprache, wird der englische verwendet. Weitere Sprachen können durch Kopieren und Übersetzen einer dieser Dateien ergänzt werden, beispielsweise als `locales/fr.json`.

Auch individuelle Anpassungen sind möglich: Serverbetreiber können eigene Sprachdateien im Datenverzeichnis des Servers hinterlegen. Diese haben Vorrang vor den mitgelieferten Dateien und bleiben bei Updates erhalten.

So lassen sich sowohl vollständige Übersetzungen als auch individuelle Formulierungen umsetzen, ohne Änderungen am eigentlichen Quellcode vornehmen zu müssen.

## Voraussetzungen

Für den Betrieb von Runenwerk werden folgende Komponenten benötigt:

- ArcaneMP ab Version 1.20.0
- Die Foundations von ArcaneMP ab Version 0.15.0
- MariaDB ab Version 10.6 (MySQL wird derzeit nicht unterstützt)

Die Foundations sind Bestandteil von ArcaneMP und werden nicht über dieses Repository bereitgestellt. Sie müssen separat über ArcaneMP bezogen werden.

## Mitwirken

Fehlerberichte, Verbesserungsvorschläge und neue Ideen sind jederzeit willkommen. Nutze dafür gerne die Issues dieses Repositories.

Auch über Pull Requests und Beiträge aus der Community freuen wir uns.

Bitte beachte bei eigenen Erweiterungen und Beiträgen die grundlegenden Architekturregeln von Runenwerk:

- Module kommunizieren ausschließlich über den Kern miteinander.
- Direkte Abhängigkeiten zwischen Modulen sind zu vermeiden.
- Die Foundations von ArcaneMP werden ausschließlich über `rw-foundations` angesprochen.
- Code und Bezeichner werden auf Englisch gehalten.
- Spielerseitige Texte gehören in die entsprechenden Sprachdateien.

## Lizenz

Runenwerk steht unter der [Mozilla Public License 2.0 (MPL-2.0)](https://github.com/toniakas1337/runenwerk/blob/main/LICENSE).

Die Nutzung ist kostenlos und schließt ausdrücklich auch die Verwendung zusammen mit eigenen, nicht veröffentlichten Modulen ein.

Werden Änderungen an Dateien von Runenwerk vorgenommen und anschließend weitergegeben, müssen diese Änderungen ebenfalls unter der MPL-2.0 veröffentlicht werden. Eigene Module und Erweiterungen, die Runenwerk lediglich verwenden, müssen hingegen nicht offengelegt werden.

---

Copyright (c) 2026 Dennis Andres, [tunichtgut-rp.de](https://tunichtgut-rp.de/)

Runenwerk ist ein unabhängiges Fanprojekt und steht in keiner Verbindung zu Warner Bros., Avalanche Software oder Portkey Games. Ebenso handelt es sich nicht um ein offizielles Projekt von ArcaneMP.

---

# English

# Runenwerk

Runenwerk is a modular roleplay framework for [ArcaneMP](https://docs.arcane.mp/), the multiplayer mod for Hogwarts Legacy. Originally developed for our own server, [Tunichtgut RP](https://tunichtgut-rp.de/), it has been designed from the ground up to be usable by other servers and adaptable to their individual needs.

**Runenwerk is an early alpha build.** A lot is unfinished, and some things do not yet work the way they are meant to. Some modules have only been tried on our own server so far, others have not been tried in live play at all. Expect bugs and missing pieces, and expect interfaces, settings and database tables to change without notice. This build is not yet meant for a server in live operation.

The entire framework is written in JavaScript. Code and identifiers are written in English. All player-facing text is stored in separate language files, making the framework easy to translate.

## Development Status

Runenwerk is currently running in an alpha environment on our server. The source code in this repository reflects that state. The user interfaces ship with a neutral, server-independent color scheme that every server can adapt to its own appearance.

The framework remains under active development. Features, interfaces and internal workflows may change at any time. Many modules are incomplete or have not been proven in live play yet. In this build there is no promise that any module runs without errors.

Content that is specific to Tunichtgut RP is not included, such as our appearance, our crests and the books of our library. The library ships with a sample book instead.

## Documentation

The documentation lives in the [`docs/`](docs/README.md) directory. [Getting started](docs/getting-started.md) covers the requirements and the installation.

## Architecture

Runenwerk consists of a lightweight core, an integration layer for ArcaneMP and an unlimited number of independent modules.

### The Core (`rw-core`)

The core is entirely independent of specific game systems and serves as the foundation of the framework.

Modules can register their own services with the core and access services provided by other modules. The core is also responsible for:

- Managing module-specific settings
- Centralized language management
- Request throttling to prevent excessive requests
- Checking module dependencies during server startup
- Making registered services available to other modules

Missing dependencies are detected and reported during startup. Modules are only executed once all their mandatory dependencies are available.

### The Integration Layer (`rw-foundations`)

The integration layer is the only component of Runenwerk that communicates directly with ArcaneMP's Foundations.

It exposes their functionality through a consistent set of services for the other modules. These include:

- Characters
- Groups
- Currency
- Houses
- Professions
- Spells
- Inventory
- Administration

This separation keeps the rest of the framework independent of the Foundations. If ArcaneMP is ever replaced by another system or an alternative technical foundation is introduced, only the integration layer needs to be adapted or replaced.

### Modules

Each module is independent and communicates with other modules exclusively through the core. Direct dependencies between individual modules are avoided entirely.

Each module declares the services it provides, the services it requires and the optional services it can use in its manifest. The core ensures that a module is only executed once all mandatory dependencies are available.

This allows modules to be removed, replaced or substituted with custom implementations at any time without requiring changes to other modules.

## Modules

| Module | Description |
| --- | --- |
| `rw-core` | Service management, settings, language management, request throttling and dependency checks |
| `rw-foundations` | Integration with ArcaneMP Foundations |
| `rw-discord` | Restricts server access to players with a linked Discord account |
| `rw-staff` | Team permission management based on Discord roles |
| `rw-panel` | Team management interface with player overview, tools, places, settings, house cup, server management and logs |
| `rw-hud` | In-game HUD displaying location, time, currency, house, voice range, spells, health and restart announcements |
| `rw-menu` | Main menu and radial menu with fully configurable entries, plus emote selection |
| `rw-pause` | Custom Esc menu with inventory, gear, settings and quitting the game |
| `rw-handbook` | In-game player handbook with key bindings, rules and support requests |
| `rw-arrival` | Character onboarding with train platform arrival, wand selection and house assignment |
| `rw-bank` | In-world banking with deposits, withdrawals, transfers and pocket money |
| `rw-jobs` | Profession system with shifts and salary payments |
| `rw-needs` | Food and drink with hunger, thirst and shared meals |
| `rw-trade` | Hand-to-hand trading and shop counters that keep selling while nobody stands behind them |
| `rw-display` | Shop view in which the goods stand in front of the buyer as objects of the game world |
| `rw-travel` | Travel through a floo network and carriage lines |
| `rw-housing` | Rented lodgings with weekly rent, keys and a chest |
| `rw-combat` | Location-based combat system featuring incapacitation instead of death, player-assisted revivals and treatment in the hospital wing |
| `rw-duel` | Challenge, accept and participate in duels |
| `rw-club` | Duelling club with a season ranking, house comparison and club evenings with a tournament |
| `rw-school` | Lessons, timetables, school years, exams and certificates |
| `rw-homework` | Homework from the books of the library with questions and essays |
| `rw-library` | Library with bookshelves in the game world and a Forbidden Section |
| `rw-housepoints` | Awarding and deducting house points |
| `rw-housetasks` | Weekly shared task of the houses that counts towards the house cup |
| `rw-curfew` | Curfew in the castle, where teachers and prefects can catch whoever sneaks around |
| `rw-alchemy` | Gathering ingredients, brewing potions and selling them |
| `rw-pets` | Pets to buy, carry along and feed, plus the owl that takes the post |
| `rw-post` | Owl post with letters and howlers |
| `rw-chronicle` | Character chronicle that writes itself from the events of the other modules |
| `rw-paper` | School newspaper with player-written articles, an editorial team and an archive |
| `rw-rumors` | Anonymous notes, notice boards and rumours that travel from mouth to mouth |
| `rw-societies` | Secret societies with a room of their own, a hidden entrance and a recognition sign |
| `rw-pranks` | Pranks with a reputation to earn and detention for whoever gets caught |

Thanks to its modular architecture, Runenwerk can be extended with additional game systems and features at any time.

## How Modules Work

Each module has its own manifest. It defines which services the module provides, which services it requires and which optional services it can use.

A simplified example:

```json
"runenwerk": {
    "provides": {
        "weather": ["today"]
    },
    "requires": ["characters"],
    "optional": ["money"]
}
```

The module first imports the core. It can then register itself and provide its own services:

```javascript
const Core = Imports.get("rw-core").core;

Core.when("my-weather", ["characters"], () => {
    Core.provide("my-weather", "weather", {
        today: () => "Rain over the Black Lake",
    });
});
```

Other modules can access the registered service without needing to know which module provides it:

```javascript
const Weather = Core.service("weather");

Weather.today();
```

This approach keeps all modules independent and ensures that communication takes place exclusively through the core's central interface.

## Localization

The language is configured centrally for each server. Every module includes its own language files in its `locales/` directory.

German (`locales/de.json`) and English (`locales/en.json`) are included. The English language file serves as the base: if a text is missing in the selected language, the English one is used. Additional languages can be added by copying and translating one of these files, for example as `locales/fr.json`.

Custom translations are also supported. Server administrators can provide their own language files in the server's data directory. These files take priority over the default translations and are preserved across updates.

This makes it possible to provide complete translations as well as custom wording without modifying the framework's source code.

## Requirements

Runenwerk requires the following components:

- ArcaneMP version 1.20.0 or newer
- ArcaneMP Foundations version 0.15.0 or newer
- MariaDB 10.6 or newer (MySQL is currently not supported)

ArcaneMP Foundations are part of ArcaneMP and are not distributed through this repository. They must be obtained separately from ArcaneMP.

## Contributing

Bug reports, feature requests and suggestions are always welcome. Feel free to use this repository's issue tracker.

Contributions through pull requests are welcome as well.

When developing custom extensions or contributing to Runenwerk, please follow these architectural guidelines:

- Modules must communicate exclusively through the core.
- Direct dependencies between modules must be avoided.
- ArcaneMP Foundations must only be accessed through `rw-foundations`.
- Code and identifiers must be written in English.
- All player-facing text must be stored in the appropriate language files.

## License

Runenwerk is licensed under the [Mozilla Public License 2.0 (MPL-2.0)](https://github.com/toniakas1337/runenwerk/blob/main/LICENSE).

Runenwerk is free to use, including alongside custom modules that are not publicly distributed.

If you modify Runenwerk's own files and distribute those modifications, the modified files must also be made available under the MPL-2.0. Your own modules and extensions that merely use Runenwerk do not need to be published.

---

Copyright (c) 2026 Dennis Andres, [tunichtgut-rp.de](https://tunichtgut-rp.de/)

Runenwerk is an independent fan project and is not affiliated with Warner Bros., Avalanche Software or Portkey Games. It is also not an official ArcaneMP project.
