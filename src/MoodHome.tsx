import TmdbImage from './TmdbImage';
import { useEffect, useState } from 'react';
import { getPicks, getProviders, getTrending, imageUrl, explainTmdbError, type Provider } from './api';
import type { MediaItem } from './types';

const moods = [['😄', 'Cheerful', 35], ['🥹', 'Emotional', 18], ['😱', 'On edge', 53], ['🤯', 'Curious', 878], ['🥰', 'Romantic', 10749], ['🔥', 'Pumped', 28]] as const;

export default function MoodHome({ onOpen }: { onOpen: (m: MediaItem) => void }) {
  const [shows, setShows] = useState<MediaItem[]>([]);
  const [movies, setMovies] = useState<MediaItem[]>([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [picks, setPicks] = useState<MediaItem[]>([]);
  const [title, setTitle] = useState('');
  const [quiz, setQuiz] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    getTrending('tv').then(r => setShows(r.map(x => ({ ...x, media_type: 'tv' as const })))).catch(error => setApiError(explainTmdbError(error)));
    getTrending('movie').then(r => setMovies(r.map(x => ({ ...x, media_type: 'movie' as const })))).catch(error => setApiError(explainTmdbError(error)));
    getProviders().then(setProviders).catch(error => setApiError(explainTmdbError(error)));
  }, []);

  const pick = (label: string, query: string) => {
    setTitle(label); setPicks([]);
    getPicks('movie', query).then(r => { setPicks(r.slice(0, 10)); if (!r.length) setTitle(`${label}: nothing found`); setApiError(''); }).catch(error => setApiError(explainTmdbError(error)));
  };
  const grid = (items: MediaItem[]) => <div className="mh-grid">{items.map(m => <button className="mh-card" key={m.id} onClick={() => onOpen(m)}>
    <TmdbImage loading="lazy" src={imageUrl(m.poster_path, 'w342')} alt=""/>
    <b>{m.title || m.name}</b>
    <span><i>{(m.release_date || m.first_air_date || '').slice(0, 4)}</i><em>★ {(m.vote_average || 0).toFixed(1)}</em></span>
  </button>)}</div>;

  return <div className="mh">
    {apiError && <div className="tmdb-home-diagnostic" role="alert"><b>TMDB connection problem</b><p>{apiError}</p><button onClick={() => { setApiError(''); setShows([]); getTrending('tv').then(r => setShows(r.map(x => ({ ...x, media_type: 'tv' as const })))).catch(error => setApiError(explainTmdbError(error))); }}>Retry connection</button></div>}
    <section className="mh-hero">
      <h1>What are you in the mood for tonight?</h1>
      <button className="mh-cta" aria-expanded={quiz} onClick={() => setQuiz(!quiz)}>Choose your mood</button>
      {quiz && <div className="mh-moods">{moods.map(([icon, label, genre]) => <button key={label} onClick={() => pick(`${label} picks`, `with_genres=${genre}`)}>{icon} {label}</button>)}</div>}
      <div className="mh-fan" aria-hidden="true">{shows.slice(0, 5).map(m => <TmdbImage key={m.id} src={imageUrl(m.poster_path, 'w342')} alt=""/>)}</div>
    </section>
    {providers.length > 0 && <section><h2>Browse by streaming service</h2>
      <div className="mh-services">{providers.map(p => <button key={p.provider_id} title={p.provider_name} aria-label={p.provider_name} onClick={() => pick(`On ${p.provider_name}`, `watch_region=US&with_watch_providers=${p.provider_id}`)}><TmdbImage src={imageUrl(p.logo_path, 'w92')} alt=""/></button>)}</div>
      <small>US availability. Streaming data by JustWatch.</small></section>}
    {title && <section aria-live="polite"><h2>{title}</h2>{grid(picks)}</section>}
    <section><h2>Trending shows</h2>{grid(shows.slice(0, 10))}</section>
    <section className="mh-cinema-discovery">
      <div className="mh-section-kicker">MOVEAN ORIGINAL COLLECTION</div>
      <div className="mh-featured-banner" style={movies[featuredIndex]?.backdrop_path ? { backgroundImage: `linear-gradient(90deg,rgba(8,12,19,.96) 0%,rgba(8,12,19,.78) 48%,rgba(8,12,19,.12) 100%),url(${imageUrl(movies[featuredIndex].backdrop_path,'w1280')})` } : undefined}>
        <div className="mh-featured-copy"><span className="mh-featured-label">FEATURED TONIGHT</span><h2>{movies[featuredIndex]?.title || movies[featuredIndex]?.name || 'Discover your next story'}</h2><p>{movies[featuredIndex]?.overview || 'Explore acclaimed films, unforgettable series and stories worth sharing.'}</p><div className="mh-featured-actions">{movies[featuredIndex] && <button onClick={() => onOpen(movies[featuredIndex])}>Explore title ↗</button>}<span>{movies[featuredIndex]?.release_date?.slice(0,4) || 'CURATED'} · ★ {(movies[featuredIndex]?.vote_average || 0).toFixed(1)}</span></div></div>
        {movies.length > 1 && <div className="mh-featured-dots">{movies.slice(0,5).map((item,index)=><button key={item.id} className={index===featuredIndex?'active':''} aria-label={`Show featured title ${index+1}`} onClick={()=>setFeaturedIndex(index)}/>)}</div>}
      </div>
      <div className="mh-editorial-heading"><div><span>THE LATEST</span><h2>New &amp; Noteworthy</h2></div><small>Handpicked for your next movie night</small></div>
      <div className="mh-poster-rail">{movies.slice(0,12).map(item=><button className="mh-editorial-card" key={item.id} onClick={()=>onOpen(item)}><span className="mh-editorial-image">{item.poster_path?<TmdbImage loading="lazy" src={imageUrl(item.poster_path,'w342')} alt=""/>:<span className="mh-poster-placeholder">M</span>}<i>★ {(item.vote_average||0).toFixed(1)}</i></span><b>{item.title||item.name}</b><small>{(item.release_date||'').slice(0,4)||'Film'}</small></button>)}</div>
      <div className="mh-editorial-heading"><div><span>ON THE SMALL SCREEN</span><h2>Trending Series</h2></div><small>Stories worth following</small></div>
      <div className="mh-poster-rail">{shows.slice(0,12).map(item=><button className="mh-editorial-card" key={item.id} onClick={()=>onOpen(item)}><span className="mh-editorial-image">{item.poster_path?<TmdbImage loading="lazy" src={imageUrl(item.poster_path,'w342')} alt=""/>:<span className="mh-poster-placeholder">M</span>}<i>★ {(item.vote_average||0).toFixed(1)}</i></span><b>{item.title||item.name}</b><small>{(item.first_air_date||'').slice(0,4)||'Series'}</small></button>)}</div>
      <div className="mh-editorial-heading"><div><span>MORE TO EXPLORE</span><h2>Popular Right Now</h2></div><small>Find your next favourite</small></div>
      <div className="mh-poster-rail">{[...movies.slice(5,10),...shows.slice(5,10)].map(item=><button className="mh-editorial-card" key={String(item.media_type)+String(item.id)} onClick={()=>onOpen(item)}><span className="mh-editorial-image">{item.poster_path?<TmdbImage loading="lazy" src={imageUrl(item.poster_path,'w342')} alt=""/>:<span className="mh-poster-placeholder">M</span>}<i>★ {(item.vote_average||0).toFixed(1)}</i></span><b>{item.title||item.name}</b><small>{item.media_type==='tv'?'Series':'Movie'}</small></button>)}</div>
    </section>
  </div>;
}
