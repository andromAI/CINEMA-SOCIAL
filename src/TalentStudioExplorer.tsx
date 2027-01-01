import TmdbImage from './TmdbImage';
import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Star, UserRound, X } from 'lucide-react';
import { getCompanyCredits, getCompanyProfile, getFeaturedCompanies, getFeaturedPeople, getPersonCredits, getPersonProfile, imageUrl, type CompanyProfile, type PersonProfile } from './api';
import type { MediaItem } from './types';
import ProfileView from './ProfileView';

type Profile = { kind: 'person' | 'company'; id: number; name: string };

export default function TalentStudioExplorer({ onOpenMedia, requestedProfile, onProfileRequestHandled }: { onOpenMedia: (item: MediaItem) => void; requestedProfile?: {kind:'person'|'company';id:number;name:string}|null; onProfileRequestHandled?:()=>void }) {
  const [people, setPeople] = useState<PersonProfile[]>([]);
  const [companies, setCompanies] = useState<CompanyProfile[]>([]);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [person, setPerson] = useState<PersonProfile | null>(null);
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [credits, setCredits] = useState<MediaItem[]>([]);
  const [companyPage, setCompanyPage] = useState(1);
  const [companyTotalPages, setCompanyTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([getFeaturedPeople(), getFeaturedCompanies()]).then(([p, c]) => {
      if (!live) return;
      setPeople(p); setCompanies(c);
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  const openProfile = async (profile: Profile) => {
    setSelected(profile); setPerson(null); setCompany(null); setCredits([]); setError(''); setLoading(true); setCompanyPage(1); setCompanyTotalPages(1);
    try {
      if (profile.kind === 'person') {
        const [details, filmography] = await Promise.all([getPersonProfile(profile.id), getPersonCredits(profile.id)]);
        setPerson(details); setCredits(filmography);
      } else {
        const [details, filmography] = await Promise.all([getCompanyProfile(profile.id), getCompanyCredits(profile.id, 1)]);
        setCompany(details); setCredits(filmography.results); setCompanyPage(1); setCompanyTotalPages(Math.min(filmography.total_pages || 1, 500));
      }
    } catch { setError('Profile details are temporarily unavailable. Please try again.'); }
    finally { setLoading(false); }
  };

  useEffect(()=>{ if(requestedProfile){ void openProfile(requestedProfile); onProfileRequestHandled?.(); } },[requestedProfile?.kind,requestedProfile?.id]);

  const loadMoreCompanyTitles = async () => {
    if (!selected || selected.kind !== 'company' || loading || companyPage >= companyTotalPages) return;
    setLoading(true); setError('');
    try { const nextPage = companyPage + 1; const result = await getCompanyCredits(selected.id, nextPage); setCredits(current => [...current, ...result.results]); setCompanyPage(nextPage); }
    catch { setError('Could not load more studio titles. Please try again.'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (!selected) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [selected]);

  return <section className="talent-studio-section">
    <div className="section-heading"><div><span className="eyebrow"><Star size={13}/> THE PEOPLE BEHIND THE STORIES</span><h2>Featured talent</h2><p>Explore notable actors, filmmakers and the studios shaping cinema.</p></div></div>
    <div className="talent-rail-heading"><h3><UserRound size={16}/> Featured actors & filmmakers</h3><span>POPULAR ON TMDB</span></div>
    <div className="talent-card-rail">{people.map(p=><button className="talent-feature-card" key={p.id} title={`Open ${p.name}'s profile`} onClick={()=>void openProfile({kind:'person',id:p.id,name:p.name})}><TmdbImage src={imageUrl(p.profile_path,'w185') || 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300'} alt=""/><b>{p.name}</b><small>{p.known_for_department || 'Film professional'}</small><span>View profile ↗</span></button>)}</div>
    <div className="talent-rail-heading studio-rail-heading"><h3><Building2 size={16}/> Featured studios</h3><span>GLOBAL PRODUCTION COMPANIES</span></div>
    <div className="studio-feature-grid">{companies.map(c=><button className="studio-feature-card" key={c.id} title={`Open ${c.name} studio profile`} onClick={()=>void openProfile({kind:'company',id:c.id,name:c.name})}>{c.logo_path ? <TmdbImage src={imageUrl(c.logo_path,'w185')} alt=""/> : <Building2 size={25}/>}<b>{c.name}</b><small>{c.origin_country || 'International studio'}</small><span>Explore productions ↗</span></button>)}</div>

    {selected && <div className="talent-profile-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="talent-profile-modal" role="dialog" aria-modal="true" aria-label={selected.name+' profile'}>
      <button className="talent-profile-close" onClick={()=>setSelected(null)} aria-label="Close profile"><X size={18}/></button>
      <div className="talent-profile-top">
        {selected.kind === 'person' ? <TmdbImage src={imageUrl(person?.profile_path,'h632') || ''} alt=""/> : <div className="talent-studio-logo">{company?.logo_path ? <TmdbImage src={imageUrl(company.logo_path,'w300')} alt=""/> : <Building2 size={42}/>}</div>}
        <div><span className="eyebrow">{selected.kind === 'person' ? 'TALENT PROFILE' : 'STUDIO PROFILE'}</span><h2>{person?.name || company?.name || selected.name}</h2><p>{selected.kind === 'person' ? person?.known_for_department || 'Film professional' : [company?.headquarters,company?.origin_country].filter(Boolean).join(' · ') || 'Production company'}</p>
          {person?.homepage && <a href={person.homepage} target="_blank" rel="noreferrer"><ExternalLink size={12}/> Official website</a>}
          {company?.homepage && <a href={company.homepage} target="_blank" rel="noreferrer"><ExternalLink size={12}/> Official website</a>}
        </div>
      </div>
      {loading && <div className="talent-profile-loading">Loading profile and career history…</div>}
      {error && <div className="talent-profile-loading">{error}</div>}
      {(person || company) && <ProfileView key={selected.kind+selected.id} person={person} company={company} credits={credits} onOpen={c=>{setSelected(null);onOpenMedia({...c,media_type:c.media_type||(c.first_air_date?'tv':'movie')});}}/>}
      {selected.kind === 'company' && companyPage < companyTotalPages && <button className="talent-profile-load-more" disabled={loading} onClick={() => void loadMoreCompanyTitles()}>{loading ? 'Loading…' : 'Load more productions'} <small>Page {companyPage} of {companyTotalPages}</small></button>}
    </section></div>}
  </section>;
}
