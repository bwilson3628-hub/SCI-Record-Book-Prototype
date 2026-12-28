'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { cumulative } from '../../lib/cumulative';
const TYPES = ['Inner Circle', 'Continental', 'Milestone', 'Game birds', 'Cumulative'];
function Status({ s, approved }) {
  if (!('level' in s)) {
    return (<>
      <p className="text-xl font-bold">{s.met ? (approved.met ? 'Earned' : 'Met, pending approval') : `${s.total} of ${s.target}`}</p>
      <progress className="w-full accent-[#6b2a2a]" aria-label="progress" value={Math.min(s.total, s.target)} max={s.target} />
    </>);
  }
  return (<>
    <p className="text-xl font-bold">{s.level || 'No level yet'}{approved.level_no < s.level_no && ' (pending approval)'}</p>
    {s.level_no > approved.level_no && approved.level && <p>{approved.level} is approved.</p>}
    <progress className={`w-full ${s.next ? 'accent-[#6b2a2a]' : 'accent-green-700'}`} aria-label={s.next ? `progress toward ${s.next}` : 'Diamond complete'} value={s.next ? Math.min(s.total, s.target) : s.target} max={s.target} />
    <p>{s.next ? s.total : s.target} of {s.target} toward {s.next || 'Diamond'}</p>
  </>);
}
function Card({ a }) {
  const s = a.standing;
  return (<section className="sheet">
    <h2>{a.name}</h2>{a.note && <p>{a.note}</p>}
    <Status s={s} approved={a.approved} />
    {s.needs && <p>Still needs: {s.needs}.</p>}
    {!('level' in s) && s.total !== a.approved.total && <p>{a.approved.total} approved so far.</p>}
    {a.bow && <p>Bow: {'level' in a.bow ? `${a.bow.level || 'no level yet'}${a.bow.next ? `, ${a.bow.total} of ${a.bow.target} toward ${a.bow.next}` : ''}`
      : a.bow.met ? 'met' : `${a.bow.total} of ${a.bow.target}`}</p>}
    <details><summary>Checklist</summary>{s.items.map((i, k) =>
      <div key={k} className="line"><span>{i.label}</span><span>{i.cap > 1 ? i.n || '' : i.n ? '✓' : ''}</span></div>)}</details>
  </section>);
}
function Cumulative({ rows }) {
  const [inner, miles, conts] = rows;
  const now = cumulative(inner, miles, conts, 'standing'), ok = cumulative(inner, miles, conts, 'approved');
  return (<>
    <p>Counting toward cumulative awards: {now.circles} Inner Circles and {now.miles} milestones{now.subs > 0 && ` (${now.subs} from Continental Awards)`}.</p>
    {now.awards.map((a, i) => <section key={a.name} className="sheet"><h2>{a.name}</h2>
      <p className="text-xl font-bold">{a.met ? (ok.awards[i].met ? 'Earned' : 'Met, pending approval') : 'Not yet earned'}</p>
      {a.reqs.map(r => <div key={r.label} className="line"><span>{r.label}</span><span>{r.have >= r.need ? '✓ ' : ''}{r.have} of {r.need}</span></div>)}
    </section>)}
  </>);
}
export default function Awards() {
  const [rows, setRows] = useState([]), [people, setPeople] = useState([]), [who, setWho] = useState('');
  const [cat, setCat] = useState(TYPES[0]), [msg, setMsg] = useState('Loading…');
  const [shown, setShown] = useState('');
  const latest = useRef(0);
  useEffect(() => { supabase.from('profiles').select('id, full_name').order('full_name').then(r => setPeople(r.data || [])); }, []);
  useEffect(() => {
    const call = ++latest.current;
    setRows([]); setMsg('Loading…');
    const load = c => supabase.rpc('award_standing', { p_member: who || null, p_category: c });
    // cumulative awards are worked out from the other three groups, loaded one request each
    const request = cat === 'Cumulative' ? Promise.all(['Inner Circle', 'Milestone', 'Continental'].map(load))
      .then(all => ({ data: all.map(r => r.data || []), error: all.find(r => r.error)?.error })) : load(cat);
    request.then(({ data, error }) => {
      if (call !== latest.current) return;
      setRows(error ? [] : data || []); setShown(cat); setMsg(error ? error.message : '');
    });
  }, [who, cat]);
  return (<div><h1>World Hunting Awards</h1>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Award type" value={cat} onChange={e => setCat(e.target.value)}>{TYPES.map(c => <option key={c}>{c}</option>)}</select>
      {people.length > 1 && <select aria-label="Member" value={who} onChange={e => setWho(e.target.value)}>
        <option value="">My standing</option>{people.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>}
    </div>
    <p role="status">{msg}</p>
    {cat === shown && rows.length > 0 && (cat === 'Cumulative' ? <Cumulative rows={rows} /> : rows.map(a => <Card key={a.id} a={a} />))}
  </div>);
}
