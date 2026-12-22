// Maps the detector's reason strings (scripts/match_report.py: reasons()) to the
// plain-language copy shown on the page and in the GIF. New detector reason
// types go here, in one place: add a row to RULES.
//
// Each row: kind, weight (the highest weight a kill has is the one shown),
// test: RegExp on the raw reason string, text: (seenSeconds, raw) => string.

export const RULES = [
  {
    kind: "wallbang", weight: 50,
    test: /^(Shot through a wall|No clear line to the enemy just before the kill)$/,
    text: seen => seen > 0 ? `Shot through a wall, ${seen.toFixed(2)} s after the enemy appeared.` : "Shot through a wall.",
  },
  {
    kind: "smoke", weight: 45,
    test: /^Shot through smoke$/,
    text: () => "Shot through smoke.",
  },
  {
    kind: "reaction", weight: 40,
    test: /^Enemy dead ([\d.]+) s after coming into view$/,
    text: (seen, raw) => `Dead ${raw.match(/^Enemy dead ([\d.]+) s/)[1]} s after coming into view. Already aiming at the head.`,
  },
  {
    kind: "mouse", weight: 35,
    test: /^Aim jumped [\d.]+ degrees onto the head/,
    text: () => "Mouse movement doesn't look like a person's.",
  },
  {
    kind: "prefire", weight: 25,
    test: /^Already aiming at the head before the enemy showed up$/,
    text: () => "Aiming at the head before they showed.",
  },
];

// One reason string -> rule, or null if this detector reason has no rule yet.
export function classify(raw) {
  for (const r of RULES) if (r.test.test(raw)) return r;
  return null;
}

// The reason to show for one kill: the highest-weight rule that the kill's
// reason list matches. seen: seconds the enemy was visible in the clip (or
// null when the kill has no clip).
export function whyOf(m, seen) {
  let best = null;
  for (const raw of (m && m.why) || []) {
    const r = classify(raw);
    if (!r) continue;
    if (!best || r.weight > best.weight) best = { kind: r.kind, weight: r.weight, text: r.text(seen, raw) };
  }
  return best;
}
