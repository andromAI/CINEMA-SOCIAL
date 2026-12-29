import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import AuthModal from './AuthModal';
import { supabase } from './supabase';
import { Bell, Bookmark, Clapperboard, Compass, Film, Flame, Heart, Home, Menu, MessageCircle, Play, Plus, Search, Send, Sparkles, Star, Tv, Users, X } from 'lucide-react';
import { getNowPlaying, getTrending, imageUrl, searchMedia } from './api';
import type { FeedPost, MediaItem } from './types';

const demoTrending: MediaItem[] = [
  { id: 1, title: 'Dune: Part Two', overview: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.', poster_path: null, vote_average: 8.2, release_date: '2024-02-27', media_type: 'movie' },
  { id: 2, title: 'The Batman', overview: 'When a sadistic serial killer begins murdering key political figures in Gotham, Batman is forced to investigate.', poster_path: null, vote_average: 7.7, release_date: '2022-03-01', media_type: 'movie' },
  { id: 3, name: 'The Last of Us', overview: 'Twenty years after modern civilization has been destroyed, Joel is tasked with smuggling Ellie out of a quarantine zone.', poster_path: null, vote_average: 8.6, first_air_date: '2023-01-15', media_type: 'tv' },
  { id: 4, title: 'Interstellar', overview: 'A team of explorers travels beyond this galaxy to discover whether mankind has a future among the stars.', poster_path: null, vote_average: 8.7, release_date: '2014-11-05', media_type: 'movie' },
  { id: 5, name: 'Severance', overview: 'Mark leads a team of employees whose memories have been surgically divided between work and personal life.', poster_path: null, vote_average: 8.4, first_air_date: '2022-02-17', media_type: 'tv' },
];
const demoPosts: FeedPost[] = [
  { id: 1, user: 'Maya Chen', handle: 'mayawatches', avatar: 'MC', time: '12 min ago', body: 'The sound design in this film deserves its own award. Every quiet moment feels enormous. Watched it again last night and somehow noticed even more details.', title: 'Dune: Part Two', rating: 9, likes: 248, comments: 32, poster: 'https://image.tmdb.org/t/p/w342/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg' },
  { id: 2, user: 'Noah Williams', handle: 'noahframes', avatar: 'NW', time: '38 min ago', body: 'A reminder that a great story does not need to explain everything. The atmosphere, pacing and performances do all the talking.', title: 'The Batman', rating: 8, likes: 186, comments: 19, poster: 'https://image.tmdb.org/t/p/w342/74xTEgt7R36Fpooo50r9T25onhq.jpg' },
  { id: 3, user: 'Sofia Laurent', handle: 'sofiascreen', avatar: 'SL', time: '1 hr ago', body: 'Just finished the season finale. I need a whole community to unpack what happened. No spoilers here — just pure admiration.', title: 'Severance', rating: 10, likes: 421, comments: 76, poster: 'https://image.tmdb.org/t/p/w342/lFf6LLrQjYldcZItzOkGmMMigP7.jpg' },
];
const fallbackPoster = (item: MediaItem) => item.media_type === 'tv' ? 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600' : 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=600';
const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';

export default function App() {
  const [active, setActive] = useState('Home');
  const [tab, setTab] = useState<'For you' | 'Following' | 'Discussions'>('For you');
  const [trending, setTrending] = useState<MediaItem[]>(demoTrending);
  const [nowPlaying, setNowPlaying] = useState<MediaItem[]>(demoTrending.slice(0, 4));
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MediaItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [notice, setNotice] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    getTrending().then(setTrending).catch(() => undefined);
    getNowPlaying().then(setNowPlaying).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!query.trim()) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchMedia(query).then(setResults).catch(() => setResults([])).finally(() => setSearching(false));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const feed = useMemo(() => demoPosts, []);
  const nav = [
    { label: 'Home', icon: Home }, { label: 'Discover', icon: Compass }, { label: 'Communities', icon: Users },
    { label: 'Watchlist', icon: Bookmark }, { label: 'Messages', icon: MessageCircle },
  ];
  const toggle = (list: number[], setter: (value: number[]) => void, id: number) => setter(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const showPlaceholder = (name: string) => { setActive(name); if (name !== 'Home' && name !== 'Discover') setNotice(`${name} is part of the next build phase.`); };

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#top" onClick={() => setActive('Home')}><span className="brand-mark"><Clapperboard size={19}/></span><span>CINEMA<span className="brand-light">SOCIAL</span></span></a>
      <div className="side-label">YOUR SPACE</div>
      <nav>{nav.map(item => <button key={item.label} className={`nav-item ${active === item.label ? 'active' : ''}`} onClick={() => showPlaceholder(item.label)}><item.icon size={18}/><span>{item.label}</span>{item.label === 'Messages' && <i className="nav-dot"/>}</button>)}</nav>
      <div className="side-label community-label">YOUR COMMUNITIES <button onClick={() => setNotice('Community creation is coming soon.')}><Plus size={15}/></button></div>
      <button className="community-link" onClick={() => setNotice('The Sci-Fi community is coming soon.')}><span className="community-icon purple">✦</span><span>Sci-Fi Universe</span><small>2.4k</small></button>
      <button className="community-link" onClick={() => setNotice('The Series Club is coming soon.')}><span className="community-icon orange">▣</span><span>Series Club</span><small>1.8k</small></button>
      <button className="community-link" onClick={() => setNotice('The Film Makers community is coming soon.')}><span className="community-icon blue">◈</span><span>Film Makers</span><small>960</small></button>
      <div className="sidebar-bottom"><div className="upgrade-card"><Sparkles size={17}/><strong>Your next movie obsession awaits.</strong><span>Find your people. Share your stories.</span><button onClick={() => setActive('Discover')}>Explore community <span>↗</span></button></div><button className="profile-mini" onClick={() => setNotice('Profile setup will be available after sign-in is connected.')}><div className="avatar avatar-you">A</div><span><b>Your profile</b><small>@filmlover</small></span><span className="more">•••</span></button></div>
    </aside>

    <main className="main-content" id="top">
      <header className="topbar"><div className="mobile-brand"><Clapperboard size={19}/> CINEMA SOCIAL</div><div className="search-wrap"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search movies, series, people..."/><kbd>⌘ K</kbd>{query && <button onClick={() => setQuery('')}><X size={15}/></button>}</div><div className="top-actions"><button className="icon-button" onClick={() => setNotice('You are all caught up!')} aria-label="Notifications"><Bell size={19}/><i/></button><button className="join-button" onClick={() => setAuthOpen(true)}>{user ? (user.email || 'Your account') : 'Join the community'} <span>↗</span></button></div></header>

      {query ? <section className="search-results"><div className="section-heading"><div><span className="eyebrow">SEARCH THE LIBRARY</span><h1>Results for “{query}”</h1></div><span className="muted">{searching ? 'Searching…' : `${results.length} results`}</span></div><div className="poster-grid">{results.map(item => <MediaCard key={`${item.media_type}-${item.id}`} item={item} onClick={() => setSelected(item)}/>)}</div>{!searching && !results.length && <div className="empty-state">{import.meta.env.VITE_TMDB_API_KEY ? 'No titles found. Try another search.' : 'Add your TMDB API key to .env.local to enable live search.'}</div>}</section> : <>
      <section className="welcome-row"><div><span className="eyebrow"><span className="live-dot"/> YOUR DAILY DOSE OF CINEMA</span><h1>Stories are better<br/><em>when shared.</em></h1><p>A place for film lovers to discover, discuss, and connect.</p></div><div className="welcome-art"><div className="art-glow"/><div className="film-frame frame-one"/><div className="film-frame frame-two"/><div className="art-ticket"><Clapperboard size={25}/><span>YOUR<br/>NEXT<br/><b>STORY</b></span></div><div className="art-star">✳</div></div></section>

      <section className="trending-section"><div className="section-heading"><div><span className="eyebrow"><Flame size={13}/> WHAT EVERYONE'S WATCHING</span><h2>Trending this week</h2></div><button className="text-link" onClick={() => setActive('Discover')}>Explore all <span>↗</span></button></div><div className="trending-row">{trending.slice(0, 5).map((item, index) => <button className="trending-card" key={`${item.media_type}-${item.id}`} onClick={() => setSelected(item)}><span className="trend-rank">0{index + 1}</span><img src={imageUrl(item.poster_path) || fallbackPoster(item)} alt={titleOf(item)} onError={e => { e.currentTarget.src = fallbackPoster(item); }}/><span className="trend-info"><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'SERIES' : 'FILM'} <span>·</span> <Star size={11} fill="currentColor"/> {(item.vote_average || 0).toFixed(1)}</small></span></button>)}</div></section>

      <div className="content-grid"><section className="feed-section"><div className="section-heading feed-heading"><div><span className="eyebrow">THE COMMUNITY</span><h2>Your feed</h2></div><button className="compose-button" onClick={() => setNotice('Posting will be enabled after Supabase is connected.')}><Plus size={16}/> Create post</button></div><div className="feed-tabs">{(['For you', 'Following', 'Discussions'] as const).map(item => <button className={tab === item ? 'selected' : ''} key={item} onClick={() => setTab(item)}>{item}</button>)}</div>
        <div className="posts">{feed.map(post => <article className="post-card" key={post.id}><div className="post-top"><div className="avatar">{post.avatar}</div><div className="post-user"><b>{post.user}</b><span>@{post.handle} <i>·</i> {post.time}</span></div><button className="post-more" onClick={() => setNotice('More post actions will be available soon.')}>•••</button></div><p className="post-body">{post.body}</p><button className="post-media" onClick={() => setNotice(`Opening ${post.title} details…`)}><img src={post.poster} alt={post.title}/><span className="media-meta"><small>RECENTLY WATCHED</small><b>{post.title}</b><span className="rating"><Star size={13} fill="currentColor"/> {post.rating}/10</span></span><span className="media-open"><Play size={15} fill="currentColor"/></span></button><div className="post-actions"><button className={liked.includes(post.id) ? 'is-liked' : ''} onClick={() => toggle(liked, setLiked, post.id)}><Heart size={17} fill={liked.includes(post.id) ? 'currentColor' : 'none'}/>{post.likes + (liked.includes(post.id) ? 1 : 0)}</button><button onClick={() => setNotice('Comments will be enabled after the community backend is connected.')}><MessageCircle size={17}/>{post.comments}</button><button onClick={() => setNotice('Share link copied (demo).')}><Send size={16}/>Share</button><button className="save-action" onClick={() => toggle(saved, setSaved, post.id)}><Bookmark size={17} fill={saved.includes(post.id) ? 'currentColor' : 'none'}/></button></div></article>)}</div>
      </section>
      <aside className="right-rail"><section className="rail-card"><div className="rail-heading"><div><span className="eyebrow">FRESH ON SCREEN</span><h3>Now playing</h3></div><Film size={18}/></div><div className="now-list">{nowPlaying.slice(0, 4).map(item => <button className="now-item" key={`${item.media_type}-${item.id}`} onClick={() => setSelected(item)}><img src={imageUrl(item.poster_path, 'w185') || fallbackPoster(item)} alt="" onError={e => { e.currentTarget.src = fallbackPoster(item); }}/><span><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'TV SERIES' : 'IN CINEMAS'}</small><i><Star size={11} fill="currentColor"/> {(item.vote_average || 0).toFixed(1)}</i></span></button>)}</div><button className="rail-link" onClick={() => setActive('Discover')}>See what's new <span>↗</span></button></section>
        <section className="rail-card community-card"><div className="rail-heading"><div><span className="eyebrow">FIND YOUR PEOPLE</span><h3>Popular communities</h3></div><Users size={18}/></div><div className="community-feature"><div className="community-cover cover-sci">✦</div><span><b>Sci-Fi Universe</b><small>2.4k members · Active now</small></span><button onClick={() => setNotice('Community joining will be available soon.')}>Join</button></div><div className="community-feature"><div className="community-cover cover-series">▣</div><span><b>Series Club</b><small>1.8k members · 24 online</small></span><button onClick={() => setNotice('Community joining will be available soon.')}>Join</button></div><button className="rail-link" onClick={() => setActive('Communities')}>Browse communities <span>↗</span></button></section>
        <section className="quote-card"><span>✳</span><p>“Cinema is a mirror that can change the world.”</p><small>— Diego Luna</small></section>
      </aside></div>
      <section className="now-strip"><div><span className="eyebrow"><Tv size={13}/> KEEP EXPLORING</span><h2>Find your next favourite.</h2><p>Thousands of stories. One place to talk about them.</p></div><button onClick={() => setActive('Discover')}>Discover titles <span>↗</span></button></section>
      </>}
      <footer className="footer"><span>© 2026 CINEMA SOCIAL</span><span>MADE FOR THE LOVE OF STORIES</span><span>About · Guidelines · Privacy</span></footer>
    </main>
    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><div className="detail-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}><X size={19}/></button><div className="detail-backdrop" style={{ backgroundImage: `linear-gradient(0deg,#10131a 0%,rgba(16,19,26,.1) 100%),url(${imageUrl(selected.backdrop_path, 'w1280') || imageUrl(selected.poster_path, 'w500')})` }}/><div className="detail-content"><span className="eyebrow">{selected.media_type === 'tv' ? 'SERIES' : 'FEATURE FILM'}</span><h2>{titleOf(selected)}</h2><div className="detail-rating"><Star size={15} fill="currentColor"/> {(selected.vote_average || 0).toFixed(1)} <span>·</span> {(selected.release_date || selected.first_air_date || '').slice(0, 4)}</div><p>{selected.overview || 'No synopsis is available for this title yet.'}</p><button className="join-button" onClick={() => { setSaved(old => old.includes(selected.id) ? old : [...old, selected.id]); setNotice('Added to your watchlist.'); setSelected(null); }}><Bookmark size={15}/> Add to watchlist</button></div></div></div>}
    {authOpen && <AuthModal user={user} onClose={() => setAuthOpen(false)} />}
     {notice && <div className="toast"><Sparkles size={16}/>{notice}<button onClick={() => setNotice('')}><X size={14}/></button></div>}
    <button className="mobile-menu" onClick={() => setNotice('Navigation menu is available in the desktop layout preview.')}><Menu size={20}/></button>
  </div>;
}

function MediaCard({ item, onClick }: { item: MediaItem; onClick: () => void }) {
  return <button className="result-card" onClick={onClick}><img src={imageUrl(item.poster_path) || fallbackPoster(item)} alt={titleOf(item)} onError={e => { e.currentTarget.src = fallbackPoster(item); }}/><span><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'SERIES' : 'FILM'} · {(item.release_date || item.first_air_date || '').slice(0, 4)}</small></span></button>;
}
