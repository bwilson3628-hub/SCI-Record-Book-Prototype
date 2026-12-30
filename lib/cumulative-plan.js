// Animals to take for a cumulative award. It chooses which Inner Circles, milestones and Continental
// awards to finish, then which animals finish them. This finds a short list, not a proven minimum.
import { after, prepare, shortfall, canPlan } from './planner';
import { cumulative } from './cumulative';

// listings: program_listing results for every Inner Circle, milestone and Continental award
export function setup(listings, excluded = new Set()) {
  const awards = listings.map(data => {
    const rules = data.rules || {}, tiered = !!data.count.by_level;
    const kind = rules.kind === 'all' ? 'all' : canPlan(rules) && data.lines.length ? 'lines' : 'fixed';
    return { name: data.name, category: data.category, data, tiered, kind,
      base: kind === 'lines' ? prepare({ data, level: 1, bow: false }) : null,
      held: tiered ? data.count.level_no || 0 : data.count.met ? 1 : 0, top: tiered ? 5 : 1 };
  });
  const species = new Map(), has = new Set(), heldKeys = new Set();
  for (const a of awards) if (a.base) for (const l of a.base.lines) {
    for (const k of l.keys) heldKeys.add(k);
    for (const s of l.species) if (!excluded.has(s.id)) {
      species.set(s.id, s);
      if (!has.has(s.id)) has.add(s.id);
    }
  }
  const on = new Map([...species.keys()].map(id => [id, awards.filter(a => a.base?.on.has(id))]));
  return { awards, species, on, heldKeys, byName: new Map(awards.map(a => [a.name, a])) };
}

const atLevel = (a, state, level) => a.tiered ? { ...state, level, target: a.data.count.by_level[level - 1].target } : state;
// animals still needed for one award at one level, not counting the milestone a Diamond may depend on
const short = (w, a, state, level, picks = []) => {
  if (a.kind === 'all') {
    const fresh = new Set(picks.map(p => p.key).filter(k => !w.heldKeys.has(k)));
    return a.data.count.by_level[level - 1].target - a.data.count.by_level[0].total - fresh.size;
  }
  return shortfall(atLevel(a, state, level), picks);
};
const neededFor = (w, a, level) => level === 5 && a.data.needed ? w.byName.get(a.data.needed.name) : null;

// level reached by each award once the picks are taken (milestones and continentals: 0 or 1)
function levelOf(w, a, picks) {
  if (a.kind === 'fixed') return a.held;
  const mine = a.kind === 'all' ? picks : picks.filter(p => a.base.on.has(p.id));
  if (!mine.length) return a.held;
  for (let l = a.top; l > a.held; l--) {
    const need = neededFor(w, a, l);
    if (short(w, a, a.base, l, mine) <= 0 && (!need || levelOf(w, need, picks) > 0)) return l;
  }
  return a.held;
}

// The cumulative award's own rules decide what is met. `levels` is a map of award name to level.
export function evaluate(w, levels) {
  const rows = c => w.awards.filter(a => a.category === c).map(a => ({ name: a.name,
    s: a.tiered ? { level_no: levels.get(a.name) } : { met: levels.get(a.name) > 0 } }));
  return cumulative(rows('Inner Circle'), rows('Milestone'), rows('Continental'), 's');
}
// how far a cumulative award, and the awards it depends on, are from being met
function deficit(result, goal) {
  const by = new Map(result.awards.map(a => [a.name, a])), seen = new Set();
  let total = 0;
  (function walk(name) {
    if (seen.has(name)) return;
    seen.add(name);
    for (const r of by.get(name).reqs) by.has(r.label) ? walk(r.label) : total += r.need - r.have;
  })(goal);
  return total;
}

// a new state for one award with this animal taken
function commit(state, s) {
  const lines = after(state, [s]).slice();
  if (!state.tiered) for (const i of state.on.get(s.id)) lines[i] = { ...lines[i], keys: new Set([...state.lines[i].keys, s.key]) };
  return { ...state, lines };
}

