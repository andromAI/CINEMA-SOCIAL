import ProfileView from './ProfileView';
import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, Bookmark, Building2, CalendarDays, Clapperboard, ExternalLink, ImagePlus, MessageCircle, Send, Share2, Star, Upload, Video, X } from 'lucide-react';
import { getCompanyCredits, getCompanyProfile, getPersonCredits, getPersonProfile, getDetails, getExternalRatings, getTrailers, imageUrl, type TrailerVideo, type ExternalRating, type PersonCredit, type PersonProfile, type CompanyProfile } from './api';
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

export default function MediaDetailPage({ item, user, onBack, onNotice, onToggleWatchlist, saved, onWatchInMovean }: {
  item: MediaItem; user: User; onBack: () => void; onNotice: (message: string) => void;
  onToggleWatchlist: (item: MediaItem) => void; saved: boolean; onWatchInMovean: (item: MediaItem) => void;
}) {
  const [details, setDetails] = useState<MediaItem & { genres?: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number; external_ids?: { imdb_id?: string | null }; production_companies?: { id: number; name: string; logo_path: string | null; origin_country: string }[]; production_countries?: { iso_3166_1: string; name: string }[]; vote_count?: number; original_language?: string; credits?: { cast?: { id: number; name: string; character?: string; profile_path: string | null }[]; crew?: { id: number; name: string; job?: string; department?: string; profile_path: string | null }[] } }>(item);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [playbackUrl, setPlaybackUrl] = useState('');
  const [playbackSourceType, setPlaybackSourceType] = useState<'video' | 'embed'>('video');
  const [trailer, setTrailer] = useState<TrailerVideo | null>(null);
  const [trailers, setTrailers] = useState<TrailerVideo[]>([]);
  const [trailerLoading, setTrailerLoading] = useState(true);
  const [trailerSourceUrl, setTrailerSourceUrl] = useState('');
  const [trailerPlayerMode, setTrailerPlayerMode] = useState<'movean' | 'youtube'>('youtube');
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
  const [selectedFilmDetails] = useState<(MediaItem & { genres?: { id: number; name: string }[]; status?: string; runtime?: number; number_of_seasons?: number; homepage?: string; external_ids?: { imdb_id?: string | null }; production_companies?: { id: number; name: string }[] }) | null>(null);
  const [filmModalLoading] = useState(false);
  const [filmModalError] = useState('');
  const [selectedFilmRatings, setSelectedFilmRatings] = useState<ExternalRating[]>([]);
  const [selectedFilmCommunityScore, setSelectedFilmCommunityScore] = useState<{ average: number; count: number } | null>(null);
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
  const openFilmographyTitle = (credit: PersonCredit) => {
    const type = credit.media_type || (credit.first_air_date ? 'tv' : 'movie');
    // Reuse the app-level navigation so cast and studio credits open the full
    // MediaDetailPage instead of the legacy compact film modal.
    // Close the actor/studio filmography panel before navigating to the selected title.
    setProfile(null);
    onWatchInMovean({ ...credit, media_type: type } as MediaItem);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };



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
    setTrailer(null);
    setTrailers([]);
    setTrailerSourceUrl('');
    setTrailerPlayerMode('youtube');
    setTrailerLoading(true);
    const loadTrailer = async () => {
      const [videos, direct] = await Promise.all([
        getTrailers(item.id, mediaType).catch(() => [] as TrailerVideo[]),
        supabase ? supabase.from('admin_trailer_links').select('url').eq('media_id', item.id).eq('media_type', mediaType).eq('is_published', true).maybeSingle() : Promise.resolve({ data: null, error: null })
      ]);
      if (!active) return;
      const directUrl = direct.data?.url;
      let hasValidDirectTrailer = false;
      if (directUrl) {
        try {
          const parsed = new URL(directUrl);
          if (parsed.protocol === 'https:' && /\.(mp4|webm|ogv)(?:$|[?#])/i.test(parsed.pathname + parsed.search)) {
            setTrailerSourceUrl(parsed.toString());
            hasValidDirectTrailer = true;
          }
        } catch { /* ignore invalid admin trailer URLs */ }
      }
      const orderedVideos = [...videos].sort((a, b) =>
        Number(b.official) - Number(a.official) ||
        Number(b.type === 'Trailer') - Number(a.type === 'Trailer') ||
        (b.published_at || '').localeCompare(a.published_at || '')
      );
      setTrailers(orderedVideos);
      setTrailer(orderedVideos[0] || null);
      setTrailerPlayerMode(hasValidDirectTrailer ? 'movean' : 'youtube');
      setTrailerLoading(false);
    };
    void loadTrailer();
    return () => { active = false; };
  }, [item.id, mediaType]);

  useEffect(() => {
    let active = true;
    setPlaybackUrl('');
    setPlaybackSourceType('video');
    if (supabase) {
      supabase.from('admin_media_links').select('url,source_type')
        .eq('media_id', item.id).eq('media_type', mediaType).eq('is_featured', true).maybeSingle()
        .then(({ data }) => { if (active && data?.url) { const sourceType = data.source_type === 'embed' ? 'embed' : 'video'; if (sourceType === 'embed' || /\.mp4(?:$|[?#])/i.test(data.url)) { setPlaybackSourceType(sourceType); setPlaybackUrl(data.url); } } });
    }
    return () => { active = false; };
  }, [item.id, mediaType]);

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
        <div className="media-meta-line"><span><Star size={15} fill="currentColor"/> {(details.vote_average || 0).toFixed(1)} / 10 TMDB</span><span><CalendarDays size={14}/> {details.release_date || details.first_air_date || 'Release date TBA'}</span><span>{details.runtime ? `${details.runtime} min` : details.number_of_seasons ? `${details.number_of_seasons} seasons` : mediaType.toUpperCase()}</span>{details.production_countries?.length ? <span>🌍 {details.production_countries.map(country=>country.name).join(', ')}</span> : null}</div>
        <p>{details.overview || 'No synopsis is available yet.'}</p>
        <div className="media-genres">{details.genres?.map(genre => <span key={genre.id}>{genre.name}</span>)}</div>
        <div className="rating-hub">
          <div className="rating-hub-heading"><b>Ratings across the web</b><small>Independent scores · displayed on each source's own scale</small></div>
          <div className="rating-hub-grid">
            <div className="rating-source-card rating-imdb"><small>IMDb</small><strong>{externalRatings.find(source=>/internet movie database|imdb/i.test(source.source))?.value || '—'} </strong><span>Audience rating</span>{details.external_ids?.imdb_id && <a href={"https://www.imdb.com/title/"+details.external_ids.imdb_id+"/"} target="_blank" rel="noreferrer">IMDb ↗</a>}</div>
            <div className="rating-source-card rating-tmdb"><small>TMDB</small><strong>{(details.vote_average || 0).toFixed(1)}<i>/10</i></strong><span>{(details.vote_count || 0).toLocaleString()} votes</span><a href={"https://www.themoviedb.org/" + mediaType + "/" + details.id} target="_blank" rel="noreferrer">TMDB ↗</a></div>
            <div className="rating-source-card rating-rotten"><small>🍿 Rotten Tomatoes</small><strong>{externalRatings.find(source=>/rotten tomatoes popcornmeter/i.test(source.source))?.value || externalRatings.find(source=>/rotten tomatoes/i.test(source.source))?.value || '—'}</strong><span>Audience Popcornmeter when supplied; otherwise available RT score</span><a href={"https://www.rottentomatoes.com/search?search="+encodeURIComponent(title)} target="_blank" rel="noreferrer">Rotten Tomatoes ↗</a></div>
            <div className="rating-source-card rating-metacritic"><small>Metacritic</small><strong>{externalRatings.find(source=>/metacritic/i.test(source.source))?.value || '—'}</strong><span>Metascore</span><a href={"https://www.metacritic.com/search/"+encodeURIComponent(title)+"/"} target="_blank" rel="noreferrer">Metacritic ↗</a></div>
            <div className="rating-source-card cinema-score"><small>MOVEAN</small><strong>{comments.filter(comment => typeof comment.rating === 'number').length ? (comments.filter(comment => typeof comment.rating === 'number').reduce((sum, comment) => sum + (comment.rating || 0), 0) / comments.filter(comment => typeof comment.rating === 'number').length * 2).toFixed(1) : '—'}<i>/10</i></strong><span>{comments.filter(comment => typeof comment.rating === 'number').length} member ratings</span></div>
          </div>
          {!externalRatings.length && <small className="rating-source-note">IMDb, Rotten Tomatoes and Metacritic scores appear when an OMDb key is configured and a matching record exists. Rotten Tomatoes audience Popcornmeter may not be supplied by OMDb.</small>}
        </div>
        {!!details.production_companies?.length && <div className="detail-companies"><small>PRODUCTION COMPANIES · SELECT TO EXPLORE</small><div className="detail-horizontal-scroll">{details.production_companies.map(company=><button className="detail-company-card" title={`Open ${company.name} studio profile`} key={company.id} onClick={() => void openProfile({kind:'company',id:company.id,name:company.name})}>{company.logo_path ? <img src={imageUrl(company.logo_path,'w185')} alt=""/> : <Building2 size={20}/>}<b>{company.name}</b>{company.origin_country ? <i>{company.origin_country}</i> : null}<span>Explore titles</span></button>)}</div></div>}
        {!!details.credits?.cast?.length && <div className="detail-cast"><small>CAST · SELECT AN ACTOR FOR THEIR FILMOGRAPHY</small><div className="detail-horizontal-scroll">{details.credits.cast.map(person=><button className="detail-person-card" title={`Open ${person.name}'s profile`} key={person.id} onClick={() => void openProfile({kind:'person',id:person.id,name:person.name})}>{person.profile_path ? <img src={imageUrl(person.profile_path,'w185')} alt=""/> : <i className="cast-placeholder">{person.name.slice(0,1)}</i>}<b>{person.name}</b><small>{person.character || 'Cast'}</small><span>View filmography</span></button>)}</div></div>}
        {!!details.credits?.crew?.length && <div className="detail-cast detail-crew"><small>CREATORS & CREW · DIRECTORS, WRITERS AND PRODUCERS</small><div className="detail-horizontal-scroll">{details.credits.crew.filter((person,index,all)=>['Director','Writer','Screenplay','Producer','Executive Producer','Creator','Story'].includes(person.job || '') && all.findIndex(x=>x.id===person.id && x.job===person.job)===index).slice(0,24).map(person=><button className="detail-person-card crew-card" title={`Open ${person.name}'s profile`} key={person.id+'-'+person.job} onClick={() => void openProfile({kind:'person',id:person.id,name:person.name})}>{person.profile_path ? <img src={imageUrl(person.profile_path,'w185')} alt=""/> : <i className="cast-placeholder">{person.name.slice(0,1)}</i>}<b>{person.name}</b><small>{person.job || person.department || 'Crew'}</small><span>View credits</span></button>)}</div></div>}
        <button className="join-button" onClick={() => onToggleWatchlist(item)}><Bookmark size={15} fill={saved ? 'currentColor' : 'none'}/>Add to watchlist</button>
      </div>
      <img className="media-hero-poster" src={imageUrl(details.poster_path) || fallback} alt={title}/>
    </div>
    {trailerLoading && <section className="movean-title-player" style={{ marginTop: 28 }}><div><span className="eyebrow">OFFICIAL TRAILER · TMDB</span><h2>Loading trailer…</h2></div></section>}
    {!trailerLoading && (trailerSourceUrl || trailer) && <section className="movean-title-player" style={{ marginTop: 28 }}>
      <div>
        <span className="eyebrow">{trailerPlayerMode === 'movean' && trailerSourceUrl ? 'MOVEAN HTML5 PLAYER' : 'TRAILERS & TEASERS · YOUTUBE BACKUP'}</span>
        <h2>{trailer?.name && trailer.name !== 'Trailer #1' ? trailer.name : title + ' — Official Trailer'}</h2>
        <p>{trailerPlayerMode === 'movean' && trailerSourceUrl ? 'Playing the authorized direct video source in the native MOVEAN player.' : 'Playing the selected trailer through the YouTube backup player.'}</p>
      </div>
      {trailerSourceUrl && <div style={{display:'flex',flexWrap:'wrap',gap:9,marginBottom:14}}>
        <button type="button" onClick={() => setTrailerPlayerMode('movean')} aria-pressed={trailerPlayerMode === 'movean'} style={{padding:'9px 13px',borderRadius:10,border:trailerPlayerMode === 'movean' ? '1px solid #d6b477' : '1px solid rgba(255,255,255,.15)',background:trailerPlayerMode === 'movean' ? 'rgba(214,180,119,.14)' : 'rgba(255,255,255,.04)',color:'inherit',cursor:'pointer'}}>MOVEAN Player · HTML5</button>
        {trailer && <button type="button" onClick={() => setTrailerPlayerMode('youtube')} aria-pressed={trailerPlayerMode === 'youtube'} style={{padding:'9px 13px',borderRadius:10,border:trailerPlayerMode === 'youtube' ? '1px solid #d6b477' : '1px solid rgba(255,255,255,.15)',background:trailerPlayerMode === 'youtube' ? 'rgba(214,180,119,.14)' : 'rgba(255,255,255,.04)',color:'inherit',cursor:'pointer'}}>YouTube · Backup</button>}
      </div>}
      {trailerPlayerMode === 'movean' && trailerSourceUrl ? <video key={trailerSourceUrl} controls playsInline preload="metadata" poster={imageUrl(details.backdrop_path,'w1280') || imageUrl(details.poster_path,'w500')} src={trailerSourceUrl}>Your browser does not support HTML video.</video> : trailer && <div>
        <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', borderRadius: 18, background: '#08090d' }}>
          <iframe title={trailer.name || title + ' trailer'} src={'https://www.youtube.com/embed/' + encodeURIComponent(trailer.key) + '?rel=0'} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
        </div>
        <a href={'https://www.youtube.com/watch?v=' + encodeURIComponent(trailer.key)} target="_blank" rel="noopener noreferrer" style={{display:'inline-flex',marginTop:12,alignItems:'center',gap:8,color:'#d6b477',fontWeight:700}}><ExternalLink size={16}/> Open trailer on YouTube</a>
        <p style={{margin:'9px 0 0',fontSize:12,lineHeight:1.6,opacity:.7}}>If YouTube asks you to sign in or verify playback, use the official YouTube link. MOVEAN cannot override YouTube playback restrictions; an authorized direct video source can be added as the HTML5 option.</p>
      </div>}
      {trailers.length > 0 && <div aria-label="Available trailers and teasers" style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:18}}>
        {trailers.map((video,index) => <button type="button" key={video.key} onClick={() => {setTrailer(video);setTrailerPlayerMode('youtube');}} aria-pressed={trailer?.key === video.key && trailerPlayerMode === 'youtube'} style={{display:'flex',flexDirection:'column',alignItems:'flex-start',gap:5,padding:'11px 14px',borderRadius:12,border:trailer?.key === video.key && trailerPlayerMode === 'youtube' ? '1px solid #d6b477' : '1px solid rgba(255,255,255,.13)',background:trailer?.key === video.key && trailerPlayerMode === 'youtube' ? 'rgba(214,180,119,.13)' : 'rgba(255,255,255,.04)',color:'inherit',cursor:'pointer',textAlign:'left',maxWidth:260}}>
          <span style={{fontSize:10,letterSpacing:1,fontWeight:800,color:'#d6b477'}}>{video.type.toUpperCase()} · {video.official ? 'OFFICIAL' : 'VIDEO ' + (index + 1)}</span>
          <b style={{fontSize:13,lineHeight:1.35}}>{video.name || video.type}</b>
          {video.published_at && <small style={{opacity:.65}}>{new Date(video.published_at).toLocaleDateString()}</small>}
        </button>)}
      </div>}
    </section>}
    {!trailerLoading && !trailer && <section className="movean-title-player" style={{ marginTop: 28 }}><div><span className="eyebrow">TRAILER</span><h2>No trailer available</h2><p>TMDB has no YouTube trailer listed for this title.</p></div></section>}
    {playbackUrl && <section className="movean-title-player"><div><span className="eyebrow">AVAILABLE ON MOVEAN</span><h2>Watch this title</h2><p>{playbackSourceType === 'embed' ? 'Embedded video player.' : 'Uploaded and published by the MOVEAN team.'}</p></div>{playbackSourceType === 'embed' ? <div style={{position:'relative',width:'100%',aspectRatio:'16 / 9',overflow:'hidden',borderRadius:18,background:'#000'}}><iframe title={`${title} video player`} src={playbackUrl} style={{position:'absolute',inset:0,width:'100%',height:'100%',border:0}} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen loading="lazy" /></div> : <video controls playsInline preload="metadata" poster={imageUrl(details.backdrop_path,'w1280') || imageUrl(details.poster_path,'w500')} src={playbackUrl}>Your browser does not support HTML video.</video>}</section>}
    {profile && <section ref={profilePanelRef} className="filmography-panel" aria-live="polite"><div className="filmography-heading"><div><span className="eyebrow">{profile.kind === 'person' ? 'PERSON FILMOGRAPHY' : 'STUDIO LIBRARY'}</span><h2>{profile.name}</h2><p>{profile.kind === 'person' ? 'Biography, career history and screen credits' : 'Studio history, company information and productions'}</p>
</div><button onClick={() => setProfile(null)} aria-label="Close filmography"><X size={18}/></button></div>
      {profileLoading && <p>Loading…</p>}{profileError && <p>{profileError}</p>}
      {profileDetails && <ProfileView key={profile.kind + profile.id} person={profile.kind === 'person' ? profileDetails as PersonProfile : null} company={profile.kind === 'company' ? profileDetails as CompanyProfile : null} credits={profileCredits} onOpen={c => void openFilmographyTitle(c as PersonCredit)}/>}
      {profile.kind === 'company' && profilePage < profileTotalPages && <button className="talent-profile-load-more" disabled={profileLoading} onClick={() => void loadMoreCompanyCredits()}>Load more productions</button>}
    </section>}
    {selectedFilm && <div className="film-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedFilm(null); }}><section className="film-modal" role="dialog" aria-modal="true" aria-labelledby="film-modal-title"><button className="film-modal-close" onClick={() => setSelectedFilm(null)} aria-label="Close title details"><X size={19}/></button>{filmModalLoading && !selectedFilmDetails ? <div className="film-modal-state"><span className="loading-ring"/> Loading title details…</div> : selectedFilmDetails && <><div className="film-modal-hero" style={{backgroundImage: `linear-gradient(90deg,#0b1018 0%,rgba(11,16,24,.88) 55%,rgba(11,16,24,.35)),url(${imageUrl(selectedFilmDetails.backdrop_path,'w1280') || imageUrl(selectedFilmDetails.poster_path,'w500') || fallback})`}}><img src={imageUrl(selectedFilmDetails.poster_path,'w500') || fallback} alt=""/><div><span className="eyebrow">{selectedFilmDetails.media_type === 'tv' ? 'SERIES DETAILS' : 'FILM DETAILS'}</span><h2 id="film-modal-title">{titleOf(selectedFilmDetails)}</h2><p className="film-modal-meta">{(selectedFilmDetails.release_date || selectedFilmDetails.first_air_date || '').slice(0,4) || 'Release date TBA'} · ★ {(selectedFilmDetails.vote_average || 0).toFixed(1)} · {selectedFilmDetails.media_type === 'tv' ? 'TV Series' : 'Movie'}</p><p>{selectedFilmDetails.overview || 'No synopsis is available.'}</p><div className="film-modal-actions"><button className="join-button" onClick={() => { onWatchInMovean(selectedFilmDetails); setSelectedFilm(null); }}><Clapperboard size={14}/> Watch in MOVEAN</button><button className="film-modal-share" onClick={() => onToggleWatchlist(selectedFilmDetails)}><Bookmark size={14}/> {saved ? 'Remove from watchlist' : 'Add to watchlist'}</button><button className="film-modal-share" onClick={() => void shareFilm()}><Share2 size={14}/> Share title</button><a className="film-modal-share" href={`https://www.themoviedb.org/${selectedFilmDetails.media_type || 'movie'}/${selectedFilmDetails.id}`} target="_blank" rel="noreferrer"><ExternalLink size={13}/> TMDB page</a></div>{filmModalError && <p className="film-modal-inline-note">{filmModalError}</p>}{selectedFilmDetails.homepage && <a className="film-modal-homepage" href={selectedFilmDetails.homepage} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Official website</a>}</div></div><div className="film-modal-facts"><div><small>GENRES</small><b>{selectedFilmDetails.genres?.map((genre: {name:string}) => genre.name).join(' · ') || 'Not listed'}</b></div><div><small>STATUS</small><b>{selectedFilmDetails.status || 'Not listed'}</b></div><div><small>{selectedFilmDetails.media_type === 'tv' ? 'SEASONS' : 'RUNTIME'}</small><b>{selectedFilmDetails.number_of_seasons ? `${selectedFilmDetails.number_of_seasons} seasons` : selectedFilmDetails.runtime ? `${selectedFilmDetails.runtime} minutes` : 'Not listed'}</b></div></div><div className="film-modal-ratings"><h3>Ratings</h3><div><span><small>TMDB</small><b>{(selectedFilmDetails.vote_average || 0).toFixed(1)}/10</b></span>{selectedFilmRatings.map(source=><span key={source.source}><small>{source.source}</small><b>{source.value}</b></span>)}<span className="film-modal-our-score"><small>MOVEAN</small><b>{selectedFilmCommunityScore ? (selectedFilmCommunityScore.average * 2).toFixed(1) + '/10' : '—'}</b><small>{selectedFilmCommunityScore ? selectedFilmCommunityScore.count + ' member ratings' : 'No member ratings yet'}</small></span></div></div><div className="film-modal-companies"><h3>Production companies</h3><div>{selectedFilmDetails.production_companies?.length ? selectedFilmDetails.production_companies.map(company => <button type="button" className="film-modal-company-link" key={company.id} onClick={() => void openProfile({kind:"company",id:company.id,name:company.name})}><Building2 size={13}/>{company.name}<span>Explore studio ↗</span></button>) : <small>Production information unavailable.</small>}</div></div></>}</section></div>}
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
