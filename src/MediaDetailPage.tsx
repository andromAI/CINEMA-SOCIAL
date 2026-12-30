import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, Bookmark, Building2, CalendarDays, Clapperboard, ExternalLink, Film, ImagePlus, MessageCircle, Search, Send, Share2, Star, Tv, Upload, Video, X } from 'lucide-react';
import { getCompanyCredits, getCompanyProfile, getPersonCredits, getPersonProfile, getDetails, getExternalRatings, imageUrl, type ExternalRating, type PersonCredit, type PersonProfile, type CompanyProfile } from './api';
import { supabase } from './supabase';
import type { MediaItem } from './types';

type CommentRow = {
  id: string;
  body: string;
  media_url: string | null;
  media_kind: 'image' | 'video' | null;
  created_at: string;
  author_name?: string;
  rating?: number | null;
};

const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const fallback = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1200';
const normalizeCompanyCredits = (items: MediaItem[]): PersonCredit[] => items.map(credit => ({ ...credit, media_type: credit.media_type || (credit.first_air_date ? 'tv' : 'movie') } as PersonCredit));

export default function MediaDetailPage({ item, user, onBack, onNotice, onToggleWatchlist, saved }: {
  item: MediaItem; user: User; onBack: () => void; onNotice: (message: string) => void;
  onToggleWatchlist: (item: MediaItem) => void; saved: boolean;
}) {
  const [details, setDetails] = useState<MediaItem & { genres?: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number; external_ids?: { imdb_id?: string | null }; production_companies?: { id: number; name: string; logo_path: string | null; origin_country: string }[]; credits?: { cast?: { id: number; name: string; character?: string; profile_path: string | null }[]; crew?: { id: number; name: string; job?: string; department?: string; profile_path: string | null }[] } }>(item);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [externalRatings, setExternalRatings] = useState<ExternalRating[]>([]);
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [profile, setProfile] = useState<{ kind: 'person' | 'company'; id: number; name: string } | null>(null);
  const [profileDetails, setProfileDetails] = useState<PersonProfile | CompanyProfile | null>(null);
  const [profileCredits, setProfileCredits] = useState<PersonCredit[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profilePage, setProfilePage] = useState(1);
  const [profileTotalPages, setProfileTotalPages] = useState(1);
  const [selectedFilm, setSelectedFilm] = useState<PersonCredit | null>(null);
  const [selectedFilmDetails, setSelectedFilmDetails] = useState<(MediaItem & { genres?: { id: number; name: string }[]; status?: string; runtime?: number; number_of_seasons?: number; homepage?: string; external_ids?: { imdb_id?: string | null }; production_companies?: { id: number; name: string }[] }) | null>(null);
  const [filmModalLoading, setFilmModalLoading] = useState(false);
  const [filmModalError, setFilmModalError] = useState('');
  const [selectedFilmRatings, setSelectedFilmRatings] = useState<ExternalRating[]>([]);
  const [selectedFilmCommunityScore, setSelectedFilmCommunityScore] = useState<{ average: number; count: number } | null>(null);
  const [filmSearch, setFilmSearch] = useState('');
  const [filmTypeFilter, setFilmTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [filmSort, setFilmSort] = useState<'popular' | 'newest' | 'oldest' | 'title'>('popular');
  const profilePanelRef = useRef<HTMLElement | null>(null);
  const mediaType = item.media_type || 'movie';
  const title = titleOf(details);
  const openProfile = async (next: { kind: 'person' | 'company'; id: number; name: string }) => {
    setProfile(next); setProfileCredits([]); setProfileDetails(null); setProfileError(''); setProfileLoading(true); setProfilePage(1); setProfileTotalPages(1);
    try {
      if (next.kind === 'person') {
        const [bio, credits] = await Promise.all([getPersonProfile(next.id), getPersonCredits(next.id)]);
        setProfileDetails(bio); setProfileCredits(credits);
      } else {
        const [company, result] = await Promise.all([getCompanyProfile(next.id), getCompanyCredits(next.id, 1)]);
        setProfileDetails(company); setProfileCredits(normalizeCompanyCredits(result.results)); setProfileTotalPages(Math.min(result.total_pages, 500));
      }
    } catch { setProfileError('Could not load the complete profile. Some information may be unavailable.'); }
    finally { setProfileLoading(false); }
  };
  const openFilmographyTitle = async (credit: PersonCredit) => {
    const type = credit.media_type || (credit.first_air_date ? 'tv' : 'movie');
    const basic = { ...credit, media_type: type } as MediaItem & { genres?: { id: number; name: string }[]; status?: string; runtime?: number; number_of_seasons?: number; homepage?: string; production_companies?: { id: number; name: string }[] };
    setSelectedFilm(credit); setSelectedFilmDetails(basic); setFilmModalError(''); setFilmModalLoading(true);
    try {
      const data = await getDetails(credit.id, type);
      setSelectedFilmDetails({ ...basic, ...data, media_type: type });
    } catch {
      // Keep the immediately available credit data visible even if the detail request fails.
      setFilmModalError('Some extended details could not load. Basic title information is still available.');
    } finally { setFilmModalLoading(false); }
  };

  const profileYears = profileCredits.map(credit => (credit.release_date || credit.first_air_date || '').slice(0,4)).filter(year => /^\d{4}$/.test(year)).sort();

  const visibleCredits = [...profileCredits]
    .filter(credit => filmTypeFilter === 'all' || credit.media_type === filmTypeFilter)
    .filter(credit => `${credit.title || credit.name || ''} ${credit.character || ''} ${credit.job || ''}`.toLowerCase().includes(filmSearch.trim().toLowerCase()))
    .sort((a, b) => filmSort === 'title' ? (a.title || a.name || '').localeCompare(b.title || b.name || '') : filmSort === 'newest' ? (b.release_date || b.first_air_date || '').localeCompare(a.release_date || a.first_air_date || '') : filmSort === 'oldest' ? (a.release_date || a.first_air_date || '').localeCompare(b.release_date || b.first_air_date || '') : (b.vote_average || 0) - (a.vote_average || 0));

  const shareFilm = async () => {
    if (!selectedFilm) return;
    const type = selectedFilm.media_type || 'movie';
    const url = `https://www.themoviedb.org/${type}/${selectedFilm.id}`;
    try {
      if (navigator.share) await navigator.share({ title: titleOf(selectedFilm), url });
      else { await navigator.clipboard.writeText(url); onNotice('TMDB title link copied.'); }
    } catch { /* User cancelled the native share sheet. */ }
  };
  useEffect(() => {
    let active = true;
    setSelectedFilmRatings([]);
    setSelectedFilmCommunityScore(null);
    if (!selectedFilmDetails) return;
    const imdbId = selectedFilmDetails.external_ids?.imdb_id;
    if (imdbId) getExternalRatings(imdbId).then(values => { if (active) setSelectedFilmRatings(values); }).catch(() => undefined);
    if (supabase) {
      supabase.from('movie_comments').select('rating')
        .eq('media_id', selectedFilmDetails.id)
        .eq('media_type', selectedFilmDetails.media_type || 'movie')
        .not('rating', 'is', null)
        .then(({ data }) => {
          if (!active || !data?.length) return;
          const scores = data.map(row => Number(row.rating)).filter(value => Number.isFinite(value) && value > 0);
          if (scores.length) setSelectedFilmCommunityScore({ average: scores.reduce((sum, value) => sum + value, 0) / scores.length, count: scores.length });
        });
    }
    return () => { active = false; };
  }, [selectedFilmDetails?.id, selectedFilmDetails?.media_type, selectedFilmDetails?.external_ids?.imdb_id]);

  useEffect(() => {
    if (!selectedFilm) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelectedFilm(null); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedFilm]);

  const loadMoreCompanyCredits = async () => {
    if (!profile || profile.kind !== 'company' || profileLoading || profilePage >= profileTotalPages) return;
    const nextPage = profilePage + 1; setProfileLoading(true);
    try { const result = await getCompanyCredits(profile.id, nextPage); setProfileCredits(current => [...current, ...normalizeCompanyCredits(result.results)]); setProfilePage(nextPage); }
    catch { setProfileError('Could not load more titles. Please try again.'); }
    finally { setProfileLoading(false); }
  };

  const loadComments = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('movie_comments')
      .select('id, body, media_url, media_kind, rating, created_at, author_name')
      .eq('media_id', item.id).eq('media_type', mediaType).order('created_at', { ascending: false });
    if (error) { onNotice('Could not load comments. Run the latest Supabase SQL.'); return; }
    setComments((data || []) as unknown as CommentRow[]);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    getDetails(item.id, mediaType).then(data => { if (active) setDetails({ ...item, ...data }); }).catch(() => undefined)
      .finally(() => { if (active) setLoading(false); });
    void loadComments();
    return () => { active = false; };
  }, [item.id, mediaType]);

  useEffect(() => {
    let active = true;
    setExternalRatings([]);
    const imdbId = details.external_ids?.imdb_id;
    if (imdbId) getExternalRatings(imdbId).then(values => { if (active) setExternalRatings(values); }).catch(() => undefined);
    return () => { active = false; };
  }, [details.external_ids?.imdb_id]);

  useEffect(() => {
    if (!profile) return;
    const frame = window.requestAnimationFrame(() => profilePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return () => window.cancelAnimationFrame(frame);
  }, [profile]);

  const publish = async () => {
    if (!supabase || (!body.trim() && !file)) return;
    if (file && file.size > 6 * 1024 * 1024) {
      onNotice('Please choose a file under 6 MB for this upload.');
      return;
    }
    if (file && !file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      onNotice('Only image and video files are supported.');
      return;
    }
    setBusy(true);
    let mediaUrl: string | null = null;
    let mediaKind: 'image' | 'video' | null = null;
    if (file) {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'bin';
      const path = `${user.id}/${item.id}-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('community-media').upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) {
        setBusy(false);
        onNotice('Media upload failed. Check the latest SQL and Storage bucket.');
        return;
      }
      mediaUrl = supabase.storage.from('community-media').getPublicUrl(path).data.publicUrl;
      mediaKind = file.type.startsWith('video/') ? 'video' : 'image';
    }
    const { error } = await supabase.from('movie_comments').insert({
      media_id: item.id, media_type: mediaType, user_id: user.id,
      author_name: String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Cinema member'),
      body: body.trim(), media_url: mediaUrl, media_kind: mediaKind, rating: rating || null,
    });
    setBusy(false);
    if (error) { onNotice('Your review could not be published. Check the Supabase SQL.'); return; }
    setBody(''); setFile(null); setRating(0);
    const input = document.getElementById('review-media-input') as HTMLInputElement | null;
    if (input) input.value = '';
    await loadComments();
    onNotice('Your review has been published.');
  };

  return <section className="media-detail-page">
    <button className="detail-back-button" onClick={onBack}><ArrowLeft size={17}/> Back to cinema</button>
    <div className="media-hero" style={{ backgroundImage: `linear-gradient(90deg,rgba(8,11,17,.97) 0%,rgba(8,11,17,.82) 48%,rgba(8,11,17,.2) 100%),linear-gradient(0deg,#0d1119,transparent 55%),url(${imageUrl(details.backdrop_path, 'w1280') || imageUrl(details.poster_path, 'w500') || fallback})` }}>
      <div className="media-hero-copy">
        <span className="eyebrow"><Clapperboard size={13}/> {mediaType === 'tv' ? 'SERIES PROFILE' : 'FILM PROFILE'}</span>
        <h1>{title}</h1>
        <div className="media-meta-line"><span><Star size={15} fill="currentColor"/> {(details.vote_average || 0).toFixed(1)} / 10</span><span><CalendarDays size={14}/> {(details.release_date || details.first_air_date || '').slice(0,4) || 'Release date TBA'}</span><span>{details.runtime ? `${details.runtime} min` : details.number_of_seasons ? `${details.number_of_seasons} seasons` : mediaType.toUpperCase()}</span></div>
        <p>{details.overview || 'No synopsis is available yet.'}</p>
        <div className="media-genres">{details.genres?.map(genre => <span key={genre.id}>{genre.name}</span>)}</div>
        <div className="rating-hub">
          <div className="rating-hub-heading"><b>Ratings across the web</b><small>Independent sources · not combined with our community score</small></div>
          <div className="rating-hub-grid">
            <div className="rating-source-card"><small>TMDB</small><strong>{(details.vote_average || 0).toFixed(1)}<i>/10</i></strong><span>Community database</span></div>
            {externalRatings.map(source => <div className="rating-source-card" key={source.source}><small>{source.source}</small><strong>{source.value}</strong><span>External rating</span></div>)}
            <div className="rating-source-card cinema-score"><small>MOVEAN</small><strong>{comments.filter(comment => typeof comment.rating === 'number').length ? (comments.filter(comment => typeof comment.rating === 'number').reduce((sum, comment) => sum + (comment.rating || 0), 0) / comments.filter(comment => typeof comment.rating === 'number').length * 2).toFixed(1) : '—'}<i>/10</i></strong><span>{comments.filter(comment => typeof comment.rating === 'number').length} member ratings · our score</span></div>
          </div>
          {!externalRatings.length && <small className="rating-source-note">IMDb, Rotten Tomatoes and Metacritic ratings appear when an OMDb key is configured and a matching record exists.</small>}
        </div>
        {!!details.production_companies?.length && <div className="detail-companies"><small>PRODUCTION COMPANIES · SELECT TO EXPLORE</small><div className="detail-horizontal-scroll">{details.production_companies.map(company=><button className="detail-company-card" title={`Open ${company.name} studio profile`} key={company.id} onClick={() => void openProfile({kind:'company',id:company.id,name:company.name})}>{company.logo_path ? <img src={imageUrl(company.logo_path,'w185')} alt=""/> : <Building2 size={20}/>}<b>{company.name}</b>{company.origin_country ? <i>{company.origin_country}</i> : null}<span>Explore titles</span></button>)}</div></div>}
        {!!details.credits?.cast?.length && <div className="detail-cast"><small>CAST · SELECT AN ACTOR FOR THEIR FILMOGRAPHY</small><div className="detail-horizontal-scroll">{details.credits.cast.map(person=><button className="detail-person-card" title={`Open ${person.name}'s profile`} key={person.id} onClick={() => void openProfile({kind:'person',id:person.id,name:person.name})}>{person.profile_path ? <img src={imageUrl(person.profile_path,'w185')} alt=""/> : <i className="cast-placeholder">{person.name.slice(0,1)}</i>}<b>{person.name}</b><small>{person.character || 'Cast'}</small><span>View filmography</span></button>)}</div></div>}
        {!!details.credits?.crew?.length && <div className="detail-cast detail-crew"><small>CREATORS & CREW · DIRECTORS, WRITERS AND PRODUCERS</small><div className="detail-horizontal-scroll">{details.credits.crew.filter((person,index,all)=>['Director','Writer','Screenplay','Producer','Executive Producer','Creator','Story'].includes(person.job || '') && all.findIndex(x=>x.id===person.id && x.job===person.job)===index).slice(0,24).map(person=><button className="detail-person-card crew-card" title={`Open ${person.name}'s profile`} key={person.id+'-'+person.job} onClick={() => void openProfile({kind:'person',id:person.id,name:person.name})}>{person.profile_path ? <img src={imageUrl(person.profile_path,'w185')} alt=""/> : <i className="cast-placeholder">{person.name.slice(0,1)}</i>}<b>{person.name}</b><small>{person.job || person.department || 'Crew'}</small><span>View credits</span></button>)}</div></div>}
        <button className="join-button" onClick={() => onToggleWatchlist(item)}><Bookmark size={15} fill={saved ? 'currentColor' : 'none'}/>{saved ? 'Remove from watchlist' : 'Add to watchlist'}</button>
      </div>
      <img className="media-hero-poster" src={imageUrl(details.poster_path) || fallback} alt={title}/>
    </div>

    {profile && <section ref={profilePanelRef} className="filmography-panel" aria-live="polite"><div className="filmography-heading"><div><span className="eyebrow">{profile.kind === 'person' ? 'PERSON FILMOGRAPHY' : 'STUDIO LIBRARY'}</span><h2>{profile.name}</h2><p>{profile.kind === 'person' ? 'Biography, career history and screen credits' : 'Studio history, company information and productions'}</p>
      {profileDetails && profile.kind === 'person' && <div className="talent-bio">
        <div className="talent-facts"><span><small>BORN</small><b>{(profileDetails as PersonProfile).birthday || 'Not listed'}</b></span><span><small>FROM</small><b>{(profileDetails as PersonProfile).place_of_birth || 'Not listed'}</b></span><span><small>FIELD</small><b>{(profileDetails as PersonProfile).known_for_department || 'Film'}</b></span></div>
        <p>{(profileDetails as PersonProfile).biography || 'No biography is available in the TMDB record yet.'}</p>
        {(profileDetails as PersonProfile).deathday && <small className="profile-history">Career record · {(profileDetails as PersonProfile).birthday} — {(profileDetails as PersonProfile).deathday}</small>}
        {(profileDetails as PersonProfile).homepage && <a className="profile-official-link" href={(profileDetails as PersonProfile).homepage || '#'} target="_blank" rel="noreferrer">Official website ↗</a>}
      </div>}
      {profileDetails && profile.kind === 'company' && <div className="talent-bio">
        <div className="talent-facts"><span><small>HEADQUARTERS</small><b>{(profileDetails as CompanyProfile).headquarters || 'Not listed'}</b></span><span><small>COUNTRY</small><b>{(profileDetails as CompanyProfile).origin_country || 'Not listed'}</b></span><span><small>PARENT STUDIO</small><b>{(profileDetails as CompanyProfile).parent_company?.name || 'Independent'}</b></span></div>
        <p>{(profileDetails as CompanyProfile).description || (profileCredits.length ? `TMDB currently lists ${profileCredits.length} associated productions${profileYears.length ? `, spanning ${profileYears[0]} to ${profileYears[profileYears.length - 1]}` : ''}. Explore the production timeline below.` : 'No studio production history is available in the current TMDB record.')}</p>
        {(profileDetails as CompanyProfile).homepage && <a className="profile-official-link" href={(profileDetails as CompanyProfile).homepage || '#'} target="_blank" rel="noreferrer">Official studio website ↗</a>}
      </div>}
      </div><button onClick={() => setProfile(null)} aria-label="Close filmography"><X size={18}/></button></div>{profileLoading && !profileCredits.length ? <div className="filmography-status"><span className="loading-ring"/> Loading titles…</div> : profileError && !profileCredits.length ? <div className="filmography-status">{profileError}</div> : profileCredits.length ? <><div className="filmography-tools"><label className="filmography-search"><Search size={15}/><input value={filmSearch} onChange={event => setFilmSearch(event.target.value)} placeholder="Search titles, roles or characters…" aria-label="Search filmography"/></label><div className="filmography-controls"><div className="filmography-type-filter"><button className={filmTypeFilter === 'all' ? 'active' : ''} onClick={() => setFilmTypeFilter('all')}>All <span>{profileCredits.length}</span></button><button className={filmTypeFilter === 'movie' ? 'active' : ''} onClick={() => setFilmTypeFilter('movie')}><Film size={12}/> Films</button><button className={filmTypeFilter === 'tv' ? 'active' : ''} onClick={() => setFilmTypeFilter('tv')}><Tv size={12}/> Series</button></div><select value={filmSort} onChange={event => setFilmSort(event.target.value as typeof filmSort)} aria-label="Sort filmography"><option value="popular">Highest rated</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option></select></div><div className="filmography-result-count">Showing {visibleCredits.length} of {profileCredits.length} titles {profileLoading ? '· Loading more…' : ''}</div></div>{visibleCredits.length ? <div className="filmography-grid">{visibleCredits.map((credit,index)=><button type="button" className="filmography-item" key={credit.media_type+'-'+credit.id+'-'+index} onClick={() => void openFilmographyTitle(credit)} aria-label={`Open details for ${credit.title || credit.name || 'title'}`}><img src={imageUrl(credit.poster_path,'w185') || fallback} alt="" loading="lazy"/><span><b>{credit.title || credit.name || 'Untitled'}</b><small>{(credit.release_date || credit.first_air_date || '').slice(0,4) || 'Year unknown'} · {credit.media_type === 'tv' ? 'Series' : 'Film'}</small><small>{credit.character || credit.job || 'Production credit'}</small>{credit.vote_average ? <small>★ {credit.vote_average.toFixed(1)}</small> : null}<em>Tap to open full details ↗</em></span></button>)}</div> : <div className="filmography-status">No titles match these filters. Clear the search or choose All.</div>}</> : <div className="filmography-status">No titles found.</div>}{profile.kind === 'company' && profilePage < profileTotalPages ? <button className="filmography-load-more" disabled={profileLoading} onClick={() => void loadMoreCompanyCredits()}>{profileLoading ? 'Loading…' : 'Load more titles'} <span>Page {profilePage} of {profileTotalPages}</span></button> : null}</section>}
    {selectedFilm && <div className="film-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedFilm(null); }}><section className="film-modal" role="dialog" aria-modal="true" aria-labelledby="film-modal-title"><button className="film-modal-close" onClick={() => setSelectedFilm(null)} aria-label="Close title details"><X size={19}/></button>{filmModalLoading && !selectedFilmDetails ? <div className="film-modal-state"><span className="loading-ring"/> Loading title details…</div> : selectedFilmDetails && <><div className="film-modal-hero" style={{backgroundImage: `linear-gradient(90deg,#0b1018 0%,rgba(11,16,24,.88) 55%,rgba(11,16,24,.35)),url(${imageUrl(selectedFilmDetails.backdrop_path,'w1280') || imageUrl(selectedFilmDetails.poster_path,'w500') || fallback})`}}><img src={imageUrl(selectedFilmDetails.poster_path,'w500') || fallback} alt=""/><div><span className="eyebrow">{selectedFilmDetails.media_type === 'tv' ? 'SERIES DETAILS' : 'FILM DETAILS'}</span><h2 id="film-modal-title">{titleOf(selectedFilmDetails)}</h2><p className="film-modal-meta">{(selectedFilmDetails.release_date || selectedFilmDetails.first_air_date || '').slice(0,4) || 'Release date TBA'} · ★ {(selectedFilmDetails.vote_average || 0).toFixed(1)} · {selectedFilmDetails.media_type === 'tv' ? 'TV Series' : 'Movie'}</p><p>{selectedFilmDetails.overview || 'No synopsis is available.'}</p><div className="film-modal-actions"><button className="join-button" onClick={() => onToggleWatchlist(selectedFilmDetails)}><Bookmark size={14}/> Add / remove watchlist</button><button className="film-modal-share" onClick={() => void shareFilm()}><Share2 size={14}/> Share title</button><a className="film-modal-share" href={`https://www.themoviedb.org/${selectedFilmDetails.media_type || 'movie'}/${selectedFilmDetails.id}`} target="_blank" rel="noreferrer"><ExternalLink size={13}/> TMDB page</a></div>{filmModalError && <p className="film-modal-inline-note">{filmModalError}</p>}{selectedFilmDetails.homepage && <a className="film-modal-homepage" href={selectedFilmDetails.homepage} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Official website</a>}</div></div><div className="film-modal-facts"><div><small>GENRES</small><b>{selectedFilmDetails.genres?.map((genre: {name:string}) => genre.name).join(' · ') || 'Not listed'}</b></div><div><small>STATUS</small><b>{selectedFilmDetails.status || 'Not listed'}</b></div><div><small>{selectedFilmDetails.media_type === 'tv' ? 'SEASONS' : 'RUNTIME'}</small><b>{selectedFilmDetails.number_of_seasons ? `${selectedFilmDetails.number_of_seasons} seasons` : selectedFilmDetails.runtime ? `${selectedFilmDetails.runtime} minutes` : 'Not listed'}</b></div></div><div className="film-modal-ratings"><h3>Ratings</h3><div><span><small>TMDB</small><b>{(selectedFilmDetails.vote_average || 0).toFixed(1)}/10</b></span>{selectedFilmRatings.map(source=><span key={source.source}><small>{source.source}</small><b>{source.value}</b></span>)}<span className="film-modal-our-score"><small>MOVEAN</small><b>{selectedFilmCommunityScore ? (selectedFilmCommunityScore.average * 2).toFixed(1) + '/10' : '—'}</b><small>{selectedFilmCommunityScore ? selectedFilmCommunityScore.count + ' member ratings' : 'No member ratings yet'}</small></span></div></div><div className="film-modal-companies"><h3>Production companies</h3><div>{selectedFilmDetails.production_companies?.length ? selectedFilmDetails.production_companies.map(company => <button type="button" className="film-modal-company-link" key={company.id} onClick={() => void openProfile({kind:"company",id:company.id,name:company.name})}><Building2 size={13}/>{company.name}<span>Explore studio ↗</span></button>) : <small>Production information unavailable.</small>}</div></div></>}</section></div>}
    <div className="detail-columns">
      <section className="review-column">
        <div className="section-heading"><div><span className="eyebrow">YOUR VOICE MATTERS</span><h2>Write a review</h2></div><MessageCircle size={20}/></div>
        <div className="review-composer">
          <div className="composer-user"><div className="avatar">{(user.user_metadata?.full_name || user.email || 'C').toString().slice(0,1).toUpperCase()}</div><span><b>Share your take</b><small>Keep it thoughtful and spoiler-aware.</small></span></div>
          <textarea value={body} onChange={e => setBody(e.target.value)} placeholder={`What did you think about ${title}?`} rows={5}/>
          <div className="rating-picker"><span>Your rating</span>{[1,2,3,4,5].map(value => <button key={value} aria-label={`Rate ${value} out of 5`} className={rating >= value ? 'rating-active' : ''} onClick={() => setRating(value)}><Star size={18} fill={rating >= value ? 'currentColor' : 'none'}/></button>)}</div>
          <div className="composer-bottom">
            <label className="attach-button" htmlFor="review-media-input"><ImagePlus size={16}/> Add photo or video</label>
            <input id="review-media-input" type="file" accept="image/*,video/mp4,video/webm" onChange={e => setFile(e.target.files?.[0] || null)} hidden/>
            {file && <span className="selected-file">{file.name}<button onClick={() => { setFile(null); const input=document.getElementById('review-media-input') as HTMLInputElement|null; if(input) input.value=''; }}><X size={13}/></button></span>}
            <button className="publish-button" disabled={busy || (!body.trim() && !file)} onClick={() => void publish()}>{busy ? 'Publishing…' : 'Publish review'} <Send size={14}/></button>
          </div>
          <small className="upload-note"><Upload size={12}/> Images and short videos up to 6 MB per file.</small>
        </div>
        <div className="section-heading comments-heading"><div><span className="eyebrow">COMMUNITY DISCUSSION</span><h2>Reviews & comments <span className="comment-count">{comments.length}</span></h2></div></div>
        {loading ? <div className="empty-state">Loading title details…</div> : comments.length ? <div className="review-list">{comments.map(comment => <article className="review-card" key={comment.id}>
          <div className="post-top"><div className="avatar">{(comment.author_name || 'C').slice(0,1).toUpperCase()}</div><div className="post-user"><b>{comment.author_name || 'Cinema member'}</b><span>{new Date(comment.created_at).toLocaleDateString()}</span></div>{comment.rating ? <span className="review-score"><Star size={12} fill="currentColor"/> {comment.rating}/5</span> : null}</div>
          {comment.body && <p className="post-body">{comment.body}</p>}
          {comment.media_url && comment.media_kind === 'image' && <img className="review-attachment" src={comment.media_url} alt="Community upload"/>}
          {comment.media_url && comment.media_kind === 'video' && <video className="review-attachment" src={comment.media_url} controls playsInline preload="metadata"/>}
        </article>)}</div> : <div className="empty-panel review-empty"><MessageCircle size={26}/><h2>Start the conversation.</h2><p>No reviews yet. Share the first thoughtful take on {title}.</p></div>}
      </section>
      <aside className="detail-side-note"><span className="eyebrow">A BETTER WAY TO WATCH</span><h3>Every story deserves a conversation.</h3><p>Share your perspective, recommend moments, and discover what other film lovers noticed.</p><div><Video size={17}/> Photos and video posts</div><div><Star size={17}/> Community ratings</div><div><MessageCircle size={17}/> Threaded discussion coming in a future update</div></aside>
    </div>
  </section>;
}
