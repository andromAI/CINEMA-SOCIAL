import TmdbImage from './TmdbImage';
import { useState } from 'react';
import { Film } from 'lucide-react';
import { imageUrl, type CompanyProfile, type PersonProfile, type PersonCredit } from './api';
import type { MediaItem } from './types';

const load = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
function useStored(k: string) {
  const [list, set] = useState(() => load(k));
  const toggle = (v: string) => set(old => { const next = old.includes(v) ? old.filter(x => x !== v) : [...old, v]; try { localStorage.setItem(k, JSON.stringify(next)); } catch { /* disabled */ } return next; });
  return [list, toggle] as const;
}
const titleOf = (c: MediaItem | PersonCredit) => c.title || c.name || 'Untitled';
const dateOf = (c: MediaItem | PersonCredit) => c.release_date || c.first_air_date || '';

function CreditPoster({ path, title }: { path?: string | null; title: string }) {
  const [failed, setFailed] = useState(false);
  const src = path ? imageUrl(path, 'w342') : '';
  if (!src || failed) return <span className="pv-poster-fallback" aria-label={title + ' poster unavailable'}><Film size={23}/><small>POSTER UNAVAILABLE</small></span>;
  return <TmdbImage loading="lazy" src={src} alt={title + ' poster'} onError={() => setFailed(true)}/>;
}

