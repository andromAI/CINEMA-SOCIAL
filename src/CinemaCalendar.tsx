import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Film, Globe2, LoaderCircle, Search } from 'lucide-react';
import TmdbImage from './TmdbImage';
import { explainTmdbError, getCinemaCalendar, getCinemaCalendarDate, imageUrl, searchMedia } from './api';
import type { CinemaCalendarResult } from './api';
import type { MediaItem } from './types';

type Props = { onOpen: (item: MediaItem) => void };
type CalendarType = 'all' | 'movie' | 'tv';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const REGIONS = [
  ['US','United States'],['GB','United Kingdom'],['CA','Canada'],['AU','Australia'],
  ['DE','Germany'],['FR','France'],['IT','Italy'],['ES','Spain'],['TR','Türkiye'],
  ['IN','India'],['JP','Japan'],['KR','South Korea'],['BR','Brazil'],['IR','Iran'],
];

const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const dateOf = (item: MediaItem) => item.release_date || item.first_air_date || '';
const isoDate = (year: number, month: number, day: number) => [year, String(month + 1).padStart(2,'0'), String(day).padStart(2,'0')].join('-');

export default function CinemaCalendar({ onOpen }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [yearInput, setYearInput] = useState(String(now.getFullYear()));
  const [retryKey, setRetryKey] = useState(0);
  const [month, setMonth] = useState(now.getMonth());
  const [type, setType] = useState<CalendarType>('all');
  const [region, setRegion] = useState('US');
  const [page, setPage] = useState(1);
  const [selectedDate, setSelectedDate] = useState(isoDate(now.getFullYear(), now.getMonth(), now.getDate()));
  const [data, setData] = useState<CinemaCalendarResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedItems, setSelectedItems] = useState<MediaItem[]>([]);
  const [selectedLoading, setSelectedLoading] = useState(false);
  const [selectedError, setSelectedError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    setYearInput(String(year));
  }, [year]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getCinemaCalendar({ year, month, type, region, page })
      .then(result => { if (!cancelled) setData(result); })
      .catch(reason => { if (!cancelled) { setData(null); setError(explainTmdbError(reason)); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [year, month, type, region, page, retryKey]);

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const mondayOffset = (firstDay + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return [...Array(mondayOffset).fill(0), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  }, [year, month]);

  const byDate = useMemo(() => {
    const grouped = new Map<string, MediaItem[]>();
    (data?.results || []).forEach(item => {
      const date = dateOf(item);
      if (!date) return;
      const current = grouped.get(date) || [];
      current.push(item);
      grouped.set(date, current);
    });
    return grouped;
  }, [data]);

  useEffect(() => {
    let cancelled = false;
    setSelectedLoading(true);
    setSelectedError('');
    getCinemaCalendarDate({ date: selectedDate, type, region })
      .then(items => { if (!cancelled) setSelectedItems(items); })
      .catch(reason => { if (!cancelled) { setSelectedItems([]); setSelectedError(explainTmdbError(reason)); } })
      .finally(() => { if (!cancelled) setSelectedLoading(false); });
    return () => { cancelled = true; };
  }, [selectedDate, type, region, retryKey]);
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchResults([]);
      setSearchError('');
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      setSearchError('');
      searchMedia(query)
        .then(items => { if (!cancelled) setSearchResults(items.slice(0, 12)); })
        .catch(reason => { if (!cancelled) { setSearchResults([]); setSearchError(explainTmdbError(reason)); } })
        .finally(() => { if (!cancelled) setSearchLoading(false); });
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [searchQuery]);

  const shiftMonth = (amount: number) => {
    const next = new Date(year, month + amount, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
    setSelectedDate(isoDate(next.getFullYear(), next.getMonth(), 1));
    setPage(1);
  };
  const changeYear = (nextYear: number) => {
    setYear(nextYear);
    setSelectedDate(isoDate(nextYear, month, 1));
    setPage(1);
  };
  const formatDate = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  return <section className="page-section cinema-calendar-page">
    <div className="cinema-calendar-hero">
      <div className="cinema-calendar-orbit"><CalendarDays size={31}/></div>
      <div className="cinema-calendar-hero-copy">
        <span className="eyebrow">THE COMPLETE RELEASE ARCHIVE</span>
        <h1>Cinema Calendar</h1>
        <p>Travel through cinema history. Explore release dates, films and series from every year.</p>
      </div>
      <div className="cinema-calendar-stamp"><b>ALL</b><span>YEARS</span></div>
    </div>

    <div className="cinema-calendar-toolbar">
      <div className="cinema-calendar-period">
        <button className="cinema-calendar-arrow" aria-label="Previous month" onClick={() => shiftMonth(-1)}><ChevronLeft size={18}/></button>
        <label><span>YEAR</span><input aria-label="Select year" type="number" min="1874" max="2100" value={yearInput} onChange={event => { const raw = event.target.value; setYearInput(raw); if (raw.length === 4) { const value = Number(raw); if (value >= 1874 && value <= 2100) changeYear(value); } }} onBlur={() => { const value = Number(yearInput); if (!Number.isInteger(value) || value < 1874 || value > 2100) setYearInput(String(year)); else if (value !== year) changeYear(value); }}/></label>
        <label><span>MONTH</span><select aria-label="Select month" value={month} onChange={event => { setMonth(Number(event.target.value)); setSelectedDate(isoDate(year, Number(event.target.value), 1)); setPage(1); }}>{MONTHS.map((name,index)=><option key={name} value={index}>{name}</option>)}</select></label>
        <button className="cinema-calendar-arrow" aria-label="Next month" onClick={() => shiftMonth(1)}><ChevronRight size={18}/></button>
      </div>
      <div className="cinema-calendar-filters">
        <label><Film size={15}/><select aria-label="Media type" value={type} onChange={event => { setType(event.target.value as CalendarType); setPage(1); }}><option value="all">Movies &amp; series</option><option value="movie">Movies</option><option value="tv">TV series</option></select></label>
        <label><Globe2 size={15}/><select aria-label="Release country" value={region} onChange={event => { setRegion(event.target.value); setPage(1); }}>{REGIONS.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
      </div>
    </div>

    <div className="cinema-calendar-search">
      <div className="cinema-calendar-search-heading"><Search size={18}/><div><b>Find a film or series</b><span>Search a title to discover its recorded release date.</span></div></div>
      <input aria-label="Search movie or series title" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search by movie or series name…" />
      {searchLoading && <div className="cinema-calendar-search-status">Searching release archive…</div>}
      {searchError && <div className="cinema-calendar-search-status error">{searchError}</div>}
      {!searchLoading && searchQuery.trim().length >= 2 && !searchError && searchResults.length === 0 && <div className="cinema-calendar-search-status">No matching titles found.</div>}
      {searchResults.length > 0 && <div className="cinema-calendar-search-results">
        {searchResults.map(item => <button key={item.media_type + '-' + item.id} onClick={() => { const releaseDate = dateOf(item); if (releaseDate) { const parsed = new Date(releaseDate + 'T12:00:00'); setYear(parsed.getFullYear()); setMonth(parsed.getMonth()); setSelectedDate(releaseDate); setSelectedError(''); setPage(1); } else { setSelectedError('No release date is available for this title.'); } }}>
          <span className="cinema-calendar-search-poster">{item.poster_path ? <TmdbImage src={imageUrl(item.poster_path,'w92')} alt={titleOf(item)} loading="lazy"/> : <Film size={17}/>}</span>
          <span><b>{titleOf(item)}</b><small>{item.media_type === 'tv' ? 'TV series' : 'Movie'} · {dateOf(item) ? formatDate(dateOf(item)) : 'Release date not listed'}</small></span>
          <ChevronRight size={15}/>
        </button>)}
      </div>}
    </div>

    <div className="cinema-calendar-layout">
      <div className="cinema-calendar-month-panel">
        <div className="cinema-calendar-month-heading"><div><span className="eyebrow">RELEASE SCHEDULE</span><h2>{MONTHS[month]} <em>{year}</em></h2></div><span className="cinema-calendar-total">{loading ? 'SYNCING…' : (data?.total_results ?? 0).toLocaleString() + ' TITLES'}{error ? ' · LOAD ERROR' : ''}</span></div>
        <div className="cinema-calendar-weekdays">{WEEKDAYS.map(day=><span key={day}>{day}</span>)}</div>
        <div className="cinema-calendar-grid">
          {days.map((day,index) => {
            if (!day) return <span className="cinema-calendar-empty" key={'blank-'+index}/>;
            const date = isoDate(year,month,day);
            const count = byDate.get(date)?.length || 0;
            return <button key={date} className={'cinema-calendar-day'+(selectedDate===date?' selected':'')+(count?' has-releases':'')} onClick={() => setSelectedDate(date)}>
              <b>{day}</b>{count>0&&<span>{count} {count===1?'title':'titles'}</span>}
              {count>0&&<i>{byDate.get(date)?.slice(0,3).map(item=><small key={item.id+'-'+item.media_type}>{item.media_type==='tv'?'S':'F'}</small>)}</i>}
            </button>;
          })}
        </div>
        <div className="cinema-calendar-month-foot"><span>F = Film · S = Series</span><span>Release dates · {region}</span></div>
        <div className="cinema-calendar-pagination"><button disabled={page<=1||loading} onClick={()=>setPage(value=>Math.max(1,value-1))}>Previous results</button><span>Page {page} of {Math.max(1,data?.total_pages||1)}</span><button disabled={loading||page>=Math.min(500,data?.total_pages||1)} onClick={()=>setPage(value=>Math.min(500,value+1))}>More titles <ChevronRight size={14}/></button></div>
      </div>

      <aside className="cinema-calendar-day-panel">
        <div className="cinema-calendar-day-head"><span className="eyebrow">SELECTED DATE</span><h2>{formatDate(selectedDate)}</h2><p>{selectedItems.length} titles found for this exact date</p></div>
        {selectedLoading ? <div className="cinema-calendar-loading"><LoaderCircle size={20}/> Checking this exact date…</div> : selectedError ? <div className="cinema-calendar-error"><b>Date lookup failed</b><p>{selectedError}</p><button onClick={() => setRetryKey(value=>value+1)}>Retry</button></div> : selectedItems.length ? <div className="cinema-calendar-releases">
          {selectedItems.map(item=><button className="cinema-calendar-release" key={item.media_type+'-'+item.id} onClick={()=>onOpen(item)}>
            <span className="cinema-calendar-poster">{item.poster_path?<TmdbImage src={imageUrl(item.poster_path,'w185')} alt={titleOf(item)} loading="lazy"/>:<Film size={19}/>}</span>
            <span className="cinema-calendar-release-copy"><small>{item.media_type==='tv'?'SERIES PREMIERE':'FILM RELEASE'} · {dateOf(item)}</small><b>{titleOf(item)}</b><span>{item.vote_average ? '★ '+item.vote_average.toFixed(1) : 'Rating unavailable'}</span></span>
            <ChevronRight size={15}/>
          </button>)}
        </div> : <div className="cinema-calendar-empty-day"><CalendarDays size={25}/><b>No releases found for this date.</b><span>The selected date was checked directly against the release database.</span></div>}
        <button className="cinema-calendar-today" onClick={() => { const today = new Date(); setYear(today.getFullYear()); setMonth(today.getMonth()); setSelectedDate(isoDate(today.getFullYear(),today.getMonth(),today.getDate())); setPage(1); }}>Jump to today</button>
      </aside>
    </div>
    <p className="cinema-calendar-disclaimer">Release information is supplied by TMDB. Dates can differ by country and may be incomplete for older titles. TV entries use the first-air date.</p>
  </section>;
}
