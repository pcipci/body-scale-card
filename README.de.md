[English](README.md) · **Deutsch** · [Русский](README.ru.md) · [Français](README.fr.md) · [Español](README.es.md) · [Italiano](README.it.md)

# Body Scale Card

Eine Dashboard-Karte (und Dashboard-Strategie) für Home Assistant für smarte Körperwaagen, die von mehreren Personen genutzt werden: die Waage als Gerät mit Display und Modustasten, ein Reiter pro Person mit Diagrammen zu Gewicht, Körperzusammensetzung und Verlauf, das Wachstum von Kindern mit BMI- und Größen-Perzentilen (WHO und Kromeyer-Hauschild) und eine Tabelle der Einträge mit Zuordnen, Verschieben und Löschen.

**Stand:** Version `0.1.2` ([Änderungen](CHANGELOG.md)). Sie wurde mit einer Waagen-Integration verwendet (`renpho_fitness_scale_ble`, Familien-Build) und ist auf anderen Setups noch nicht getestet. Rückmeldungen und Issues sind willkommen.

## Screenshots

Alle Screenshots verwenden erfundene Personen und generierte Werte.

![Die Waage als Gerät mit Personen, daneben das Gewicht, das Zusammensetzungsdiagramm und die Wertekacheln](images/01-scale-and-people.png)
![Zusammensetzungsdiagramm und Wertekacheln](images/02-chart-and-value-tiles.png)
![Messungstabelle: eine Messung zu einer anderen Person verschieben, löschen oder als mit Kleidung gewogen markieren](images/03-measurement-table.png)
![Ein Kind: Größenverlauf mit Perzentile je Eintrag](images/04-child-height-and-percentiles.png)

## Voraussetzungen

Die Karte braucht eine Waagen-Integration, die die zwei Schnittstellen S (Waage) und H (Historie) anbietet, siehe die Spezifikation unten. Derzeit gibt es nur eine: einen Familien-Fork von [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble) für mehrere Benutzer (Fork noch nicht veröffentlicht). Ein Vorschlag, die Schnittstellen in die ursprüngliche Integration zu bringen, ist als [Issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) offen (im Repository der Bibliothek, die die Integration verwendet). Bis er angenommen ist, funktioniert die Karte nur mit diesem Fork. **Mit der unveränderten ursprünglichen Integration funktioniert sie nicht.**

## Sie kennt keine bestimmte Waage

Die Karte spricht mit einer Waagen-Integration nur über **zwei kleine Schnittstellen mit flachen Datensätzen**: **S** (Waage: Personen, Größen, offene Messungen, wer sich als Nächstes wiegt) und **H** (Historie: Einträge und Linien über die Zeit). Was eine Quelle nicht anbietet (ihre `capabilities`), lässt die Karte weg. Spezifikation (Deutsch): [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md); formale Definition, Prüfer und In-Memory-Testdoubles: `interface/`. Derzeit bedient eine Integration beide über Home-Assistant-Dienste und die Attribute ihrer Verzeichnis-Entität; ein Datenbankprogramm oder ein HTTP-Adapter kann H später liefern, ohne die Karte zu ändern.

## Installation

HACS: Füge dieses Repository als benutzerdefiniertes Repository vom Typ *Dashboard* hinzu und verwende dann `type: custom:body-scale-card`. Optionen und der visuelle Editor: [`docs/CARD.de.md`](docs/CARD.de.md). Dashboard-Strategie: `type: custom:body-scale-card-dashboard`.

Liefert die Integration dieselbe Karte ebenfalls mit (der Familien-Build tut das derzeit), registrieren beide denselben Elementnamen, was ein Browser nur einmal erlaubt. Nichts geht kaputt, aber nur eine Kopie wird verwendet, und die Browser-Konsole sagt welche: Ab Version 0.1.2 übernimmt eine neuere Kopie von einer älteren, wenn sie geladen ist, bevor die erste Karte gezeichnet wird; eine zuerst geladene Kopie 0.1.1 oder älter (meist die der Integration) bleibt in Verwendung, dort hat ein Update über HACS also keine Wirkung, bis die Integration eine neuere Karte mitbringt. Sauber ist eine einzige Kopie: Mit dem Familien-Build brauchst du die HACS-Karte nicht.

## Aufbau

| Pfad | Was |
|---|---|
| `src/*.js` | **der Quelltext der Karte**, nach Themen in Module aufgeteilt ([Modultabelle](src/README.md)) |
| `dist/body-scale-card.js` | die Karte, wie sie ausgeliefert wird: **eine aus `src/` gebaute Datei** (`python tools/build_card.py`), nicht von Hand bearbeiten |
| `dist/body-scale-card.i18n.*.json`, `dist/body-scale-card.growth.*.json` | gebaute Kopien der Sprachen und Wachstumstabellen, **flach neben der Karte**, weil HACS nur die Dateien direkt in `dist/` installiert (keine Unterordner); die Karte lädt sie bei Bedarf |
| `translations/*.json` | die Quelle der Texte, eine Datei je Sprache; Deutsch und Englisch sind in die Karte eingebaut; [so fügst du eine Sprache hinzu](translations/README.md) |
| `growth/*.json` | Tabellen von WHO und Kromeyer-Hauschild, jeweils mit Quelle und Lizenz im Kopf; [`growth/LICENSES.md`](growth/LICENSES.md) |
| `growth/*.py` | Python-Referenzrechnung für die Tests (liest das JSON) |
| `interface/` | die zwei Schnittstellen S (Waage) und H (Historie): Datensätze, Aufrufe, Prüfer, In-Memory-Provider, Beispiele ([Spezifikation, Deutsch](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md)) |
| `tools/build_card.py` | fügt `src/` zu `dist/body-scale-card.js` zusammen (bettet auch Deutsch/Englisch und die Sprachliste ein) |
| `tools/check_translations.py` | prüft eine Übersetzung gegen Englisch |
| `tests/` | `pytest` (braucht `node` für den Rechenvergleich) |

Eine Tabelle ändern: das JSON in `growth/` bearbeiten, `python tools/build_card.py` ausführen (kopiert es nach `dist/body-scale-card.growth.*.json`), dann `pytest`. Die Karte lädt die Tabellen aus diesen Dateien neben ihr erst, nachdem der Benutzer die Option im Editor angehakt (oder im Diagramm eines Kindes „Aktivieren“ gedrückt) hat; ohne sie arbeitet sie ohne Perzentilen.
Die Karte ändern: das Modul in `src/` bearbeiten, `python tools/build_card.py` ausführen, dann `pytest`.

## Lizenz

Kartencode GPL-3.0-or-later ([LICENSE](LICENSE)). Die Wachstumstabellen sind separate Daten unter eigenen Bedingungen, darunter **CC BY-NC-SA** für die WHO-Tabelle; siehe [growth/LICENSES.md](growth/LICENSES.md). Dies ist ein Hinweis, keine Rechtsberatung.