// one attempt: keep finishing whichever award helps most per animal
function attempt(w, goal, rand, power, held) {
  const picks = [], used = new Set(), states = new Map(), levels = new Map(w.awards.map(a => [a.name, a.held]));
  const dead = new Set();
  const state = a => states.get(a.name) || a.base;
  const cost = (a, l) => {
    const need = neededFor(w, a, l);
    return Math.max(0, short(w, a, state(a), l, a.kind === 'all' ? picks : [])) + (need && !levels.get(need.name) ? Math.max(0, short(w, need, state(need), 1)) : 0);
  };
  const next = a => Math.min(levels.get(a.name) + 1, a.top);
  // how useful this animal is to the other awards
  const overlap = (s, self) => {
    let v = 0;
    for (const a of w.on.get(s.id)) {
      if (a === self || levels.get(a.name) >= a.top) continue;
      const before = short(w, a, state(a), next(a));
      if (before > 0 && short(w, a, state(a), next(a), [s]) < before) v += 1 / (before + 1);
    }
    return v;
  };
  const refresh = () => {
    for (const a of w.awards) if (a.kind !== 'fixed') {
      let l = levels.get(a.name);
      while (l < a.top && cost(a, l + 1) <= 0) l++;
      levels.set(a.name, l);
    }
  };
  function take(s) {
    picks.push(s); used.add(s.key);
    for (const a of w.on.get(s.id)) states.set(a.name, commit(state(a), s));
  }
  function fill(a, level) {
    const need = neededFor(w, a, level);
    if (need && !levels.get(need.name) && !fill(need, 1)) return false;
    while (short(w, a, state(a), level, a.kind === 'all' ? picks : []) > 0) {
      const list = a.kind === 'all' ? [...w.species.values()] : [...new Map(state(a).lines.flatMap(l => l.species).filter(s => w.species.has(s.id)).map(s => [s.id, s])).values()];
      const before = short(w, a, state(a), level, a.kind === 'all' ? picks : []);
      let best = null, value = -1;
      for (const s of list) {
        if (used.has(s.key)) continue;
        const gain = a.kind === 'all' ? (w.heldKeys.has(s.key) ? 0 : 1) : before - short(w, a, state(a), level, [s]);
        if (gain <= 0) continue;
        const v = 10 * gain + overlap(s, a) + rand() * 0.3 - (s.listing.includes('Introduced') ? 0.05 : 0);
        if (v > value) { best = s; value = v; }
      }
      if (!best) return false;
      take(best);
    }
    return true;
  }
  for (const s of held) take(s);
  for (;;) {
    refresh();
    const now = evaluate(w, levels);
    if (now.awards.find(a => a.name === goal).met) return picks;
    const d = deficit(now, goal);
    let best = null, value = 0;
    const consider = steps => {
      const trial = new Map(levels);
      let c = 0;
      for (const [a, l] of steps) { trial.set(a.name, l); c += cost(a, l); }
      const gain = d - deficit(evaluate(w, trial), goal);
      const v = gain > 0 ? gain ** power / Math.max(c, 0.5) * (0.8 + rand() * 0.4) : 0;
      if (v > value) { best = steps; value = v; }
    };
    const open = w.awards.filter(a => a.kind !== 'fixed');
    for (const a of open) for (let l = levels.get(a.name) + 1; l <= a.top; l++) if (!dead.has(a.name + l)) consider([[a, l]]);
    // Continental awards count in pairs
    const conts = open.filter(a => a.category === 'Continental' && !levels.get(a.name) && !dead.has(a.name + 1)).sort((x, y) => cost(x, 1) - cost(y, 1));
    if (conts.length > 1) consider([[conts[0], 1], [conts[1], 1]]);
    if (!best) return null;
    for (const [a, l] of best) if (!fill(a, l)) dead.add(a.name + l);
  }
}

// drop animals the award can do without
function prune(w, goal, picks, held) {
  let levels = new Map(w.awards.map(a => [a.name, levelOf(w, a, picks)]));
  for (let i = picks.length - 1; i >= 0; i--) {
    if (held.includes(picks[i])) continue;
    const rest = picks.filter((_, j) => j !== i), trial = new Map(levels);
    const touched = new Set(w.on.get(picks[i].id));
    for (const a of w.awards) if (a.kind === 'all' || (a.data.needed && touched.has(w.byName.get(a.data.needed.name)))) touched.add(a);
    for (const a of touched) trial.set(a.name, levelOf(w, a, rest));
    if (evaluate(w, trial).awards.find(a => a.name === goal).met) { picks = rest; levels = trial; }
  }
  return { picks, levels };
}

const LEVELS = ['', 'Copper', 'Bronze', 'Silver', 'Gold', 'Diamond'];
export function planCumulative(listings, goal, excluded = new Set(), kept = [], budget = 4000) {
  const w = setup(listings, excluded);
  const held = new Map(w.awards.map(a => [a.name, a.held]));
  if (evaluate(w, held).awards.find(a => a.name === goal).met) return { possible: true, items: [], awards: [] };
  const chosen = kept.map(k => w.species.get(k.id)).filter(Boolean); // selected by the member
  let seed = 1;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let best = null;
  const start = Date.now();
  for (let n = 0; n < 200; n++) {
    let picks = attempt(w, goal, rand, [1, 1.5, 2, 0.7][n % 4], chosen);
    if (picks) {
      const done = prune(w, goal, picks, chosen);
      if (!best || done.picks.length < best.picks.length) best = done;
    } else if (n >= 3 && !best) break;
    if (Date.now() - start > budget) break;
  }
  if (!best) return { possible: false };
  const changed = w.awards.filter(a => best.levels.get(a.name) > a.held)
    .map(a => ({ name: a.name, category: a.category, level: a.tiered ? LEVELS[best.levels.get(a.name)] : '' }));
  const items = best.picks.map((pick, i) => {
    const rest = best.picks.filter((_, j) => j !== i);
    const counts = changed.filter(c => { const a = w.byName.get(c.name); return levelOf(w, a, rest) < best.levels.get(a.name); }).map(c => c.name);
    // other animals that would do the same job; too slow to work out for very long lists
    let choices = [pick];
    if (best.picks.length <= 30) {
      const keys = new Set(rest.map(p => p.key));
      choices = [...w.species.values()].filter(s => {
        if (keys.has(s.key)) return false;
        const swapped = [...rest, s];
        if (!w.on.get(pick.id).every(a => !counts.includes(a.name) || w.on.get(s.id).includes(a))) return false;
        return evaluate(w, new Map(w.awards.map(a => [a.name, levelOf(w, a, swapped)]))).awards.find(a => a.name === goal).met;
      }).sort((a, b) => a.name.localeCompare(b.name));
    }
    return { pick, counts, choices };
  });
  return { possible: true, items, awards: changed };
}
