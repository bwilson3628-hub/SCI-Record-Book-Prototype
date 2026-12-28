'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { isScore, parse } from '../../lib/score';
import MeasurerPicker from '../../components/MeasurerPicker';
import ScoreSheet from '../../components/ScoreSheet';
export default function Me() {
  const [p, setP] = useState({ name: '', address: '', phone: '', email: '' }), [rows, setRows] = useState([]);
  const [open, setOpen] = useState(null), [values, setValues] = useState({}), [num, setNum] = useState(''), [msg, setMsg] = useState('');
  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setMsg('Sign in to see your records.');
    const [a, c, h] = await Promise.all([supabase.from('profiles').select('full_name').eq('id', user.id).single(),
      supabase.from('member_contacts').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('harvests').select('*, sci_species(*, measurement_methods(*))').eq('member_id', user.id).order('harvest_date', { ascending: false })]);
    setP({ name: a.data?.full_name || '', address: c.data?.address || '', phone: c.data?.phone || '', email: c.data?.email || user.email });
    setRows(h.data || []);
  }
  useEffect(() => { load(); }, []);
  const save = async () => { const { error } = await supabase.rpc('save_profile', { p_name: p.name, p_address: p.address, p_phone: p.phone, p_email: p.email }); setMsg(error?.message || 'Profile saved.'); };
  async function send() {
    const e = Object.entries(values).filter(([, v]) => v !== '');
    if (!e.length || !e.every(([, v]) => isScore(v, open.sci_species.score_format))) return setMsg('Enter valid measurements.');
    const { error } = await supabase.rpc('add_score', { p_id: open.id, p_score: Object.fromEntries(e.map(([k, v]) => [k, parse(v, open.sci_species.score_format)])), p_measurer: num });
    if (error) return setMsg(error.message);
    setOpen(null); setMsg('Score sent for approval.'); load();
  }
  return (<div><h1>My records</h1><p role="status">{msg}</p>
    <div className="sheet grid gap-2">{['name', 'address', 'phone', 'email'].map(k => <input key={k} aria-label={k} placeholder={k} value={p[k]} onChange={e => setP({ ...p, [k]: e.target.value })} />)}<button onClick={save}>Save profile</button></div>
    {rows.map(h => <div key={h.id} className="line"><span>{h.sci_species.common_name}, {h.harvest_date}: {h.entry_type} entry, {h.status}{h.medal && `, ${h.medal}`}
      {h.score_status && `. Added score ${h.score_status}`}{h.score_note && ` (${h.score_note})`}</span>
      {h.entry_type === 'photo' && h.status !== 'rejected' && h.score_status !== 'pending' && !h.sci_species.photo_only &&
        <button onClick={() => { setOpen(h); setValues({}); setNum(''); }}>Add score</button>}</div>)}
    {open && <><ScoreSheet species={open.sci_species} method={open.method_of_take} values={values} onChange={setValues} />
      <MeasurerPicker value={num} onChange={setNum} /> <button onClick={send}>Send score</button></>}
  </div>);
}
