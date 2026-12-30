'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { planCumulative, setup, evaluate } from '../lib/cumulative-plan';
const full = s => `${s.name}${s.listing && ` (${s.listing})`}`;

export default function CumulativePlan({ goal, awards, who }) {
  const [listings, setListings] = useState(null), [msg, setMsg] = useState('Reading your records…');
  const [excluded, setExcluded] = useState(new Map()), [result, setResult] = useState(null);
  const ids = awards.map(a => a.id).join();
  useEffect(() => {
    let live = true;
    setListings(null); setResult(null); setMsg('Reading your records…');
    if (!ids) return;
    (async () => {
      const all = [], list = ids.split(',');
      // a few at a time, so the database is not asked for everything at once
      for (let i = 0; i < list.length; i += 6) {
        const got = await Promise.all(list.slice(i, i + 6).map(id => supabase.rpc('program_listing', { p_award: Number(id), p_member: who || null, p_bow: false })));
        if (!live) return;
        const bad = got.find(r => r.error);
        if (bad) return setMsg(bad.error.message);
        all.push(...got.map(r => r.data));
      }
      setListings(all);
    })();
    return () => { live = false; };
  }, [ids, who]);
  useEffect(() => {
    if (!listings) return;
    setResult(null); setMsg('Working out a short list…');
    const wait = setTimeout(() => { setResult(planCumulative(listings, goal, new Set(excluded.keys()))); setMsg(''); }, 50);
    return () => clearTimeout(wait);
  }, [listings, goal, excluded]);
  if (!result) return <p role="status">{msg}</p>;
  const w = setup(listings);
  const now = evaluate(w, new Map(w.awards.map(a => [a.name, a.held]))).awards.find(a => a.name === goal);
  const skip = s => setExcluded(new Map(excluded).set(s.id, full(s)));
  const country = s => [...new Set(listings.flatMap(l => l.lines).filter(l => l.countries && l.species.some(x => x.id === s.id)).flatMap(l => l.countries))];
  return (<>
    <section className="sheet"><h2>{goal}</h2>
      {result.possible ? <p className="text-xl font-bold">{result.items.length ? `${result.items.length} more animal${result.items.length > 1 ? 's' : ''}` : 'Requirements already met'}</p>
        : <p className="text-xl font-bold">No way was found with the species left. {excluded.size > 0 && 'Restore some of the crossed-off species.'}</p>}
      {now.reqs.map(r => <div key={r.label} className="line"><span>{r.label}</span><span>{r.have >= r.need ? '✓ ' : ''}{r.have} of {r.need} now</span></div>)}
      <p className="text-sm">This is the shortest list found. For a large goal there may be a shorter one. Assumes each new animal is free range. Entries still pending approval are counted. Global Hunting Award, Multiple Methods and Alternative Methods 24 are counted as they stand today.</p>
    </section>
    {result.awards?.length > 0 && <section className="sheet"><h3 className="font-bold">Awards this list completes or raises</h3>
      <ul>{result.awards.map(a => <li key={a.name}>{a.name}{a.level ? `, ${a.level}` : ` (${a.category.toLowerCase()})`}</li>)}</ul></section>}
    {result.items?.map(({ pick, counts, choices }, i) => (
      <section key={pick.id} className="sheet">
        <h3 className="font-bold">{i + 1}. {full(pick)}</h3>
        <p className="text-sm">Counts toward {counts.join(', ') || 'the total species count'}{country(pick).length > 0 && `. Must be taken in: ${country(pick).join(', ')}`}</p>
        {choices.length > 1 ? <details><summary>Or any one of {choices.length - 1} others</summary>
          <ul>{choices.map(s => <li key={s.id} className="flex justify-between gap-2 border-b border-dotted border-[#5c6650] py-1">
            <span>{full(s)}</span><button className="print:hidden" onClick={() => skip(s)}>Cross off</button></li>)}</ul></details>
          : <button className="print:hidden" onClick={() => skip(pick)}>Cross off</button>}
      </section>))}
    {excluded.size > 0 && <section className="sheet print:hidden"><h3 className="font-bold">Crossed off</h3>
      <ul>{[...excluded].map(([id, name]) => <li key={id} className="flex justify-between gap-2 py-1"><span>{name}</span>
        <button onClick={() => { const m = new Map(excluded); m.delete(id); setExcluded(m); }}>Restore</button></li>)}</ul></section>}
  </>);
}
