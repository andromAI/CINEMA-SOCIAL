import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowUpRight, Bell, Bookmark, Film, Hash, Heart, ImagePlus, MessageCircle, MoreHorizontal, Plus, Search, Send, Users } from 'lucide-react';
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
  return <section className="page-section social-page"><div className="section-heading"><div><span className="eyebrow">FIND YOUR PEOPLE</span><h1>Communities</h1><p>Join a corner of MOVEAN built around the stories you love.</p></div><Users size={23}/></div>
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


const explorePeople = [
  { name: 'Maya Chen', handle: 'mayawatches', initials: 'MC', taste: 'Sci-Fi · Drama' },
  { name: 'Noah Williams', handle: 'noahframes', initials: 'NW', taste: 'Thriller · Crime' },
  { name: 'Sarah Kim', handle: 'sarahonfilm', initials: 'SK', taste: 'Animation · Fantasy' },
  { name: 'Devon Reed', handle: 'devonreel', initials: 'DR', taste: 'Action · Adventure' },
];
const explorePosts = [
  { id: 101, name: 'Maya Chen', handle: 'mayawatches', initials: 'MC', time: '12 min ago', body: 'The sound design in this film deserves its own award. Every quiet moment feels enormous.', title: 'Dune: Part Two', rating: '9.0', image: 'https://image.tmdb.org/t/p/w780/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg', likes: 248, comments: 32 },
  { id: 102, name: 'Noah Williams', handle: 'noahframes', initials: 'NW', time: '38 min ago', body: 'A reminder that a great story does not need to explain everything. The atmosphere does all the talking.', title: 'The Batman', rating: '8.5', image: 'https://image.tmdb.org/t/p/w780/74xTEgt7R36Fpooo50r9T25onhq.jpg', likes: 186, comments: 19 },
  { id: 103, name: 'Sarah Kim', handle: 'sarahonfilm', initials: 'SK', time: '1 hr ago', body: 'A little reminder to make room for stories that surprise you. What has everyone been watching this week?', title: 'Zootopia 2', rating: '8.6', image: 'https://image.tmdb.org/t/p/w780/oJ7g2CifqpStmoYQyaLQgEU32qO.jpg', likes: 124, comments: 14 },
];

