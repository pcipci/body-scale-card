"""Behaviour of the built card, run in node with a stub of the browser (no layout)."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CARD = ROOT / "dist" / "body-scale-card.js"

HARNESS = """
const fs = require("fs");
const log = [];
globalThis.console = { ...console, info: (m) => log.push("info " + m), warn: (m) => log.push("warn " + m) };
globalThis.HTMLElement = class { get isConnected() { return false; } };
globalThis.window = globalThis;
globalThis.document = { querySelectorAll: () => [], currentScript: null };
const registry = new Map();
globalThis.customElements = { get: (n) => registry.get(n), define: (n, c) => registry.set(n, c) };
const load = (version) => {
  let src = fs.readFileSync(process.argv[1], "utf8");
  if (version) src = src.replace(/const VERSION = "[^"]+"/, `const VERSION = "${version}"`);
  return new Function(src + "\\nreturn { VERSION, BodyScaleCard, clipLine, uniqueNames, initials, globalOptions, loadGlobalOptions, saveGlobalOptions, uiText };")();
};
const DAY = 86400000, now = Date.now(), iso = (t) => new Date(t).toISOString();
const person = (id, name, x = {}) => ({ person_id: id, name, birthdate: "1980-01-01", sex: "female", private: false, owner: null, ...x });
const directory = (people, x = {}) => ({ entity_id: "sensor.people", state: "1", last_updated: iso(now), attributes: {
  scale: { scale_interface: 1, capabilities: "next_user,pending,guest,set_entry,set_height", revision: 1 }, people, heights: [], pending: [], pending_candidates: [], guest: null,
  next: { selected: "auto", valid_until: null, auto_selected_at: null, timeout_minutes: 5 },
  next_choices: [{ choice_id: "auto", kind: "auto", label: "Auto" }, { choice_id: "guest", kind: "guest", label: "Guest" }, ...people.map((p) => ({ choice_id: p.person_id, kind: "person", label: p.name }))], ...x } });
const hassOf = (dir, x = {}) => ({ states: { [dir.entity_id]: dir }, entities: { [dir.entity_id]: { platform: "scale", device_id: "d" } },
  services: { scale: Object.fromEntries(["get_info", "set_entry", "delete_entry", "get_series"].map((s) => [s, {}])) }, language: "en", user: { id: "u1", is_admin: false },
  callWS: async () => ({ response: {} }), callService: async () => {}, ...x });
