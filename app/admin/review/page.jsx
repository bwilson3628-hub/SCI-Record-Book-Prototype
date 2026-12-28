'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { isScore, parse, asText } from '../../../lib/score';
import ScoreSheet from '../../../components/ScoreSheet';
export default function Review() {
  const [rows, setRows] = useState([]), [open, setOpen] = useState(null), [values, setValues] = useState({});
  const [notes, setNotes] = useState(''), [links, setLinks] = useState([]), [msg, setMsg] = useState('');
  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const [r, a] = await Promise.all([supabase.from('harvests').select('*, sci_species(*, measurement_methods(*))').or('status.eq.pending,score_status.eq.pending').order('created_at'),
      supabase.from('approvers').select('continents').eq('member_id', user?.id).maybeSingle()]);
    const mine = h => a.data?.continents.includes(h.sci_species.continent) ? 0 : 1;
    r.error ? setMsg(r.error.message) : setRows(r.data.sort((x, y) => mine(x) - mine(y)));
  };
  useEffect(() => { load(); }, []);
  async function pick(h) {
    setOpen(h); setValues(asText(h.status === 'pending' ? h.score_breakdown : h.pending_score, h.sci_species.score_format)); setNotes(''); setLinks([]); setMsg('');
    const paths = [h.field_photo_url, h.score_sheet_scan_url].filter(Boolean);
    if (paths.length) { const { data } = await supabase.storage.from('harvest-files').createSignedUrls(paths, 3600); setLinks(data || []); }
  }
  async function decide(status) {
    if (!Object.values(values).every(v => isScore(v, open.sci_species.score_format))) return setMsg('Fix the highlighted measurements first.');
    if (status === 'rejected' && !notes.trim()) return setMsg('Add a note explaining the rejection.');
    const { data: { user } } = await supabase.auth.getUser();
    const score_breakdown = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '').map(([k, v]) => [k, parse(v, open.sci_species.score_format)]));
    if (open.status !== 'pending') {
      const { error } = await supabase.rpc('review_score', { p_id: open.id, p_ok: status === 'approved', p_score: score_breakdown, p_note: notes });
      if (error) return setMsg(error.message);
      setOpen(null); setMsg(`Score ${status}.`); return load();
    }
    const { data, error } = await supabase.from('harvests').update({ status, score_breakdown, review_notes: notes, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq('id', open.id).eq('status', 'pending').select();
    if (error || !data.length) return setMsg(error?.message || 'Not saved. It was already reviewed, or you cannot review it.');
    setOpen(null); setMsg(`Submission ${status}.`); load();
  }
  return (<div><h1>Pending submissions</h1>
    {!rows.length && <p>Nothing is waiting for review.</p>}
    {rows.map(h => <button key={h.id} className="block w-full text-left mb-1" onClick={() => pick(h)}>{h.sci_species.common_name}, {h.sci_species.continent}, {h.status === 'pending' ? `${h.entry_type} entry` : 'added score'}, {h.harvest_date}</button>)}
    {open && <>
      <dl className="sheet">{['place_taken', 'country', 'locality', 'outfitter', 'method_of_take', 'classification', 'measurer_name', 'notes'].map(k =>
        <div key={k} className="line"><dt>{k.replaceAll('_', ' ')}</dt><dd>{open[k]}</dd></div>)}</dl>
      {links.map(l => <p key={l.path}><a className="underline" href={l.signedUrl} target="_blank">Open attachment</a>{!l.path.endsWith('.pdf') && <img src={l.signedUrl} alt="Submitted attachment" />}</p>)}
      {Object.keys(values).length > 0 && <ScoreSheet species={open.sci_species} method={open.method_of_take} values={values} onChange={setValues} />}
      <textarea className="w-full" placeholder="Review notes" value={notes} onChange={e => setNotes(e.target.value)} />
      <div className="flex gap-3"><button onClick={() => decide('approved')}>Approve</button><button className="!bg-red-900" onClick={() => decide('rejected')}>Reject</button></div>
    </>}
    <p role="status">{msg}</p></div>);
}
