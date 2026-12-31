import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { X, UserRound, Languages, Palette, LogOut, Save } from 'lucide-react';
import { supabase } from './supabase';

type Tab = 'profile' | 'language' | 'appearance';
type Props = { user: User; displayName: string; onDisplayName: (name: string) => void; onClose: () => void; onNotice: (message: string) => void; onSignOut: () => void };

export default function AccountSettings({ user, displayName, onDisplayName, onClose, onNotice, onSignOut }: Props) {
  const [tab, setTab] = useState<Tab>('profile');
  const [name, setName] = useState(displayName);
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [genres, setGenres] = useState('');
  const [language, setLanguage] = useState(() => localStorage.getItem('movean-language') || 'en');
  const [theme, setTheme] = useState(() => localStorage.getItem('movean-theme') || 'obsidian');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void supabase?.from('social_profiles').select('bio,location,website,favorite_genres').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (cancelled || !data) return;
      setBio(data.bio || '');
      setLocation(data.location || '');
      setWebsite(data.website || '');
      setGenres((data.favorite_genres || []).join(', '));
    });
    return () => { cancelled = true; };
  }, [user.id]);

  const saveProfile = async () => {
    if (!supabase) return;
    setBusy(true);
    const cleanName = name.trim() || 'Cinema member';
    const { error } = await supabase.from('profiles').upsert({ id: user.id, email: user.email, display_name: cleanName, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (error) {
      setBusy(false);
      onNotice('Could not save account details. Check the profiles table.');
      return;
    }
    const { data: social } = await supabase.from('social_profiles').select('id,username').eq('id', user.id).maybeSingle();
    const profileValues = {
      display_name: cleanName, bio: bio.trim(), location: location.trim(), website: website.trim(),
      favorite_genres: genres.split(',').map(value => value.trim()).filter(Boolean).slice(0, 12),
      updated_at: new Date().toISOString(),
    };
    const socialResult = social
      ? await supabase.from('social_profiles').update(profileValues).eq('id', user.id)
      : await supabase.from('social_profiles').insert({
          id: user.id,
          username: (user.email?.split('@')[0] || 'cinema_member').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16) + '_' + user.id.slice(0, 6),
          ...profileValues,
        });
    if (socialResult.error) {
      setBusy(false);
      onNotice('Account name saved, but community profile details could not be saved.');
      return;
    }
    onDisplayName(cleanName);
    setBusy(false);
    onNotice('Account and profile settings saved.');
  };

  const saveLanguage = (value: string) => {
    setLanguage(value);
    localStorage.setItem('movean-language', value);
    document.documentElement.lang = value;
    document.documentElement.dir = value === 'fa' ? 'rtl' : 'ltr';
  };
  const saveTheme = (value: string) => {
    setTheme(value);
    localStorage.setItem('movean-theme', value);
    document.documentElement.dataset.moveanTheme = value;
  };

  return <div className="account-settings-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="account-settings" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
      <header className="account-settings-head"><div><span className="eyebrow">YOUR MOVEAN ACCOUNT</span><h2 id="account-settings-title">Account settings</h2><p>{user.email}</p></div><button aria-label="Close settings" onClick={onClose}><X size={19}/></button></header>
      <div className="account-settings-layout">
        <nav className="account-settings-tabs" aria-label="Account settings sections">
          <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}><UserRound size={17}/> Profile</button>
          <button className={tab === 'language' ? 'active' : ''} onClick={() => setTab('language')}><Languages size={17}/> Language</button>
          <button className={tab === 'appearance' ? 'active' : ''} onClick={() => setTab('appearance')}><Palette size={17}/> Appearance</button>
        </nav>
        <div className="account-settings-content">
          {tab === 'profile' && <div className="account-settings-fields"><h3>Profile information</h3><p>Manage the details shown on your MOVEAN account and community profile.</p>
            <label>Display name<input value={name} maxLength={60} onChange={event => setName(event.target.value)}/></label>
            <label>Bio<textarea value={bio} maxLength={300} rows={3} onChange={event => setBio(event.target.value)} placeholder="Tell the community what you love about cinema…"/></label>
            <label>Location<input value={location} maxLength={80} onChange={event => setLocation(event.target.value)} placeholder="City or country"/></label>
            <label>Website<input value={website} maxLength={200} onChange={event => setWebsite(event.target.value)} placeholder="https://…"/></label>
            <label>Favorite genres<input value={genres} onChange={event => setGenres(event.target.value)} placeholder="Sci-Fi, Drama, Thriller"/></label>
            <button className="account-settings-save" disabled={busy} onClick={() => void saveProfile()}><Save size={16}/>{busy ? 'Saving…' : 'Save profile'}</button>
          </div>}
          {tab === 'language' && <div className="account-settings-choice"><h3>Language</h3><p>Choose your preferred language. Your choice is saved on this device.</p>{[['en','English','English'],['fa','فارسی','Persian'],['nl','Nederlands','Dutch']].map(([value,label,detail])=><button key={value} className={language === value ? 'selected' : ''} onClick={() => saveLanguage(value)}><span><b>{label}</b><small>{detail}</small></span><i>{language === value ? 'Selected' : 'Choose'}</i></button>)}</div>}
          {tab === 'appearance' && <div className="account-settings-choice"><h3>Appearance</h3><p>Choose the visual tone for MOVEAN.</p>{[['obsidian','Obsidian','The original dark cinema look'],['midnight','Midnight','Cool, deep blue surfaces'],['cinema','Cinema gold','Warm cinematic highlights']].map(([value,label,detail])=><button key={value} className={theme === value ? 'selected' : ''} onClick={() => saveTheme(value)}><span><b>{label}</b><small>{detail}</small></span><i>{theme === value ? 'Selected' : 'Choose'}</i></button>)}</div>}
        </div>
      </div>
      <footer className="account-settings-footer"><button className="account-settings-signout" onClick={onSignOut}><LogOut size={15}/> Sign out</button><button onClick={onClose}>Close</button></footer>
    </section>
  </div>;
}
