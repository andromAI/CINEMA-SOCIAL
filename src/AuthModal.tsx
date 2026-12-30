import { useState } from 'react';
import { Github, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

export default function AuthModal({ onClose, user }: { onClose: () => void; user: User | null }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const oauth = async (provider: 'google' | 'github') => {
    if (!supabase) return setMessage('Supabase URL and publishable key must be configured in Cloudflare build variables.');
    setBusy(true); setMessage('');
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/` } });
    if (error) { setMessage(error.message); setBusy(false); }
  };

  const submitEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return setMessage('Supabase URL and publishable key must be configured in Cloudflare build variables.');
    setBusy(true); setMessage('');
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/` } });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to confirm the address.');
    else onClose();
  };

  return <div className="auth-backdrop" onClick={onClose}><section className="auth-card" onClick={e => e.stopPropagation()}>
    <button className="auth-close" onClick={onClose} aria-label="Close"><X size={19}/></button>
    {user ? <><span className="auth-kicker">YOUR ACCOUNT</span><h2>You're signed in.</h2><p className="auth-subtitle">{user.email}</p><button className="auth-primary" onClick={async () => { await supabase?.auth.signOut(); onClose(); }}>Sign out</button></> : <>
      <span className="auth-kicker">WELCOME TO CINEMA SOCIAL</span><h2>{mode === 'signin' ? 'Your stories start here.' : 'Join the community.'}</h2>
      <p className="auth-subtitle">Sign in to discover films, save your watchlist and connect with the community.</p>
      <div className="auth-providers"><button onClick={() => oauth('google')} disabled={busy}><span className="provider-logo google-logo"><img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google"/></span> Continue with Google</button><button onClick={() => oauth('github')} disabled={busy}><span className="provider-logo github-logo"><Github size={19}/></span> Continue with GitHub</button></div>
      <div className="auth-divider"><span>OR WITH EMAIL</span></div>
      <form onSubmit={submitEmail} className="auth-form">
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters"/></label>
        <button className="auth-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="auth-switch">{mode === 'signin' ? 'New to Cinema Social?' : 'Already have an account?'} <button onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(''); }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
      {message && <p className="auth-message" role="status">{message}</p>}
      {!isSupabaseConfigured && <p className="auth-message">Supabase configuration is missing. Add the URL and publishable key to Cloudflare Pages build variables.</p>}
    </>}
  </section></div>;
}
