# Runenwerk

Runenwerk ist ein modulares Rollenspiel-Framework für [ArcaneMP](https://docs.arcane.mp), den Mehrspieler-Mod für Hogwarts Legacy. Es entsteht für unseren Server [Tunichtgut RP](https://tunichtgut-rp.de) und ist von Anfang an so gebaut, dass auch andere Server damit arbeiten können.

Alles ist in JavaScript geschrieben. Code, Namen und Texte sind auf Deutsch, die Texte für Spieler liegen in Sprachdateien und lassen sich übersetzen.

## Stand

Das Framework läuft bei uns im Alpha-Betrieb. Dieses Repository ist frisch angelegt, der Code zieht hier ein, sobald die Sprachdateien und ein neutrales Farbschema für die Oberflächen fertig sind. Bis dahin ändert sich noch viel, auch an den Schnittstellen.

## Aufbau

Runenwerk besteht aus einem kleinen Kern, einer Brücke und beliebig vielen Modulen.

Der Kern (`rw-kern`) kennt kein einziges Spielsystem. Bei ihm melden Module ihre Dienste an und holen sich die der anderen. Dazu kommen Einstellungen je Modul, die Sprache, eine Drossel gegen zu viele Anfragen und eine Prüfung beim Start, die meldet, wenn einem Modul etwas fehlt.

Die Brücke (`rw-foundations`) ist die einzige Stelle, die mit den Foundations von ArcaneMP spricht. Sie bietet Figuren, Gruppen, Geld, Häuser, Berufe, Zauber, Inventar und Aufsicht als Dienste an. Wer die Foundations eines Tages ersetzen will, tauscht nur die Brücke.

Jedes Modul hängt allein am Kern. Kein Modul importiert ein anderes. Was ein Modul braucht, sagt es in seinem Manifest, und der Kern sorgt dafür, dass es erst loslegt, wenn alles da ist. Dadurch lässt sich jedes Modul weglassen oder durch ein eigenes ersetzen.

## Module

| Modul | Aufgabe |
| --- | --- |
| `rw-kern` | Dienste, Einstellungen, Sprache, Drossel, Startprüfung |
| `rw-foundations` | Brücke zu den Foundations von ArcaneMP |
| `rw-hud` | Anzeige im Spiel: Ort, Uhrzeit, Geld, Haus, Sprachreichweite, Neustart-Ankündigung |
| `rw-menue` | Hauptmenü und Radialmenü, frei belegbar über die Einstellungen |
| `rw-bank` | Bankschalter in der Welt: einzahlen, abheben, überweisen, Taschengeld |
| `rw-berufe` | Berufe mit Stufen, Dienst und Lohn |
| `rw-hauspunkte` | Hauspunkte vergeben und abziehen |
| `rw-einstieg` | Ankunft neuer Figuren: Bahnsteig, Zauberstab, Hauswahl |
| `rw-duell` | Duelle fordern, annehmen und austragen |
| `rw-handbuch` | Handbuch im Spiel mit Tastenübersicht und Hilferuf |
| `rw-team` | Rechte für das Team, Rollen kommen aus Discord |
| `rw-panel` | Team-Panel: Spieler, Werkzeuge, Hauspokal, Server, Protokoll |
| `rw-discord` | Lässt nur Spieler mit verknüpftem Discord-Konto auf den Server |

In Arbeit sind `rw-schule` (Unterricht, Stundenplan, Schuljahre, Prüfungen und Zeugnisse) und `rw-kampf` (Kampf nach Ort, Ohnmacht statt Tod, Aufhelfen und Krankenflügel). Geplant sind unter anderem Essen und Trinken, Läden, Sammeln und Brauen.

## So sieht ein Modul aus

Das Manifest nennt, was das Modul anbietet, was es zwingend braucht und was es nutzt, wenn es da ist:

```json
"runenwerk": {
  "bietet": { "wetter": ["heute"] },
  "braucht": ["figuren"],
  "kann": ["geld"]
}
```

Im Skript holt sich das Modul den Kern und arbeitet nur noch mit Diensten:

```js
const Kern = Imports.get("rw-kern").kern;

Kern.sobald("mein-wetter", ["figuren"], () => {
  Kern.biete("mein-wetter", "wetter", {
    heute: () => "Regen über dem Schwarzen See",
  });
});
```

Ein anderes Modul ruft den Dienst auf, ohne zu wissen, wer ihn anbietet:

```js
const Wetter = Kern.dienst("wetter");
Wetter.heute();
```

## Sprache

Ein Server stellt seine Sprache einmal ein. Jedes Modul bringt seine Texte als `sprache/de.json` mit. Eine weitere Sprache ist eine kopierte und übersetzte Datei, zum Beispiel `sprache/en.json`. Wer nur einzelne Formulierungen ändern möchte, legt eine eigene Datei im Datenordner des Servers ab; sie gilt zuerst und übersteht jedes Update.

## Voraussetzungen

- ArcaneMP 1.20.0 oder neuer
- die Foundations von ArcaneMP in Version 0.15.0
- MariaDB ab 10.6 oder MySQL 8

Die Foundations gehören ArcaneMP und liegen nicht in diesem Repository. Du bekommst sie dort.

## Mitmachen

Fehler und Wünsche gern als Issue. Pull Requests sind willkommen, sobald der Code hier liegt. Bitte halte dich an die Regeln des Frameworks: Module hängen nur am Kern, Foundations kommt nur in der Brücke vor, Namen und Texte sind Deutsch.

## Lizenz

Runenwerk steht unter der [Mozilla Public License 2.0](LICENSE). Du darfst es kostenlos nutzen, auch zusammen mit eigenen Modulen, die du nicht veröffentlichst. Änderst du Dateien von Runenwerk selbst und gibst sie weiter, müssen diese Änderungen ebenfalls offen sein.

Copyright (c) 2026 Dennis Andres, [tunichtgut-rp.de](https://tunichtgut-rp.de)

Runenwerk ist ein Fanprojekt und steht in keiner Verbindung zu Warner Bros., Avalanche Software oder Portkey Games. Es ist auch kein offizielles Projekt von ArcaneMP.

## English

Runenwerk is a modular roleplay framework for ArcaneMP, the multiplayer mod for Hogwarts Legacy. Code and identifiers are German; all player-facing texts live in language files, so adding a language means translating one file per module. The code will be published here once the language files and a neutral theme are done.