export function SocialExplorePage({ user, onNotice }: { user: User; onNotice: (message: string) => void }) {
  const [tab, setTab] = useState<'For You'|'Friends'|'Following'|'Trending'>('For You');
  const [search, setSearch] = useState('');
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentFor, setCommentFor] = useState<number|null>(null);
  const ownName = String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Cinema member');
  const people = explorePeople.filter(person => (person.name + person.handle + person.taste).toLowerCase().includes(search.toLowerCase()));
  const posts = tab === 'Following' ? explorePosts.filter(post => following.includes(post.handle)) : tab === 'Friends' ? explorePosts.slice(0, 2) : tab === 'Trending' ? [...explorePosts].sort((a,b)=>b.likes-a.likes) : explorePosts;
  const toggleFollow = (handle: string) => setFollowing(old => old.includes(handle) ? old.filter(x=>x!==handle) : [...old,handle]);
  return <section className="page-section social-page explore-social-page">
    <div className="explore-social-top"><div><span className="eyebrow">THE MOVEAN COMMUNITY</span><h1>Explore</h1><p>Discover people, share your cinema life, and find your next conversation.</p></div><button className="explore-create-button" onClick={()=>onNotice('Post creation is the next social feature to connect.')}><Plus size={16}/> Create post</button></div>
    <div className="explore-social-layout">
      <main className="explore-social-main">
        <div className="explore-social-tabs">{(['For You','Friends','Following','Trending'] as const).map(value=><button key={value} className={tab===value?'selected':''} onClick={()=>setTab(value)}>{value}</button>)}</div>
        <div className="explore-stories"><button className="explore-story add" onClick={()=>onNotice('Story publishing will be enabled with the media upload flow.')}><span><Plus size={23}/></span><small>Your story</small></button>{explorePeople.map((person,index)=><button className="explore-story" key={person.handle} onClick={()=>onNotice(person.name+' profile preview is coming next.')}><span className={'explore-story-ring ring-'+index}><b>{person.initials}</b></span><small>{person.name.split(' ')[0]}</small></button>)}</div>
        <div className="explore-composer"><div className="explore-own-avatar">{ownName.slice(0,1).toUpperCase()}</div><button onClick={()=>onNotice('Post creation is the next social feature to connect.')}>Share a film thought, review, or moment…</button><button className="explore-composer-media" aria-label="Add photo" onClick={()=>onNotice('Photo posts will be enabled with post creation.')}><ImagePlus size={19}/></button></div>
        <div className="explore-post-list">{posts.map(post=><article className="explore-post" key={post.id}>
          <div className="explore-post-head"><div className="explore-person-avatar">{post.initials}</div><div className="explore-post-author"><b>{post.name}</b><span>@{post.handle} · {post.time}</span></div><button aria-label="More post options" onClick={()=>onNotice('More post options will be available soon.')}><MoreHorizontal size={20}/></button></div>
          <p className="explore-post-copy">{post.body}</p><div className="explore-post-film"><img src={post.image} alt={post.title} loading="lazy"/><div><span>NOW TALKING ABOUT</span><b>{post.title}</b><small>★ {post.rating} · Film discussion</small></div></div>
          <div className="explore-post-actions"><button className={liked.includes(post.id)?'liked':''} onClick={()=>setLiked(old=>old.includes(post.id)?old.filter(x=>x!==post.id):[...old,post.id])}><Heart size={19} fill={liked.includes(post.id)?'currentColor':'none'}/><span>{post.likes+(liked.includes(post.id)?1:0)}</span></button><button onClick={()=>setCommentFor(commentFor===post.id?null:post.id)}><MessageCircle size={19}/><span>{post.comments}</span></button><button onClick={()=>onNotice('Post sharing will be connected next.')}><Send size={18}/><span>Share</span></button><button className={saved.includes(post.id)?'saved':''} onClick={()=>setSaved(old=>old.includes(post.id)?old.filter(x=>x!==post.id):[...old,post.id])} aria-label="Save post"><Bookmark size={18} fill={saved.includes(post.id)?'currentColor':'none'}/></button></div>
          {commentFor===post.id&&<div className="explore-comment-box"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Write a comment…"/><button onClick={()=>{if(commentDraft.trim()){onNotice('Comment publishing will be connected to the social database.');setCommentDraft('');setCommentFor(null);}}}>Send</button></div>}
        </article>)}</div>
        {tab==='Following'&&!posts.length&&<div className="movean-following-empty"><Users size={24}/><b>Your Following feed</b><span>Follow people from the suggestions to build your feed.</span></div>}
      </main>
      <aside className="explore-social-rail">
        <section className="explore-profile-card"><div className="explore-profile-cover"/><div className="explore-profile-body"><div className="explore-own-avatar large">{ownName.slice(0,1).toUpperCase()}</div><b>{ownName}</b><span>@{user.email?.split('@')[0] || 'cinemamember'}</span><div className="explore-profile-stats"><span><b>0</b> Posts</span><span><b>{following.length}</b> Following</span><span><b>0</b> Followers</span></div><button onClick={()=>onNotice('Your full cinema profile is available from the Profile menu.')}>View profile <ArrowUpRight size={14}/></button></div></section>
        <section className="explore-suggest-card"><div className="explore-rail-title"><div><span className="eyebrow">YOUR NEXT CONNECTION</span><h3>People to follow</h3></div><Users size={18}/></div><label className="explore-people-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find people…"/></label>{people.map(person=><div className="explore-suggest-person" key={person.handle}><div className="explore-person-avatar">{person.initials}</div><div><b>{person.name}</b><span>@{person.handle}</span><small>{person.taste}</small></div><button className={following.includes(person.handle)?'following':''} onClick={()=>toggleFollow(person.handle)}>{following.includes(person.handle)?'Following':'Follow'}</button></div>)}{!people.length&&<p className="explore-no-people">No people found.</p>}</section>
        <section className="explore-trending-card"><span className="eyebrow">CINEMA CONVERSATIONS</span><h3>Trending topics</h3>{['#SciFiUniverse','#MarvelTimeline','#FilmPhotography'].map((topic,index)=><button key={topic} onClick={()=>onNotice('Showing conversations for '+topic+' soon.')}><b>{topic}</b><small>{['2.4k','1.8k','960'][index]} conversations</small></button>)}</section>
      </aside>
    </div>
  </section>;
}
