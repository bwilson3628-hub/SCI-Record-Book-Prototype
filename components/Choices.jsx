'use client';
import { useState } from 'react';
export const full = s => `${s.name}${s.listing && ` (${s.listing})`}`;

// What the member has selected and crossed off while working on a plan.
export function useChoices() {
  const [state, setState] = useState({ kept: new Map(), excluded: new Map() });
  const { kept, excluded } = state;
  const change = fn => setState(old => { const k = new Map(old.kept), x = new Map(old.excluded); fn(k, x); return { kept: k, excluded: x }; });
  return {
    kept, excluded,
    // keep this species, and cross off the others offered with it
    select: (s, others) => change((k, x) => {
      k.set(s.id, s); x.delete(s.id);
      for (const o of others) if (o.id !== s.id && !k.has(o.id)) x.set(o.id, { name: full(o), by: s.id });
    }),
    // take the selection back, along with what it crossed off
    unselect: s => change((k, x) => { k.delete(s.id); for (const [id, v] of x) if (v.by === s.id) x.delete(id); }),
    skip: s => change((k, x) => { k.delete(s.id); x.set(s.id, { name: full(s) }); }),
    restore: id => change((k, x) => x.delete(id)),
  };
}

// The buttons under one animal in the list.
export function Choices({ pick, choices, hold }) {
  if (hold.kept.has(pick.id)) return (<p className="flex gap-2"><strong>✓ Selected</strong>
    <button className="print:hidden" onClick={() => hold.unselect(pick)}>Undo</button></p>);
  if (choices.length < 2) return <button className="print:hidden" onClick={() => hold.skip(pick)}>Cross off</button>;
  return (<details><summary>Or any one of {choices.length - 1} others</summary>
    <ul>{choices.map(s => <li key={s.id} className="flex items-center justify-between gap-2 border-b border-dotted border-[#5c6650] py-1">
      <span>{full(s)}</span>
      <span className="flex shrink-0 gap-2 print:hidden"><button onClick={() => hold.select(s, choices)}>Select</button>
        <button onClick={() => hold.skip(s)}>Cross off</button></span></li>)}</ul></details>);
}

export function CrossedOff({ hold }) {
  if (!hold.excluded.size) return null;
  return (<section className="sheet print:hidden"><h3 className="font-bold">Crossed off</h3>
    <ul>{[...hold.excluded].map(([id, v]) => <li key={id} className="flex justify-between gap-2 py-1"><span>{v.name}</span>
      <button onClick={() => hold.restore(id)}>Restore</button></li>)}</ul></section>);
}