export default function ProfileView({ person, company, credits, onOpen }: { person: PersonProfile | null; company: CompanyProfile | null; credits: MediaItem[]; onOpen: (c: MediaItem) => void }) {
  const [tab, setTab] = useState<'bio' | 'films' | 'info'>('bio');
  const [f, setF] = useState({ q: '', type: '', role: '', decade: '', min: 0, sort: 'new' });
  const [list, setList] = useState(false);
  const [hide, setHide] = useState(false);
  const [limit, setLimit] = useState(24);
  const [more, setMore] = useState(false);
  const [msg, setMsg] = useState('');
  const [watched, toggleWatched] = useStored('movean-watched');
  const [follows, toggleFollow] = useStored('movean-follows');
  const subject = person || company;
  if (!subject) return null;
  const name = subject.name;
  const id = `${person ? 'person' : 'company'}-${subject.id}`;
  const key = (c: MediaItem) => `${c.media_type}-${c.id}`;
  const shown = credits.filter(c => titleOf(c).toLowerCase().includes(f.q.toLowerCase())
    && (!f.type || c.media_type === f.type)
    && (!f.role || ((c as PersonCredit).job ? 'crew' : 'cast') === f.role)
    && (!f.decade || dateOf(c).startsWith(f.decade))
    && (c.vote_average || 0) >= f.min
    && !(hide && watched.includes(key(c))))
    .sort((a, b) => f.sort === 'rating' ? (b.vote_average || 0) - (a.vote_average || 0) : f.sort === 'title' ? titleOf(a).localeCompare(titleOf(b)) : f.sort === 'old' ? dateOf(a).localeCompare(dateOf(b)) : dateOf(b).localeCompare(dateOf(a)));
  const years = credits.map(c => +dateOf(c).slice(0, 4)).filter(Boolean);
  const rated = credits.filter(c => c.vote_average);
  const decades = [...new Set(years.map(y => String(y).slice(0, 3)))].sort().reverse();
  const age = person?.birthday ? Math.floor((+new Date(person.deathday || Date.now()) - +new Date(person.birthday)) / 31557600000) : null;
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setLimit(24); };
  const share = async () => {
    const text = `${name}: https://www.themoviedb.org/${person ? 'person' : 'company'}/${subject.id}`;
    try { await navigator.clipboard.writeText(text); setMsg('Link copied'); } catch { setMsg(text); }
  };
  const exportCsv = () => {
    const csv = ['title,date,type,rating', ...shown.map(c => `"${titleOf(c).replace(/"/g, '""')}",${dateOf(c)},${c.media_type},${c.vote_average || ''}`)].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const facts: [string, string | number | null | undefined][] = person
    ? [['Born', person.birthday], ['Age', age], ['Place of birth', person.place_of_birth], ['Died', person.deathday], ['Field', person.known_for_department]]
    : [['Headquarters', company!.headquarters], ['Country', company!.origin_country], ['Parent company', company!.parent_company?.name]];
  const stats: typeof facts = [['Titles loaded', credits.length], ['Average rating', rated.length ? (rated.reduce((s, c) => s + c.vote_average!, 0) / rated.length).toFixed(1) : null], ['Active years', years.length ? `${Math.min(...years)}–${Math.max(...years)}` : null]];
  const bio = person ? person.biography : company!.description;

  return <div className="pv">
    <div className="pv-bar">
      <button onClick={() => toggleFollow(id)}>{follows.includes(id) ? 'Following' : 'Follow'}</button>
      <button onClick={() => void share()}>Copy link</button>
      {person?.imdb_id && <a href={`https://www.imdb.com/name/${person.imdb_id}`} target="_blank" rel="noreferrer">IMDb</a>}
      <a href={`https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(name)}`} target="_blank" rel="noreferrer">Wikipedia</a>
      <span role="status">{msg}</span>
    </div>
    <div className="pv-tabs">{([['bio', person ? 'Biography' : 'About'], ['films', person ? 'Films' : 'Productions'], ['info', 'Facts']] as const).map(([k, label]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}</div>
    {tab === 'bio' && <section><p dir="auto">{bio ? (more || bio.length < 600 ? bio : bio.slice(0, 600) + '…') : 'No biography is available yet.'}</p>{bio && bio.length >= 600 && <button onClick={() => setMore(!more)}>{more ? 'Show less' : 'Read more'}</button>}</section>}
    {tab === 'info' && <section className="pv-facts">{[...facts, ...stats].filter(x => x[1] != null && x[1] !== '').map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</section>}
    {tab === 'films' && <section>
      <div className="pv-bar">
        <input placeholder="Search titles" value={f.q} onChange={e => set({ q: e.target.value })}/>
        <select aria-label="Type" value={f.type} onChange={e => set({ type: e.target.value })}><option value="">All types</option><option value="movie">Films</option><option value="tv">Series</option></select>
        {person && <select aria-label="Role" value={f.role} onChange={e => set({ role: e.target.value })}><option value="">All roles</option><option value="cast">Acting</option><option value="crew">Crew</option></select>}
        <select aria-label="Decade" value={f.decade} onChange={e => set({ decade: e.target.value })}><option value="">Any decade</option>{decades.map(d => <option key={d} value={d}>{d}0s</option>)}</select>
        <select aria-label="Minimum rating" value={f.min} onChange={e => set({ min: +e.target.value })}><option value={0}>Any rating</option><option value={6}>6+</option><option value={7}>7+</option><option value={8}>8+</option></select>
        <select aria-label="Sort" value={f.sort} onChange={e => set({ sort: e.target.value })}><option value="new">Newest</option><option value="old">Oldest</option><option value="rating">Top rated</option><option value="title">A–Z</option></select>
        <button onClick={() => setList(!list)}>{list ? 'Grid view' : 'List view'}</button>
        <button aria-pressed={hide} onClick={() => setHide(!hide)}>Hide watched</button>
        <button disabled={!shown.length} onClick={() => onOpen(shown[Math.floor(Math.random() * shown.length)])}>Pick one for me</button>
        <button disabled={!shown.length} onClick={exportCsv}>Export CSV</button>
        <button onClick={() => { set({ q: '', type: '', role: '', decade: '', min: 0, sort: 'new' }); setHide(false); }}>Reset</button>
      </div>
      <p>{shown.length} titles</p>
      <div className={list ? 'pv-list' : 'pv-grid'}>{shown.slice(0, limit).map(c => <article key={key(c)}>
        <button onClick={() => onOpen(c)}><CreditPoster path={c.poster_path} title={titleOf(c)}/><b>{titleOf(c)}</b><small>{dateOf(c).slice(0, 4) || 'Year unknown'}{c.vote_average ? `, ★ ${c.vote_average.toFixed(1)}` : ''}</small></button>
        <button aria-pressed={watched.includes(key(c))} onClick={() => toggleWatched(key(c))}>{watched.includes(key(c)) ? '✓ Watched' : 'Mark watched'}</button>
      </article>)}</div>
      {shown.length > limit && <button onClick={() => setLimit(limit + 24)}>Show more</button>}
    </section>}
  </div>;
}
