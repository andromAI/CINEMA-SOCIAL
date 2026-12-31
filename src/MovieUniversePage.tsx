import { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, CalendarClock, Clapperboard, Compass, Film, Sparkles } from 'lucide-react';
import { getSimilarTitles, imageUrl } from './api';
import type { MediaItem } from './types';

type Props = {
  watchlist: MediaItem[];
  onOpen: (item: MediaItem) => void;
  onSave: (item: MediaItem) => void;
};

const mcuTimeline = [
  { title: 'Captain America: The First Avenger', year: '1943–1945', id: 1771, phase: 1 },
  { title: 'Captain Marvel', year: '1995', id: 299537, phase: 1 },
  { title: 'Iron Man', year: '2010', id: 1726, phase: 1 },
  { title: 'Iron Man 2', year: '2011', id: 10138, phase: 1 },
  { title: 'The Incredible Hulk', year: '2011', id: 1724, phase: 1 },
  { title: 'Thor', year: '2011', id: 10195, phase: 1 },
  { title: 'The Avengers', year: '2012', id: 24428, phase: 1 },
  { title: 'Thor: The Dark World', year: '2013', id: 76338, phase: 2 },
  { title: 'Iron Man 3', year: '2013', id: 68721, phase: 2 },
  { title: 'Captain America: The Winter Soldier', year: '2014', id: 100402, phase: 2 },
  { title: 'Guardians of the Galaxy', year: '2014', id: 118340, phase: 2 },
  { title: 'Guardians of the Galaxy Vol. 2', year: '2014', id: 283995, phase: 3 },
  { title: 'Avengers: Age of Ultron', year: '2015', id: 99861, phase: 2 },
  { title: 'Ant-Man', year: '2015', id: 102899, phase: 2 },
  { title: 'Captain America: Civil War', year: '2016', id: 271110, phase: 3 },
  { title: 'Black Widow', year: '2016', id: 497698, phase: 4 },
  { title: 'Black Panther', year: '2016', id: 284054, phase: 3 },
  { title: 'Spider-Man: Homecoming', year: '2016', id: 324857, phase: 3 },
  { title: 'Doctor Strange', year: '2016–2017', id: 284052, phase: 3 },
  { title: 'Thor: Ragnarok', year: '2017', id: 284053, phase: 3 },
  { title: 'Ant-Man and the Wasp', year: '2018', id: 363088, phase: 3 },
  { title: 'Avengers: Infinity War', year: '2018', id: 299536, phase: 3 },
  { title: 'Avengers: Endgame', year: '2018–2023', id: 299534, phase: 3 },
  { title: 'WandaVision', year: '2023', id: 85271, phase: 4, type: 'tv' as const },
  { title: 'The Falcon and the Winter Soldier', year: '2023', id: 88396, phase: 4, type: 'tv' as const },
  { title: 'Spider-Man: Far From Home', year: '2024', id: 429617, phase: 3 },
  { title: 'Shang-Chi and the Legend of the Ten Rings', year: '2024', id: 566525, phase: 4 },
  { title: 'Eternals', year: '2024', id: 524434, phase: 4 },
  { title: 'Spider-Man: No Way Home', year: '2024', id: 634649, phase: 4 },
  { title: 'Doctor Strange in the Multiverse of Madness', year: '2025', id: 453395, phase: 4 },
  { title: 'Hawkeye', year: '2024', id: 88329, phase: 4, type: 'tv' as const },
  { title: 'Moon Knight', year: '2025', id: 92782, phase: 4, type: 'tv' as const },
  { title: 'Black Panther: Wakanda Forever', year: '2025', id: 505642, phase: 4 },
];

