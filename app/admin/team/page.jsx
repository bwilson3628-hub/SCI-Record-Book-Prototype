'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'South Pacific'];
const blank = { number: '', official_on: '', master_on: '', continents: [] };
export default function Team() {
  const [people, setPeople] = useState([]), [id, setId] = useState(''), [f, setF] = useState(blank), [msg, setMsg] = useState('');
  useEffect(() => { supabase.from('profiles').select('id, full_name').order('full_name').then(r => setPeople(r.data || [])); }, []);
  async function pick(v) {
    setId(v); setF(blank); setMsg('');
    const [m, a] = await Promise.all(['measurers', 'approvers'].map(t => supabase.from(t).select('*').eq('member_id', v).maybeSingle()));
    setF({ number: m.data?.number || '', official_on: m.data?.official_on || '', master_on: m.data?.master_on || '', continents: a.data?.continents || [] });
  }
  async function save() {
    const results = [];
    if (f.number) results.push(await supabase.from('measurers').upsert({ member_id: id, number: f.number, official_on: f.official_on || null, master_on: f.master_on || null }));
    results.push(f.continents.length ? await supabase.from('approvers').upsert({ member_id: id, continents: f.continents })
      : await supabase.from('approvers').delete().eq('member_id', id));
    setMsg(results.find(r => r.error)?.error.message || 'Saved.');
  }
  const input = (k, label, type = 'text') => <label className="line">{label}<input type={type} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>;
  return (<div><h1>Measurers and approval team</h1>
    <select aria-label="Member" value={id} onChange={e => pick(e.target.value)}><option value="">Choose a member</option>{people.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>
    {id && <div className="sheet">{input('number', 'Measurer number')}{input('official_on', 'Official measurer since', 'date')}{input('master_on', 'Master measurer since', 'date')}
      <p>Approves entries for:</p>{CONTINENTS.map(c => <label key={c} className="block"><input type="checkbox" checked={f.continents.includes(c)}
        onChange={e => setF({ ...f, continents: e.target.checked ? [...f.continents, c] : f.continents.filter(x => x !== c) })} /> {c}</label>)}
      <button onClick={save}>Save</button></div>}
    <p role="status">{msg}</p></div>);
}
