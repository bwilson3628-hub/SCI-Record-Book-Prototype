'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import ProfileFields, { profileFrom } from '../../../components/ProfileFields';
export default function Members() {
  const [people, setPeople] = useState([]), [find, setFind] = useState(''), [id, setId] = useState(''), [f, setF] = useState(null), [msg, setMsg] = useState('');
  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    const me = user && (await supabase.from('profiles').select('role').eq('id', user.id).single()).data;
    if (me?.role !== 'admin') return setMsg('Only an admin can manage members.');
    const [p, c] = await Promise.all([supabase.from('profiles').select('id, full_name').order('full_name'), supabase.from('member_contacts').select('*')]);
    if (p.error || c.error) return setMsg((p.error || c.error).message);
    const contacts = Object.fromEntries(c.data.map(x => [x.id, x]));
    setPeople(p.data.map(x => ({ ...x, contact: contacts[x.id] })));
  }
  useEffect(() => { load(); }, []);
  const want = find.trim().toLowerCase();
  const shown = people.filter(p => p.id === id || `${p.full_name} ${p.contact?.sci_id || ''}`.toLowerCase().includes(want));
  function pick(v) {
    const p = people.find(x => x.id === v);
    setId(v); setMsg(''); setF(p ? profileFrom(p.full_name, p.contact) : null);
  }
  async function save(e) {
    e.preventDefault();
    const { error } = await supabase.rpc('save_member', { p_id: id, p: f });
    if (error) return setMsg(error.code === '23505' ? 'That SCI ID already belongs to another member.' : error.message);
    setMsg('Saved.'); load();
  }
  return (<div><h1>Members</h1>
    <div className="flex flex-wrap gap-2"><input aria-label="Search by name or SCI ID" placeholder="Search by name or SCI ID" value={find} onChange={e => setFind(e.target.value)} />
      <select aria-label="Member" value={id} onChange={e => pick(e.target.value)}><option value="">Choose a member ({shown.length})</option>
        {shown.map(p => <option key={p.id} value={p.id}>{p.full_name}{p.contact?.sci_id && ` (${p.contact.sci_id})`}</option>)}</select></div>
    {f && <form className="sheet" onSubmit={save}><ProfileFields value={f} onChange={setF} /><button className="mt-4">Save member</button></form>}
    <p role="status">{msg}</p></div>);
}
