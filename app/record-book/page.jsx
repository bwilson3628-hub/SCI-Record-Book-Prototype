'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { fmt } from '../../lib/score';
const label = v => v.replace('_', ' ');
const FILTERS = [['species', 'All species'], ['continent', 'All continents'], ['method_of_take', 'All methods'], ['classification', 'Free-Range and Estate']];
export default function RecordBook() {
  const [rows, setRows] = useState([]), [filter, setFilter] = useState({}), [open, setOpen] = useState(null), [msg, setMsg] = useState('Loading…');
  const [formats, setFormats] = useState({});
  const dialog = useRef(null);
  // only the species that do not use 1/8, which keeps this under the row limit
  useEffect(() => { supabase.from('sci_species').select('common_name, score_format').neq('score_format', '8')
    .then(({ data }) => setFormats(Object.fromEntries((data || []).map(s => [s.common_name, s.score_format])))); }, []);
  useEffect(() => { supabase.rpc('record_book').then(({ data, error }) => {
    setRows(data || []); setMsg(error ? 'Sign in to read the record book.' : data.length ? '' : 'No trophies yet.');
  }); }, []);
  useEffect(() => { if (open) dialog.current.showModal(); }, [open]);
  const shown = rows.filter(r => FILTERS.every(([k]) => !filter[k] || r[k] === filter[k]));
  return (<div><h1>Club Record Book</h1>
    <div className="flex flex-wrap gap-2">{FILTERS.map(([k, all]) =>
      <select key={k} aria-label={all} value={filter[k] || ''} onChange={e => setFilter({ ...filter, [k]: e.target.value })}>
        <option value="">{all}</option>{[...new Set(rows.map(r => r[k]).filter(Boolean))].sort().map(v => <option key={v} value={v}>{label(v)}</option>)}
      </select>)}</div>
    <p>{msg || (!shown.length && 'No trophies match these filters.')}</p>
    <div className="sheet overflow-x-auto"><table className="w-full"><thead><tr><th>Rank</th><th>Species</th><th>Class</th><th>Hunter</th><th>Score</th><th>Sheet</th></tr></thead>
      <tbody>{shown.map(r => <tr key={r.id}><td>{r.rank ?? '—'}</td><td>{r.species}</td><td>{label(r.classification)}</td><td>{r.hunter}</td><td>{r.total_score == null ? 'Photo entry' : fmt(r.total_score, formats[r.species])}{r.medal && `, ${r.medal}`}{r.status === 'pending' && <strong> (Pending)</strong>}</td>
        <td><button onClick={() => setOpen(r)}>View</button></td></tr>)}</tbody></table></div>
    <dialog ref={dialog} onClose={() => setOpen(null)}>{open && <>
      <h2>{open.species}</h2>
      <p>{open.hunter}, {open.country}, {open.harvest_date}. {label(open.method_of_take)}, {label(open.classification)}. Measured by {open.measurer_name || 'not recorded'}.</p>
      {open.total_score == null ? <p>Photo entry: not yet scored.</p> : <>
      <p>Method {open.method_code}</p>
      {Object.keys(open.score_breakdown).length ? open.fields.map(f => <div key={f.key} className="line">
        <span>{f.label}{f.operation === 'subtract' && ' (subtract)'}</span><span>{fmt(open.score_breakdown[f.key] ?? 0, formats[open.species])}</span></div>)
        : <p>Historical entry: no line measurements on file.</p>}
      <p className="line text-2xl font-bold"><span>Total score</span><span>{fmt(open.total_score, formats[open.species])}</span></p>
      </>}
      <button autoFocus onClick={() => dialog.current.close()}>Close</button>
    </>}</dialog>
  </div>);
}
