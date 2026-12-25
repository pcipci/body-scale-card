# Changelog

## 0.2.0

### New

- **Look through earlier readings.** A row under the graph steps from reading to reading, a tap on the curve picks one. Summary, ratings, value tiles and composition show the values of that reading, a line in the graph marks it, *Today* goes back. This also works for readings that exist only in Home Assistant's long-term statistics.
- **Last known values after a new setup.** Without a reading that has body values, the tiles, the composition, the ratings, the summary and the overview show the end of the old long-term curves, pale and with its date. The next reading with impedance replaces them.

### Look

- The value tiles and their rows keep their places and heights, whatever a reading holds.
- The explanation of the composition opens below its tile, so the graph and the arrows stay visible.
- While the card looks for old curves it keeps the place of the graph free instead of saying that there are no measurements.

## 0.1.5

### Fixed

- The graph appears as soon as there is a long-term curve. Until now it needed at least one stored reading, so after a new setup of the scale it stayed empty although the old statistics had been taken over.
- The same for body fat and the composition: old curves are shown even if the readings since then have no body values.
- If the newest value of such a curve is older than 30 days, the graph starts with the year or with everything instead of an empty month.

## 0.1.4

A calmer look: nothing jumps when the view, the period, a filter or the person is switched.

### Fixed

- Scale display on narrow phones: the BMI symbol is no longer squeezed.
- Scale display: a reading without impedance no longer makes the display taller, and the body-fat symbol stands in the same place for children and adults.
- The blinking of an unclear reading goes on where it was when the card redraws.
- Working with the keyboard: the button in focus keeps the focus when the card redraws.

### Look

- Graph: the same width in every view, so the line and the dates stay in place. The grid button is always at the right edge. Both filters are always there; one that does not apply to the view is greyed out.
- The note about an active filter is one short line below the graph and no longer pushes the tiles and the table down.
- People without rated values keep the empty line under the tabs, so the rest does not move up.
- Value tiles: the texts of a row start at the same height.
- The table of heights has words in its head like the table of readings, the same row heights and fixed columns while editing.
- Three text sizes instead of ten below the scale; ratings such as *overweight* are darker on a light background (lighter on a dark one).
- Larger areas to tap: the buttons in the tables use the whole height of the row, the history digits of the scale reach beyond the digit.
- New pictures in the README.

## 0.1.3

- The integration the card needs is published: the multi-user fork [pcipci/renpho_fitness_scale_ble](https://github.com/pcipci/renpho_fitness_scale_ble), from version 2026.12.0 on. It no longer brings a copy of the card, so install the card through HACS **before** updating the integration.
- The binding description of the two interfaces is [`INTERFACE.md`](https://github.com/pcipci/renpho_fitness_scale_ble/blob/main/docs/INTERFACE.md) in that repository. The interfaces (`interface/` and the specification) are under the MIT licence, the card stays GPL-3.0-or-later.
- A refusal with the code `not_allowed` is shown in the card's language, whichever integration sends it.
- A history interface of another version than 1 is left out instead of misread.

## 0.1.2

### Fixed

- "No scale found" for up to 30 seconds after a height or a setting was saved: the card keeps the scale's entity and its last state while the integration reloads.
- A person or mode chosen on another device, by an automation or before the page was loaded now shows on every open card, including the active Automatic phase after it runs out.
- Open measurements show whether impedance was measured, and the display shows the ohms.
- Phone: *delete* is in view in every row of the table, and the table keeps its sideways position when the card redraws.
- Typing a height is no longer disturbed by a new reading. The field in the height table accepts a comma or a point.
- Children (and adults) weighed only without impedance start with a chart that has something to show instead of an empty composition.
- The change over 7 and 30 days uses the long-term line when the stored readings do not reach back far enough.
- A result in the display goes out on time after switching to another view and back.
- A failed first call to the integration is repeated; chart lines, buttons and readings no longer stay missing until the page is reloaded.
- User-wide settings: a failed load can no longer overwrite what is stored, and setting everything back to default no longer brings back the settings from before the card was renamed.
- Height chart: no false steep line at the start of the 30-day and 1-year periods.
- Two people with the same name can be told apart (*Name*, *Name (2)*) and chosen correctly.
- *Move* and *assign* offer only people the viewer may see. A refusal because a person is private is shown in the card's language.
- The dashboard strategy no longer causes errors in the browser console.

### Look

- The help sections below the scale have the same side margin as the rest of the card; no more literal backticks in the texts.
- `skin: theme`: names, symbols and numbers at rest are drawn in the theme's text colours and are readable on a light surface.
- The buttons above the chart stay on one line on phones.
- Names in the coloured bars are never cut off and move beside the pointer; German uses the full words.
- The height legend is complete in every language on narrow phones.

### Other

- Two copies of the card on one page (from the integration and from HACS): the browser console names both versions and which one is in use. From this version on a newer copy takes over when it is loaded before the first card is drawn.
- The note on user-wide options in the editor is translated into all six languages.
- Documentation brought up to date; the README links to the integration's repository.
- README and `docs/CARD.md` are also available in German, Russian, French, Spanish and Italian.

## 0.1.1

- README with requirements and screenshots, checks on GitHub. The card itself still reported 0.1.0.

## 0.1.0

- First public version.
