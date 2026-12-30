// Shortest list of animals that meets several award goals at once.
// The counting below mirrors ic_count() and flat_count() in the database.
const sum = a => a.reduce((t, x) => t + x, 0);
export const canPlan = rules => !rules?.kind; // awards counting methods, continents or any species are not planned

// A goal is { data: program_listing result, level: 1-5, bow }. Returns its lines with what is already held.
export function prepare({ data, level, bow }) {
  const tiered = !!data.count.by_level;
  const lines = data.lines.map((l, i) => ({ ...l, n: data.count.items[i].n, clean: !!data.count.items[i].clean, keys: new Set(l.entries.map(e => e.key)) }));
  const flat = tiered ? null : data.count;
  const on = new Map(); // species id to the lines it counts on
  lines.forEach((l, i) => l.species.forEach(s => on.has(s.id) ? on.get(s.id).push(i) : on.set(s.id, [i])));
  return { on, name: data.name, rules: data.rules || {}, tiered, level, bow, lines, needed: data.needed, target: tiered ? data.count.by_level[level - 1].target : flat.target };
}

// The goal's lines as they would stand once the species in `picks` have been taken.
export function after(goal, picks) {
  const { tiered } = goal;
  const hits = new Map(); // line number to the picked species that count on it
  for (const p of picks) for (const i of goal.on.get(p.id) || []) hits.has(i) ? hits.get(i).push(p) : hits.set(i, [p]);
  const lines = hits.size ? goal.lines.slice() : goal.lines;
  for (const [i, added] of hits) {
    const l = goal.lines[i];
    if (!tiered) {
      const keys = new Set([...l.keys, ...added.map(p => p.key)]);
      lines[i] = { ...l, n: Math.max(l.n, Math.min(keys.size, l.cap)) };
      continue;
    }
    const clean = added.some(p => (l.tags.includes('intro_ok') && p.listing === 'Africa Introduced') || !p.listing.includes('Introduced'));
    lines[i] = { ...l, n: 1, clean: l.clean || clean };
  }
  return lines;
}
const taggedIn = lines => t => sum(lines.filter(l => l.tags.includes(t)).map(l => l.n));

// Goals with a quota per category: what is still short, and which substitutes cover which category.
function quotas({ rules, level, bow }, tagged) {
  let shorts = {}; const covered = [];
  for (const c of rules.cons) {
    const want = c[bow ? 'b' : 'q'][level - 1];
    if (want && tagged(c.t) < want) shorts[c.t] = { n: want - tagged(c.t), small: c.small };
  }
  // the database walks these in jsonb key order: shorter names first, then alphabetical
  const order = Object.keys(shorts).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  for (const s of rules.subs || [{ t: 'sub_small', small: true }, { t: 'sub_any' }]) {
    let pool = tagged(s.t);
    for (const t of order) {
      if ((s.for && !s.for.includes(t)) || ('small' in s && !shorts[t].small)) continue;
      const used = Math.min(pool, shorts[t].n);
      pool -= used; shorts[t].n -= used;
      if (used) covered.push({ cat: t, sub: s.t, n: used });
    }
  }
  return { shorts, covered };
}

// How many more are needed for this goal once the species in `picks` have been taken.
export function shortfall(goal, picks) {
  const { rules, level, bow, tiered } = goal;
  const lines = after(goal, picks), tagged = taggedIn(lines);
  if (tiered && rules.cons) return sum(Object.values(quotas(goal, tagged).shorts).map(x => x.n));
  if (tiered) {
    const total = rules.intro_max != null
      ? lines.filter(l => l.clean).length + Math.min(lines.filter(l => l.n > 0 && !l.clean).length, rules.intro_max)
      : sum(lines.map(l => l.n));
    let short = Math.max(0, goal.target - total);
    if (rules.groups) {
      const have = new Set(lines.filter(l => l.n > 0).flatMap(l => l.tags)).size;
      short = Math.max(short, (bow ? rules.bow_groups : rules.groups)[level - 1] - have);
    }
    return short;
  }
  let total = sum(lines.map(l => l.n));
  for (const [t, most] of Object.entries(rules.max || {})) total -= Math.max(0, tagged(t) - most);
  const required = sum(Object.entries(rules.requires || {}).map(([t, n]) => Math.max(0, n - tagged(t))));
  const target = rules.alt && tagged(rules.alt.tag) > 0 ? rules.alt.target : goal.target;
  return Math.max(required, target - total);
}

