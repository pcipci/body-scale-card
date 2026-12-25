/*
 * Module card-data: reading the interfaces S and H
 *
 * Finds the scale's directory entity, calls the services of the two interfaces
 * (get_entries, get_series, set_entry, ...), caches entries and lines per person,
 * applies the clothes and impedance filters, orders the people.
 */

mixin(BodyScaleCard, {
  // ---------------------------------------------------------------- data

  // Interface S: the directory entity carries the scale record and the tables
  // (people, heights, pending, ...). Without one the card has nothing to show.
  _directoryState() {
    const hass = this._hass;
    const ok = (st) => st && st.attributes && st.attributes.scale?.scale_interface === 1 && Array.isArray(st.attributes.people);
    const named = this._config.directory || this._config.scale;
    const id = named && hass.states[named] ? named : this._dirId && hass.states[this._dirId] ? this._dirId : null;
    if (id && ok(hass.states[id])) return this._directoryFound(hass.states[id]);
    // Known, but without its data: unavailable while the integration reloads. The last
    // state stays for a while, and the entity is the scale's as long as it exists.
    if (id && this._dirLast?.entity_id === id) {
      this._dirGone = this._dirGone || Date.now();
      const left = this._dirGone + UNAVAILABLE_MS - Date.now();
      if (left > 0) {
        clearTimeout(this._dirTimer);
        this._dirTimer = setTimeout(() => this._render?.(), left + 50);
        return this._dirLast;
      }
    }
    if (Date.now() - (this._dirScan || 0) < 3000) return null;
    this._dirScan = Date.now();
    const st = Object.values(hass.states).find(ok);
    if (!st) return null;
    this._dirId = st.entity_id;
    return this._directoryFound(st);
  },
  _directoryFound(st) {
    clearTimeout(this._dirTimer);
    this._dirGone = this._dirScan = 0;
    return (this._dirLast = st);
  },
  _discover() {
    const dir = this._directoryState();
    if (!dir) return null;
    const hass = this._hass;
    const a = dir.attributes;
    const reg = hass.entities?.[dir.entity_id] || {};
    const domain = reg.platform || null;
    const scale = a.scale || {};
    const caps = new Set(String(scale.capabilities || "").split(",").map((c) => c.trim()).filter(Boolean));
    const heightsOf = (id) => (a.heights || []).filter((h) => h.person_id === id).map((h) => [h.at, h.cm]);
    this._src = { domain, deviceId: reg.device_id || null };
    const names = uniqueNames(a.people.map((u) => u.name || u.person_id));
    const people = a.people
      .map((u, i) => ({
        id: u.person_id,
        name: names[i],
        rows: this._entries?.[u.person_id]?.rows || [],
        private: !!u.private,
        loginUserId: u.owner || null,
        born: u.birthdate || null,
        sex: u.sex || null,
        heights: heightsOf(u.person_id),
        method: u.method || "standard",
        athlete: !!u.athlete,
      }))
      .map((p) => ({ ...p, visible: this._mayView(p), isBaby: this._isBaby(p.born) }))
      .sort((x, y) => this._comparePeople(x, y));
    // Open measurements with the people they may belong to (and who is suggested).
    const who = {}, hint = {};
    for (const c of a.pending_candidates || []) {
      (who[c.measurement_id] = who[c.measurement_id] || []).push(c.person_id);
      if (c.suggested) (hint[c.measurement_id] = hint[c.measurement_id] || []).push(c.person_id);
    }
    const pending = caps.has("pending")
      ? (a.pending || []).map((p) => ({ measurement_id: p.measurement_id, timestamp: p.at, weight: p.weight, impedance: p.impedance, candidates: who[p.measurement_id] || [], suggested: hint[p.measurement_id] || [] }))
      : [];
    const guest = caps.has("guest") && a.guest ? { timestamp: a.guest.at, weight: a.guest.weight, impedance: a.guest.impedance } : null;
    this._loadHistoryInfo();
    this._ensureEntries(scale.revision, people);
    return {
      domain,
      directory: dir.entity_id,
      capabilities: caps,
      scaleDeviceId: reg.device_id || null,
      revision: scale.revision,
      pending,
      guest,
      next: caps.has("next_user") ? this._nextFromState(a, dir) : null,
      people,
    };
  },
  // The choices of interface S as the card works with them, all by their choice_id
  // (a person's is the person_id; names may occur twice).
  _nextFromState(a, dir) {
    const nx = a.next, choices = a.next_choices;
    if (!nx || !Array.isArray(choices)) return null;
    const auto = choices.find((c) => c.kind === "auto"), guest = choices.find((c) => c.kind === "guest");
    if (!auto || !guest) return null;
    const people = choices.filter((c) => c.kind === "person");
    const selected = (choices.find((c) => c.choice_id === nx.selected) || auto).choice_id;
    return {
      state: selected,
      auto: auto.choice_id, guest: guest.choice_id, people: people.map((c) => c.choice_id),
      chosenAt: this._chosenAt(selected === auto.choice_id ? null : selected, nx, dir),
      attributes: { valid_until: nx.valid_until, auto_selected_at: nx.auto_selected_at, timeout_minutes: nx.timeout_minutes },
    };
  },
  // When the choice in force was made, on any device (ms, 0 = none). The interface only
  // says when it ends: a choice this page saw coming began with that update; one that
  // was already there (page just loaded) began its usual duration before the end.
  _chosenAt(selected, nx, dir) {
    const end = Date.parse(nx.valid_until || "");
    const key = selected && !Number.isNaN(end) ? `${selected}|${end}` : "";
    const seen = this._chosen;
    if (seen?.key === key) return seen.at;
    let at = 0;
    if (key) {
      const updated = Math.min(Date.parse(dir.last_updated) || Date.now(), end);
      const minutes = Number(this._config.choice_minutes) > 0 ? Number(this._config.choice_minutes) : Number(nx.timeout_minutes) || 5;
      at = seen ? updated : Math.min(end - minutes * 60000, updated);
    }
    this._chosen = { key, at };
    return at;
  },
  // Interface H: a call of the history with an answer. The same integration
  // serves it (the card has no other source yet).
  async _service(name, data) {
    const src = this._src || {};
    const res = await this._hass.callWS({
      type: "call_service",
      domain: src.domain,
      service: name,
      service_data: { ...(src.deviceId ? { device_id: src.deviceId } : {}), ...data },
      return_response: true,
    });
    return res?.response || {};
  },
  // What the history offers (once per card): entries, series, variants, write.
  _loadHistoryInfo() {
    if (this._hcaps !== undefined || this._hcapsLoading || Date.now() < (this._hcapsRetry || 0) || !this._src?.domain || !this._hass.services?.[this._src.domain]?.get_info) return;
    this._hcapsLoading = true;
    this._service("get_info")
      // Another version of the interface is not understood, so nothing of it is used.
      .then((res) => { this._hcaps = new Set(String((res.history?.history_interface ?? 1) === 1 && res.history?.capabilities || "").split(",").map((c) => c.trim()).filter(Boolean)); })
      // No answer: nothing is known about the parts, so none is hidden; asked again.
      .catch(() => { this._hcapsRetry = Date.now() + RETRY_MS; this._retryLater(); })
      .finally(() => { this._hcapsLoading = false; this._render(); });
  },
  // Draws once more after the pause, which asks again for what failed.
  _retryLater() {
    if (this._retryTimer || !this.isConnected) return;
    this._retryTimer = setTimeout(() => { this._retryTimer = null; this._render(); }, RETRY_MS + 50);
  },
  // The newest entries of every person, again whenever the scale's `revision`
  // changes (a new weighing, a deleted entry, a changed profile).
  _ensureEntries(revision, people) {
    const svc = this._hass.services?.[this._src.domain]?.get_entries;
    if (!svc) return;
    this._entries = this._entries || {};
    for (const p of people) {
      if (!p.visible) continue;
      const cached = this._entries[p.id];
      if (cached && (cached.revision === revision || cached.loading || Date.now() < (cached.retryAt || 0))) continue;
      this._entries[p.id] = { revision: cached?.revision ?? null, rows: cached?.rows || [], fails: cached?.fails || 0, loading: true };
      this._fetchEntries(p.id, revision);
    }
  },
  async _fetchEntries(id, revision) {
    const before = this._entries[id];
    let rows = before?.rows || [];
    try {
      const res = await this._service("get_entries", { person_id: id, limit: 100, variants: true });
      rows = (res.entries || []).map(entryRow);
      const methods = variantMethods(res.entry_variants);
      if (rows[0] && methods) rows[0].methods = methods;
    } catch (err) {
      // Kept as they were; asked again a few times (the integration may be starting),
      // then at the next change.
      const fails = (before?.fails || 0) + 1;
      if (fails <= 5) {
        this._entries[id] = { ...before, fails, retryAt: Date.now() + RETRY_MS, loading: false };
        this._retryLater();
        this._render();
        return;
      }
    }
    this._entries[id] = { revision, rows, loading: false };
    this._render();
  },
  // Whether an optional part of the interfaces is offered: declared by the
  // scale (capabilities) or the history (get_info), and the service exists.
  // The parts the card shows depend on it.
  _can(cap) {
    const caps = SCALE_CAPS.includes(cap) ? this._data?.capabilities : this._hcaps;
    if (caps && !caps.has(cap)) return false;
    const service = HISTORY_SERVICES[cap];
    return service ? this._hasService(service) : true;
  },
  _hasService(name) {
    const d = this._data?.domain;
    return !!(d && this._hass?.services?.[d]?.[name]);
  },
  _comparePeople(a, b) {
    // Oldest first (stable over the years: parents, then children); people
    // without a birth date last. `sort: name` sorts alphabetically.
    if (this._config?.sort !== "name" && a.born !== b.born) {
      if (!a.born) return 1;
      if (!b.born) return -1;
      return a.born < b.born ? -1 : 1;
    }
    return a.name.localeCompare(b.name, this._lang);
  },
  _ordered(ids, data) {
    const rank = new Map(data.people.map((p, i) => [p.id, i]));
    return ids.slice().sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));
  },
  // ---------------------------------------------------------- history

  // Whether a line of this metric can exist for the person: weight always, the
  // rest when some of their entries carry it (body values need impedance) or an
  // old curve does.
  _hasMetric(person, metric) {
    if (metric === "weight") return true;
    if (metric === "height") return this._heightHistory(person).length > 0;
    const key = metric === "fat_mass" ? "fat_free_mass" : metric;
    return person.rows.some((r) => r[key] != null && r[key] !== "") || !!this._oldCurves?.[person.id]?.metrics.has(key);
  },
  // Whether there is anything to draw: a stored entry, or a curve from before.
  _hasChart(person) {
    return person.rows.length > 0 || !!this._oldCurves?.[person.id]?.metrics.has("weight");
  },
  // The long-term statistics outlive the stored entries: after a new setup of
  // the scale they can hold years while the entries start from zero. So what the
  // entries do not carry is asked for once per revision, over all the time.
  async _ensureOldCurves(person) {
    const entries = this._entries?.[person.id];
    if (!entries || entries.loading || !this._can("series")) return;
    const stamp = String(this._data.revision);
    this._oldCurves = this._oldCurves || {};
    const cached = this._oldCurves[person.id];
    if (cached?.stamp === stamp) return;
    const known = cached?.metrics || new Set();
    this._oldCurves[person.id] = { metrics: known, stamp };
    const missing = OLD_CURVES.filter((m) => !person.rows.some((r) => r[m] != null && r[m] !== ""));
    if (!missing.length) return;
    const { days } = PERIODS.all;
    const lines = await Promise.all(missing.map((metric) => this._service("get_series", {
      person_id: person.id, metric, bucket: "month",
      from: new Date(Date.now() - days * 86400000).toISOString(), to: new Date().toISOString(),
    }).then((res) => res.points || [], () => null)));
    // No answer: what was known stays.
    const metrics = new Set(missing.filter((m, i) => (lines[i] ? lines[i].length : known.has(m))));
    this._oldCurves[person.id] = { metrics, stamp };
    // Nothing in the last 30 days: start with a period that shows the curve.
    const last = Math.max(0, ...lines.flat().filter(Boolean).map((p) => Date.parse(p.at) || 0));
    // `at` is the start of a month, so its values reach up to 31 days further.
    const age = (Date.now() - last) / 86400000 - 31;
    if (!person.rows.length && !this._period && last && age > PERIODS.month.days) this._period = age > PERIODS.year.days ? "all" : "year";
    this._render();
  },
  // The filters the user chose: with or without clothes, with or without
  // impedance (any = no filter).
  _filterNow() {
    const f = this._filter || {};
    return { clothed: f.clothed || "any", impedance: f.impedance || "any" };
  },
  // The chart view in use for a person: the one picked, else the first with something to
  // show. Without any body values (weighed without impedance) the composition is empty:
  // then weight + percentile or the BMI, unless it was picked for this very person.
  _viewOf(person) {
    const views = this._chartViews(person);
    const filled = this._hasMetric(person, "fat_free_mass") || this._hasMetric(person, "body_fat_percentage");
    const picked = this._chartView;
    if (views.includes(picked) && (picked !== "composition" || filled || this._chartViewFor === person.id)) return picked;
    if (filled) return views[0];
    return views.includes("percentile") ? "percentile" : this._hasMetric(person, "body_mass_index") ? "bmi" : views[0];
  },
  // What the filters can mean in the view shown: the height depends on neither;
  // weight and BMI do not depend on the impedance (only on the clothes); the body
  // composition depends on both. The chart and the table use the same.
  _filterScope(person) {
    const view = this._viewOf(person);
    if (view === "height") return { clothed: false, impedance: false };
    const spec = CHART_VIEWS[view === "composition" && this._compPctOn() ? "fat" : view];
    return { clothed: true, impedance: spec.load.some((m) => !IMPEDANCE_FREE.includes(m)) };
  },
  _effFilter(person) {
    const f = this._filterNow(), scope = this._filterScope(person);
    return { clothed: scope.clothed ? f.clothed : "any", impedance: scope.impedance ? f.impedance : "any" };
  },
  _filterKey(person) {
    const f = this._effFilter(person);
    return `${f.clothed}|${f.impedance}`;
  },
  // Entries that pass the filters (the table and the fallback line).
  _rowsFiltered(person) {
    const f = this._effFilter(person);
    return person.rows.filter((r) => (f.clothed === "any" || !!r.clothed === (f.clothed === "yes"))
      && (f.impedance === "any" || (r.impedance != null) === (f.impedance === "with")));
  },
  _series(person, metric) {
    // The line of interface H (window means from the long-term statistics, or
    // from the stored entries when a filter is on) once it is loaded; until
    // then the newest entries.
    const period = this._period || "month";
    const cached = this._stats?.[`${person.id}|${metric}|${period}|${this._filterKey(person)}`];
    if (cached && cached.points.length) return cached.points;
    const cutoff = Date.now() - PERIODS[period].days * 86400000;
    return this._rowsFiltered(person)
      .filter((r) => r[metric] != null && r[metric] !== "")
      .map((r) => ({ t: new Date(r.timestamp).getTime(), v: Number(r[metric]) }))
      .filter((p) => !Number.isNaN(p.t) && !Number.isNaN(p.v) && p.t >= cutoff)
      .sort((a, b) => a.t - b.t);
  },
  async _loadStats(person, metric) {
    const period = this._period || "month";
    if (!SERIES_METRICS.includes(metric) || !this._can("series") || !this._hasMetric(person, metric)) return;
    const key = `${person.id}|${metric}|${period}|${this._filterKey(person)}`;
    this._stats = this._stats || {};
    // Again when an entry came, went or changed (the revision of the scale).
    const stamp = String(this._data.revision);
    const cached = this._stats[key];
    if (cached && (cached.stamp === stamp || cached.loading)) return;
    this._stats[key] = { points: cached?.points || [], entriesFrom: cached?.entriesFrom || null, stamp, loading: true };
    try {
      const spec = PERIODS[period], f = this._effFilter(person);
      const res = await this._service("get_series", {
        person_id: person.id, metric, bucket: spec.period,
        from: new Date(Date.now() - spec.days * 86400000).toISOString(), to: new Date().toISOString(),
        ...(this._hass.config?.time_zone ? { tz: this._hass.config.time_zone } : {}),
        ...(f.clothed !== "any" ? { clothed: f.clothed } : {}), ...(f.impedance !== "any" ? { impedance: f.impedance } : {}),
      });
      const points = (res.points || []).map((p) => ({ t: Date.parse(p.at), v: Number(p.value) })).filter((p) => !Number.isNaN(p.t) && !Number.isNaN(p.v));
      this._stats[key] = { points, entriesFrom: res.series_info?.entries_from || null, stamp, loading: false };
      // When the body-fat method changed in the period: [{ t, from, to }].
      this._switches = this._switches || {};
      this._switches[`${person.id}|${period}`] = (res.method_changes || [])
        .map((c) => ({ t: Date.parse(c.at), from: c.from_method + (c.from_athlete ? "_athlete" : ""), to: c.to_method + (c.to_athlete ? "_athlete" : "") }))
        .filter((c) => !Number.isNaN(c.t));
    } catch (err) {
      this._stats[key] = { points: [], entriesFrom: null, stamp, loading: false };
    }
    this._render();
  },
  _methodSwitches(person) {
    return this._switches?.[`${person.id}|${this._period || "month"}`] || [];
  },
  _loadStatsFor(person, metric, period) {
    const saved = this._period;
    this._period = period;
    this._loadStats(person, metric);
    this._period = saved;
  },
  _person(id) {
    return this._data.people.find((p) => p.id === id);
  },
  async _call(service, data) {
    await this._hass.callService(this._data.domain, service, {
      ...(this._data.scaleDeviceId ? { device_id: this._data.scaleDeviceId } : {}),
      ...data,
    });
  },
});
