'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Plan from '../../components/Plan';
import { canPlan } from '../../lib/planner';
import CumulativePlan from '../../components/CumulativePlan';
import { cumulative } from '../../lib/cumulative';
import Earned from '../../components/Earned';
const CUMULATIVE = cumulative([], [], [], 'standing').awards.map(a => a.name);
const LEVELS = ['Copper', 'Bronze', 'Silver', 'Gold', 'Diamond'];
const date = d => d?.split('-').slice(1).concat(d.slice(0, 4)).join('/');

// Lines grouped by the category quotas that apply at the chosen level.
function groups(data, level, bow) {
  const lines = data.lines.length ? data.lines.map((l, i) => ({ ...l, n: data.count.items[i]?.n }))
    : data.count.items.map(x => ({ ...x, entries: null }));
  if (!data.rules?.cons) return [{ title: 'Eligible species', lines }];
  const used = new Set();
  const out = data.rules.cons.map(c => {
    const need = c[bow ? 'b' : 'q'][level - 1], mine = lines.filter(l => l.tags.includes(c.t));
    if (!need) return null;
    mine.forEach(l => used.add(l));
    return { title: c.l, need, have: mine.reduce((t, l) => t + l.n, 0), lines: mine };
  }).filter(Boolean);
  const rest = lines.filter(l => !used.has(l));
  if (rest.length) out.push({ title: 'Other eligible animals (no set number at this level; may substitute)', lines: rest });
  return out;
}

function Line({ l }) {
  const done = l.entries ? l.entries.length > 0 : l.n > 0;
  return (<li className="border-b border-dotted border-[#5c6650] py-1">
    <div className="flex justify-between gap-2"><span>{done ? '☑' : '☐'} {l.label}{l.free_range && ' (free range)'}</span>
      {!l.entries && <span>{l.n}{l.min ? ` of ${l.min}` : ''}</span>}</div>
    {l.entries?.map((e, i) => <div key={i} className="pl-6 text-sm">{date(e.date)}, {e.place}, {e.method.replace('_', ' ')}, {e.classification.replace('_', ' ')}
      {e.entry === 'photo' && ', photo entry'}{e.status === 'pending' && <strong> (Pending)</strong>}</div>)}
  </li>);
}

function Listing({ data, level, bow, missingOnly }) {
  const { count, approved, rules } = data, tiered = !!count.by_level;
  const at = tiered ? count.by_level[level - 1] : count;
  const okApproved = tiered ? approved.by_level[level - 1].met : approved.met;
  const goal = tiered ? `${data.name}, ${LEVELS[level - 1]}` : data.name;
  return (<>
    <section className="sheet"><h2>{goal}{bow && ' (bow)'}</h2>{data.note && <p>{data.note}</p>}
      <p className="text-xl font-bold">{at.met ? (okApproved ? 'Requirements met' : 'Met, pending approval') : `${at.total} of ${at.target}`}</p>
      {!at.met && at.needs && <p>Still needs: {at.needs}.</p>}
      {rules?.kind === 'methods' && tiered && <p>Requires {rules.k[level - 1]} species in each of {rules.m[level - 1]} methods.</p>}
      {rules?.intro_max && <p>No more than {rules.intro_max} introduced or estate animals count.</p>}
    </section>
    {groups(data, level, bow).map(g => {
      const shown = missingOnly ? (g.need && g.have >= g.need ? [] : g.lines.filter(l => l.entries ? !l.entries.length : !l.n || l.n < l.min)) : g.lines;
      if (!shown.length) return null;
      return (<section key={g.title} className="sheet"><h3 className="font-bold">{g.title}{g.need && `: ${Math.min(g.have, g.need)} of ${g.need}`}</h3>
        <ul>{shown.map((l, i) => <Line key={i} l={l} />)}</ul></section>);
    })}
  </>);
}

