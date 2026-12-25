# Runenwerk

Runenwerk ist ein modulares Rollenspiel-Framework für [ArcaneMP](https://docs.arcane.mp/), den Mehrspielermod für Hogwarts Legacy. Es wird ursprünglich für unseren Server [Tunichtgut RP](https://tunichtgut-rp.de/) entwickelt, ist jedoch von Grund auf so konzipiert, dass auch andere Server es problemlos einsetzen und an ihre eigenen Bedürfnisse anpassen können.

Das gesamte Framework ist in JavaScript geschrieben. Code und Bezeichner werden bis zur Veröffentlichung auf Englisch umgestellt, die Namen der Module und Dienste in dieser Übersicht können sich dabei noch ändern. Alle spielerseitigen Texte befinden sich in separaten Sprachdateien und können dadurch problemlos übersetzt werden.

## Entwicklungsstand

Runenwerk befindet sich derzeit bei uns im Alpha-Betrieb. Dieses Repository wurde frisch angelegt. Der Quellcode wird hier veröffentlicht, sobald die Sprachdateien und ein serverübergreifend nutzbares, neutrales Farbschema für die Benutzeroberflächen fertiggestellt sind.

Bis dahin befindet sich das Framework weiterhin in aktiver Entwicklung. Änderungen an Funktionen, Schnittstellen und internen Abläufen sind daher jederzeit möglich.

## Aufbau

Runenwerk besteht aus einem schlanken Kern, einer Schnittstelle zu ArcaneMP und beliebig vielen eigenständigen Modulen.

### Der Kern (`rw-kern`)

Der Kern ist vollständig unabhängig von konkreten Spielsystemen und bildet das Fundament des gesamten Frameworks.

Module können beim Kern eigene Dienste registrieren und auf die Dienste anderer Module zugreifen. Darüber hinaus übernimmt der Kern folgende Aufgaben:

- Verwaltung der modulspezifischen Einstellungen
- Zentrale Sprachverwaltung
- Begrenzung zu vieler Anfragen durch eine Drosselung
- Prüfung der Modulabhängigkeiten beim Serverstart
- Bereitstellung benötigter Dienste für andere Module

Fehlende Abhängigkeiten werden bereits beim Start erkannt und entsprechend gemeldet.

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

Durch diese Trennung bleibt das restliche Framework unabhängig von den Foundations. Sollte ArcaneMP eines Tages durch ein anderes System ersetzt werden oder eine alternative Grundlage zum Einsatz kommen, muss lediglich die Brücke entsprechend angepasst oder ausgetauscht werden.

### Die Module

Jedes Modul ist eigenständig und kommuniziert ausschließlich über den Kern mit anderen Modulen. Direkte Abhängigkeiten zwischen einzelnen Modulen gibt es nicht.

Welche Dienste ein Modul bereitstellt und welche es benötigt, wird in seinem Manifest festgelegt. Der Kern stellt sicher, dass ein Modul erst dann gestartet wird, wenn alle zwingend benötigten Abhängigkeiten verfügbar sind.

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

Weitere Module sind bereits vorgesehen. Dazu zählen unter anderem:

- Essen und Trinken
- Läden und Handel
- Sammeln und Brauen

Die modulare Architektur ermöglicht es, das Framework jederzeit um weitere Spielsysteme zu ergänzen.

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
- Bezeichner und Code werden auf Englisch gehalten, Texte für Spieler stehen in den Sprachdateien.

## Lizenz

Runenwerk steht unter der [Mozilla Public License 2.0 (MPL-2.0)](https://github.com/toniakas1337/runenwerk/blob/main/LICENSE).

Die Nutzung ist kostenlos und schließt ausdrücklich auch die Verwendung zusammen mit eigenen, nicht veröffentlichten Modulen ein.

Werden Änderungen an Dateien von Runenwerk vorgenommen und anschließend weitergegeben, müssen diese Änderungen ebenfalls unter der MPL-2.0 veröffentlicht werden. Eigene Module und Erweiterungen, die Runenwerk lediglich verwenden, müssen hingegen nicht offengelegt werden.

---

Copyright (c) 2026 Dennis Andres, [tunichtgut-rp.de](https://tunichtgut-rp.de/)

Runenwerk ist ein unabhängiges Fanprojekt und steht in keiner Verbindung zu Warner Bros., Avalanche Software oder Portkey Games. Ebenso handelt es sich nicht um ein offizielles Projekt von ArcaneMP.
