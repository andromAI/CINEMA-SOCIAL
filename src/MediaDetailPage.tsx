import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, Bookmark, Building2, CalendarDays, Clapperboard, ImagePlus, MessageCircle, Send, Star, Upload, Video, X } from 'lucide-react';
import { getCompanyCredits, getDetails, getPersonCredits, imageUrl, type PersonCredit } from './api';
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
  const [details, setDetails] = useState<MediaItem & { genres?: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number; production_companies?: { id: number; name: string; logo_path: string | null; origin_country: string }[]; credits?: { cast?: { id: number; name: string; character?: string; profile_path: string | null }[]; crew?: { id: number; name: string; job?: string; department?: string; profile_path: string | null }[] } }>(item);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [profile, setProfile] = useState<{ kind: 'person' | 'company'; id: number; name: string } | null>(null);
  const [profileCredits, setProfileCredits] = useState<PersonCredit[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profilePage, setProfilePage] = useState(1);
  const [profileTotalPages, setProfileTotalPages] = useState(1);
  const profilePanelRef = useRef<HTMLElement | null>(null);
  const mediaType = item.media_type || 'movie';
  const title = titleOf(details);
  const openProfile = async (next: { kind: 'person' | 'company'; id: number; name: string }) => {
    setProfile(next); setProfileCredits([]); setProfileError(''); setProfileLoading(true); setProfilePage(1); setProfileTotalPages(1);
    try {
      if (next.kind === 'person') setProfileCredits(await getPersonCredits(next.id));
      else { const result = await getCompanyCredits(next.id, 1); setProfileCredits(normalizeCompanyCredits(result.results)); setProfileTotalPages(Math.min(result.total_pages, 500)); }
    } catch { setProfileError('Could not load the filmography. Please try again.'); }
    finally { setProfileLoading(false); }
  };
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
        {!!details.production_companies?.length && <div className="detail-companies"><small>PRODUCTION COMPANIES · SELECT TO EXPLORE</small><div className="detail-horizontal-scroll">{details.production_companies.map(company=><button className="detail-company-card" key={company.id} onClick={() => void openProfile({kind:'company',id:company.id,name:company.name})}>{company.logo_path ? <img src={imageUrl(company.logo_path,'w185')} alt=""/> : <Building2 size={20}/>}<b>{company.name}</b>{company.origin_country ? <i>{company.origin_country}</i> : null}<span>Explore titles</span></button>)}</div></div>}
        {!!details.credits?.cast?.length && <div className="detail-cast"><small>CAST · SELECT AN ACTOR FOR THEIR FILMOGRAPHY</small><div className="detail-horizontal-scroll">{details.credits.cast.map(person=><button className="detail-person-card" key={person.id} onClick={() => void openProfile({kind:'person',id:person.id,name:person.name})}>{person.profile_path ? <img src={imageUrl(person.profile_path,'w185')} alt=""/> : <i className="cast-placeholder">{person.name.slice(0,1)}</i>}<b>{person.name}</b><small>{person.character || 'Cast'}</small><span>View filmography</span></button>)}</div></div>}
        {!!details.credits?.crew?.length && <div className="detail-cast detail-crew"><small>CREATORS & CREW · DIRECTORS, WRITERS AND PRODUCERS</small><div className="detail-horizontal-scroll">{details.credits.crew.filter((person,index,all)=>['Director','Writer','Screenplay','Producer','Executive Producer','Creator','Story'].includes(person.job || '') && all.findIndex(x=>x.id===person.id && x.job===person.job)===index).slice(0,24).map(person=><button className="detail-person-card crew-card" key={person.id+'-'+person.job} onClick={() => void openProfile({kind:'person',id:person.id,name:person.name})}>{person.profile_path ? <img src={imageUrl(person.profile_path,'w185')} alt=""/> : <i className="cast-placeholder">{person.name.slice(0,1)}</i>}<b>{person.name}</b><small>{person.job || person.department || 'Crew'}</small><span>View credits</span></button>)}</div></div>}
        <button className="join-button" onClick={() => onToggleWatchlist(item)}><Bookmark size={15} fill={saved ? 'currentColor' : 'none'}/>{saved ? 'Remove from watchlist' : 'Add to watchlist'}</button>
      </div>
      <img className="media-hero-poster" src={imageUrl(details.poster_path) || fallback} alt={title}/>
    </div>

    {profile && <section ref={profilePanelRef} className="filmography-panel" aria-live="polite"><div className="filmography-heading"><div><span className="eyebrow">{profile.kind === 'person' ? 'PERSON FILMOGRAPHY' : 'STUDIO LIBRARY'}</span><h2>{profile.name}</h2><p>{profile.kind === 'person' ? 'Known screen appearances and crew credits' : 'Movies and series associated with this production company'}</p></div><button onClick={() => setProfile(null)} aria-label="Close filmography"><X size={18}/></button></div>{profileLoading ? <div className="filmography-status">Loading titles…</div> : profileError ? <div className="filmography-status">{profileError}</div> : profileCredits.length ? <div className="filmography-grid">{profileCredits.map((credit,index)=><article className="filmography-item" key={credit.media_type+'-'+credit.id+'-'+index}><img src={imageUrl(credit.poster_path,'w185') || fallback} alt=""/><span><b>{credit.title || credit.name || 'Untitled'}</b><small>{(credit.release_date || credit.first_air_date || '').slice(0,4) || 'Year unknown'} · {credit.media_type === 'tv' ? 'Series' : 'Film'}</small><small>{credit.character || credit.job || 'Production credit'}</small>{credit.vote_average ? <small>★ {credit.vote_average.toFixed(1)}</small> : null}</span></article>)}</div> : <div className="filmography-status">No titles found.</div>}{profile.kind === 'company' && profilePage < profileTotalPages ? <button className="filmography-load-more" disabled={profileLoading} onClick={() => void loadMoreCompanyCredits()}>{profileLoading ? 'Loading…' : 'Load more titles'} <span>Page {profilePage} of {profileTotalPages}</span></button> : null}</section>}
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
