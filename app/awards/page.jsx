'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
function Card({ a }) {
  const s = a.standing, approved = a.approved.met;
  const status = s.met ? (approved ? 'Earned' : 'Met, pending approval') : `${s.total} of ${s.target}`;
  return (<section className="sheet">
    <h2>{a.name}</h2>{a.note && <p>{a.note}</p>}
    <p className="text-xl font-bold">{status}</p>
    <progress className="w-full accent-[#6b2a2a]" aria-label={`${a.name} progress`} value={Math.min(s.total, s.target)} max={s.target} />
    {s.needs && <p>Still needs: {s.needs}.</p>}
    {s.total !== a.approved.total && <p>{a.approved.total} approved so far.</p>}
    {a.bow && <p>Bow: {a.bow.met ? 'met' : `${a.bow.total} of ${a.bow.target}`}</p>}
    <details><summary>Checklist</summary>{s.items.map((i, k) =>
      <div key={k} className="line"><span>{i.label}</span><span>{i.cap > 1 ? i.n || '' : i.n ? '✓' : ''}</span></div>)}</details>
  </section>);
}
export default function Awards() {
  const [rows, setRows] = useState([]), [people, setPeople] = useState([]), [who, setWho] = useState('');
  const [cat, setCat] = useState('Continental'), [msg, setMsg] = useState('Loading…');
  const latest = useRef(0);
  async function load(id) {
    const call = ++latest.current;
    setRows([]); setMsg('Loading…');
    const { data, error } = await supabase.rpc('award_standing', { p_member: id || null });
    if (call !== latest.current) return;
    setRows(data || []); setMsg(error ? error.message : '');
  }
  useEffect(() => { load(''); supabase.from('profiles').select('id, full_name').order('full_name').then(r => setPeople(r.data || [])); }, []);
  return (<div><h1>World Hunting Awards</h1>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Award type" value={cat} onChange={e => setCat(e.target.value)}>{['Continental', 'Milestone', 'Game birds'].map(c => <option key={c}>{c}</option>)}</select>
      {people.length > 1 && <select aria-label="Member" value={who} onChange={e => { setWho(e.target.value); load(e.target.value); }}>
        <option value="">My standing</option>{people.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>}
    </div>
    <p role="status">{msg}</p>
    {rows.filter(a => a.category === cat).map(a => <Card key={a.id} a={a} />)}
  </div>);
}