const cardOf = (m, hass, config = {}) => { const c = new m.BodyScaleCard(); c._config = config; c._hass = hass; c._render = () => {}; return c; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (v) => { process.stdout.write(JSON.stringify(v === undefined ? null : v)); process.exit(0); };
(async () => { %s })().catch((e) => { process.stderr.write(e.stack); process.exit(1); });
"""


def run(script: str):
    node = shutil.which("node")
    if node is None:
        pytest.skip("node not installed")
    r = subprocess.run([node, "-e", HARNESS.replace("%s", script), str(CARD)], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_directory_entity_is_kept_while_unavailable():
    got = run("""
      const m = load(), ok = directory([person("a", "Ann")]), c = cardOf(m, hassOf(ok));
      const gone = { entity_id: ok.entity_id, state: "unavailable", attributes: {} };
      const res = [!!c._discover()];
      c._hass = hassOf(gone); res.push(!!c._discover());
      c._dirGone = Date.now() - 10 * 60000; res.push(!!c._discover());   // gone for good
      c._hass = hassOf(ok); res.push(!!c._discover());                   // back: at once
      c._hass = { ...hassOf(ok), states: {} }; res.push(!!c._discover());
      out(res);""")
    assert got == [True, True, False, True, False]


def test_choice_made_elsewhere_has_a_start():
    got = run("""
      const m = load(), people = [person("a", "Ann"), person("b", "Bea")];
      const at = (end, x = {}) => { const d = directory(people, { next: { selected: "b", valid_until: iso(end), timeout_minutes: 5 } }); return { ...d, ...x }; };
      const fresh = cardOf(m, hassOf(at(now + 4 * 60000))), res = [];
      res.push(Math.round((fresh._discover().next.chosenAt - now) / 1000));      // page loaded a minute after the choice
      const open = cardOf(m, hassOf(directory(people))); open._discover();
      open._hass = hassOf(at(now + 20 * 60000)); res.push(Math.round((open._discover().next.chosenAt - now) / 1000));   // seen live, longer than usual
      open._hass = hassOf(at(now + 20 * 60000, { last_updated: iso(now + 9000) })); res.push(Math.round((open._discover().next.chosenAt - now) / 1000));
      open._hass = hassOf(directory(people)); res.push(open._discover().next.chosenAt);
      out(res);""")
    assert got == [-60, 0, 0, 0]


def test_open_measurement_shows_its_impedance():
    got = run("""
      const m = load(), d = directory([person("a", "Ann")], { pending: [{ measurement_id: "m", at: iso(now), weight: 60, impedance: 500 }] });
      const c = cardOf(m, hassOf(d)); c._data = c._discover();
      out([c._renderPending(c._data, c._t).includes(c._t.impedance), JSON.stringify(m.BodyScaleCard.prototype._renderNext.toString()).includes("resistance_1")]);""")
    assert got == [True, False]


def test_private_people_are_no_targets():
    got = run("""
      const m = load(), people = [person("a", "Ann"), person("b", "Bea", { private: true, owner: "u9" }), person("c", "Cleo", { private: true, owner: "u1" })];
      const c = cardOf(m, hassOf(directory(people, { pending: [{ measurement_id: "m", at: iso(now), weight: 60, impedance: null }] }))); c._data = c._discover();
      const html = c._renderPending(c._data, c._t);
      c._openDialog = (d) => { c.dialog = d; }; c._onAction({ action: "move", user: "a", mid: "x" });
      out([[...html.matchAll(/data-user="(\\w+)"/g)].map((x) => x[1]), c.dialog.targets.map((p) => p.id),
        c._errorText({ message: "x", translation_key: "private_person" }), c._errorText({ message: "not_allowed: x" }), c._errorText({ message: "Validation error: no" }), c._errorText(new Error("boom"))]);""")
    assert got[:2] == [["a", "c"], ["c"]]
    assert "private" in got[2] and got[3] == got[2] and got[4:] == ["no", "boom"]


def test_people_with_the_same_name():
    got = run("""
      const m = load(), c = cardOf(m, hassOf(directory([person("a", "Ann"), person("a2", "Ann"), person("b", "Bea")], { next: { selected: "a2", valid_until: iso(now + 60000), timeout_minutes: 5 } })));
      const d = c._discover();
      out([Object.fromEntries(d.people.map((p) => [p.id, p.name])), d.next.state, d.next.people, m.initials(["Ann", "Ann (2)", "Al", "Bea"])]);""")
    assert got == [{"a": "Ann", "a2": "Ann (2)", "b": "Bea"}, "a2", ["a", "a2", "b"], ["An", "An2", "Al", "B"]]


def test_first_chart_view_has_something_to_show():
    got = run("""
      const m = load(), c = cardOf(m, hassOf(directory([])));
      const p = (id, born, row) => ({ id, born, sex: "male", heights: [], rows: [{ timestamp: iso(now), weight: 20, ...row }] });
      const kid = p("k", iso(now - 5 * 365 * DAY)), fatKid = p("f", kid.born, { fat_free_mass: 15 }), adult = p("a", "1980-01-01", { body_mass_index: 22 });
      const res = [kid, fatKid, adult].map((x) => c._viewOf(x));
      c._chartView = "composition"; c._chartViewFor = "f"; res.push(c._viewOf(kid), c._viewOf(fatKid));
      c._chartViewFor = "k"; res.push(c._viewOf(kid));
      out(res);""")
    assert got == ["percentile", "composition", "bmi", "percentile", "composition", "composition"]


def test_change_uses_the_long_term_line():
    got = run("""
      const m = load(), c = cardOf(m, hassOf(directory([])));
      c._stats = { "a|weight|year|any|any": { points: [{ t: now - 40 * DAY, v: 70 }] } };
      out(c._weightChange({ id: "a", rows: [{ timestamp: iso(now), weight: 72 }] }, 30));""")
    assert got == 2


def test_height_line_keeps_its_slope_at_the_start():
    got = run("""
      const { clipLine } = load();
      out([clipLine([{ t: 0, v: 100 }, { t: 100, v: 110 }], 90), clipLine([{ t: 0, v: 100 }], 90), clipLine([{ t: 95, v: 100 }], 90)]);""")
    assert got == [[{"t": 90, "v": 109, "synthetic": True}, {"t": 100, "v": 110}], [{"t": 90, "v": 100, "synthetic": True}], [{"t": 95, "v": 100}]]


def test_failed_get_info_hides_nothing_and_is_asked_again():
    got = run("""
      const m = load(); let n = 0;
      const c = cardOf(m, hassOf(directory([person("a", "Ann")]), { callWS: async (x) => { if (x.service === "get_info" && n++ === 0) throw new Error("starting"); return { response: { history: { capabilities: "entries,series" } } }; } }));
      c._data = c._discover(); await wait(5);
      const res = [n, c._can("write")];
      c._discover(); res.push(n);
      c._hcapsRetry = 0; c._discover(); await wait(5); res.push(n, c._can("write"));
      out(res);""")
    assert got == [1, True, 1, 2, False]


def test_another_version_of_the_history_interface_is_not_used():
    got = run("""
      const m = load(), answer = (v) => ({ callWS: async () => ({ response: { history: { history_interface: v, capabilities: "entries,series,write" } } }) });
      const res = [];
      for (const v of [1, 2]) { const c = cardOf(m, hassOf(directory([person("a", "Ann")]), answer(v))); c._data = c._discover(); await wait(5); res.push(c._can("write")); }
      out(res);""")
    assert got == [True, False]


def test_user_settings_survive_a_failed_load_and_a_reset():
    got = run("""
      const store = { body_scale_card: { reference: "kh", baby_max_months: 30 }, renpho_scale_card: { reference: "who", compare_references: true } };
      let fail = true;
      const hass = { callWS: async (x) => { if (fail) throw new Error("offline"); if (x.type.endsWith("set_user_data")) { store[x.key] = x.value; return {}; } return { value: store[x.key] ?? null }; } };
      const m = load(), res = [];
      m.loadGlobalOptions(hass); await wait(5); res.push(m.globalOptions.loaded);
      res.push(await m.saveGlobalOptions(hass, { baby_max_months: 12 }).then(() => "saved", () => "refused"), m.globalOptions.values);
      fail = false;
      await m.saveGlobalOptions(hass, { baby_max_months: 12 }); res.push({ ...store.body_scale_card });
      await m.saveGlobalOptions(hass, { baby_max_months: undefined, reference: undefined }); res.push({ ...store.body_scale_card });
      const later = load(); later.loadGlobalOptions(hass); await wait(5); res.push(later.globalOptions.values);
      delete store.body_scale_card;
      const first = load(); first.loadGlobalOptions(hass); await wait(5); res.push(first.globalOptions.values);
      out(res);""")
    assert got == [False, "refused", {}, {"reference": "kh", "baby_max_months": 12}, {}, {}, {"reference": "who", "compare_references": True}]


def test_two_copies_of_the_card():
    script = """
      const [first, second, use] = %s;
      const a = load(first); if (use) new (customElements.get("body-scale-card"))().constructor.used = true;
      const b = load(second), there = customElements.get("body-scale-card");
      out([there.version, there.prototype._render === b.BodyScaleCard.prototype._render, log.filter((x) => /copies|twice/.test(x))]);"""
    ver, new, log = run(script.replace("%s", '["1.0.0", "1.0.1"]'))
    assert ver == "1.0.1" and new and len(log) == 1 and log[0].startswith("warn") and "1.0.0" in log[0] and "1.0.1" in log[0]
    ver, new, log = run(script.replace("%s", '["1.0.10", "1.0.9"]'))
    assert ver == "1.0.10" and not new and "In use is 1.0.10" in log[0]
    ver, new, log = run(script.replace("%s", '["1.0.0", "1.0.1", true]'))
    assert ver == "1.0.0" and not new and "In use is 1.0.0" in log[0]
    ver, new, log = run(script.replace("%s", '["1.0.0", "1.0.0"]'))
    assert ver == "1.0.0" and len(log) == 1 and log[0].startswith("info")


def test_version_is_the_same_everywhere():
    version = re.search(r'const VERSION = "([^"]+)"', (ROOT / "src" / "00-banner.js").read_text()).group(1)
    assert f"version `{version}`" in (ROOT / "README.md").read_text()
    assert re.search(r"^## (\S+)", (ROOT / "CHANGELOG.md").read_text(), re.M).group(1) == version


def test_no_markdown_in_the_texts():
    for f in (ROOT / "translations").glob("*.json"):
        assert "`" not in f.read_text(encoding="utf-8"), f.name


def test_person_with_the_id_of_a_mode_gets_open_readings():
    """Ids "guest" and "auto" exist from before they were reserved."""
    got = run("""
      const m = load(), at = iso(now - 60000);
      const dir = directory([person("guest", "Visitor"), person("auto", "Otto")], {
        pending: [{ measurement_id: "m1", at, weight: 70, impedance: 500 }],
        pending_candidates: [{ measurement_id: "m1", person_id: "guest", suggested: true }] });
      const c = cardOf(m, hassOf(dir)), data = (c._data = c._discover());
      const html = c._renderNext(data, m.uiText("en"));
      out([...html.matchAll(/<button class="key ([^"]*)"[^>]*data-action="([^"]+)"[^>]*>/g)]
        .map((x) => [x[1].includes("person"), x[2], (x[0].match(/data-user="([^"]+)"/) || [])[1] || null]));
    """)
    assert [x for x in got if x[0]] == [[True, "assign", "auto"], [True, "assign", "guest"]]
    assert [x[1] for x in got if not x[0]] == ["discard", "next", "next"]


def test_control_keeps_its_id_over_a_redraw():
    """With the keyboard the focus goes back to the same button after a redraw."""
    got = run("""
      const c = cardOf(load(), hassOf(directory([person("a", "Ann")])));
      const el = (dataset) => ({ dataset });
      const id = (d) => c._controlId(el(d));
      out([id({ action: "filter", kind: "clothed" }) === id({ kind: "clothed", action: "filter" }),
        id({ action: "filter", kind: "clothed" }) === id({ action: "filter", kind: "impedance" }),
        id({ action: "period", period: "year" }) === id({ action: "period", period: "month" })]);
    """)
    assert got == [True, False, False]


def test_browsing_reaches_stored_and_older_readings():
    """The arrows go through the entries, then through the days of the old curve."""
    got = run("""
      const m = load(), hour = 3600000, day0 = new Date(now).setHours(0, 0, 0, 0);
      // The old sensor: 70 kg, 71 kg from day -20 at 8:00, 72 kg from day -10 at 8:00.
      const old = (t) => (t < day0 - 20 * DAY + 8 * hour ? 70 : t < day0 - 10 * DAY + 8 * hour ? 71 : 72);
      const callWS = async ({ service, service_data: d }) => {
        if (service !== "get_series" || !["weight", "fat_free_mass"].includes(d.metric)) return { response: {} };
        const step = d.bucket === "hour" ? hour : d.bucket === "day" ? DAY : 30 * DAY, points = [];
        for (let t = day0 - 30 * DAY; t < Math.min(Date.parse(d.to), day0 - 5 * DAY); t += step) {
          if (t < Date.parse(d.from)) continue;
          let sum = 0, n = 0;
          for (let u = t; u < t + step; u += hour) { sum += old(u); n++; }
          points.push({ at: iso(t), value: (sum / n) * (d.metric === "weight" ? 1 : 0.7) });
        }
        return { response: { points } };
      };
      const c = cardOf(m, hassOf(directory([person("a", "Ann")]), { callWS }));
      const row = (days, weight) => ({ measurement_id: "m" + days, timestamp: iso(day0 - days * DAY), weight, body_mass_index: 25, fat_free_mass: 50 });
      c._entries = { a: { revision: 1, loading: false, rows: [row(1, 60), row(3, 61)] } };
      c._data = c._discover(); c._selected = "a";
      const p = () => c._person("a"), seen = [];
      await c._loadOldDays(p());
      const go = async (dir) => { await c._browse(p(), { dir }); const s = c._shown(p()); seen.push([s.at ? Math.round((day0 - new Date(s.at).setHours(0, 0, 0, 0)) / DAY) : null, s.rows[0].weight]); };
      for (const dir of [-1, -1, -1, -1, -1, 1, 1, 1, 1]) await go(dir);
      await c._browse(p(), { near: day0 - 19 * DAY });
      seen.push(c._shown(p()).rows[0].weight, c._period);
      c._browseEnd(); seen.push(c._shown(p()) === p(), c._period);
      out(seen);
    """)
    assert got == [
        [3, 61], [10, 72], [20, 71], [30, 70], [30, 70],
        [20, 71], [10, 72], [3, 61], [None, 60],
        71, "month", True, "month",
    ]
