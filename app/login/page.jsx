'use client';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
export default function Login() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [msg, setMsg] = useState(''), [name, setName] = useState('');
  const run = async fn => { const { error } = await fn(); setMsg(error?.message || 'Done. Check your email if confirmation is required.'); };
  return (<div className="sheet grid gap-3"><h1>Your account</h1>
    <input placeholder="Name shown in the record book (new accounts)" value={name} onChange={e => setName(e.target.value)} />
    <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
    <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
    <button onClick={() => run(() => supabase.auth.signInWithPassword({ email, password }))}>Sign in</button>
    <button onClick={() => run(() => supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim() || null } } }))}>Create account</button>
    <button onClick={() => run(() => supabase.auth.signOut())}>Sign out</button>
    <p>{msg}</p></div>);
}
