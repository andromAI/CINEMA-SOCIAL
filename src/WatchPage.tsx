import TmdbImage from './TmdbImage';
import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Clapperboard, Heart, Home, Play, Star, Trophy, X } from 'lucide-react';
import type { MediaItem } from './types';
import { getDetails, getMoveanMediaSources, imageUrl } from './api';
import UfoHlsPlayer from './UfoHlsPlayer';
import { supabase } from './supabase';

type Tab = 'trending' | 'popular' | 'recent' | 'ranking';
type Props = { trending: MediaItem[]; nowPlaying: MediaItem[]; onOpen: (item: MediaItem) => void };
const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const yearOf = (item: MediaItem) => (item.release_date || item.first_air_date || '').slice(0, 4);
const dateOf = (item: MediaItem) => item.release_date || item.first_air_date || '';

export default function WatchPage({ trending, nowPlaying, onOpen }: Props) {
  const [category, setCategory] = useState<'all' | 'movie' | 'tv' | 'animation'>('all');
  const [tab, setTab] = useState<Tab>('trending');
  const [heroIndex, setHeroIndex] = useState(0);
  const [trailerUrl, setTrailerUrl] = useState('');
  const [trailerMode, setTrailerMode] = useState<'hls' | 'embed'>('embed');
  const [trailerBusy, setTrailerBusy] = useState(false);
  const [videoKeys, setVideoKeys] = useState<Set<string>>(new Set());
  const [uploadedTitles, setUploadedTitles] = useState<MediaItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosError, setVideosError] = useState(false);
  useEffect(() => {
    let active = true;
    const loadPlayableTitles = async () => {
      setVideosLoading(true);
      setVideosError(false);
      if (!supabase) {
        if (active) { setVideoKeys(new Set()); setVideosError(true); setVideosLoading(false); }
        return;
      }
      const { data, error } = await supabase.from('admin_media_links')
        .select('media_id,media_type,title,url,source_type,poster_url')
        .eq('is_featured', true)
        .order('created_at', { ascending: false });
      if (!active) return;
      if (error) {
        setVideoKeys(new Set());
        setVideosError(true);
      } else {
        const playable = (data || []).filter((entry: { media_id: number; media_type: string; url: string | null; source_type?: string | null }) => {
          if (!entry.url) return false;
          try {
            const parsed = new URL(entry.url);
            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
          } catch { return false; }
          return entry.source_type === 'embed' || /\.mp4(?:$|[?#])/i.test(entry.url);
        });
        const keys = new Set(playable.map((entry: {media_id:number;media_type:string}) => entry.media_type + '-' + entry.media_id));
        setVideoKeys(keys);
        const records = await Promise.all(playable.map(async (entry: {media_id:number;media_type:'movie'|'tv';title:string;poster_url:string|null}) => {
          try {
            const details = await getDetails(entry.media_id, entry.media_type);
            return { ...details, media_type: entry.media_type };
          } catch {
            return { id: entry.media_id, title: entry.title, poster_path: entry.poster_url, media_type: entry.media_type, vote_average: 0 } as MediaItem;
          }
        }));
        if (active) setUploadedTitles(records);
      }
      if (active) setVideosLoading(false);
    };
    void loadPlayableTitles();
    return () => { active = false; };
  }, []);
  const source = useMemo(() => {
    const merged = [...uploadedTitles, ...trending, ...nowPlaying];
    const unique = new Map<string, MediaItem>();
    merged.forEach(item => {
      const key = (item.media_type || 'movie') + '-' + item.id;
      if (!unique.has(key)) unique.set(key, item);
    });
    return [...unique.values()].filter(item => videoKeys.has((item.media_type || 'movie') + '-' + item.id));
  }, [uploadedTitles, trending, nowPlaying, videoKeys]);
  const videoSource = source;
  const filtered = videoSource.filter(item => (category === 'all' || (category === 'animation' ? ((item as MediaItem & {genre_ids?: number[]}).genre_ids || []).includes(16) : item.media_type === category)));
  const sorted = useMemo(() => {
    const list = [...filtered];
    if (tab === 'ranking') return list.sort((a,b) => (b.vote_average || 0) - (a.vote_average || 0));
    if (tab === 'recent') return list.sort((a,b) => dateOf(b).localeCompare(dateOf(a)));
    if (tab === 'popular') return list.sort((a,b) => ((b as MediaItem & {popularity?:number}).popularity || 0) - ((a as MediaItem & {popularity?:number}).popularity || 0));
    return list;
  }, [filtered, tab]);
  const hero = sorted[heroIndex] || sorted[0];
  const heroImage = hero?.backdrop_path ? imageUrl(hero.backdrop_path, 'original') : hero?.poster_path ? imageUrl(hero.poster_path, 'w780') : '';
  const movies = sorted.filter(item => item.media_type !== 'tv');
  const series = sorted.filter(item => item.media_type === 'tv');
  const heroPicks = sorted.filter(item => item.media_type !== 'tv').slice(0, 6);
  const tabItems: {id:Tab;label:string;icon:typeof Home}[] = [
    {id:'trending',label:'Trending',icon:Home},
    {id:'popular',label:'Popular',icon:Heart},
    {id:'recent',label:'Recently added',icon:Bookmark},
    {id:'ranking',label:'Ranking',icon:Trophy}
  ];
  const row = (heading: string, eyebrow: string, items: MediaItem[]) => items.length ? <section className="watch-row"><div className="watch-row-heading"><div><span>{eyebrow}</span><h2>{heading}</h2></div><span className="watch-row-count">{items.length} TITLES</span></div><div className="watch-poster-track">{items.slice(0, 14).map((item,index) => <button className="watch-poster" key={item.media_type + '-' + item.id} onClick={() => onOpen(item)}><span className="watch-poster-image"><TmdbImage src={imageUrl(item.poster_path, 'w342') || ''} alt={titleOf(item)} loading="lazy"/>{tab === 'ranking' && <i className="watch-rank-number">#{index+1}</i>}</span><span className="watch-poster-meta"><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'SERIES' : 'MOVIE'} · {yearOf(item)}</small><i><Star size={11} fill="currentColor"/> {(item.vote_average || 0).toFixed(1)}</i></span></button>)}</div></section> : null;
  return <div className="watch-page">
    <aside className="watch-rail" aria-label="Watch shortcuts">
      <div className="watch-rail-logo"><Clapperboard size={19}/></div>
      {tabItems.map(item=>{const Icon=item.icon;return <button key={item.id} className={tab===item.id?'active':''} aria-label={item.label} title={item.label} onClick={()=>{setTab(item.id);setHeroIndex(0);}}><Icon size={19}/></button>;})}
      <button title="Watchlist" aria-label="Watchlist" onClick={()=>setTab('popular')}><Bookmark size={19}/></button>
    </aside>
    <div className="watch-main">
      <header className="watch-topline"><div className="watch-wordmark">MOVEAN <span>/ WATCH</span></div><nav className="watch-categories"><button className={category==='all'?'active':''} onClick={()=>{setCategory('all');setHeroIndex(0);}}>Now</button><button className={category==='movie'?'active':''} onClick={()=>{setCategory('movie');setHeroIndex(0);}}>Movies</button><button className={category==='tv'?'active':''} onClick={()=>{setCategory('tv');setHeroIndex(0);}}>Series</button><button className={category==='animation'?'active':''} onClick={()=>{setCategory('animation');setHeroIndex(0);}}>Cartoons</button></nav><div className="watch-account">◉ <span>MOVEAN</span></div></header>
      
      {videosLoading ? <div className="watch-empty">Loading titles with available videos…</div> : videosError ? <div className="watch-empty">Could not load the video catalog. Please refresh the page.</div> : !videoSource.length ? <div className="watch-empty">No titles with an available MOVEAN video yet.</div> : hero ? <section className="watch-hero" style={{backgroundImage:heroImage?'linear-gradient(90deg,rgba(5,7,12,.96) 0%,rgba(5,7,12,.72) 38%,rgba(5,7,12,.08) 100%),linear-gradient(0deg,#080a0f 0%,rgba(8,10,15,.12) 52%,transparent 75%),url('+heroImage+')':undefined}}><div className="watch-hero-content"><span className="watch-kicker">NOW SHOWING · {hero.media_type==='tv'?'SERIES':'MOVIE'}</span><h1>{titleOf(hero)}</h1><div className="watch-hero-subtitle">{yearOf(hero)} <span>·</span><Star size={14} fill="currentColor"/> {(hero.vote_average||0).toFixed(1)} <small>TMDB</small></div><p>{hero.overview||'Explore the story, discover its cast, and find viewing information for this title.'}</p><div className="watch-hero-actions"><button className="watch-primary" onClick={()=>onOpen(hero)}><Play size={16} fill="currentColor"/> Watch now</button><button className="watch-secondary" disabled={trailerBusy} onClick={async()=>{setTrailerBusy(true);try{const sources=await getMoveanMediaSources(hero.id,hero.media_type==='tv'?'tv':'movie');const selected=sources.find((video:{playerUrl:string;status?:string})=>Boolean(video.playerUrl)&&(!video.status||video.status==='ready'))||sources.find((video:{playerUrl:string})=>Boolean(video.playerUrl));if(selected){setTrailerMode(selected.playbackUrl?'hls':'embed');setTrailerUrl(selected.playbackUrl||selected.playerUrl);}else setTrailerUrl('none');}catch{setTrailerUrl('none');}finally{setTrailerBusy(false);}}}>{trailerBusy?'Loading…':'Trailer'}</button></div></div><div className="watch-hero-carousel"><div className="watch-carousel-label">Popular Movies</div><div className="watch-carousel-track">{heroPicks.map(item=><button key={item.media_type+'-'+item.id} className={'watch-carousel-poster'+(item.id===hero.id?' selected':'')} onClick={()=>{const next=sorted.findIndex(x=>x.id===item.id&&x.media_type===item.media_type);setHeroIndex(Math.max(0,next));}}><TmdbImage src={imageUrl(item.poster_path,'w342')} alt={titleOf(item)} loading="lazy"/><span>{titleOf(item)}</span></button>)}</div></div><div className="watch-hero-dots">{sorted.slice(0,5).map((item,index)=><button key={item.media_type+'-'+item.id} aria-label={'Feature '+titleOf(item)} className={index===heroIndex?'active':''} onClick={()=>setHeroIndex(index)}/>)}</div></section>:<div className="watch-empty">No titles found in this section yet.</div>}
      {!videosLoading && !videosError && videoSource.length > 0 && <>{row(tab==='ranking'?'Top Rated Movies':tab==='recent'?'Recently Added Movies':'Popular Movies',tab==='ranking'?'THE HIGHEST RATED TITLES':tab==='recent'?'FRESHLY ADDED TO THE CATALOG':'YOUR NEXT MOVIE NIGHT',movies)}
      {row(tab==='ranking'?'Top Rated Series':'Popular Series','SERIES WORTH STAYING FOR',series)}
      {row('More to explore','DISCOVER YOUR NEXT STORY',sorted)}</>}
      <div className="watch-bottom-nav" aria-label="Watch categories">{tabItems.map(item=>{const Icon=item.icon;return <button key={item.id} className={tab===item.id?'active':''} onClick={()=>{setTab(item.id);setHeroIndex(0);}}><Icon size={16}/><span>{item.label}</span></button>;})}<button className="watch-premium-link" onClick={()=>{setTab('ranking');setHeroIndex(0);}}><Star size={15}/><span>Premium</span></button></div>
      
    </div>
    {trailerUrl && <div className="watch-trailer-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)setTrailerUrl('');}}>{trailerUrl==='none'?<div className="watch-trailer-error"><button onClick={()=>setTrailerUrl('')} aria-label="Close"><X size={20}/></button><h3>Trailer unavailable</h3><p>No uploaded MOVEAN trailer is available for this title yet.</p></div>:trailerMode==='hls'?<div className="watch-trailer-dialog"><button onClick={()=>setTrailerUrl('')} aria-label="Close trailer"><X size={20}/></button><UfoHlsPlayer src={trailerUrl} poster={heroImage} title={hero ? titleOf(hero)+' trailer' : 'MOVEAN trailer'} description={hero?.overview || undefined} rating={hero?.vote_average || undefined} variant="trailer"/></div>:<div className="watch-trailer-dialog"><button onClick={()=>setTrailerUrl('')} aria-label="Close trailer"><X size={20}/></button><iframe src={trailerUrl} title="MOVEAN trailer" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/></div>}</div>}
  </div>;
}
