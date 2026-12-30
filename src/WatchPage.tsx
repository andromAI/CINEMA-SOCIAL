import { useMemo, useState } from 'react';
import { ArrowRight, Clapperboard, Play, Search, Star, Tv } from 'lucide-react';
import type { MediaItem } from './types';
import { imageUrl } from './api';

type Props = { trending: MediaItem[]; nowPlaying: MediaItem[]; onOpen: (item: MediaItem) => void };
const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const yearOf = (item: MediaItem) => (item.release_date || item.first_air_date || '').slice(0, 4);

export default function WatchPage({ trending, nowPlaying, onOpen }: Props) {
  const [category, setCategory] = useState<'all' | 'movie' | 'tv'>('all');
  const [search, setSearch] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);
  const source = useMemo(() => {
    const merged = [...trending, ...nowPlaying];
    return merged.filter((item, index) => merged.findIndex(other => other.id === item.id && other.media_type === item.media_type) === index);
  }, [trending, nowPlaying]);
  const filtered = source.filter(item => (category === 'all' || item.media_type === category) && titleOf(item).toLowerCase().includes(search.toLowerCase()));
  const hero = filtered[heroIndex] || filtered[0] || source[0];
  const movies = source.filter(item => item.media_type !== 'tv');
  const series = source.filter(item => item.media_type === 'tv');
  const heroImage = hero?.backdrop_path ? imageUrl(hero.backdrop_path, 'original') : hero?.poster_path ? imageUrl(hero.poster_path, 'w780') : '';
  const row = (heading: string, eyebrow: string, items: MediaItem[]) => items.length ? <section className="watch-row"><div className="watch-row-heading"><div><span>{eyebrow}</span><h2>{heading}</h2></div><button onClick={() => setCategory(heading === 'Popular Series' ? 'tv' : 'all')}>Explore <ArrowRight size={14}/></button></div><div className="watch-poster-track">{items.slice(0, 12).map(item => <button className="watch-poster" key={item.media_type + '-' + item.id} onClick={() => onOpen(item)}><img src={imageUrl(item.poster_path, 'w342') || ''} alt={titleOf(item)} loading="lazy"/><span className="watch-poster-meta"><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'SERIES' : 'MOVIE'} · {yearOf(item)}</small><i><Star size={11} fill="currentColor"/> {(item.vote_average || 0).toFixed(1)}</i></span></button>)}</div></section> : null;
  return <div className="watch-page">
    <div className="watch-topline"><div className="watch-brand"><Clapperboard size={17}/> MOVEAN <span>/ WATCH</span></div><div className="watch-categories"><button className={category === 'all' ? 'active' : ''} onClick={() => setCategory('all')}>All</button><button className={category === 'movie' ? 'active' : ''} onClick={() => setCategory('movie')}>Movies</button><button className={category === 'tv' ? 'active' : ''} onClick={() => setCategory('tv')}>Series</button></div><label className="watch-search"><Search size={16}/><input value={search} onChange={event => {setSearch(event.target.value);setHeroIndex(0);}} placeholder="Search titles…"/></label></div>
    {hero ? <section className="watch-hero" style={{backgroundImage: heroImage ? 'linear-gradient(90deg,rgba(5,7,12,.98) 0%,rgba(5,7,12,.82) 37%,rgba(5,7,12,.18) 100%),linear-gradient(0deg,#080a0f 0%,transparent 48%),url(' + heroImage + ')' : undefined}}><div className="watch-hero-content"><span className="watch-kicker">MOVEAN FEATURED · {hero.media_type === 'tv' ? 'SERIES' : 'MOVIE'}</span><h1>{titleOf(hero)}</h1><div className="watch-hero-subtitle">{yearOf(hero)} <span>·</span> <Star size={14} fill="currentColor"/> {(hero.vote_average || 0).toFixed(1)}</div><p>{hero.overview || 'Discover a new story, explore its details, and add it to your personal watchlist.'}</p><div className="watch-hero-actions"><button className="watch-primary" onClick={() => onOpen(hero)}><Play size={16} fill="currentColor"/> Watch now</button><button className="watch-secondary" onClick={() => onOpen(hero)}>View details</button></div><div className="watch-hero-dots">{filtered.slice(0, 5).map((item, index) => <button key={item.media_type + '-' + item.id} aria-label={'Feature ' + titleOf(item)} className={item.id === hero.id && item.media_type === hero.media_type ? 'active' : ''} onClick={() => setHeroIndex(index)}/>)}</div></div></section> : <div className="watch-empty">No titles found. Try another search.</div>}
    {row('Popular Movies', 'HAND-PICKED FOR YOUR NEXT NIGHT', movies)}
    {row('Popular Series', 'STORIES WORTH STAYING FOR', series)}
    {row('Trending now', 'WHAT THE COMMUNITY IS EXPLORING', source)}
    <div className="watch-disclaimer"><Tv size={15}/> Availability depends on the title. Open a title to see its details and available viewing options.</div>
  </div>;
}
