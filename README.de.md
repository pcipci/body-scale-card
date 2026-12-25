[English](README.md) · **Deutsch** · [Русский](README.ru.md) · [Français](README.fr.md) · [Español](README.es.md) · [Italiano](README.it.md)

# Body Scale Card

Eine Dashboard-Karte (und Dashboard-Strategie) für Home Assistant für smarte Körperwaagen, die von mehreren Personen genutzt werden: die Waage als Gerät mit Display und Modustasten, ein Reiter pro Person mit Diagrammen zu Gewicht, Körperzusammensetzung und Verlauf, das Wachstum von Kindern mit BMI- und Größen-Perzentilen (WHO und Kromeyer-Hauschild) und eine Tabelle der Einträge mit Zuordnen, Verschieben und Löschen.

**Stand:** Version `0.2.0` ([Änderungen](CHANGELOG.md)). Sie wurde mit einer Waagen-Integration verwendet (`renpho_fitness_scale_ble`, Mehrbenutzer-Fork) und ist auf anderen Setups noch nicht getestet. Rückmeldungen und Issues sind willkommen.

## Screenshots

Alle Screenshots verwenden erfundene Personen und generierte Werte.

![Die Waage als Gerät mit Personen, daneben das Gewicht, das Zusammensetzungsdiagramm und die Wertekacheln](images/01-scale-and-people.png)
![Zusammensetzungsdiagramm und Wertekacheln](images/02-chart-and-value-tiles.png)
![Messungstabelle: eine Messung zu einer anderen Person verschieben, löschen oder als mit Kleidung gewogen markieren](images/03-measurement-table.png)
![Ein Kind: Größenverlauf mit Perzentile je Eintrag](images/04-child-height-and-percentiles.png)

**Zurückblättern:** Die Pfeile unter dem Diagramm oder ein Tipp auf die Kurve zeigen Werte, Bewertungen und Zusammensetzung einer früheren Messung. Nach einer Neueinrichtung der Waage füllen die letzten bekannten Werte aus der Langzeitstatistik von Home Assistant die Kacheln bis zur nächsten Messung.

## Voraussetzungen

Die Karte braucht eine Waagen-Integration, die die zwei Schnittstellen S (Waage) und H (Historie) anbietet, siehe die Spezifikation unten. Derzeit ist das der Mehrbenutzer-Fork [pcipci/renpho_fitness_scale_ble](https://github.com/pcipci/renpho_fitness_scale_ble) von [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble), ab Version 2026.12.0; er wird ebenfalls über HACS installiert, als benutzerdefiniertes Repository vom Typ *Integration*. Ein Vorschlag, die Schnittstellen in die ursprüngliche Integration zu bringen, ist als [Issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) offen (im Repository der Bibliothek, die die Integration verwendet). **Mit der unveränderten ursprünglichen Integration funktioniert die Karte nicht.**

## Sie kennt keine bestimmte Waage

Die Karte spricht mit einer Waagen-Integration nur über **zwei kleine Schnittstellen mit flachen Datensätzen**: **S** (Waage: Personen, Größen, offene Messungen, wer sich als Nächstes wiegt) und **H** (Historie: Einträge und Linien über die Zeit). Was eine Quelle nicht anbietet (ihre `capabilities`), lässt die Karte weg. Verbindliche Spezifikation (Englisch): [`INTERFACE.md`](https://github.com/pcipci/renpho_fitness_scale_ble/blob/main/docs/INTERFACE.md) im Repository des Forks; Hintergrund und Begründungen: [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md); formale Definition, Prüfer und In-Memory-Testdoubles: `interface/`. Derzeit bedient eine Integration beide über Home-Assistant-Dienste und die Attribute ihrer Verzeichnis-Entität; ein Datenbankprogramm oder ein HTTP-Adapter kann H später liefern, ohne die Karte zu ändern.

## Installation

HACS: Füge dieses Repository als benutzerdefiniertes Repository vom Typ *Dashboard* hinzu und verwende dann `type: custom:body-scale-card`. Optionen und der visuelle Editor: [`docs/CARD.de.md`](docs/CARD.de.md). Dashboard-Strategie: `type: custom:body-scale-card-dashboard`.

Eine Kopie der Karte genügt. Sind zwei geladen, zum Beispiel über HACS und über eine von Hand angelegte Dashboard-Ressource, geht nichts kaputt, aber nur eine wird verwendet, und die Browser-Konsole sagt welche. Frühe Builds des Forks brachten eine eigene Kopie mit; ein Update der Integration entfernt sie.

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

Kartencode GPL-3.0-or-later ([LICENSE](LICENSE)). Die Wachstumstabellen sind separate Daten unter eigenen Bedingungen, darunter **CC BY-NC-SA** für die WHO-Tabelle; siehe [growth/LICENSES.md](growth/LICENSES.md). Die Schnittstellen darf jede Integration frei verwenden: `interface/` und die Schnittstellen-Spezifikation stehen unter der MIT-Lizenz ([interface/LICENSE](interface/LICENSE)). Dies ist ein Hinweis, keine Rechtsberatung.
