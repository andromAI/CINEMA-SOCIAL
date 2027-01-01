import { useEffect, useState } from 'react';
import { getPicks, getProviders, getTrending, imageUrl, explainTmdbError, type Provider } from './api';
import type { MediaItem } from './types';

const moods = [['😄', 'Cheerful', 35], ['🥹', 'Emotional', 18], ['😱', 'On edge', 53], ['🤯', 'Curious', 878], ['🥰', 'Romantic', 10749], ['🔥', 'Pumped', 28]] as const;

export default function MoodHome({ onOpen }: { onOpen: (m: MediaItem) => void }) {
  const [shows, setShows] = useState<MediaItem[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [picks, setPicks] = useState<MediaItem[]>([]);
  const [title, setTitle] = useState('');
  const [quiz, setQuiz] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    getTrending('tv').then(r => setShows(r.map(x => ({ ...x, media_type: 'tv' as const })))).catch(error => setApiError(explainTmdbError(error)));
    getProviders().then(setProviders).catch(error => setApiError(explainTmdbError(error)));
  }, []);

  const pick = (label: string, query: string) => {
    setTitle(label); setPicks([]);
    getPicks('movie', query).then(r => { setPicks(r.slice(0, 10)); if (!r.length) setTitle(`${label}: nothing found`); setApiError(''); }).catch(error => setApiError(explainTmdbError(error)));
  };
  const grid = (items: MediaItem[]) => <div className="mh-grid">{items.map(m => <button className="mh-card" key={m.id} onClick={() => onOpen(m)}>
    <img loading="lazy" src={imageUrl(m.poster_path, 'w342')} alt=""/>
    <b>{m.title || m.name}</b>
    <span><i>{(m.release_date || m.first_air_date || '').slice(0, 4)}</i><em>★ {(m.vote_average || 0).toFixed(1)}</em></span>
  </button>)}</div>;

  return <div className="mh">
    {apiError && <div className="tmdb-home-diagnostic" role="alert"><b>TMDB connection problem</b><p>{apiError}</p><button onClick={() => { setApiError(''); setShows([]); getTrending('tv').then(r => setShows(r.map(x => ({ ...x, media_type: 'tv' as const })))).catch(error => setApiError(explainTmdbError(error))); }}>Retry connection</button></div>}
    <section className="mh-hero">
      <h1>What are you in the mood for tonight?</h1>
      <button className="mh-cta" aria-expanded={quiz} onClick={() => setQuiz(!quiz)}>Choose your mood</button>
      {quiz && <div className="mh-moods">{moods.map(([icon, label, genre]) => <button key={label} onClick={() => pick(`${label} picks`, `with_genres=${genre}`)}>{icon} {label}</button>)}</div>}
      <div className="mh-fan" aria-hidden="true">{shows.slice(0, 5).map(m => <img key={m.id} src={imageUrl(m.poster_path, 'w342')} alt=""/>)}</div>
    </section>
    {providers.length > 0 && <section><h2>Browse by streaming service</h2>
      <div className="mh-services">{providers.map(p => <button key={p.provider_id} title={p.provider_name} aria-label={p.provider_name} onClick={() => pick(`On ${p.provider_name}`, `watch_region=US&with_watch_providers=${p.provider_id}`)}><img src={imageUrl(p.logo_path, 'w92')} alt=""/></button>)}</div>
      <small>US availability. Streaming data by JustWatch.</small></section>}
    {title && <section aria-live="polite"><h2>{title}</h2>{grid(picks)}</section>}
    <section><h2>Trending shows</h2>{grid(shows.slice(0, 10))}</section>
  </div>;
}
