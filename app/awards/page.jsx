'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
export default function Awards() {
  const [rows, setRows] = useState([]), [msg, setMsg] = useState('Loading…');
  useEffect(() => { supabase.rpc('award_progress').then(({ data, error }) => {
    setRows(data || []); setMsg(error ? 'Sign in to see award progress.' : data.length ? '' : 'Sign in to see award progress.');
  }); }, []);
  return (<div><h1>World Hunting Awards</h1><p>{msg}</p>
    {rows.map(r => <section key={r.member_id + r.award} className="sheet">
      <h2>{r.award}</h2><p>{r.member}. {r.description}.</p>
      <p className="text-xl font-bold">{r.tier || 'No tier yet'}</p>
      <progress className="w-full accent-[#6b2a2a]" aria-label={`${r.award} progress`} value={r.taken} max={r.next_at || r.taken} />
      <p>{r.next_tier ? `${r.taken} of ${r.next_at} toward ${r.next_tier}` : `${r.taken} taken. Highest tier reached.`}</p>
    </section>)}
  </div>);
}
