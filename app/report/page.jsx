'use client';
import { useEffect, useState } from 'react';
import { fmt } from '../../lib/score';
import { supabase } from '../../lib/supabase';
const MOK = { rifle: 'R', muzzleloader: 'M', crossbow: 'C', airgun: 'A', shotgun: 'S', bow: 'B', handgun: 'H' };
const date = d => d.split('-').slice(1).concat(d.slice(0, 4)).join('/');
const HEAD = ['ID#', 'Kind', 'Species name', 'Date', 'Place taken', 'MOK'];
const BOOK = ['Score', 'Rank', 'High rank', 'Method rank', 'High method rank', 'CalcMed'];
function Table({ title, rows, book }) {
  return (<section className="sheet overflow-x-auto"><h2>{title}</h2>
    <table className="w-full text-sm"><thead><tr>{[...HEAD, ...(book ? BOOK : [])].map(h => <th key={h} className="text-left px-1">{h}</th>)}</tr></thead>
      <tbody>{rows.map(h => <tr key={h.id} className="align-top">
        {[h.record_no, h.sci_species.sci_id, h.species_label || h.sci_species.common_name, date(h.harvest_date), h.place || h.country, MOK[h.method_of_take],
          ...(book ? [fmt(h.total_score, h.sci_species.score_format), h.rank_current, h.rank_entry, h.method_rank_current, h.method_rank_entry, h.medal?.[0].toUpperCase()] : [])]
          .map((v, i) => <td key={i} className="px-1">{v}{i === 2 && h.status === 'pending' && <strong> (Pending)</strong>}</td>)}
      </tr>)}</tbody></table>
    <p>Total entries listed = {rows.length}</p></section>);
}
export default function Report() {
  const [rows, setRows] = useState([]), [people, setPeople] = useState([]), [who, setWho] = useState(''), [msg, setMsg] = useState('Loading…'), [sciId, setSciId] = useState('');
  useEffect(() => { supabase.from('profiles').select('id, full_name').order('full_name').then(r => setPeople(r.data || [])); }, []);
  useEffect(() => {
    let live = true;
    (async () => {
      setRows([]); setSciId(''); setMsg('Loading…');
      const id = who || (await supabase.auth.getUser()).data.user?.id;
      if (!id) { if (live) setMsg('Sign in to see your report.'); return; }
      supabase.from('member_contacts').select('sci_id').eq('id', id).maybeSingle().then(r => { if (live) setSciId(r.data?.sci_id || ''); });
      const { data, error } = await supabase.from('harvests').select('*, sci_species(sci_id, common_name, score_format)').eq('member_id', id)
        .neq('status', 'rejected').order('report_order').order('harvest_date');
      if (live) { setRows(data || []); setMsg(error ? error.message : ''); }
    })();
    return () => { live = false; };
  }, [who]);
  const name = people.find(p => p.id === who)?.full_name;
  return (<div className="report"><h1>Species Summary{name && `: ${name}`}</h1>
    {sciId && <p>SCI ID: {sciId}</p>}
    <div className="flex flex-wrap gap-2 print:hidden">
      {people.length > 1 && <select aria-label="Member" value={who} onChange={e => setWho(e.target.value)}>
        <option value="">My report</option>{people.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>}
      <button onClick={() => window.print()}>Print</button>
    </div>
    <p role="status">{msg}</p>
    <Table title="Book entries" book rows={rows.filter(h => h.entry_type === 'scored')} />
    <Table title="Photo entries" rows={rows.filter(h => h.entry_type === 'photo')} />
  </div>);
}
