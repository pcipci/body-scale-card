/*
 * Module helpers: small shared functions
 *
 * Digits per metric, average bone mass, initials, person symbol, HTML escaping, and the
 * conversion of flat interface-H rows to the card's own row names.
 */

const metricDigits = (metric) => (["bmi_percentile", "height", "height_percentile"].includes(metric) ? 0 : metric === "weight" ? 2 : 1);
// Average bone mass by sex and weight (Tanita reference values for adults).
function averageBone(sex, weight) {
  if (sex === "female") return weight < 50 ? 1.95 : weight <= 75 ? 2.4 : 2.95;
  return weight < 65 ? 2.66 : weight <= 95 ? 3.29 : 3.69;
}

// Two people with the same name: "Anna" and "Anna (2)", as the integration's own lists do.
function uniqueNames(names) {
  const used = new Set();
  return names.map((name) => {
    let label = name;
    for (let n = 2; used.has(label); n++) label = `${name} (${n})`;
    used.add(label);
    return label;
  });
}

// Shortest distinct start of each name: one letter, more where names share it.
// People with the same name share the start and keep their number: A, A2.
function initials(names) {
  const split = names.map((name) => {
    const twin = name.match(/^(.+) \((\d+)\)$/);
    return twin && names.includes(twin[1]) ? { base: twin[1], no: twin[2] } : { base: name, no: "" };
  });
  return split.map(({ base, no }) => {
    const others = split.filter((o) => o.base !== base).map((o) => o.base.toLowerCase());
    let k = 1;
    while (k < base.length && others.some((o) => o.startsWith(base.slice(0, k).toLowerCase()))) k += 1;
    return base.slice(0, k) + no;
  });
}

// Person symbol from the profile: child under 18, otherwise by sex.
const personIcon = (profile) =>
  profile.minor ? "mdi:human-child" : profile.sex === "female" ? "mdi:human-female" : profile.sex === "male" ? "mdi:human-male" : "mdi:account";

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);

// Whether a field of a reading has a value.
function filled(v) {
  return v != null && v !== "" && !Number.isNaN(Number(v));
}

// One entry of interface H (a flat row): the card's own names are `measurement_id`
// for `entry_id` and `timestamp` for `at`.
function entryRow(row) {
  return { ...row, measurement_id: row.entry_id, timestamp: row.at };
}

// The other body-fat methods of the newest entry (`entry_variants`, flat rows)
// as the nested table the comparison shows: methods[standard|alternative][normal|athlete].
function variantMethods(variants) {
  const out = {};
  for (const v of variants || []) {
    const values = {};
    for (const [k, x] of Object.entries(v)) if (typeof x === "number") values[k] = x;
    ((out[v.method] = out[v.method] || {})[v.athlete ? "athlete" : "normal"]) = values;
  }
  return Object.keys(out).length ? out : null;
}
