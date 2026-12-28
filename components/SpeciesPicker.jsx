'use client';
import { useState } from 'react';
const label = s => `${s.common_name}, ${s.listing} (${s.sci_id})`;
// Type any part of a name; the list narrows to the species containing that text.
export default function SpeciesPicker({ species, value, onChange }) {
  const [text, setText] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const chosen = species.find(s => String(s.id) === String(value));
  const want = text.trim().toLowerCase();
  const matches = open ? species.filter(s => label(s).toLowerCase().includes(want)) : [];
  const pick = s => { setText(label(s)); setOpen(false); onChange(String(s.id)); };
  function key(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); setOpen(true);
      const next = Math.max(0, Math.min(matches.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
      setAt(next); document.getElementById(`sp-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && open) { e.preventDefault(); if (matches[at]) pick(matches[at]); }
    else if (e.key === 'Escape') setOpen(false);
  }
  return (<div className="relative">
    <input required role="combobox" aria-expanded={open} aria-controls="species-list" aria-activedescendant={open && matches[at] ? `sp-${at}` : undefined}
      aria-label="Species" autoComplete="off" className="w-full" placeholder="Type to find a species" value={text}
      onChange={e => { setText(e.target.value); setOpen(true); setAt(0); if (value) onChange(''); }}
      onFocus={() => { if (!chosen) setOpen(true); }} onClick={() => { if (!chosen) setOpen(true); }} onBlur={() => setOpen(false)} onKeyDown={key} />
    {open && <ul id="species-list" role="listbox" className="absolute z-10 w-full max-h-64 overflow-y-auto bg-[#f3f2e6] border-2 border-[#5c6650]">
      {matches.map((s, i) => <li key={s.id} id={`sp-${i}`} role="option" aria-selected={i === at}
        className={`px-2 py-2 cursor-pointer ${i === at ? 'bg-[#dcdccb]' : ''}`}
        onMouseDown={e => e.preventDefault()} onClick={() => pick(s)}>{label(s)}</li>)}
      {!matches.length && <li className="px-2 py-2">No species contain “{text}”.</li>}
    </ul>}
  </div>);
}