export default function Program() {
  const [awards, setAwards] = useState([]), [people, setPeople] = useState([]), [who, setWho] = useState('');
  const [id, setId] = useState(''), [level, setLevel] = useState(0), [bow, setBow] = useState(false), [missingOnly, setMissing] = useState(false);
  const [result, setResult] = useState(null), [msg, setMsg] = useState('');
  const [id2, setId2] = useState(''), [level2, setLevel2] = useState(0), [second, setSecond] = useState(null);
  const latest = useRef(0);
  useEffect(() => {
    supabase.from('awards').select('id, name, category, levels, bow_target, rules').neq('category', 'Game birds').order('name')
      .then(r => { setAwards(r.data || []); if (r.error) setMsg(r.error.message); });
    supabase.from('profiles').select('id, full_name').order('full_name').then(r => setPeople(r.data || []));
  }, []);
  const award = awards.find(a => String(a.id) === id);
  const award2 = awards.find(a => String(a.id) === id2);
  const plannable = award && canPlan(award.rules);
  const bowAllowed = award?.bow_target != null && (!award2 || award2.bow_target != null);
  const useBow = bow && bowAllowed;
  const key2 = `${id2}|${who}|${useBow}`;
  useEffect(() => {
    let live = true;
    setSecond(null);
    if (!id2) return;
    supabase.rpc('program_listing', { p_award: Number(id2), p_member: who || null, p_bow: useBow }).then(({ data, error }) => {
      if (!live) return;
      if (error) return setMsg(error.message);
      setSecond({ key: key2, data });
      setLevel2(old => old || Math.min((data.count.level_no || 0) + 1, 5));
    });
    return () => { live = false; };
  }, [key2]);
  const cum = id.startsWith('cum:') ? id.slice(4) : '';
  const key = `${id}|${who}|${useBow}`;
  useEffect(() => {
    const call = ++latest.current;
    setResult(null); setMsg('');
    if (!id || id === 'earned' || id.startsWith('cum:')) return;
    setMsg('Loading…');
    supabase.rpc('program_listing', { p_award: Number(id), p_member: who || null, p_bow: useBow }).then(({ data, error }) => {
      if (call !== latest.current) return;
      if (error) return setMsg(error.message);
      setResult({ key, data }); setMsg('');
      // start at the next level not yet reached
      setLevel(old => old || Math.min((data.count.level_no || 0) + 1, 5));
    });
  }, [key]);
  const name = people.find(p => p.id === who)?.full_name;
  const goals = useMemo(() => plannable && result?.key === key && second?.key === key2 && second.data.lines.length
    ? [{ data: result.data, level: level || 1, bow: useBow }, { data: second.data, level: level2 || 1, bow: useBow }] : null,
    [plannable, result, second, key, key2, level, level2, useBow]);
  return (<div className="report"><h1>Single Program Listing{name && `: ${name}`}</h1>
    <div className="flex flex-wrap gap-2 print:hidden">
      <select aria-label="Program" value={id} onChange={e => { setId(e.target.value); setLevel(0); setId2(''); setLevel2(0); }}>
        <option value="">Choose a program</option>
        <option value="earned">Awards already earned</option>
        {['Inner Circle', 'Milestone', 'Continental'].map(c => <optgroup key={c} label={c}>
          {awards.filter(a => a.category === c).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
        <optgroup label="Cumulative">{CUMULATIVE.map(n => <option key={n} value={`cum:${n}`}>{n}</option>)}</optgroup>
      </select>
      {award?.levels && <select aria-label="Level to achieve" value={level || 1} onChange={e => setLevel(Number(e.target.value))}>
        {LEVELS.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select>}
      {plannable && <select aria-label="Second goal" value={id2} onChange={e => { setId2(e.target.value); setLevel2(0); }}>
        <option value="">Add a second goal (optional)</option>
        {['Inner Circle', 'Milestone', 'Continental'].map(c => <optgroup key={c} label={c}>
          {awards.filter(a => a.category === c && canPlan(a.rules) && String(a.id) !== id).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
      </select>}
      {award2?.levels && <select aria-label="Second goal level" value={level2 || 1} onChange={e => setLevel2(Number(e.target.value))}>
        {LEVELS.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select>}
      {people.length > 1 && <select aria-label="Member" value={who} onChange={e => { setWho(e.target.value); setLevel(0); }}>
        <option value="">My listing</option>{people.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>}
      {bowAllowed && <label><input type="checkbox" checked={bow} onChange={e => setBow(e.target.checked)} /> Bow only</label>}
      {!cum && id !== 'earned' && <label><input type="checkbox" checked={missingOnly} onChange={e => setMissing(e.target.checked)} /> Show only what is still needed</label>}
      <button onClick={() => window.print()} disabled={!result && !cum && id !== 'earned'}>Print</button>
    </div>
    <p role="status">{msg}</p>
    {id === 'earned' && <Earned key={who} who={who} />}
    {cum && <CumulativePlan key={`${cum}|${who}`} goal={cum} who={who} awards={awards} />}
    {goals && <Plan key={`${key}|${key2}`} goals={goals} />}
    {!id2 && result?.key === key && <Listing data={result.data} level={level || 1} bow={useBow} missingOnly={missingOnly} />}
  </div>);
}
