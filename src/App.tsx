import MoodHome from './MoodHome';
import AdminPanel, { FeaturedHomepageLinks } from './AdminPanel';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowUpRight, Menu, Bell, Bookmark, Clock3, Bot, Clapperboard, Compass, Film, Heart, Home, MessageCircle, Plus, Search, Send, Sparkles, Star, Users, X, LogOut, UserRound, Shield, BookOpen, LifeBuoy } from 'lucide-react';
import AuthModal from './AuthModal';
import MediaDetailPage from './MediaDetailPage';
import TalentStudioExplorer from './TalentStudioExplorer';
import PeopleStudiosPage from './PeopleStudiosPage';
import MoveanAI from './MoveanAI';
import CinemaLab from './CinemaLab';
import WatchPage from './WatchPage';
import { CommunityPage, MessagesPage } from './SocialPages';
import SocialNetworkPage from './SocialNetworkPage';
import MovieUniversePage from './MovieUniversePage';
import ViewedPage from './ViewedPage';
import AccountSettings from './AccountSettings';
import HelpSupportPage from './HelpSupportPage';
import { getLanguage, translate } from './i18n';
import { supabase } from './supabase';
import { discoverCatalog, getGenres, getNowPlaying, getTrending, imageUrl, searchMedia, searchPeople, searchCompanies, type PersonProfile, type CompanyProfile } from './api';
import type { Genre } from './api';
import type { FeedPost, MediaItem } from './types';

