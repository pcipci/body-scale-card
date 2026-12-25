/*
 * Module card-last-values: what is known of a person, and since when
 *
 * The long-term statistics outlive the stored entries: after a new setup of the scale
 * they can hold years while the entries start from zero. This module looks up what the
 * entries do not carry, and answers for the tiles, the summary and the overview which
 * value of a metric is the last one known.
 */

mixin(BodyScaleCard, {
  // Whether there is anything to draw: a stored entry, or a curve from before.
  _hasChart(person) {
    return person.rows.length > 0 || !!this._old(person)?.metrics.has("weight");
  },
  _old(person) {
    return this._oldCurves?.[person.id];
  },
  // The ends of the old curves; for an earlier reading (`at`, see card-browse) only what
  // was known then.
  _oldValues(person) {
    const values = this._old(person)?.values || {};
    return person.at ? Object.fromEntries(Object.entries(values).filter(([, x]) => x.at <= person.at)) : values;
  },
  // Still looking for the first time: nothing is said about "no measurements" yet.
  _looking(person) {
    const entries = this._entries?.[person.id];
    if (!entries) return this._hasService("get_entries");
    return (entries.loading && !entries.revision) || (!person.rows.length && this._can("series") && !this._old(person)?.ready);
  },

  // Asked for every person at once and once per revision, so changing the person
  // later finds everything in place. The former answer stays until the new one is there.
  _ensureOldCurves(people) {
    for (const person of people) {
      const entries = this._entries?.[person.id];
      if (!entries || entries.loading || !this._can("series")) continue;
      const stamp = String(this._data.revision);
      this._oldCurves = this._oldCurves || {};
      const old = (this._oldCurves[person.id] = this._oldCurves[person.id] || { metrics: new Set(), values: {}, ready: false });
      if (old.stamp === stamp) continue;
      old.stamp = stamp;
      this._lookUpOldCurves(person, stamp);
    }
  },
  async _lookUpOldCurves(person, stamp) {
    const missing = SERIES_METRICS.filter((m) => !person.rows.some((r) => filled(r[m])));
    const values = {};
    await Promise.all(missing.map(async (m) => {
      try {
        const last = await this._lastOfCurve(person, m);
        if (last) values[m] = last;
      } catch (err) {
        // No answer: what was known stays.
        const known = this._old(person)?.values[m];
        if (known) values[m] = known;
      }
    }));
    if (this._old(person)?.stamp !== stamp) return;
    // A date per kind of reading: the weight may be newer than the last body values.
    for (const kind of [WEIGHT_VALUES, SERIES_METRICS.filter((m) => !WEIGHT_VALUES.includes(m))]) {
      const at = Math.max(...kind.map((m) => values[m]?.at || 0));
      for (const m of kind) if (values[m]) values[m].at = at;
    }
    this._oldCurves[person.id] = { metrics: new Set(Object.keys(values)), values, stamp, ready: true };
    this._startWithCurve(person);
    this._render();
  },
  // The last value of a curve and the time it was measured. A sensor keeps its state,
  // so the curve goes on flat after a reading: the reading is where the flat end begins.
  async _lastOfCurve(person, metric) {
    const get = async (bucket, from, to) => {
      const res = await this._service("get_series", { person_id: person.id, metric, bucket, from: new Date(from).toISOString(), to: new Date(to).toISOString() });
      return (res.points || []).map((p) => ({ t: Date.parse(p.at), v: Number(p.value) })).filter((p) => !Number.isNaN(p.t) && !Number.isNaN(p.v));
    };
    const now = Date.now(), day = 86400000;
    let before = await get("day", now - PERIODS.year.days * day, now), span = day;
    if (!before.length) {
      before = await get("month", now - PERIODS.all.days * day, now);
      span = 31 * day;
    }
    const window = before.pop();
    if (!window) return null;
    // Hours, as the mean of the last day still contains the value before.
    const hours = await get("hour", window.t, Math.min(window.t + span + 2 * 3600000, now));
    const points = [...(span === day ? before : []), ...(hours.length ? hours : [window])];
    const v = points[points.length - 1].v;
    let i = points.length - 1;
    while (i > 0 && Math.abs(points[i - 1].v - v) < 0.011) i--;
    // The window before holds the change itself, unless there is a gap between them.
    if (i > 0 && points[i].t - points[i - 1].t <= 1.1 * day) i--;
    return { v, at: points[i].t };
  },
  // Nothing in the last 30 days: start with a period that shows the curve.
  _startWithCurve(person) {
    const at = this._old(person).values.weight?.at;
    if (person.rows.length || this._period || !at || person.id !== this._selected) return;
    const age = (Date.now() - at) / 86400000;
    if (age > PERIODS.month.days) this._period = age > PERIODS.year.days ? "all" : "year";
  },

  // The last known weight reading: the newest entry, else the end of the old curve
  // (`old`: only a day is known).
  _latest(person) {
    if (person.rows[0]) return person.rows[0];
    const { weight, body_mass_index: bmi } = this._oldValues(person);
    if (!weight) return null;
    const cm = this._heightAt(person, weight.at, null);
    return { weight: weight.v, body_mass_index: bmi?.v ?? (cm > 0 ? weight.v / (cm / 100) ** 2 : null), timestamp: new Date(weight.at).toISOString(), old: true };
  },
  // The last known reading with body values: the newest entry if it has them, else the
  // last one that does (at most values_max_age_days old, default 3), else the old curves.
  _latestBody(person) {
    const latest = person.rows[0];
    if (latest && filled(latest.fat_free_mass)) return latest;
    const maxAge = Number(this._config.values_max_age_days ?? 3) * 86400000;
    if (latest && !(maxAge > 0)) return null;
    const row = person.rows.find((r) => filled(r.fat_free_mass));
    if (row) return (person.at || Date.now()) - (Date.parse(row.timestamp) || 0) <= maxAge ? row : null;
    const values = this._oldValues(person);
    const ffm = values.fat_free_mass, fat = values.body_fat_percentage;
    if (!ffm || !fat || fat.v >= 100) return null;
    const out = { timestamp: new Date(ffm.at).toISOString(), old: true, weight: ffm.v / (1 - fat.v / 100) };
    for (const [m, x] of Object.entries(values)) if (!WEIGHT_VALUES.includes(m)) out[m] = x.v;
    return out;
  },
  // One value for its tile: { v, row }; `row` only if it is not from the newest entry.
  _known(person, metric) {
    const latest = person.rows[0];
    if (latest && filled(latest[metric])) return { v: Number(latest[metric]), row: null };
    if (metric === "impedance") return { v: null, row: null };
    const row = WEIGHT_VALUES.includes(metric) ? (latest ? null : this._latest(person)) : this._latestBody(person);
    return row && filled(row[metric]) ? { v: Number(row[metric]), row } : { v: null, row: null };
  },
  // The date of such a value: short beside it, in full in the tooltip and explanation.
  _dayShort(row) {
    const d = new Date(row.timestamp);
    const year = d.getFullYear() === new Date().getFullYear() ? {} : { year: "2-digit" };
    return d.toLocaleDateString(this._lang, { day: "2-digit", month: "2-digit", ...year });
  },
  _dayFull(row) {
    return row.old || row.day ? new Date(row.timestamp).toLocaleDateString(this._lang, { day: "2-digit", month: "2-digit", year: "2-digit" }) : this._when(row);
  },
});
