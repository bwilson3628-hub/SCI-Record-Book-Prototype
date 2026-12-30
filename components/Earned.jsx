'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { cumulative } from '../lib/cumulative';
const CATEGORIES = ['Inner Circle', 'Milestone', 'Continental'];
const HEADINGS = { 'Inner Circle': 'Inner Circles', Milestone: 'Milestones', Continental: 'Continental Awards' };

// Everything the member already has. Entries still pending approval count, and are marked.
export default function Earned({ who }) {
  const [rows, setRows] = useState(null), [msg, setMsg] = useState('Loading…');
  useEffect(() => {
    let live = true;
    Promise.all(CATEGORIES.map(c => supabase.rpc('award_standing', { p_member: who || null, p_category: c }))).then(all => {
      if (!live) return;
      const bad = all.find(r => r.error);
      if (bad) return setMsg(bad.error.message);
      setRows(all.map(r => r.data || [])); setMsg('');
    });
    return () => { live = false; };
  }, [who]);
  if (!rows) return <p role="status">{msg}</p>;
  const has = (s) => 'level_no' in s ? s.level_no > 0 : s.met;
  const groups = CATEGORIES.map((c, i) => ({ title: HEADINGS[c], list: rows[i].filter(a => has(a.standing)).map(a => {
    const level = a.standing.level;
    const pending = 'level_no' in a.standing ? (a.approved.level_no || 0) < a.standing.level_no : !a.approved.met;
    return { name: a.name, level, note: pending ? (a.approved.level ? `pending approval; ${a.approved.level} approved` : 'pending approval') : '' };
  }) }));
  const now = cumulative(...rows, 'standing'), ok = cumulative(...rows, 'approved');
  groups.push({ title: 'Cumulative Awards', list: now.awards.filter(a => a.met)
    .map(a => ({ name: a.name, note: ok.awards.find(b => b.name === a.name).met ? '' : 'pending approval' })) });
  return groups.map(g => (
    <section key={g.title} className="sheet"><h2>{g.title} ({g.list.length})</h2>
      {g.list.length === 0 && <p>None yet.</p>}
      <ul>{g.list.map(a => <li key={a.name} className="line"><span>{a.name}{a.note && <em> ({a.note})</em>}</span><span>{a.level}</span></li>)}</ul>
    </section>));
}
