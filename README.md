# Runenwerk

Runenwerk ist ein modulares Rollenspiel-Framework für [ArcaneMP](https://docs.arcane.mp/), den Mehrspielermod für Hogwarts Legacy. Es wird ursprünglich für unseren Server [Tunichtgut RP](https://tunichtgut-rp.de/) entwickelt, ist jedoch von Anfang an so konzipiert, dass auch andere Server es nutzen und an ihre eigenen Bedürfnisse anpassen können.

Das gesamte Framework ist in JavaScript geschrieben. Code und Bezeichner werden bis zur Veröffentlichung auf Englisch umgestellt. Die in dieser Übersicht aufgeführten Modul- und Dienstnamen sind daher vorläufig und können sich noch ändern. Alle spielerseitigen Texte befinden sich in separaten Sprachdateien und lassen sich dadurch problemlos übersetzen.

## Entwicklungsstand

Runenwerk befindet sich derzeit auf unserem Server im Alpha-Betrieb. Dieses Repository wurde neu angelegt und dient zunächst als zentrale Anlaufstelle für das Projekt. Der Quellcode wird hier veröffentlicht, sobald die Sprachdateien und ein neutrales, serverübergreifend nutzbares Farbschema für die Benutzeroberflächen fertiggestellt sind.

Bis zur Veröffentlichung befindet sich das Framework weiterhin in aktiver Entwicklung. Funktionen, Schnittstellen und interne Abläufe können sich daher jederzeit ändern.

## Aufbau

Runenwerk besteht aus einem schlanken Kern, einer Schnittstelle zu ArcaneMP und beliebig vielen eigenständigen Modulen.

### Der Kern (`rw-kern`)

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
| `rw-kern` | Diensteverwaltung, Einstellungen, Sprache, Anfragedrosselung und Startprüfung |
| `rw-foundations` | Schnittstelle zu den Foundations von ArcaneMP |
| `rw-hud` | Spielanzeige für Ort, Uhrzeit, Geld, Haus, Sprachreichweite und Neustartankündigungen |
| `rw-menue` | Haupt- und Radialmenü mit frei konfigurierbarer Belegung |
| `rw-bank` | Bankschalter in der Spielwelt mit Einzahlungen, Auszahlungen, Überweisungen und Taschengeld |
| `rw-berufe` | Berufssystem mit Stufen, Dienstzeiten und Lohnzahlungen |
| `rw-hauspunkte` | Vergabe und Abzug von Hauspunkten |
| `rw-einstieg` | Einstieg neuer Figuren mit Bahnsteig, Zauberstab und Hauswahl |
| `rw-duell` | Duelle herausfordern, annehmen und austragen |
| `rw-handbuch` | Integriertes Spielerhandbuch mit Tastenübersicht und Hilferuf |
| `rw-team` | Verwaltung von Teamrechten auf Grundlage der Discord-Rollen |
| `rw-panel` | Team-Verwaltungsoberfläche mit Spielerübersicht, Werkzeugen, Hauspokal, Serververwaltung und Protokollen |
| `rw-discord` | Zugangsbeschränkung auf Spieler mit verknüpftem Discord-Konto |

### In Entwicklung

Folgende Module befinden sich derzeit in Arbeit:

- `rw-schule`: Unterricht, Stundenpläne, Schuljahre, Prüfungen und Zeugnisse
- `rw-kampf`: Ortsabhängiges Kampfsystem mit Ohnmacht statt Tod, Wiederbelebung durch andere Spieler und Versorgung im Krankenflügel

### Geplant

Weitere Module sind bereits vorgesehen. Dazu gehören unter anderem:

- Essen und Trinken
- Läden und Handel
- Sammeln und Brauen

Dank der modularen Architektur lässt sich Runenwerk jederzeit um weitere Spielsysteme und Funktionen erweitern.

## So funktioniert ein Modul

Jedes Modul besitzt ein eigenes Manifest. Darin wird festgelegt, welche Dienste es bereitstellt, welche Dienste zwingend benötigt werden und auf welche optionalen Dienste es zurückgreifen kann.

Ein vereinfachtes Beispiel:

```json
"runenwerk": {
    "bietet": {
        "wetter": ["heute"]
    },
    "braucht": ["figuren"],
    "kann": ["geld"]
}
```

Im eigentlichen Skript wird zunächst der Kern eingebunden. Anschließend kann sich das Modul beim Kern registrieren und seine Dienste bereitstellen:

```javascript
const Kern = Imports.get("rw-kern").kern;

Kern.sobald("mein-wetter", ["figuren"], () => {
    Kern.biete("mein-wetter", "wetter", {
        heute: () => "Regen über dem Schwarzen See",
    });
});
```

Andere Module können den bereitgestellten Dienst anschließend nutzen, ohne wissen zu müssen, welches Modul dahintersteckt:

```javascript
const Wetter = Kern.dienst("wetter");

Wetter.heute();
```

Auf diese Weise bleiben alle Module voneinander unabhängig und kommunizieren ausschließlich über die zentrale Schnittstelle des Kerns.

## Sprachsystem

Die Sprache wird zentral für den jeweiligen Server festgelegt. Jedes Modul bringt seine eigenen Sprachdateien mit und stellt diese im Verzeichnis `sprache/` bereit.

Die deutsche Sprachdatei `sprache/de.json` dient als Grundlage. Weitere Sprachen können durch Kopieren und Übersetzen dieser Datei ergänzt werden, beispielsweise als `sprache/en.json`.

Auch individuelle Anpassungen sind möglich: Serverbetreiber können eigene Sprachdateien im Datenverzeichnis des Servers hinterlegen. Diese haben Vorrang vor den mitgelieferten Dateien und bleiben bei Updates erhalten.

So lassen sich sowohl vollständige Übersetzungen als auch individuelle Formulierungen umsetzen, ohne Änderungen am eigentlichen Quellcode vornehmen zu müssen.

## Voraussetzungen

Für den Betrieb von Runenwerk werden folgende Komponenten benötigt:

- ArcaneMP ab Version 1.20.0
- Die Foundations von ArcaneMP ab Version 0.15.0
- MariaDB ab Version 10.6 oder MySQL ab Version 8

Die Foundations sind Bestandteil von ArcaneMP und werden nicht über dieses Repository bereitgestellt. Sie müssen separat über ArcaneMP bezogen werden.

## Mitwirken

Fehlerberichte, Verbesserungsvorschläge und neue Ideen sind jederzeit willkommen. Nutze dafür gerne die Issues dieses Repositories.

Sobald der Quellcode hier veröffentlicht ist, freuen wir uns auch über Pull Requests und Beiträge aus der Community.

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

The entire framework is written in JavaScript. Code and identifiers will be converted to English before the initial public release. Module and service names listed in this overview are therefore provisional and may still change. All player-facing text is stored in separate language files, making the framework easy to translate.

## Development Status

Runenwerk is currently running in an alpha environment on our server. This repository has recently been created and will initially serve as the project's central home. The source code will be published here once the language files and a neutral, server-independent UI color scheme have been completed.

Until then, the framework remains under active development. Features, interfaces and internal workflows may change at any time.

## Architecture

Runenwerk consists of a lightweight core, an integration layer for ArcaneMP and an unlimited number of independent modules.

### The Core (`rw-kern`)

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
| `rw-kern` | Service management, settings, language management, request throttling and dependency checks |
| `rw-foundations` | Integration with ArcaneMP Foundations |
| `rw-hud` | In-game HUD displaying location, time, currency, house, voice range and restart announcements |
| `rw-menue` | Main menu and radial menu with fully configurable entries |
| `rw-bank` | In-world banking with deposits, withdrawals, transfers and pocket money |
| `rw-berufe` | Profession system with levels, shifts and salary payments |
| `rw-hauspunkte` | Awarding and deducting house points |
| `rw-einstieg` | Character onboarding with train platform arrival, wand selection and house assignment |
| `rw-duell` | Challenge, accept and participate in duels |
| `rw-handbuch` | In-game player handbook with key bindings and support requests |
| `rw-team` | Team permission management based on Discord roles |
| `rw-panel` | Team management interface with player overview, tools, house cup, server management and logs |
| `rw-discord` | Restricts server access to players with a linked Discord account |

### In Development

The following modules are currently being developed:

- `rw-schule`: Lessons, timetables, school years, exams and certificates
- `rw-kampf`: Location-based combat system featuring incapacitation instead of death, player-assisted revivals and treatment in the hospital wing

### Planned

Additional modules are already planned, including:

- Food and drink
- Shops and trading
- Gathering and brewing

Thanks to its modular architecture, Runenwerk can be extended with additional game systems and features at any time.

## How Modules Work

Each module has its own manifest. It defines which services the module provides, which services it requires and which optional services it can use.

A simplified example:

```json
"runenwerk": {
    "bietet": {
        "wetter": ["heute"]
    },
    "braucht": ["figuren"],
    "kann": ["geld"]
}
```

The module first imports the core. It can then register itself and provide its own services:

```javascript
const Kern = Imports.get("rw-kern").kern;

Kern.sobald("mein-wetter", ["figuren"], () => {
    Kern.biete("mein-wetter", "wetter", {
        heute: () => "Rain over the Black Lake",
    });
});
```

Other modules can access the registered service without needing to know which module provides it:

```javascript
const Wetter = Kern.dienst("wetter");

Wetter.heute();
```

This approach keeps all modules independent and ensures that communication takes place exclusively through the core's central interface.

## Localization

The language is configured centrally for each server. Every module includes its own language files in its `sprache/` directory.

The German language file, `sprache/de.json`, serves as the base translation. Additional languages can be added by copying and translating this file, for example as `sprache/en.json`.

Custom translations are also supported. Server administrators can provide their own language files in the server's data directory. These files take priority over the default translations and are preserved across updates.

This makes it possible to provide complete translations as well as custom wording without modifying the framework's source code.

## Requirements

Runenwerk requires the following components:

- ArcaneMP version 1.20.0 or newer
- ArcaneMP Foundations version 0.15.0 or newer
- MariaDB 10.6 or newer, or MySQL 8 or newer

ArcaneMP Foundations are part of ArcaneMP and are not distributed through this repository. They must be obtained separately from ArcaneMP.

## Contributing

Bug reports, feature requests and suggestions are always welcome. Feel free to use this repository's issue tracker.

Once the source code has been published, contributions through pull requests are welcome as well.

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
