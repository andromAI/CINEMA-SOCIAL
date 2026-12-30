import { useMemo, useState } from 'react';
import { Bookmark, Clapperboard, Heart, Home, Play, Search, Star, Trophy } from 'lucide-react';
import type { MediaItem } from './types';
import { imageUrl } from './api';

type Tab = 'trending' | 'popular' | 'recent' | 'ranking';
type Props = { trending: MediaItem[]; nowPlaying: MediaItem[]; onOpen: (item: MediaItem) => void };
const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const yearOf = (item: MediaItem) => (item.release_date || item.first_air_date || '').slice(0, 4);
const dateOf = (item: MediaItem) => item.release_date || item.first_air_date || '';

export default function WatchPage({ trending, nowPlaying, onOpen }: Props) {
  const [category, setCategory] = useState<'all' | 'movie' | 'tv' | 'animation'>('all');
  const [tab, setTab] = useState<Tab>('trending');
  const [search, setSearch] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);
  const source = useMemo(() => {
    const merged = [...trending, ...nowPlaying];
    return merged.filter((item, index) => merged.findIndex(other => other.id === item.id && other.media_type === item.media_type) === index);
  }, [trending, nowPlaying]);
  const filtered = source.filter(item => (category === 'all' || (category === 'animation' ? ((item as MediaItem & {genre_ids?: number[]}).genre_ids || []).includes(16) : item.media_type === category)) && titleOf(item).toLowerCase().includes(search.toLowerCase()));
  const sorted = useMemo(() => {
    const list = [...filtered];
    if (tab === 'ranking') return list.sort((a,b) => (b.vote_average || 0) - (a.vote_average || 0));
    if (tab === 'recent') return list.sort((a,b) => dateOf(b).localeCompare(dateOf(a)));
    if (tab === 'popular') return list;
    return list;
  }, [filtered, tab]);
  const hero = sorted[heroIndex] || sorted[0] || source[0];
  const heroImage = hero?.backdrop_path ? imageUrl(hero.backdrop_path, 'original') : hero?.poster_path ? imageUrl(hero.poster_path, 'w780') : '';
  const movies = sorted.filter(item => item.media_type !== 'tv');
  const series = sorted.filter(item => item.media_type === 'tv');
  const tabItems: {id:Tab;label:string;icon:typeof Home}[] = [
    {id:'trending',label:'Trending',icon:Home},
    {id:'popular',label:'Popular',icon:Heart},
    {id:'recent',label:'Recently added',icon:Bookmark},
    {id:'ranking',label:'Ranking',icon:Trophy}
  ];
  const row = (heading: string, eyebrow: string, items: MediaItem[]) => items.length ? <section className="watch-row"><div className="watch-row-heading"><div><span>{eyebrow}</span><h2>{heading}</h2></div><span className="watch-row-count">{items.length} TITLES</span></div><div className="watch-poster-track">{items.slice(0, 14).map((item,index) => <button className="watch-poster" key={item.media_type + '-' + item.id} onClick={() => onOpen(item)}><span className="watch-poster-image"><img src={imageUrl(item.poster_path, 'w342') || ''} alt={titleOf(item)} loading="lazy"/>{tab === 'ranking' && <i className="watch-rank-number">#{index+1}</i>}</span><span className="watch-poster-meta"><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'SERIES' : 'MOVIE'} · {yearOf(item)}</small><i><Star size={11} fill="currentColor"/> {(item.vote_average || 0).toFixed(1)}</i></span></button>)}</div></section> : null;
  return <div className="watch-page">
    <aside className="watch-rail" aria-label="Watch shortcuts">
      <div className="watch-rail-logo"><Clapperboard size={19}/></div>
      {tabItems.map(item=>{const Icon=item.icon;return <button key={item.id} className={tab===item.id?'active':''} aria-label={item.label} title={item.label} onClick={()=>{setTab(item.id);setHeroIndex(0);}}><Icon size={19}/></button>;})}
      <button title="Watchlist" aria-label="Watchlist" onClick={()=>setTab('popular')}><Bookmark size={19}/></button>
    </aside>
    <div className="watch-main">
      <header className="watch-topline"><div className="watch-search"><Search size={16}/><input value={search} onChange={event => {setSearch(event.target.value);setHeroIndex(0);}} placeholder="Search movies and series…"/></div><div className="watch-wordmark">MOVEAN</div><nav className="watch-categories"><button className={category==='all'?'active':''} onClick={()=>setCategory('all')}>Now</button><button className={category==='movie'?'active':''} onClick={()=>setCategory('movie')}>Movies</button><button className={category==='tv'?'active':''} onClick={()=>setCategory('tv')}>Series</button><button className={category==='animation'?'active':''} onClick={()=>{setCategory('animation');setSearch('');}}>Cartoons</button></nav><div className="watch-account">◉ <span>MOVEAN</span></div></header>
      {hero ? <section className="watch-hero" style={{backgroundImage:heroImage?'linear-gradient(90deg,rgba(5,7,12,.97) 0%,rgba(5,7,12,.76) 37%,rgba(5,7,12,.08) 100%),linear-gradient(0deg,#080a0f 0%,transparent 45%),url('+heroImage+')':undefined}}><div className="watch-hero-content"><span className="watch-kicker">NOW SHOWING · {hero.media_type==='tv'?'SERIES':'MOVIE'}</span><h1>{titleOf(hero)}</h1><div className="watch-hero-subtitle">{yearOf(hero)} <span>·</span><Star size={14} fill="currentColor"/> {(hero.vote_average||0).toFixed(1)}</div><p>{hero.overview||'Explore the story, discover its cast, and find viewing information for this title.'}</p><div className="watch-hero-actions"><button className="watch-primary" onClick={()=>onOpen(hero)}><Play size={16} fill="currentColor"/> Watch now</button><button className="watch-secondary" onClick={()=>onOpen(hero)}>Details</button></div><div className="watch-hero-dots">{sorted.slice(0,5).map((item,index)=><button key={item.media_type+'-'+item.id} aria-label={'Feature '+titleOf(item)} className={index===heroIndex?'active':''} onClick={()=>setHeroIndex(index)}/>)}</div></div></section>:<div className="watch-empty">No titles found. Try another search.</div>}
      {row(tab==='ranking'?'Top Rated Movies':tab==='recent'?'Recently Added Movies':'Popular Movies',tab==='ranking'?'THE HIGHEST RATED TITLES':tab==='recent'?'FRESHLY ADDED TO THE CATALOG':'YOUR NEXT MOVIE NIGHT',movies)}
      {row(tab==='ranking'?'Top Rated Series':'Popular Series','SERIES WORTH STAYING FOR',series)}
      {row('More to explore','DISCOVER YOUR NEXT STORY',sorted)}
      <div className="watch-bottom-nav" aria-label="Watch categories">{tabItems.map(item=>{const Icon=item.icon;return <button key={item.id} className={tab===item.id?'active':''} onClick={()=>{setTab(item.id);setHeroIndex(0);}}><Icon size={16}/><span>{item.label}</span></button>;})}</div>
    </div>
  </div>;
}
