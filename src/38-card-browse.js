/*
 * Module card-browse: looking through the earlier readings
 *
 * The row under the graph steps from reading to reading, a tap on the graph picks one.
 * Tiles, composition, ratings and summary then show that reading; the scale's display and
 * the tables stay with the present. Stored entries are used as they are; what is older is
 * read from the long-term curves, where a reading is a step in the weight.
 */

mixin(BodyScaleCard, {
  // The reading picked, or null for the present. A new reading or another person ends it.
  _picked(person) {
    const p = this._pick;
    return p && p.id === person.id && p.newest === (person.rows[0]?.measurement_id || null) ? p : null;
  },
  _endStalePick(people) {
    const pick = this._pick;
    if (!pick || people.some((p) => p.id === this._selected && this._picked(p))) return;
    this._period = pick.period;
    this._pick = null;
  },
  // The person as of the reading picked: everything that asks for the newest reading
  // finds the picked one first and only older ones behind it.
  _shown(person) {
    const pick = this._picked(person);
    if (!pick) return person;
    const at = Date.parse(pick.row.timestamp);
    const k = person.rows.findIndex((r) => r.measurement_id && r.measurement_id === pick.row.measurement_id);
    if (k >= 0) return { ...person, at, rows: person.rows.slice(k) };
    const before = this._stops(person).filter((s) => s.t < pick.t).pop();
    const known = before && this._dayRows?.[`${person.id}|${before.t}`];
    return { ...person, at, rows: known ? [pick.row, known] : [pick.row] };
  },

  // Places to stop, oldest first: { t, row } for a stored entry (after the filters),
  // { t } for a day of the old curve on which the weight changed.
  _stops(person) {
    const filter = this._effFilter(person);
    const free = filter.clothed === "any" && filter.impedance === "any";
    const rows = this._rowsFiltered(person)
      .map((row) => ({ t: Date.parse(row.timestamp), row }))
      .filter((s) => !Number.isNaN(s.t))
      .reverse();
    return [...(free ? this._oldDays?.[person.id]?.days || [] : []).map((t) => ({ t })), ...rows];
  },
  // Where the present stands among them.
  _stopNow(person, stops) {
    const t = Date.parse(this._latest(person)?.timestamp);
    if (person.rows.length || Number.isNaN(t)) return t;
    return stops.filter((s) => s.t <= t).pop()?.t ?? t;
  },

  // The weight of every day before the stored entries, once per person and revision.
  async _loadOldDays(person) {
    const stamp = String(this._data.revision);
    this._oldDays = this._oldDays || {};
    const known = this._oldDays[person.id];
    if (known?.stamp === stamp || !this._can("series") || this._entries?.[person.id]?.loading) return;
    this._oldDays[person.id] = { days: known?.days || [], points: known?.points || [], stamp };
    const day = 86400000, now = Date.now();
    const oldest = Date.parse(person.rows[person.rows.length - 1]?.timestamp);
    const end = Number.isNaN(oldest) ? now : new Date(oldest).setHours(0, 0, 0, 0);
    let points = [];
    try {
      const months = await this._curve(person, "weight", "month", now - PERIODS.all.days * day, end);
      // In parts: an answer holds at most 2000 points.
      for (let from = months[0]?.t - day; from < end; from += 1500 * day) {
        points = points.concat(await this._curve(person, "weight", "day", from, Math.min(from + 1500 * day, end)));
      }
    } catch (err) {
      return;
    }
    if (this._oldDays[person.id].stamp !== stamp) return;
    const days = points.filter((p, i) => p.t < end && (!i || Math.abs(p.v - points[i - 1].v) > 0.006)).map((p) => p.t);
    this._oldDays[person.id] = { days: days.filter((t) => this._dayRows?.[`${person.id}|${t}`] !== null), points, stamp };
    this._render();
  },
  async _curve(person, metric, bucket, from, to) {
    if (!(to > from)) return [];
    const res = await this._service("get_series", {
      person_id: person.id, metric, bucket, from: new Date(from).toISOString(), to: new Date(to).toISOString(),
      ...(this._hass.config?.time_zone ? { tz: this._hass.config.time_zone } : {}),
    });
    return (res.points || []).map((p) => ({ t: Date.parse(p.at), v: Number(p.value) })).filter((p) => !Number.isNaN(p.t) && !Number.isNaN(p.v));
  },
  // The last reading of such a day with all its values. Null if there was none: the mean
  // of the day after a reading differs as well. Remembered, and asked for only once.
  _dayRow(person, t) {
    const key = `${person.id}|${t}`;
    this._dayRows = this._dayRows || {};
    this._dayAsks = this._dayAsks || {};
    if (this._dayRows[key] !== undefined) return Promise.resolve(this._dayRows[key]);
    if (!this._dayAsks[key]) {
      this._dayAsks[key] = this._readDay(person, t)
        .then((row) => {
          this._dayRows[key] = row;
          const old = this._oldDays?.[person.id];
          if (!row && old) old.days = old.days.filter((x) => x !== t);
          return row;
        })
        .finally(() => { delete this._dayAsks[key]; });
    }
    return this._dayAsks[key];
  },
  async _readDay(person, t) {
    const hour = 3600000, end = new Date(t).setHours(24, 0, 0, 0);
    // More than the loaded entries may be stored.
    if (person.rows.length >= 100 && this._can("entries")) {
      const res = await this._service("get_entries", { person_id: person.id, from: new Date(t).toISOString(), to: new Date(end).toISOString(), limit: 1 });
      if (res.entries?.[0]) return entryRow(res.entries[0]);
    }
    const metrics = SERIES_METRICS.filter((m) => this._hasMetric(person, m));
    // An hour more: the mean of the hour of a late reading still holds the value before.
    const curves = await Promise.all(metrics.map((m) => this._curve(person, m, "hour", t - 2 * hour, end + hour)));
    const weight = curves[metrics.indexOf("weight")];
    const steps = weight.map((p, i) => (i ? Math.abs(p.v - weight[i - 1].v) > 0.006 : p.t >= t));
    // A step in the first hour completes one that began before midnight.
    let k = -1;
    weight.forEach((p, i) => { if (steps[i] && p.t >= t && p.t < end && !(p.t < t + hour && steps[i - 1])) k = i; });
    if (k < 0) return null;
    if (steps[k - 1] && weight[k - 1].t >= t) k--;
    const row = { timestamp: new Date(weight[k].t).toISOString(), day: true };
    metrics.forEach((m, i) => { const last = curves[i][curves[i].length - 1]; if (last) row[m] = last.v; });
    if (!filled(row.body_mass_index)) {
      const cm = this._heightAt(person, t, null);
      if (cm > 0) row.body_mass_index = row.weight / (cm / 100) ** 2;
    }
    return row;
  },
  // The next stop in a direction that is a reading; null = none, so the present.
  async _findStop(person, from, dir) {
    for (;;) {
      const stops = this._stops(person);
      const stop = dir < 0 ? stops.filter((s) => s.t < from).pop() : stops.find((s) => s.t > from);
      if (!stop) return null;
      const row = stop.row || (await this._dayRow(person, stop.t));
      if (row) return { t: stop.t, row };
      from = stop.t;
    }
  },

  // One step to the reading before (-1) or after (1), or to the one nearest to a time.
  async _browse(person, { dir, near }) {
    const ask = (this._browseAsk = (this._browseAsk || 0) + 1);
    const stops = this._stops(person), now = this._stopNow(person, stops);
    const at = this._picked(person)?.t ?? now;
    let found = null;
    try {
      if (near != null) {
        const s = stops.reduce((a, b) => (!a || Math.abs(b.t - near) < Math.abs(a.t - near) ? b : a), null);
        found = s && ((await this._findStop(person, s.t + 1, -1)) || (await this._findStop(person, s.t, 1)));
      } else {
        found = await this._findStop(person, at, dir);
      }
    } catch (err) {
      return;
    }
    // The graph has to reach back that far: its lines first, so it does not go empty between.
    const shows = this._period || "month", age = found ? (Date.now() - found.t) / 86400000 : 0;
    const reach = age <= PERIODS[shows].days ? shows : age > PERIODS.year.days ? "all" : "year";
    if (reach !== shows) {
      const view = this._viewOf(person), spec = CHART_VIEWS[view === "composition" && this._compPctOn() ? "fat" : view];
      await Promise.all(spec.load.map((m) => this._loadStatsFor(person, m, reach)));
    }
    // Tapped again meanwhile, or somebody else is shown.
    if (ask !== this._browseAsk || person.id !== this._selected) return;
    if (!found && dir < 0) return this._render();
    if (!found || found.t >= this._stopNow(person, this._stops(person))) return this._browseEnd();
    const period = this._picked(person)?.period ?? shows;
    this._pick = { id: person.id, t: found.t, row: found.row, newest: person.rows[0]?.measurement_id || null, period };
    if (reach !== shows) this._period = reach;
    this._render();
    // The one after it in the same direction, so the next tap answers at once.
    const before = this._findStop(person, found.t, -1).catch(() => null);
    if (!found.row.measurement_id) before.then(() => this._pick?.t === found.t && this._render());
  },
  _browseEnd() {
    this._browseAsk = (this._browseAsk || 0) + 1;
    if (this._pick?.period) this._period = this._pick.period;
    this._pick = null;
    this._render();
  },

  // Always the same places: the arrows, the date between them, "today" at the edge.
  _renderBrowse(person, t) {
    this._loadOldDays(person);
    const pick = this._picked(person), row = pick?.row || this._latest(person);
    if (!row) return "";
    const stops = this._stops(person), at = pick?.t ?? this._stopNow(person, stops);
    const arrow = (dir, icon, label, on) => `<button class="icon" data-action="browse" data-d="${dir}" title="${esc(label)}" aria-label="${esc(label)}" ${on ? "" : "disabled"}><ha-icon icon="${icon}"></ha-icon></button>`;
    const date = new Date(row.timestamp).toLocaleDateString(this._lang, { weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit" });
    return `<div class="browse ${pick ? "on" : ""}"><span></span><div class="browse-mid">${arrow(-1, "mdi:chevron-left", t.readingBefore, stops.some((s) => s.t < at))}<span class="browse-date" aria-live="polite">${esc(date)}</span>${arrow(1, "mdi:chevron-right", t.readingAfter, !!pick)}</div>
      <button class="chip small-chip" data-action="browse" data-d="0" ${pick ? "" : "disabled"}>${esc(t.today)}</button></div>`;
  },
  // The line at the picked reading; it stands on a point of the curve where one is near.
  // `x` maps a time to the drawing, `points` are the times drawn.
  _marker(person, times, x, top, bottom) {
    const pick = this._picked(person);
    if (!pick || !times.length) return "";
    const at = Date.parse(pick.row.timestamp);
    const near = times.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a));
    const step = PERIODS[this._period || "month"].period === "week" ? 7 : 1;
    const t = Math.min(Math.abs(near - at) <= step * 86400000 ? near : at, times[times.length - 1]);
    // Older than the period shown.
    if (t < times[0]) return "";
    const cx = x(t).toFixed(1);
    return `<g class="pick"><line x1="${cx}" x2="${cx}" y1="${top}" y2="${bottom}"/><path d="M${cx},${bottom}l-5,7h10z"/></g>`;
  },
  // A tap on the graph: the time under the finger.
  _tapChart(ev) {
    const svg = ev.currentTarget, person = this._person(this._selected);
    const box = svg.getBoundingClientRect(), d = svg.dataset;
    if (!person || !box.width) return;
    const px = ((ev.clientX - box.left) / box.width) * svg.viewBox.baseVal.width;
    const share = Math.min(1, Math.max(0, (px - d.l) / (d.r - d.l)));
    this._browse(person, { near: Number(d.from) + share * (d.to - d.from) });
  },
});
