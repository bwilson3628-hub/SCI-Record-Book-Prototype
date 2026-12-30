// Cumulative awards: 2023 Field Journal with 2024 Addendum.
// Multiple Methods and Alternative Methods 24 count (confirmed by the user, though the 2023 entry form says otherwise).
// Game bird awards never count: they are not passed in.
export const EXCLUDED = [];
const LEVEL = ['', 'Copper', 'Bronze', 'Silver', 'Gold', 'Diamond'];

// inner, milestones, continentals are rows from award_standing(); key is 'standing' (includes pending) or 'approved'.
export function cumulative(inner, milestones, continentals, key) {
  const circles = inner.filter(a => !EXCLUDED.includes(a.name)).map(a => ({ name: a.name, level: a[key].level_no || 0 }));
  const met = milestones.filter(a => !EXCLUDED.includes(a.name) && a[key].met).map(a => a.name);
  const subs = Math.min(2, Math.floor(continentals.filter(a => a[key].met).length / 2));
  const miles = met.length + subs;
  const atLeast = (l, list = circles) => list.filter(c => c.level >= l).length;
  const level = name => circles.find(c => c.name === name)?.level || 0;
  const req = (label, have, need) => ({ label, have: Math.min(have, need), need });
  const milesReq = n => req('Milestone awards', miles, n);
  // Each circle fills one slot only; a higher level may fill a lower slot.
  const slots = (...wanted) => {
    let used = 0;
    return wanted.map(([n, l]) => {
      const have = Math.max(0, Math.min(n, atLeast(l) - used)); used += have;
      return req(`${LEVEL[l]} Inner Circles${l < 5 ? ' or higher' : ''}`, have, n);
    });
  };
  const out = [];
  const add = (name, reqs, ...prior) => {
    const all = [...prior.map(p => req(p, out.find(a => a.name === p).met ? 1 : 0, 1)), ...reqs];
    out.push({ name, reqs: all, met: all.every(r => r.have >= r.need) });
  };
  add('First Pinnacle of Achievement', [req('Inner Circle and milestone awards, any level', atLeast(1) + miles, 6)]);
  add('Second Pinnacle of Achievement', [...slots([4, 3]), milesReq(2)], 'First Pinnacle of Achievement');
  add('Third Pinnacle of Achievement', [...slots([4, 4]), milesReq(3)], 'Second Pinnacle of Achievement');
  add('Fourth Pinnacle of Achievement', [...slots([1, 5], [5, 4]), milesReq(3)], 'Third Pinnacle of Achievement');
  add('Zenith Award', [...slots([2, 5], [6, 4], [2, 3]), milesReq(6)], 'Fourth Pinnacle of Achievement');

  const africa = level('Animals of Africa') >= 3, america = level('Animals of North America') >= 4;
  const named = [africa ? 'Animals of Africa' : america ? 'Animals of North America' : '', 'Hunting Achievement Award'];
  const others = circles.filter(c => c.level >= 1 && !(c.name === named[0] || (c.name === named[1] && c.level >= 3)));
  add('Crowning Achievement', [
    req('Animals of Africa at Silver, or Animals of North America at Gold', africa || america ? 1 : 0, 1),
    req('Hunting Achievement Award at Silver', level('Hunting Achievement Award') >= 3 ? 1 : 0, 1),
    req('Other Inner Circles, Copper or higher', others.length, 13), milesReq(9)], 'Fourth Pinnacle of Achievement', 'Zenith Award');

  add('Hunter Legacy Award', [...slots([7, 5], [5, 4], [3, 3]),
    req('Hunting Achievement Award at Diamond', level('Hunting Achievement Award') >= 5 ? 1 : 0, 1),
    req('Animals of Africa or Animals of North America at Gold', level('Animals of Africa') >= 4 || level('Animals of North America') >= 4 ? 1 : 0, 1),
    milesReq(10),
    req('North American 29, African 29 or European 25', ['North American 29', 'African 29', 'European 25'].some(n => met.includes(n)) ? 1 : 0, 1)], 'Crowning Achievement');

  const prior = ['Fourth Pinnacle of Achievement', 'Zenith Award', 'Crowning Achievement'];
  add('World Hunting Award', [req('Diamond Inner Circles', atLeast(5), 17), milesReq(9),
    req('African 29', met.includes('African 29') ? 1 : 0, 1), req('North American 29', met.includes('North American 29') ? 1 : 0, 1)], ...prior);
  add('World Conservation and Hunting Award', [req('Diamond Inner Circles', atLeast(5), 25), milesReq(14)], ...prior);
  return { awards: out, miles, subs, circles: atLeast(1) };
}
