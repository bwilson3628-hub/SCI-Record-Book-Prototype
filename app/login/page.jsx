'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
export default function Login() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [msg, setMsg] = useState(''), [name, setName] = useState('');
  const [next, setNext] = useState(''), [again, setAgain] = useState(''), [note, setNote] = useState('');
  const [user, setUser] = useState(undefined); // undefined while checking, null when signed out
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const run = async fn => { const { error } = await fn(); setMsg(error?.message || 'Done. Check your email if confirmation is required.'); };
  async function changePassword(e) {
    e.preventDefault();
    if (next !== again) return setNote('The two new passwords do not match.');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setNote('Sign in first, then change your password.');
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) return setNote(error.message);
    setNext(''); setAgain(''); setPassword(''); setNote('Password changed.');
  }
  async function signOut() {
    await run(() => supabase.auth.signOut());
    setPassword(''); setNext(''); setAgain(''); setNote(''); setMsg('');
  }
  if (user === undefined) return <p>Loading…</p>;
  if (!user) return (<div className="sheet grid gap-3"><h1>Your account</h1>
    <input placeholder="Name shown in the record book (new accounts)" value={name} onChange={e => setName(e.target.value)} />
    <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
    <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
    <button onClick={() => run(() => supabase.auth.signInWithPassword({ email, password }))}>Sign in</button>
    <button onClick={() => run(() => supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim() || null } } }))}>Create account</button>
    <p role="status">{msg}</p></div>);
  return (<><div className="sheet grid gap-3"><h1>Your account</h1>
    <p>Signed in as {user.email}</p>
    <button onClick={signOut}>Sign out</button></div>
    <form className="sheet grid gap-3" onSubmit={changePassword}><h2>Change password</h2>
      <input type="password" required minLength={8} autoComplete="new-password" aria-label="New password" placeholder="New password (at least 8 characters)" value={next} onChange={e => setNext(e.target.value)} />
      <input type="password" required autoComplete="new-password" aria-label="New password again" placeholder="New password again" value={again} onChange={e => setAgain(e.target.value)} />
      <button>Change password</button>
      <p role="status">{note}</p></form></>);
}