// For a goal with category quotas: each category still open, and what fills it. Null for other goals.
export function spots(goal, picks) {
  const { rules, level, bow, tiered, lines } = goal;
  if (!tiered || !rules.cons) return null;
  const all = after(goal, picks), { covered } = quotas(goal, taggedIn(all));
  const has = (p, t) => (goal.on.get(p.id) || []).some(i => lines[i].tags.includes(t));
  const taken = new Set(), spare = new Map();
  // what can stand in under a substitute tag: animals already held, then picked ones
  const standby = t => {
    if (!spare.has(t)) spare.set(t, [...lines.filter(l => l.n > 0 && l.tags.includes(t)).map(l => ({ held: l.label })), ...picks.filter(p => has(p, t)).map(p => ({ pick: p }))]);
    return spare.get(t);
  };
  return rules.cons.flatMap(c => {
    const open = (c[bow ? 'b' : 'q'][level - 1] || 0) - taggedIn(lines)(c.t);
    if (open <= 0) return [];
    const by = picks.filter(p => !taken.has(p) && has(p, c.t)).slice(0, open).map(p => { taken.add(p); return { pick: p }; });
    for (const x of covered.filter(x => x.cat === c.t))
      for (let n = 0; n < x.n && by.length < open; n++) { const next = standby(x.sub).shift(); if (next) by.push({ ...next, substitute: true }); }
    return [{ label: c.l, open, by }];
  });
}

const unmet = (goals, picks) => goals.map(g => shortfall(g, picks));
const met = (goals, picks) => unmet(goals, picks).every(x => x <= 0);

// kept: species the member has selected; they stay in the list
export function plan(chosen, excluded = new Set(), kept = []) {
  // add the milestone that a Diamond level depends on, counted as part of the goal that needs it
  const goals = [...chosen], parent = chosen.map((_, i) => i);
  chosen.forEach((g, i) => { if (g.level === 5 && g.needed) { goals.push(prepare({ data: g.needed, level: 1, bow: false })); parent.push(i); } });
  const species = new Map();
  for (const g of goals) for (const l of g.lines) for (const s of l.species) if (!excluded.has(s.id)) species.set(s.id, s);
  // native species first, so they win ties
  const pool = [...species.values()].sort((a, b) => a.listing.includes('Introduced') - b.listing.includes('Introduced') || a.name.localeCompare(b.name));
  // each species is one animal; never list the same species twice under different continents
  const free = picks => pool.filter(s => !picks.some(p => p.key === s.key));
  const score = picks => { const u = unmet(goals, picks); return [sum(u), Math.max(...u)]; };
  const better = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const held = new Set(kept.map(k => species.get(k.id)).filter(s => s && goals.some(g => g.on.has(s.id))));
  function fill(picks) {
    while (!met(goals, picks)) {
      let best = null, at = score(picks);
      for (const s of standIns(picks)) { const x = score([...picks, s]); if (better(x, at)) { best = s; at = x; } }
      if (!best) return null;
      picks = [...picks, best];
    }
    return picks;
  }
  function prune(picks) {
    for (let i = picks.length - 1; i >= 0; i--) {
      const rest = picks.filter((_, j) => j !== i);
      if (!held.has(picks[i]) && met(goals, rest)) picks = rest;
    }
    return picks;
  }
  const kind = new Map(pool.map(s => [s.id, goals.flatMap((g, i) => (g.on.get(s.id) || []).map(j => `${i}.${j}${g.lines[j].keys.has(s.key) ? 'h' : ''}`)).join()
    + (s.listing.includes('Introduced') ? s.listing : '')]));
  const standIns = picks => { const seen = new Set(); return free(picks).filter(s => !seen.has(kind.get(s.id)) && seen.add(kind.get(s.id))); };
  let picks = fill([...held]);
  if (!picks) return { possible: false };
  picks = prune(picks);
  // try to replace any two picks with one
  for (let again = true; again;) {
    again = false;
    search: for (let i = 0; i < picks.length; i++) for (let j = i + 1; j < picks.length; j++) {
      if (held.has(picks[i]) || held.has(picks[j])) continue;
      const rest = picks.filter((_, k) => k !== i && k !== j);
      if (Math.max(...unmet(goals, rest)) > 3) continue; // one animal cannot make up that much
      const one = standIns(rest).find(s => met(goals, [...rest, s]));
      if (one) { picks = prune([...rest, one]); again = true; break search; }
    }
  }
  // the animals each goal actually uses; a spare one in a category is left out of that goal
  const used = goals.map(g => {
    let mine = picks;
    for (let i = mine.length - 1; i >= 0; i--) { const rest = mine.filter((_, j) => j !== i); if (shortfall(g, rest) <= 0) mine = rest; }
    return mine;
  });
  const items = picks.map((p, i) => {
    const rest = picks.filter((_, j) => j !== i);
    const counts = [...new Set(used.flatMap((u, g) => u.includes(p) ? [parent[g]] : []))];
    const choices = free(rest).filter(s => met(goals, [...rest, s]));
    return { pick: p, counts, choices };
  });
  return { possible: true, items, filled: chosen.map((g, i) => spots(g, used[i])) };
}
