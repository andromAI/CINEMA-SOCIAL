import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowUpRight, Film, Hash, MessageCircle, Send, Users } from 'lucide-react';
import { supabase } from './supabase';

const communities = [
  { slug: 'sci-fi-universe', name: 'Sci-Fi Universe', description: 'Science fiction, distant worlds, and big ideas.', members: '2.4k', icon: '✦' },
  { slug: 'series-club', name: 'Series Club', description: 'Episode discussions and season theories.', members: '1.8k', icon: '▣' },
  { slug: 'film-makers', name: 'Film Makers', description: 'Behind the scenes, craft, and creative process.', members: '960', icon: '◈' },
  { slug: 'classic-cinema', name: 'Classic Cinema', description: 'Timeless films and the history of cinema.', members: '1.2k', icon: '▤' },
];

export function CommunityPage({ user, onNotice }: { user: User; onNotice: (message: string) => void }) {
  const [joined, setJoined] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const load = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('community_memberships').select('community_slug').eq('user_id', user.id);
    if (error) { onNotice('Run the latest SQL to enable community membership.'); return; }
    setJoined((data || []).map(row => row.community_slug));
  };
  useEffect(() => { void load(); }, [user.id]);
  const toggle = async (slug: string) => {
    if (!supabase) return;
    setBusy(slug);
    const isJoined = joined.includes(slug);
    const result = isJoined
      ? await supabase.from('community_memberships').delete().eq('user_id', user.id).eq('community_slug', slug)
      : await supabase.from('community_memberships').insert({ user_id: user.id, community_slug: slug });
    setBusy('');
    if (result.error) { onNotice('Could not update membership. Check the latest SQL.'); return; }
    setJoined(old => isJoined ? old.filter(value => value !== slug) : [...old, slug]);
  };
  return <section className="page-section social-page"><div className="section-heading"><div><span className="eyebrow">FIND YOUR PEOPLE</span><h1>Communities</h1><p>Join a corner of Cinema Social built around the stories you love.</p></div><Users size={23}/></div>
    <div className="community-grid">{communities.map((community, index) => <article className="community-card-full" key={community.slug}><div className={`community-art community-art-${index}`}><span>{community.icon}</span><small>{community.members} MEMBERS</small></div><div className="community-card-copy"><span className="eyebrow"><Hash size={11}/> OPEN COMMUNITY</span><h2>{community.name}</h2><p>{community.description}</p><div><span><Users size={14}/> {community.members} members</span><button disabled={busy === community.slug} className={joined.includes(community.slug) ? 'joined' : ''} onClick={() => void toggle(community.slug)}>{busy === community.slug ? 'Saving…' : joined.includes(community.slug) ? 'Joined ✓' : 'Join community'}</button></div></div></article>)}</div>
  </section>;
}

type LoungeMessage = { id: string; body: string; created_at: string; author_name: string; user_id: string };
export function MessagesPage({ user, onNotice }: { user: User; onNotice: (message: string) => void }) {
  const [messages, setMessages] = useState<LoungeMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('lounge_messages').select('id, body, created_at, user_id, author_name').order('created_at', { ascending: false }).limit(100);
    if (error) { onNotice('Run the latest SQL to enable the Cinema Lounge.'); return; }
    setMessages(((data || []) as unknown as LoungeMessage[]).reverse());
  };
  useEffect(() => {
    void load();
    if (!supabase) return;
    const channel = supabase.channel('cinema-lounge-live').on('postgres_changes', { event: '*', schema: 'public', table: 'lounge_messages' }, () => void load()).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [user.id]);
  const send = async () => {
    if (!supabase || !draft.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('lounge_messages').insert({ user_id: user.id, author_name: String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Cinema member'), body: draft.trim() });
    setBusy(false);
    if (error) { onNotice('Message could not be sent. Check the latest SQL.'); return; }
    setDraft('');
    await load();
  };
  return <section className="page-section social-page"><div className="section-heading"><div><span className="eyebrow">LIVE COMMUNITY CHAT</span><h1>Messages</h1><p>Join the shared Cinema Lounge conversation.</p></div><MessageCircle size={23}/></div>
    <div className="lounge-panel"><div className="lounge-header"><div><span className="live-dot"/> <b>Cinema Lounge</b><small>Community chat · latest 100 messages</small></div><Film size={20}/></div>
      <div className="lounge-messages">{messages.map(message => <article className={message.user_id === user.id ? 'lounge-message mine' : 'lounge-message'} key={message.id}><div className="lounge-message-meta"><b>{message.user_id === user.id ? 'You' : message.author_name || 'Cinema member'}</b><time>{new Date(message.created_at).toLocaleString()}</time></div><p>{message.body}</p></article>)}{!messages.length && <div className="empty-state">No messages yet. Start the conversation.</div>}</div>
      <div className="lounge-compose"><input maxLength={1500} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder="Write a message to the community…"/><button disabled={busy || !draft.trim()} onClick={() => void send()}>{busy ? 'Sending…' : 'Send'} <Send size={14}/></button></div>
      <small className="lounge-guideline"><ArrowUpRight size={12}/> Be respectful. Avoid sharing personal contact details in public chat.</small>
    </div>
  </section>;
}
