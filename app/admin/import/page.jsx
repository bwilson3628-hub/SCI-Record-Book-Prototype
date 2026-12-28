'use client';
import { useEffect, useState } from 'react';
import { allSpecies } from '../../../lib/species';
import Papa from 'papaparse';
import { supabase, METHODS } from '../../../lib/supabase';
import { COLUMNS } from '../../../lib/columns';
import { isScore, parse } from '../../../lib/score';
export default function Import() {
  const [kind, setKind] = useState('species'), [rows, setRows] = useState([]), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const [ref, setRef] = useState({ methods: {}, species: {}, formats: {} });
  const loadRef = async () => {
    const [m, s] = await Promise.all([supabase.from('measurement_methods').select('id,code'), allSpecies('id,common_name,sci_id,score_format')]);
    setRef({ methods: Object.fromEntries((m.data || []).map(x => [x.code, x.id])), species: Object.fromEntries((s.data || []).map(x => [(x.sci_id || x.common_name).toLowerCase(), x.id])), formats: Object.fromEntries((s.data || []).map(x => [(x.sci_id || x.common_name).toLowerCase(), x.score_format])) });
  };
  useEffect(() => { loadRef(); }, []);
  const cols = COLUMNS[kind];
  const formatOf = r => kind === 'harvests' ? ref.formats[r.species?.toLowerCase()] || '8'
    : ref.formats[r.sci_id?.toLowerCase()] || (/crocodile|alligator|caiman|gharial/i.test(r.common_name) ? 'ft' : '16');
  function problem(r) {
    if (kind === 'species') {
      if (!r.sci_id) return 'SCI ID missing';
      if (!r.common_name) return 'Name missing';
      if (!ref.methods[r.method_code]) return 'Unknown method code';
      if (rows.filter(x => x.sci_id === r.sci_id).length > 1) return 'Duplicate ID';
      return cols.slice(4).every(c => isScore(r[c], formatOf(r))) ? '' : 'Bad minimum';
    }
    if (!ref.species[r.species?.toLowerCase()]) return 'Unknown SCI ID';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.harvest_date) || isNaN(Date.parse(r.harvest_date))) return 'Date must be YYYY-MM-DD';
    if (!r.country) return 'Country missing';
    if (!METHODS.includes(r.method_of_take)) return 'Bad method of take';
    if (!['free_range', 'estate'].includes(r.classification)) return 'Bad classification';
    return r.total_score && isScore(r.total_score, formatOf(r)) ? '' : 'Bad score';
  }
  const good = rows.filter(r => !problem(r));
  async function read(file) {
    if (!file) return;
    setRows([]); setMsg('Reading file…'); setBusy(true);
    try {
      let found;
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const body = new FormData(); body.append('file', file); body.append('kind', kind);
        const { data } = await supabase.auth.getSession();
        const res = await fetch('/api/parse-pdf', { method: 'POST', body, headers: { Authorization: `Bearer ${data.session?.access_token}` } });
        const json = await res.json(); if (!res.ok) throw new Error(json.error);
        found = json.rows;
      } else found = await new Promise((ok, no) => Papa.parse(file, { header: true, skipEmptyLines: true, complete: r => ok(r.data), error: no }));
      setRows(found.map(r => Object.fromEntries(cols.map(c => [c, String(r[c] ?? '').trim()]))));
      setMsg(`${found.length} rows found. Check them before importing.`);
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }
  async function commit() {
    setBusy(true);
    const scores = kind === 'species' ? cols.slice(4) : ['total_score'];
    const data = good.map(row => {
      const { method_code, species, ...r } = row, format = formatOf(row);
      Object.keys(r).forEach(k => { if (r[k] === '') r[k] = null; else if (scores.includes(k)) r[k] = parse(r[k], format); });
      return kind === 'species' ? { ...r, method_id: ref.methods[method_code] }
        : { ...r, species_id: ref.species[species.toLowerCase()], member_id: null, status: 'approved' };
    });
    const { error } = kind === 'species' ? await supabase.from('sci_species').upsert(data, { onConflict: 'sci_id' }) : await supabase.from('harvests').insert(data);
    setMsg(error ? error.message : `Imported ${data.length} rows.`);
    if (!error) { setRows(rows.filter(problem)); await loadRef(); }
    setBusy(false);
  }
  return (<div><h1>Bulk import</h1>
    <div className="flex flex-wrap gap-3 items-center">
      <select value={kind} disabled={busy} onChange={e => { setKind(e.target.value); setRows([]); }}><option value="species">Species and minimums</option><option value="harvests">Historical harvests</option></select>
      <a className="underline" download={`${kind}-template.csv`} href={`data:text/csv,${cols.join(',')}%0A`}>Download CSV template</a>
      <input type="file" accept=".csv,.pdf" disabled={busy} onChange={e => { read(e.target.files[0]); e.target.value = ''; }} />
    </div>
    <p role="status">{msg}</p>
    {rows.length > 0 && <><div className="overflow-x-auto sheet"><table><thead><tr><th>Check</th>{cols.map(c => <th key={c}>{c}</th>)}<th /></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td className="whitespace-nowrap pr-2">{problem(r) || 'Ready'}</td>
        {cols.map(c => <td key={c}><input aria-label={c} value={r[c]} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, [c]: e.target.value } : x))} /></td>)}
        <td><button onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></td></tr>)}</tbody></table></div>
      <button disabled={busy || !good.length} onClick={commit}>Import {good.length} ready rows</button></>}
  </div>);
}