const demoTrending: MediaItem[] = [
  { id: 1, title: 'Dune: Part Two', overview: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.', poster_path: null, vote_average: 8.2, release_date: '2024-02-27', media_type: 'movie' },
  { id: 2, title: 'The Batman', overview: 'When a serial killer begins targeting political figures in Gotham, Batman is forced to investigate.', poster_path: null, vote_average: 7.7, release_date: '2022-03-01', media_type: 'movie' },
  { id: 3, name: 'The Last of Us', overview: 'A survivor is tasked with escorting a teenager across a dangerous world.', poster_path: null, vote_average: 8.6, first_air_date: '2023-01-15', media_type: 'tv' },
  { id: 4, title: 'Interstellar', overview: 'A team of explorers travels beyond this galaxy to discover whether mankind has a future among the stars.', poster_path: null, vote_average: 8.7, release_date: '2014-11-05', media_type: 'movie' },
  { id: 5, name: 'Severance', overview: 'Employees discover the consequences of separating work and personal memories.', poster_path: null, vote_average: 8.4, first_air_date: '2022-02-17', media_type: 'tv' },
];
const demoPosts: FeedPost[] = [
  { id: 1, user: 'Maya Chen', handle: 'mayawatches', avatar: 'MC', time: '12 min ago', body: 'The sound design in this film deserves its own award. Every quiet moment feels enormous.', title: 'Dune: Part Two', rating: 9, likes: 248, comments: 32, poster: 'https://image.tmdb.org/t/p/w342/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg' },
  { id: 2, user: 'Noah Williams', handle: 'noahframes', avatar: 'NW', time: '38 min ago', body: 'A reminder that a great story does not need to explain everything. The atmosphere does all the talking.', title: 'The Batman', rating: 8, likes: 186, comments: 19, poster: 'https://image.tmdb.org/t/p/w342/74xTEgt7R36Fpooo50r9T25onhq.jpg' },
];
const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const fallbackPoster = (item: MediaItem) => item.media_type === 'tv' ? 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600' : 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=600';
type Page = 'Home' | 'People & Studios' | 'MOVEAN AI' | 'Discover' | 'Cinema Lab' | 'Movie Universe' | 'Watch' | 'Watchlist' | 'Viewed' | 'Communities' | 'Explore' | 'Messages' | 'Profile' | 'Admin' | 'Help' | 'Support';

export default function App() {
  const [active, setActive] = useState<Page>('Home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [language, setLanguage] = useState(getLanguage);
  const [trending, setTrending] = useState<MediaItem[]>(demoTrending);
  const [nowPlaying, setNowPlaying] = useState<MediaItem[]>(demoTrending.slice(0, 4));
  const [query, setQuery] = useState('');
  const [menuQuery, setMenuQuery] = useState('');
  const [peopleResults, setPeopleResults] = useState<PersonProfile[]>([]);
  const [companyResults, setCompanyResults] = useState<CompanyProfile[]>([]);
  const [requestedProfile, setRequestedProfile] = useState<{kind:'person'|'company';id:number;name:string}|null>(null);
  const [results, setResults] = useState<MediaItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [watchlist, setWatchlist] = useState<MediaItem[]>([]);
  const [notice, setNotice] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);
  const [feedTab, setFeedTab] = useState<'For You'|'Friends'|'Following'|'Trending'>('For You');
  const [catalog, setCatalog] = useState<MediaItem[]>([]);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogPages, setCatalogPages] = useState(1);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogType, setCatalogType] = useState<'all' | 'movie' | 'tv'>('all');
  const [catalogGenre, setCatalogGenre] = useState('');
  const [catalogCompany, setCatalogCompany] = useState('');
  const [catalogActor, setCatalogActor] = useState('');
  const [catalogSort, setCatalogSort] = useState('popularity.desc');
  const [genres, setGenres] = useState<Genre[]>([]);
  const [watchlistQuery, setWatchlistQuery] = useState('');
  const [watchlistType, setWatchlistType] = useState<'all' | 'movie' | 'tv'>('all');
  const [watchlistSort, setWatchlistSort] = useState<'recent' | 'rating' | 'title' | 'year'>('recent');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('movean-recent-searches') || '[]').slice(0, 6); } catch { return []; }
  });


  useEffect(() => {
    const savedLanguage = getLanguage();
    const savedTheme = localStorage.getItem('movean-theme') || 'obsidian';
    setLanguage(savedLanguage);
    document.documentElement.lang = savedLanguage;
    document.documentElement.dir = savedLanguage === 'fa' || savedLanguage === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.moveanTheme = savedTheme;
    const updateLanguage = () => setLanguage(getLanguage());
    window.addEventListener('movean-language-change', updateLanguage);
    return () => window.removeEventListener('movean-language-change', updateLanguage);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !supabase) { setIsAdmin(false); return; }
    let cancelled = false;
    supabase.rpc('is_movean_admin').then(({ data, error }) => { if (!cancelled) { setIsAdmin(!error && data === true); if (error) setNotice('Admin access check failed. Run the latest admin-panel.sql in Supabase.'); } });
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    Promise.all([getGenres('movie'), getGenres('tv')]).then(([movies, shows]) => {
      const unique = new Map<number, Genre>();
      [...movies, ...shows].forEach(genre => unique.set(genre.id, genre));
      setGenres([...unique.values()].sort((a,b) => a.name.localeCompare(b.name)));
    }).catch(() => undefined);
    getTrending().then(setTrending).catch(() => undefined);
    getNowPlaying().then(setNowPlaying).catch(() => undefined);
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!user || !client) { setWatchlist([]); return; }
    const load = async () => {
      const displayName = String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Cinema member');
      setProfileName(displayName);
      const { error: profileError } = await client.from('profiles').upsert({
        id: user.id, email: user.email, display_name: displayName,
        avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (profileError) setNotice('Profile table is not ready. Run the supplied Supabase SQL setup.');
      const { error: socialProfileError } = await client.from('social_profiles').update({ display_name: displayName, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (socialProfileError && socialProfileError.code !== 'PGRST116') setNotice('Social profile migration is required to sync your public name.');
      const { data, error } = await client.from('user_watchlist').select('media_id, media_type, title, poster_path, vote_average, release_date, overview').eq('user_id', user.id).order('created_at', { ascending: false });
      if (!error && data) setWatchlist(data.map(row => ({ id: row.media_id, media_type: row.media_type, title: row.title, poster_path: row.poster_path, vote_average: row.vote_average, release_date: row.release_date, overview: row.overview } as MediaItem)));
    };
    void load();
  }, [user]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); setPeopleResults([]); setCompanyResults([]); setSearching(false); return; }
    if (!user) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const normalized = query.trim();
    const timer = window.setTimeout(() => {
      setRecentSearches(old => [normalized, ...old.filter(x => x.toLowerCase() !== normalized.toLowerCase())].slice(0, 6));
      Promise.all([searchMedia(normalized), searchPeople(normalized), searchCompanies(normalized)]).then(([media, people, companies]) => { setResults(media); setPeopleResults(people.slice(0,8)); setCompanyResults(companies.slice(0,8)); }).catch(() => { setResults([]); setPeopleResults([]); setCompanyResults([]); }).finally(() => setSearching(false));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, user]);

  useEffect(() => {
    if (!user || active !== 'Discover' || query) return;
    let cancelled = false;
    setCatalogLoading(true);
    const timer = window.setTimeout(() => {
      discoverCatalog({ type: catalogType, genre: catalogGenre, company: catalogCompany, actor: catalogActor, sort: catalogSort, page: catalogPage })
        .then(data => {
          if (cancelled) return;
          setCatalog(data.results);
          setCatalogPages(Math.min(data.total_pages || 1, 500));
          setCatalogTotal(data.total_results || 0);
        })
        .catch(() => { if (!cancelled) setNotice('Could not load the TMDB catalog. Check the TMDB access token and try again.'); })
        .finally(() => { if (!cancelled) setCatalogLoading(false); });
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [user, active, query, catalogType, catalogGenre, catalogCompany, catalogActor, catalogSort, catalogPage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && active === 'Discover') { event.preventDefault(); document.querySelector<HTMLInputElement>('.global-search input')?.focus(); }
      if (event.key === 'Escape') {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (query) setQuery('');
      }
      if (!typing && event.key.toLowerCase() === 'g') requireUser('Discover');
      if (!typing && event.key.toLowerCase() === 'w') requireUser('Watchlist');
    };
    const onScroll = () => setShowBackToTop(window.scrollY > 500);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('scroll', onScroll); };
  }, [mobileMenuOpen, query, user]);

  useEffect(() => {
    try { localStorage.setItem('movean-recent-searches', JSON.stringify(recentSearches.slice(0, 6))); } catch { /* storage can be disabled */ }
  }, [recentSearches]);

  const nav = [
    { label: 'Home' as Page, icon: Home }, { label: 'People & Studios' as Page, icon: UserRound }, { label: 'MOVEAN AI' as Page, icon: Bot }, { label: 'Discover' as Page, icon: Compass }, { label: 'Cinema Lab' as Page, icon: Sparkles }, { label: 'Movie Universe' as Page, icon: Clapperboard },
    { label: 'Explore' as Page, icon: Users }, { label: 'Watch' as Page, icon: Clapperboard }, { label: 'Watchlist' as Page, icon: Bookmark }, { label: 'Viewed' as Page, icon: Clock3 },
    { label: 'Messages' as Page, icon: MessageCircle }, { label: 'Profile' as Page, icon: UserRound }, { label: 'Help' as Page, icon: BookOpen }, { label: 'Support' as Page, icon: LifeBuoy }, ...(isAdmin ? [{ label: 'Admin' as Page, icon: Shield }] : []),
  ];
  const requireUser = (page: Page) => {
    if (page === 'Home' || page === 'People & Studios' || page === 'Help' || page === 'Support') { setActive(page); setQuery(''); setMobileMenuOpen(false); return; }
    if (!user) { setNotice('برای ورود به این بخش ابتدا ثبت‌نام یا وارد حساب شو.'); setAuthOpen(true); return; }
    setActive(page); setQuery(''); setMobileMenuOpen(false);
  };
  const openMedia = (item: MediaItem) => {
    if (!user) { setNotice('برای مشاهده جزئیات فیلم‌ها ابتدا وارد حساب شو.'); setAuthOpen(true); return; }
    setSelected(item);
    void supabase?.from('user_view_history').upsert({user_id:user.id,media_id:item.id,media_type:item.media_type||'movie',title:titleOf(item),poster_path:item.poster_path,vote_average:item.vote_average||0,release_date:item.release_date||item.first_air_date||null,overview:item.overview||'',viewed_at:new Date().toISOString()},{onConflict:'user_id,media_id,media_type'}).then(({error})=>{if(error)setNotice('Viewing history needs the viewing-history SQL migration.');});
  };
  const isSaved = (item: MediaItem) => watchlist.some(saved => saved.id === item.id && saved.media_type === item.media_type);
  const toggleWatchlist = async (item: MediaItem) => {
    if (!user || !supabase) { setAuthOpen(true); return; }
    if (isSaved(item)) {
      const { error } = await supabase.from('user_watchlist').delete().eq('user_id', user.id).eq('media_id', item.id).eq('media_type', item.media_type || 'movie');
      if (error) return setNotice('ذخیره‌گاه هنوز آماده نیست؛ SQL پروژه را در Supabase اجرا کن.');
      setWatchlist(old => old.filter(x => !(x.id === item.id && x.media_type === item.media_type)));
      setNotice('از فهرست تماشا حذف شد.');
    } else {
      const row = { user_id: user.id, media_id: item.id, media_type: item.media_type || 'movie', title: titleOf(item), poster_path: item.poster_path, vote_average: item.vote_average || 0, release_date: item.release_date || item.first_air_date || null, overview: item.overview || '' };
      const { error } = await supabase.from('user_watchlist').upsert(row, { onConflict: 'user_id,media_id,media_type' });
      if (error) return setNotice('ذخیره انجام نشد؛ SQL پروژه را در Supabase اجرا کن.');
      setWatchlist(old => [item, ...old]);
      setNotice('به فهرست تماشا اضافه شد.');
    }
  };
  const saveProfile = async () => {
    if (!user || !supabase) return;
    setProfileBusy(true);
    const { error } = await supabase.from('profiles').upsert({ id: user.id, email: user.email, display_name: profileName.trim() || 'Cinema member', updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (!error) {
      const { error: socialError } = await supabase.from('social_profiles').update({ display_name: profileName.trim() || 'Cinema member', updated_at: new Date().toISOString() }).eq('id', user.id);
      if (socialError) { setProfileBusy(false); setNotice('نام حساب ذخیره شد اما پروفایل اجتماعی نیاز به SQL جدید دارد.'); return; }
    }
    setProfileBusy(false);
    setNotice(error ? 'ذخیره پروفایل انجام نشد؛ SQL را بررسی کن.' : 'پروفایل ذخیره شد.');
  };
  const pageTitle = active === 'People & Studios' ? translate('People & Studios', language) : active === 'MOVEAN AI' ? 'MOVEAN AI' : active === 'Discover' ? translate('Discover', language) : active === 'Cinema Lab' ? 'Cinema Lab' : active === 'Movie Universe' ? translate('Movie Universe', language) : active === 'Watch' ? translate('Watch', language) : active === 'Watchlist' ? translate('Your watchlist', language) : active === 'Viewed' ? translate('Viewed', language) : active === 'Communities' ? translate('Your communities', language) : active === 'Explore' ? translate('Explore', language) : active === 'Messages' ? translate('Messages', language) : active === 'Help' ? 'Help Center' : active === 'Support' ? 'Support' : translate('Your profile', language);

  return <div className={active === 'Watch' ? 'app-shell watch-mode' + (mobileMenuOpen ? ' watch-sidebar-open' : '') : 'app-shell'}>
    {mobileMenuOpen && <button className="mobile-menu-backdrop" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)}/>}
    <aside id="primary-sidebar" className={"sidebar " + (mobileMenuOpen ? "sidebar-open" : "")}>
      <a className="brand" href="#top" onClick={() => requireUser('Home')}><span className="brand-mark"><Clapperboard size={19}/></span><span>MOVEAN</span></a>
      <div className="search-wrap menu-search"><Search size={17}/><input value={menuQuery} onChange={e=>setMenuQuery(e.target.value)} placeholder={translate('Find a menu item...', language)}/><kbd>MENU</kbd>{menuQuery && <button onClick={()=>setMenuQuery('')}><X size={14}/></button>}</div>{recentSearches.length>0&&<div className="menu-history"><div><b>{translate('Recent searches', language)}</b><button onClick={()=>{setRecentSearches([]);localStorage.removeItem('movean-recent-searches');}}>{translate('Clear all', language)}</button></div>{recentSearches.map(r=><span className="recent-search-chip" key={r}><button onClick={()=>{setQuery(r);setMobileMenuOpen(false);}}>{r}</button><button aria-label={`Remove ${r}`} onClick={()=>setRecentSearches(old=>old.filter(x=>x!==r))}>×</button></span>)}</div>}<button className="menu-surprise" onClick={()=>{const item=trending[Math.floor(Math.random()*trending.length)];if(item)openMedia(item);setMobileMenuOpen(false);}}>✦ {translate('Surprise me with a title', language)}</button><div className="side-label">YOUR SPACE</div>
      <nav>{nav.filter(item=>item.label.toLowerCase().includes(menuQuery.toLowerCase()) || translate(item.label === 'Discover' ? 'Directory' : item.label, language).toLowerCase().includes(menuQuery.toLowerCase())).map(item => <button key={item.label} className={`nav-item ${active === item.label ? 'active' : ''}`} onClick={() => requireUser(item.label)}><item.icon size={18}/><span>{translate(item.label === 'Discover' ? 'Directory' : item.label, language)}</span>{item.label !== 'Home' && !user && <i className="nav-dot"/>}</button>)}</nav>{menuQuery && !nav.some(item=>item.label.toLowerCase().includes(menuQuery.toLowerCase())) && <p className="menu-no-results">No matching menu item.</p>}
      <div className="side-label community-label">{translate('Your communities', language)} <button onClick={() => requireUser('Communities')}><Plus size={15}/></button></div>
      {[['Sci-Fi Universe','2.4k','purple'],['Series Club','1.8k','orange'],['Film Makers','960','blue']].filter(([name])=>String(name).toLowerCase().includes(menuQuery.toLowerCase())).map(([name,count,color])=><button key={name} className="community-link" onClick={()=>requireUser('Communities')}><span className={`community-icon ${color}`}>✦</span><span>{name}</span><small>{count}</small></button>)}
      <div className="sidebar-bottom"><div className="upgrade-card"><Sparkles size={17}/><strong>{translate('Your next movie obsession awaits.', language)}</strong><span>{translate('Find your people. Share your stories.', language)}</span><button onClick={() => requireUser('Discover')}>{translate('Explore community', language)} <ArrowUpRight size={13}/></button></div><div className="profile-mini-wrap"><button className="profile-mini" onClick={() => user ? requireUser('Profile') : setAuthOpen(true)}><div className="avatar avatar-you">{(profileName || user?.email || 'A').slice(0,1).toUpperCase()}</div><span><b>{user ? profileName : translate('Your profile', language)}</b><small>{user ? user.email : 'Sign in to join'}</small></span></button><button className="profile-more-button" aria-label="Account settings" title="Account settings" onClick={() => user ? setAccountSettingsOpen(true) : setAuthOpen(true)}>•••</button></div></div>
    </aside>
    <main className="main-content" id="top">
      <header className="topbar"><button className="mobile-menu-toggle" aria-label="Open navigation menu" aria-controls="primary-sidebar" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)}><Menu size={21}/></button><div className="mobile-brand"><Clapperboard size={19}/> MOVEAN</div>{active === 'Discover' && <div className="global-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} onFocus={()=>{if(!user){setAuthOpen(true);setQuery('');}}} placeholder={translate('Search films, series, actors, studios...', language)} aria-label="Search Discover"/><kbd>⌘ K</kbd>{query&&<button aria-label="Clear search" onClick={()=>setQuery('')}><X size={15}/></button>}</div>}<nav className="top-pills" aria-label="Sections"><button className={active === 'Home' ? 'on' : ''} onClick={() => requireUser('Home')}>{translate('Home', language)}</button>{([['movie', 'Movies'], ['tv', 'TV shows'], ['all', 'Directory']] as const).map(([type, label]) => <button key={type} className={active === 'Discover' && catalogType === type ? 'on' : ''} onClick={() => { setCatalogType(type); setCatalogPage(1); requireUser('Discover'); }}>{translate(label, language)}</button>)}</nav><div className="top-actions"><button className="icon-button" onClick={() => user ? setNotice('You are all caught up!') : setAuthOpen(true)} aria-label={translate('Notifications', language)}><Bell size={19}/></button><button className="join-button" onClick={() => user ? requireUser('Profile') : setAuthOpen(true)}>{user ? translate('My profile', language) : translate('Join the community', language)} <ArrowUpRight size={14}/></button></div></header>

      {!user && active === 'Home' && !query ? <>
        <MoodHome onOpen={openMedia}/>
        <FeaturedHomepageLinks/>
        <TalentStudioExplorer onOpenMedia={openMedia} requestedProfile={requestedProfile} onProfileRequestHandled={()=>setRequestedProfile(null)}/>
      </> : null}

      {user && query ? <section className="search-results"><div className="section-heading"><div><span className="eyebrow">MOVEAN GLOBAL SEARCH</span><h1>Results for “{query}”</h1><p>Films, series, actors and production companies — including close matches.</p></div><span className="muted">{searching ? 'Searching…' : `${results.length+peopleResults.length+companyResults.length} results`}</span></div><h2 className="search-group-title">Films &amp; series</h2><div className="poster-grid">{results.map(item => <MediaCard key={`${item.media_type}-${item.id}`} item={item} onClick={() => openMedia(item)}/>)}</div><h2 className="search-group-title">Actors &amp; filmmakers</h2><div className="directory-search-grid">{peopleResults.map(person=><button key={person.id} onClick={()=>{setRequestedProfile({kind:'person',id:person.id,name:person.name});setActive('Home');setQuery('');setMobileMenuOpen(false);}}><span className="directory-avatar">{person.profile_path?<img src={imageUrl(person.profile_path,'w185')} alt=""/>:<UserRound size={22}/>}</span><b>{person.name}</b><small>{person.known_for_department||'Film professional'}</small></button>)}</div><h2 className="search-group-title">Production companies</h2><div className="directory-search-grid">{companyResults.map(company=><button key={company.id} onClick={()=>{setRequestedProfile({kind:'company',id:company.id,name:company.name});setActive('Home');setQuery('');setMobileMenuOpen(false);}}><span className="directory-avatar">{company.logo_path?<img src={imageUrl(company.logo_path,'w185')} alt=""/>:<Film size={22}/>}</span><b>{company.name}</b><small>{company.origin_country||'Production company'}</small></button>)}</div>{!searching&&!results.length&&!peopleResults.length&&!companyResults.length&&<div className="empty-state">No close matches found. Try a shorter title or another spelling.</div>}</section> : null}

      {user && !query && active === 'Home' ? <>
        <MoodHome onOpen={openMedia}/>
        <TalentStudioExplorer onOpenMedia={openMedia}/>
        <div className="content-grid"><section className="feed-section"><div className="section-heading"><div><span className="eyebrow">THE COMMUNITY</span><h2>Your feed</h2></div><button className="compose-button" onClick={()=>requireUser('Explore')}><Plus size={16}/> Create post</button></div><div className="movean-feed-tabs" role="tablist" aria-label="Community feed"><button role="tab" aria-selected={feedTab==='For You'} className={feedTab==='For You'?'selected':''} onClick={()=>setFeedTab('For You')}>For You</button><button role="tab" aria-selected={feedTab==='Friends'} className={feedTab==='Friends'?'selected':''} onClick={()=>setFeedTab('Friends')}>Friends</button><button role="tab" aria-selected={feedTab==='Following'} className={feedTab==='Following'?'selected':''} onClick={()=>setFeedTab('Following')}>Following</button><button role="tab" aria-selected={feedTab==='Trending'} className={feedTab==='Trending'?'selected':''} onClick={()=>setFeedTab('Trending')}>Trending</button></div><div className="movean-stories"><button className="movean-story-add" onClick={()=>setNotice('Story creation is coming next.')}><span>+</span><small>Add story</small></button>{demoPosts.map(post=><button className="movean-story" key={post.id} onClick={()=>setNotice('Stories will be available when community profiles are connected.')}><span className="movean-story-ring"><span className="avatar">{post.avatar}</span></span><small>{post.user.split(' ')[0]}</small></button>)}</div><div className="posts">{(feedTab==='Following'?[]:feedTab==='Friends'?demoPosts.slice(0,1):feedTab==='Trending'?[...demoPosts].sort((a,b)=>b.likes-a.likes):demoPosts).map(post=><article className="post-card" key={post.id}><div className="post-top"><div className="avatar">{post.avatar}</div><div className="post-user"><b>{post.user}</b><span>@{post.handle} · {post.time}</span></div></div><p className="post-body">{post.body}</p><div className="post-actions"><button className={liked.includes(post.id)?'is-liked':''} onClick={()=>setLiked(old=>old.includes(post.id)?old.filter(x=>x!==post.id):[...old,post.id])}><Heart size={17} fill={liked.includes(post.id)?'currentColor':'none'}/>{post.likes+(liked.includes(post.id)?1:0)}</button><button onClick={()=>setNotice('Comments are coming next.')}><MessageCircle size={17}/>{post.comments}</button><button onClick={()=>setNotice('Share is coming next.')}><Send size={16}/>Share</button></div></article>)}</div>{feedTab==='Following'&&<div className="movean-following-empty"><Users size={24}/><b>Your Following feed</b><span>Posts from people you follow will appear here.</span><button onClick={()=>requireUser('Discover')}>Explore people and films <ArrowUpRight size={14}/></button></div>}</section><aside className="right-rail"><section className="rail-card"><div className="rail-heading"><div><span className="eyebrow">FRESH ON SCREEN</span><h3>Now playing</h3></div><Film size={18}/></div><div className="now-list">{nowPlaying.slice(0,4).map(item=><button className="now-item" key={item.id} onClick={()=>openMedia(item)}><img src={imageUrl(item.poster_path,'w185')||fallbackPoster(item)} alt=""/><span><b>{titleOf(item)}</b><small>{item.media_type==='tv'?'TV SERIES':'IN CINEMAS'}</small><i><Star size={11} fill="currentColor"/> {(item.vote_average||0).toFixed(1)}</i></span></button>)}</div></section></aside></div>
      </> : null}

      {!query && active === 'People & Studios' ? <PeopleStudiosPage onOpenMedia={openMedia}/> : null}
      {user && !query && active === 'MOVEAN AI' ? <MoveanAI user={user}/> : null}

      {user && !query && active === 'Discover' ? <section className="page-section discover-page">
        <div className="section-heading"><div><span className="eyebrow">THE TMDB GLOBAL LIBRARY</span><h1>Explore films &amp; series</h1><p>Browse the catalog and narrow it down by genre, studio, cast, and popularity.</p></div><span className="catalog-total">{catalogTotal.toLocaleString()} TITLES</span></div>
        <div className="catalog-filters">
          <label>Type<select value={catalogType} onChange={e=>{setCatalogType(e.target.value as 'all'|'movie'|'tv');setCatalogPage(1);}}><option value="all">Movies &amp; series</option><option value="movie">Movies</option><option value="tv">TV series</option></select></label>
          <label>Genre<select value={catalogGenre} onChange={e=>{setCatalogGenre(e.target.value);setCatalogPage(1);}}><option value="">All genres</option>{genres.map(genre=><option key={genre.id} value={genre.id}>{genre.name}</option>)}</select></label>
          <label>Production company<input value={catalogCompany} onChange={e=>{setCatalogCompany(e.target.value);setCatalogPage(1);}} placeholder="e.g. Warner Bros."/></label>
          <label>Actor / cast member<input value={catalogActor} onChange={e=>{setCatalogActor(e.target.value);setCatalogPage(1);}} placeholder="e.g. Zendaya"/></label>
          <label>Sort by<select value={catalogSort} onChange={e=>{setCatalogSort(e.target.value);setCatalogPage(1);}}><option value="popularity.desc">Most popular</option><option value="vote_average.desc">Highest rated</option><option value="primary_release_date.desc">Newest releases</option><option value="revenue.desc">Highest revenue</option><option value="original_title.asc">Title A–Z</option></select></label>
          <button className="clear-filters" onClick={()=>{setCatalogType('all');setCatalogGenre('');setCatalogCompany('');setCatalogActor('');setCatalogSort('popularity.desc');setCatalogPage(1);}}>Clear filters</button>
        </div>
        <div className="catalog-status"><span>{catalogLoading ? 'Loading catalog…' : 'Page ' + catalogPage + ' of ' + catalogPages}</span><span>Results supplied by TMDB</span></div>
        {catalogLoading ? <div className="catalog-loading"><span className="loading-ring"/> Loading titles…</div> : catalog.length ? <div className="poster-grid">{catalog.map(item=><MediaCard key={item.media_type + '-' + item.id} item={item} onClick={()=>openMedia(item)}/>)}</div> : <div className="empty-panel"><Film size={28}/><h2>No titles match these filters.</h2><p>Try a different studio, cast member, or genre.</p></div>}
        <div className="catalog-pagination"><button disabled={catalogPage<=1||catalogLoading} onClick={()=>setCatalogPage(p=>Math.max(1,p-1))}>Previous</button><span>{catalogPage} / {catalogPages}</span><button disabled={catalogPage>=catalogPages||catalogLoading} onClick={()=>setCatalogPage(p=>Math.min(catalogPages,p+1))}>Next page <ArrowUpRight size={13}/></button></div>
      </section> : null}
      {user && !query && active === 'Movie Universe' ? <MovieUniversePage watchlist={watchlist} onOpen={openMedia} onSave={item=>void toggleWatchlist(item)}/> : null}
      {user && !query && active === 'Viewed' ? <ViewedPage user={user} onOpen={openMedia}/> : null}
      {user && !query && active === 'Watch' ? <WatchPage trending={trending} nowPlaying={nowPlaying} onOpen={openMedia}/> : null}
      {user && !query && active === 'Cinema Lab' ? <CinemaLab trending={trending} watchlist={watchlist} onOpenMedia={openMedia} onSave={item=>void toggleWatchlist(item)}/> : null}
      {user && !query && active === 'Watchlist' ? <section className="page-section watchlist-page"><div className="section-heading"><div><span className="eyebrow">SAVED TO YOUR ACCOUNT</span><h1>{pageTitle}</h1><p>{watchlist.length} saved {watchlist.length === 1 ? 'title' : 'titles'} · synced to your account</p></div><button className="watchlist-export" onClick={() => { const rows = [['Title','Type','Year','Rating'], ...watchlist.map(item => [titleOf(item), item.media_type || 'movie', (item.release_date || item.first_air_date || '').slice(0,4), item.vote_average || 0])]; const csv = rows.map(row => row.map(value => '"'+String(value).replace(/"/g,'""')+'"').join(',')).join('\\n'); const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); const link = document.createElement('a'); link.href=url; link.download='movean-watchlist.csv'; link.click(); URL.revokeObjectURL(url); }} disabled={!watchlist.length}>Export CSV ↗</button></div>
        {watchlist.length ? <><div className="watchlist-toolbar"><label><Search size={15}/><input value={watchlistQuery} onChange={e=>setWatchlistQuery(e.target.value)} placeholder="Find in your watchlist…"/></label><div className="watchlist-types"><button className={watchlistType==='all'?'active':''} onClick={()=>setWatchlistType('all')}>All <b>{watchlist.length}</b></button><button className={watchlistType==='movie'?'active':''} onClick={()=>setWatchlistType('movie')}>Films</button><button className={watchlistType==='tv'?'active':''} onClick={()=>setWatchlistType('tv')}>Series</button></div><select value={watchlistSort} onChange={e=>setWatchlistSort(e.target.value as typeof watchlistSort)} aria-label="Sort watchlist"><option value="recent">Recently saved</option><option value="rating">Highest rated</option><option value="title">Title A–Z</option><option value="year">Release year</option></select></div>
        {(() => { const filtered = watchlist.filter(item => (watchlistType==='all'||item.media_type===watchlistType) && titleOf(item).toLowerCase().includes(watchlistQuery.toLowerCase())).sort((a,b)=>watchlistSort==='rating'?(b.vote_average||0)-(a.vote_average||0):watchlistSort==='title'?titleOf(a).localeCompare(titleOf(b)):watchlistSort==='year'?(b.release_date||b.first_air_date||'').localeCompare(a.release_date||a.first_air_date||''):0); return filtered.length ? <><div className="watchlist-summary">Showing {filtered.length} of {watchlist.length} saved titles</div><div className="poster-grid">{filtered.map(item=><MediaCard key={item.media_type+'-'+item.id} item={item} onClick={()=>openMedia(item)}/>)}</div></> : <div className="empty-panel"><Search size={25}/><h2>No matching titles</h2><p>Try another title or clear your filters.</p><button className="clear-filters" onClick={()=>{setWatchlistQuery('');setWatchlistType('all');}}>Clear watchlist filters</button></div>; })()}</> : <div className="empty-panel"><Bookmark size={28}/><h2>Your watchlist is waiting.</h2><p>Save films and series to find them here on any device.</p><button className="join-button" onClick={()=>requireUser('Discover')}>Explore titles <ArrowUpRight size={14}/></button></div>}
      </section> : null}
      {user && !query && active === 'Profile' ? <section className="page-section"><div className="section-heading"><div><span className="eyebrow">YOUR CINEMA IDENTITY</span><h1>{pageTitle}</h1></div></div><div className="profile-panel"><div className="profile-avatar-large">{profileName.slice(0,1).toUpperCase() || 'C'}</div><label>Display name<input value={profileName} onChange={e=>setProfileName(e.target.value)} /></label><label>Email<input value={user.email || ''} readOnly/></label><button className="join-button" disabled={profileBusy} onClick={saveProfile}>{profileBusy?'Saving…':'Save profile'}</button><button className="signout-button" onClick={async()=>{await supabase?.auth.signOut();setActive('Home');setQuery('');}}><LogOut size={15}/> Sign out</button></div></section> : null}
      {user && !query && active === 'Explore' ? <SocialNetworkPage user={user} onNotice={setNotice}/> : null}
      {user && !query && active === 'Communities' ? <CommunityPage user={user} onNotice={setNotice}/> : null}
      {user && !query && active === 'Messages' ? <MessagesPage user={user} onNotice={setNotice}/> : null}
      {!query && (active === 'Help' || active === 'Support') ? <HelpSupportPage user={user} onSignIn={()=>setAuthOpen(true)} onNotice={setNotice}/> : null}
      {user && isAdmin && !query && active === 'Admin' ? <AdminPanel user={user}/> : null}

      <footer className="footer"><span>© 2026 MOVEAN</span><span>MADE FOR THE LOVE OF STORIES</span><span>About · Guidelines · Privacy</span></footer>
    </main>
    {selected && user && <MediaDetailPage item={selected} user={user} onBack={() => setSelected(null)} onNotice={setNotice} onToggleWatchlist={toggleWatchlist} saved={isSaved(selected)} onWatchInMovean={openMedia}/>}
    {accountSettingsOpen && user && <AccountSettings user={user} displayName={profileName} onDisplayName={setProfileName} onClose={()=>setAccountSettingsOpen(false)} onNotice={setNotice} onSignOut={async()=>{await supabase?.auth.signOut();setAccountSettingsOpen(false);setActive('Home');setQuery('');}}/>}
    {authOpen && <AuthModal user={user} onClose={()=>setAuthOpen(false)}/>}
    {showBackToTop && <button className="back-to-top" aria-label="Back to top" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>↑</button>}
    {notice && <div className="toast"><Sparkles size={16}/>{notice}<button onClick={()=>setNotice('')}><X size={14}/></button></div>}
  </div>;
}

function MediaCard({item,onClick}:{item:MediaItem;onClick:()=>void}) {
  return <button className="result-card" onClick={onClick}><img src={imageUrl(item.poster_path)||fallbackPoster(item)} alt={titleOf(item)} loading="lazy" onError={e=>{e.currentTarget.src=fallbackPoster(item);}}/><span><b>{titleOf(item)}</b><small>{item.media_type==='tv'?'SERIES':'FILM'} · {(item.release_date||item.first_air_date||'').slice(0,4)}</small></span></button>;
}