export default function MovieUniversePage({ watchlist, onOpen, onSave }: Props) {
  const [mode, setMode] = useState<'recommendations' | 'mcu'>('recommendations');
  const [phase, setPhase] = useState('all');
  const [recommendations, setRecommendations] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const seeds = useMemo(() => watchlist.slice(0, 4), [watchlist]);

  useEffect(() => {
    let alive = true;
    if (!seeds.length) { setRecommendations([]); return; }
    setLoading(true);
    setMessage('');
    Promise.all(seeds.map(item => getSimilarTitles(item).catch(() => [] as MediaItem[])))
      .then(groups => {
        if (!alive) return;
        const seen = new Set(seeds.map(item => `${item.media_type}-${item.id}`));
        const merged = groups.flat().filter(item => {
          const key = `${item.media_type}-${item.id}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0)).slice(0, 18);
        setRecommendations(merged);
        if (!merged.length) setMessage('پیشنهاد کافی پیدا نشد؛ چند عنوان به Watchlist اضافه کن.');
      }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [seeds]);

  const timeline = mcuTimeline.filter(item => phase === 'all' || String(item.phase) === phase);
  const openTimelineItem = (item: typeof mcuTimeline[number]) => onOpen({
    id: item.id, title: item.title, media_type: item.type || 'movie',
    poster_path: null, vote_average: 0,
    overview: 'Marvel Cinematic Universe timeline title.',
    release_date: ''
  } as MediaItem);

  return <section className="page-section movie-universe-page">
    <header className="universe-hero">
      <span className="eyebrow"><Sparkles size={13}/> YOUR PERSONAL CINEMA MAP</span>
      <h1>Movie Universe</h1>
      <p>Discover your next watch and explore connected cinematic worlds.</p>
      <div className="universe-switch">
        <button className={mode === 'recommendations' ? 'active' : ''} onClick={() => setMode('recommendations')}><Compass size={15}/> For your taste</button>
        <button className={mode === 'mcu' ? 'active' : ''} onClick={() => setMode('mcu')}><Clapperboard size={15}/> MCU timeline</button>
      </div>
    </header>
    {mode === 'recommendations' ? <section className="universe-recommendations">
      <div className="section-heading"><div><span className="eyebrow">BASED ON YOUR WATCHLIST</span><h2>Picked for you</h2><p>Suggestions are gathered from TMDB recommendations for your saved titles.</p></div><span className="universe-count">{recommendations.length} titles</span></div>
      {!seeds.length ? <div className="empty-panel"><BookmarkPlus size={27}/><h2>Start with your Watchlist</h2><p>Save a few films or series and MOVEAN will find related titles.</p></div> : loading ? <div className="catalog-loading"><span className="loading-ring"/> Finding your next watch…</div> : recommendations.length ? <div className="poster-grid">{recommendations.map(item=><button className="result-card universe-result" key={item.media_type+'-'+item.id} onClick={()=>onOpen(item)}><img src={imageUrl(item.poster_path)||'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600'} alt={item.title||item.name||'Title'} loading="lazy"/><span><b>{item.title||item.name}</b><small>{item.media_type==='tv'?'SERIES':'FILM'} · ★ {(item.vote_average||0).toFixed(1)}</small></span><i onClick={event=>{event.stopPropagation();onSave(item);}} aria-label="Save to watchlist"><BookmarkPlus size={16}/></i></button>)}</div> : <div className="empty-panel"><Film size={25}/><h2>No recommendations yet</h2><p>{message || 'Try adding more titles to your Watchlist.'}</p></div>}
    </section> : <section className="universe-timeline">
      <div className="section-heading"><div><span className="eyebrow">MARVEL CINEMATIC UNIVERSE</span><h2>Story timeline</h2><p>Approximate in-universe order. Some series and titles overlap in time.</p></div><CalendarClock size={23}/></div>
      <div className="universe-phase-filter"><button className={phase==='all'?'active':''} onClick={()=>setPhase('all')}>All phases</button>{[1,2,3,4].map(value=><button key={value} className={phase===String(value)?'active':''} onClick={()=>setPhase(String(value))}>Phase {value}</button>)}</div>
      <div className="universe-timeline-list">{timeline.map((item,index)=><button className="universe-timeline-item" key={item.id} onClick={()=>openTimelineItem(item)}><span className="universe-timeline-number">{index+1}</span><span className="universe-timeline-copy"><b>{item.title}</b><small>{item.year} · Phase {item.phase}</small></span><span className="universe-timeline-type">{item.type==='tv'?'SERIES':'FILM'}</span><span className="universe-timeline-arrow">↗</span></button>)}</div>
    </section>}
  </section>;
}
