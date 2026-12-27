'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
export default function MeasurerPicker({ value, onChange }) {
  const [found, setFound] = useState([]), [note, setNote] = useState('');
  useEffect(() => {
    let current = true;
    setFound([]); setNote('');
    if (value.trim()) supabase.rpc('find_measurer', { q: value }).then(({ data, error }) => {
      if (!current) return;
      setFound(data || []);
      setNote(error ? 'Lookup failed. Sign in and try again.' : data.length ? '' : 'No measurer found.');
    });
    return () => { current = false; };
  }, [value]);
  const exact = found.find(m => m.number.toLowerCase() === value.trim().toLowerCase());
  return (<div>
    <input className="w-full" aria-label="Measurer name or number" placeholder="Measurer name or number" value={value} onChange={e => onChange(e.target.value)} />
    {exact ? <p>{exact.name}, {exact.level} Measurer {exact.number}</p>
      : found.map(m => <button type="button" key={m.number} className="block w-full text-left mt-1" onClick={() => onChange(m.number)}>{m.name}, {m.level} {m.number}</button>)}
    <p role="status">{note}</p>
  </div>);
}
