'use client';
import { useEffect, useState } from 'react';
import { supabase, METHODS } from '../lib/supabase';
import { isScore, parse, EXAMPLE } from '../lib/score';
import MeasurerPicker from '../components/MeasurerPicker';
import { allSpecies } from '../lib/species';
import ScoreSheet from '../components/ScoreSheet';
const blank = { species_id: '', harvest_date: '', country: '', outfitter: '', method_of_take: 'rifle', classification: 'free_range', measurer_number: '', notes: '', entry_type: 'scored' };
export default function Submit() {
  const [species, setSpecies] = useState([]), [f, setF] = useState(blank), [values, setValues] = useState({});
  const [files, setFiles] = useState({}), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { allSpecies('*, measurement_methods(*)', true).then(r => r.error ? setMsg(r.error.message) : setSpecies(r.data)); }, []);
  const chosen = species.find(s => s.id === Number(f.species_id));
  const entryType = chosen?.photo_only ? 'photo' : f.entry_type;
  const bind = k => ({ value: f[k], onChange: e => { setF({ ...f, [k]: e.target.value }); if (k === 'species_id') setValues({}); } });
  async function submit(e) {
    e.preventDefault();
    const entries = Object.entries(values).filter(([, v]) => v !== '');
    const photo = entryType === 'photo';
    if (photo && !files.field_photo_url) return setMsg('A photo entry needs a field photo.');
    if (!photo && (!entries.length || !entries.every(([, v]) => isScore(v, chosen.score_format)))) return setMsg(`Enter measurements as fractions, such as ${EXAMPLE[chosen.score_format || '8']}.`);
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in before submitting.');
      const row = { ...f, entry_type: entryType, score_breakdown: photo ? {} : Object.fromEntries(entries.map(([k, v]) => [k, parse(v, chosen.score_format)])), measurer_number: f.measurer_number || null };
      for (const [col, file] of Object.entries(files)) {
        if (!file) continue;
        const path = `${user.id}/${crypto.randomUUID()}.${file.name.split('.').pop()}`;
        const { error } = await supabase.storage.from('harvest-files').upload(path, file);
        if (error) throw error;
        row[col] = path;
      }
      const { error } = await supabase.from('harvests').insert(row);
      if (error) throw error;
      setF(blank); setValues({}); setFiles({}); e.target.reset(); setMsg('Submitted for review.');
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }
  return (<form onSubmit={submit}><h1>Submit a trophy</h1>
    <select aria-label="Entry type" className="mb-3" {...bind('entry_type')} value={entryType} disabled={!!chosen?.photo_only}><option value="scored">Scored entry</option><option value="photo">Photo entry</option></select>
    <div className="grid sm:grid-cols-2 gap-3">
      <select required {...bind('species_id')}><option value="">Choose a species</option>{species.map(s => <option key={s.id} value={s.id}>{s.common_name}, {s.listing} ({s.sci_id})</option>)}</select>
      <input required type="date" aria-label="Harvest date" {...bind('harvest_date')} />
      <input required placeholder="Country" {...bind('country')} />
      <input placeholder="Outfitter" {...bind('outfitter')} />
      <select aria-label="Method of take" {...bind('method_of_take')}>{METHODS.map(m => <option key={m}>{m}</option>)}</select>
      <select aria-label="Classification" {...bind('classification')}><option value="free_range">Free-Range</option><option value="estate">Estate</option></select>
      <MeasurerPicker value={f.measurer_number} onChange={v => setF(old => ({ ...old, measurer_number: v }))} />
      <textarea placeholder="Notes" {...bind('notes')} />
    </div>
    {chosen && entryType === 'scored' && <ScoreSheet species={chosen} method={f.method_of_take} values={values} onChange={setValues} />}
    {[['field_photo_url', 'Field photo (required for photo entries)'], ['score_sheet_scan_url', 'Score sheet scan']].map(([k, l]) =>
      <label key={k} className="line">{l}<input type="file" accept="image/*,.pdf" onChange={e => setFiles({ ...files, [k]: e.target.files[0] })} /></label>)}
    <button className="mt-4" disabled={!chosen || busy}>Submit for review</button><p role="status">{msg}</p>
  </form>);
}
