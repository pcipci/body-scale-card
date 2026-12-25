**English** · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Français](README.fr.md) · [Español](README.es.md) · [Italiano](README.it.md)

# Body Scale Card

A Home Assistant dashboard card (and dashboard strategy) for smart body scales used by several people: the scale as a device with its display and mode keys, one tab per person with weight, body composition and history charts, children's growth with BMI and height percentiles (WHO and Kromeyer-Hauschild), and a table of entries with assign, move and delete.

**Status:** version `0.2.0` ([changes](CHANGELOG.md)). It has been used with one scale integration (`renpho_fitness_scale_ble`, multi-user fork) and is not yet tested on other setups. Feedback and issues are welcome.

## Screenshots

All screenshots use made-up people and generated values.

![The scale as a device with people, next to the weight, the composition chart and the value tiles](images/01-scale-and-people.png)
![Composition chart and value tiles](images/02-chart-and-value-tiles.png)
![Measurement table: move a weigh-in to another person, delete it, mark it as weighed with clothes](images/03-measurement-table.png)
![A child: height history with percentile per entry](images/04-child-height-and-percentiles.png)

**Looking back:** the arrows under the graph, or a tap on the curve, show the values, ratings and composition of an earlier reading. After a new setup of the scale the last known values from Home Assistant's long-term statistics fill the tiles until the next reading.

## Requirements

The card needs a scale integration that offers the two interfaces S (scale) and H (history), see the specification below. Today that is the multi-user fork [pcipci/renpho_fitness_scale_ble](https://github.com/pcipci/renpho_fitness_scale_ble) of [renpho_fitness_scale_ble](https://github.com/ronnnnnnnnnnnnn/renpho_fitness_scale_ble), from version 2026.12.0 on; it is installed through HACS as well, as a custom repository of type *Integration*. A proposal to bring the interfaces into the original integration is open as [issue #17](https://github.com/ronnnnnnnnnnnnn/renpho-escs20m/issues/17) (in the repository of the library the integration uses). **The card does not work with the unmodified original integration.**

## It does not know any scale

The card talks to a scale integration only through **two small interfaces with flat records**: **S** (scale: people, heights, open measurements, who weighs next) and **H** (history: entries and lines over time). What a source does not offer (its `capabilities`), the card leaves out. Binding specification: [`INTERFACE.md`](https://github.com/pcipci/renpho_fitness_scale_ble/blob/main/docs/INTERFACE.md) in the fork's repository; background and reasons (German): [`docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md`](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md); formal definition, checkers and in-memory test doubles: `interface/`. Today one integration serves both through Home Assistant services and the attributes of its directory entity; a database program or an HTTP adapter can serve H later without changing the card.

## Install

HACS: add this repository as a custom repository of type *Dashboard*, then use `type: custom:body-scale-card`. Options and the visual editor: [`docs/CARD.md`](docs/CARD.md). Dashboard strategy: `type: custom:body-scale-card-dashboard`.

One copy of the card is enough. If two are loaded, for example from HACS and from a dashboard resource added by hand, nothing breaks, but only one is in use, and the browser console says which. Early builds of the fork brought a copy of their own; an update of the integration removes it.

## Layout

| Path | What |
|---|---|
| `src/*.js` | **the source of the card**, split into modules by topic ([module table](src/README.md)) |
| `dist/body-scale-card.js` | the card as shipped: **one file built from `src/`** (`python tools/build_card.py`), do not edit by hand |
| `dist/body-scale-card.i18n.*.json`, `dist/body-scale-card.growth.*.json` | built copies of the languages and growth tables, **flat next to the card** because HACS installs only the files directly in `dist/` (no subfolders); the card fetches them on demand |
| `translations/*.json` | the source of the texts, one file per language; German and English are built into the card; [how to add a language](translations/README.md) |
| `growth/*.json` | WHO and Kromeyer-Hauschild tables, each with source and licence in its head; [`growth/LICENSES.md`](growth/LICENSES.md) |
| `growth/*.py` | Python reference maths used by the tests (reads the JSON) |
| `interface/` | the two interfaces S (scale) and H (history): records, calls, checkers, in-memory providers, examples ([spec, German](docs/SPEZIFIKATION_Schnittstellen_Waage_Verlauf.md)) |
| `tools/build_card.py` | joins `src/` into `dist/body-scale-card.js` (also embeds German/English and the language list) |
| `tools/check_translations.py` | checks a translation against English |
| `tests/` | `pytest` (needs `node` for the maths comparison) |

Change a table: edit the JSON in `growth/`, run `python tools/build_card.py` (copies it to `dist/body-scale-card.growth.*.json`), then `pytest`. The card loads the tables from these files next to itself only after the user ticked the option in the editor (or pressed "Enable" in a child's chart); without them it works without percentiles.
Change the card: edit the module in `src/`, run `python tools/build_card.py`, then `pytest`.

## Licence

Card code GPL-3.0-or-later ([LICENSE](LICENSE)). The growth tables are separate data under their own terms, including **CC BY-NC-SA** for the WHO table; see [growth/LICENSES.md](growth/LICENSES.md). The interfaces are free to use for any integration: `interface/` and the interface specification are under the MIT licence ([interface/LICENSE](interface/LICENSE)). This is a note, not legal advice.
