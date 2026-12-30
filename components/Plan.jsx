'use client';
import { useEffect, useMemo, useState } from 'react';
import { plan, prepare } from '../lib/planner';
import { useChoices, Choices, CrossedOff, full } from './Choices';
const LEVELS = ['Copper', 'Bronze', 'Silver', 'Gold', 'Diamond'];

export default function Plan({ goals }) {
  const hold = useChoices(), { kept, excluded } = hold;
  const ready = useMemo(() => goals.map(prepare), [goals]);
  const [result, setResult] = useState(null);
  // large Diamond goals can take several seconds, so let "Working" appear first
  useEffect(() => {
    setResult(null);
    const wait = setTimeout(() => setResult(plan(ready, new Set(excluded.keys()), [...kept.values()])), 50);
    return () => clearTimeout(wait);
  }, [ready, excluded, kept]);
  const names = ready.map(g => g.tiered ? `${g.name}, ${LEVELS[g.level - 1]}` : g.name);
  const country = s => [...new Set(ready.flatMap(g => g.lines).filter(l => l.countries && l.species.some(x => x.id === s.id)).flatMap(l => l.countries))];
  const number = p => result.items.findIndex(i => i.pick.id === p.id) + 1;
  if (!result) return <p role="status">Working out the shortest list…</p>;
  return (<>
    <section className="sheet"><h2>Shortest list for both goals</h2>
      <p>{names.join(' and ')}{ready[0].bow && ' (bow)'}</p>
      {result.possible ? <p className="text-xl font-bold">{result.items.length ? `${result.items.length} more animal${result.items.length > 1 ? 's' : ''}` : 'Both goals are already met'}</p>
        : <p className="text-xl font-bold">These goals cannot be met with the species left. {excluded.size > 0 && 'Restore some of the crossed-off species.'}</p>}
      <p className="text-sm">Assumes each new animal is free range. Entries still pending approval are counted.</p>
    </section>
    {result.filled?.map((spots, g) => spots?.length > 0 && (
      <section key={g} className="sheet"><h3 className="font-bold">How {names[g]} is met</h3>
        <ul>{spots.map(s => <li key={s.label} className="border-b border-dotted border-[#5c6650] py-1">
          <strong>{s.label}{s.open > 1 && ` (${s.open})`}:</strong> {s.by.map(x => x.held ? `your ${x.held} (substitute)`
            : `${number(x.pick)}. ${x.pick.name}${x.substitute ? ' (substitute)' : ''}`).join(', ')}</li>)}</ul>
      </section>))}
    {result.items?.map(({ pick, counts, choices }, i) => (
      <section key={pick.id} className="sheet">
        <h3 className="font-bold">{i + 1}. {full(pick)}</h3>
        <p className="text-sm">Counts toward {counts.length > 1 ? 'both goals' : names[counts[0]]}{country(pick).length > 0 && `. Must be taken in: ${country(pick).join(', ')}`}</p>
        <Choices pick={pick} choices={choices} hold={hold} />
      </section>))}
    <CrossedOff hold={hold} />
  </>);
}
