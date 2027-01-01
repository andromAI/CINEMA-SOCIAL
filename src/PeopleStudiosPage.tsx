import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ArrowRight, Building2, Check, Clapperboard, Film, LoaderCircle, Network, Search, Sparkles, Star, UserRound, Users, X } from 'lucide-react';
import { getCompanyCredits, getCompanyProfile, getDetails, getFeaturedCompanies, getFeaturedPeople, getPersonCredits, getPersonProfile, imageUrl, searchCompanies, searchPeople, type CompanyProfile, type PersonCredit, type PersonProfile } from './api';
import type { MediaItem } from './types';
import ProfileView from './ProfileView';

type ProfileTarget = { kind: 'person' | 'company'; id: number; name: string };
type SharedTitle = PersonCredit & { matchedNames: string[] };
type PairStat = { people: [string, string]; count: number; titles: PersonCredit[] };
type CollaboratorStat = { id: number; name: string; roles: string[]; projects: string[] };

const titleOf = (item: MediaItem) => item.title || item.name || 'Untitled';
const yearOf = (item: MediaItem) => (item.release_date || item.first_air_date || '').slice(0, 4);
const mediaKey = (item: MediaItem) => `${item.media_type || (item.first_air_date ? 'tv' : 'movie')}-${item.id}`;

export default function PeopleStudiosPage({ onOpenMedia }: { onOpenMedia: (item: MediaItem) => void }) {
  const [directoryTab, setDirectoryTab] = useState<'people' | 'companies'>('people');
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [people, setPeople] = useState<PersonProfile[]>([]);
  const [companies, setCompanies] = useState<CompanyProfile[]>([]);
  const [searchPeopleResults, setSearchPeopleResults] = useState<PersonProfile[]>([]);
  const [searchCompanyResults, setSearchCompanyResults] = useState<CompanyProfile[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');

  const [selectedPeople, setSelectedPeople] = useState<PersonProfile[]>([]);
  const [matcherQuery, setMatcherQuery] = useState('');
  const [matcherSuggestions, setMatcherSuggestions] = useState<PersonProfile[]>([]);
  const [matcherSearching, setMatcherSearching] = useState(false);
  const [matcherBusy, setMatcherBusy] = useState(false);
  const [matcherError, setMatcherError] = useState('');
  const [sharedTitles, setSharedTitles] = useState<SharedTitle[]>([]);
  const [pairStats, setPairStats] = useState<PairStat[]>([]);
  const [collaboratorStats, setCollaboratorStats] = useState<CollaboratorStat[]>([]);
  const [networkLoading, setNetworkLoading] = useState(false);
  const [resultType, setResultType] = useState<'all' | 'movie' | 'tv'>('all');
  const [hasSearched, setHasSearched] = useState(false);

  const [profileTarget, setProfileTarget] = useState<ProfileTarget | null>(null);
  const [profilePerson, setProfilePerson] = useState<PersonProfile | null>(null);
  const [profileCompany, setProfileCompany] = useState<CompanyProfile | null>(null);
  const [profileCredits, setProfileCredits] = useState<MediaItem[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [companyPage, setCompanyPage] = useState(1);
  const [companyPages, setCompanyPages] = useState(1);

  useEffect(() => {
    let live = true;
    setDirectoryLoading(true);
    Promise.allSettled([getFeaturedPeople(), getFeaturedCompanies()])
      .then(([peopleResult, companiesResult]) => {
        if (!live) return;
        if (peopleResult.status === 'fulfilled') setPeople(peopleResult.value);
        if (companiesResult.status === 'fulfilled') setCompanies(companiesResult.value);
        const failed = [peopleResult, companiesResult].filter(result => result.status === 'rejected');
        if (failed.length) {
          const reason = failed.find(result => result.status === 'rejected') as PromiseRejectedResult;
          const message = String(reason.reason?.message || reason.reason || '');
          if (message.includes('TMDB_KEY_MISSING')) setDirectoryError('TMDB access token is missing. Add VITE_TMDB_API_KEY to the build environment and rebuild MOVEAN.');
          else if (message.includes('TMDB_401')) setDirectoryError('TMDB rejected the access token (401). Check that VITE_TMDB_API_KEY is a valid TMDB API Read Access Token.');
          else if (message.includes('TMDB_403')) setDirectoryError('TMDB denied this request (403). Check the TMDB token permissions and API access.');
          else setDirectoryError('TMDB could not load all directory data. Check the API token, network request and browser console.');
        }
      })
      .finally(() => { if (live) setDirectoryLoading(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!directoryQuery.trim()) { setSearchPeopleResults([]); setSearchCompanyResults([]); return; }
    let live = true;
    const timer = window.setTimeout(async () => {
      setDirectoryLoading(true); setDirectoryError('');
      try {
        if (directoryTab === 'people') {
          const found = await searchPeople(directoryQuery.trim());
          if (live) setSearchPeopleResults(found);
        } else {
          const found = await searchCompanies(directoryQuery.trim());
          if (live) setSearchCompanyResults(found);
        }
      } catch {
        if (live) setDirectoryError('Search is temporarily unavailable. Please check the TMDB connection.');
      } finally { if (live) setDirectoryLoading(false); }
    }, 280);
    return () => { live = false; window.clearTimeout(timer); };
  }, [directoryQuery, directoryTab]);

  useEffect(() => {
    if (matcherQuery.trim().length < 2) { setMatcherSuggestions([]); return; }
    let live = true;
    const timer = window.setTimeout(async () => {
      setMatcherSearching(true);
      try {
        const found = await searchPeople(matcherQuery.trim());
        if (live) setMatcherSuggestions(found.filter(p => !selectedPeople.some(s => s.id === p.id)).slice(0, 7));
      } catch { if (live) setMatcherSuggestions([]); }
      finally { if (live) setMatcherSearching(false); }
    }, 300);
    return () => { live = false; window.clearTimeout(timer); };
  }, [matcherQuery, selectedPeople]);

  useEffect(() => {
    if (!profileTarget) return;
    let live = true;
    setProfileLoading(true); setProfileError(''); setProfilePerson(null); setProfileCompany(null); setProfileCredits([]); setCompanyPage(1); setCompanyPages(1);
    const load = async () => {
      try {
        if (profileTarget.kind === 'person') {
          const [details, credits] = await Promise.all([getPersonProfile(profileTarget.id), getPersonCredits(profileTarget.id)]);
          if (live) { setProfilePerson(details); setProfileCredits(credits.map(c => ({ ...c, media_type: c.media_type || (c.first_air_date ? 'tv' : 'movie') }))); }
        } else {
          const [details, credits] = await Promise.all([getCompanyProfile(profileTarget.id), getCompanyCredits(profileTarget.id, 1)]);
          if (live) { setProfileCompany(details); setProfileCredits(credits.results); setCompanyPage(1); setCompanyPages(Math.min(credits.total_pages || 1, 500)); }
        }
      } catch { if (live) setProfileError('This profile could not be loaded right now. Please try again.'); }
      finally { if (live) setProfileLoading(false); }
    };
    void load();
    return () => { live = false; };
  }, [profileTarget?.kind, profileTarget?.id]);

  useEffect(() => {
    if (!profileTarget) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setProfileTarget(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileTarget]);

  const visiblePeople = useMemo(() => {
    const source = directoryQuery.trim() ? searchPeopleResults : people;
    return source.filter(p => roleFilter === 'All' || (p.known_for_department || 'Acting') === roleFilter);
  }, [directoryQuery, searchPeopleResults, people, roleFilter]);
  const visibleCompanies = directoryQuery.trim() ? searchCompanyResults : companies;
  const filteredSharedTitles = useMemo(() => sharedTitles.filter(item => resultType === 'all' || item.media_type === resultType), [sharedTitles, resultType]);
  const yearStats = useMemo(() => {
    const counts = new Map<string, number>();
    sharedTitles.forEach(item => { const year = (item.release_date || item.first_air_date || '').slice(0, 4); if (/^\\d{4}$/.test(year)) counts.set(year, (counts.get(year) || 0) + 1); });
    return [...counts.entries()].sort((a,b) => a[0].localeCompare(b[0])).slice(-9);
  }, [sharedTitles]);
  const graphPoints = useMemo(() => selectedPeople.map((person, index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index / Math.max(1, selectedPeople.length));
    return { person, x: 50 + 35 * Math.cos(angle), y: 50 + 35 * Math.sin(angle) };
  }), [selectedPeople]);

  const addPerson = (person: PersonProfile) => {
    if (selectedPeople.some(p => p.id === person.id) || selectedPeople.length >= 5) return;
    setSelectedPeople(current => [...current, person]);
    setMatcherQuery(''); setMatcherSuggestions([]); setMatcherError(''); setSharedTitles([]); setPairStats([]); setCollaboratorStats([]); setHasSearched(false);
  };

  const findSharedTitles = async () => {
    if (selectedPeople.length < 2) { setMatcherError('Choose at least two people to find their shared projects.'); return; }
    setMatcherBusy(true); setMatcherError(''); setHasSearched(true); setSharedTitles([]); setPairStats([]); setCollaboratorStats([]);
    try {
      const creditsByPerson = await Promise.all(selectedPeople.map(person => getPersonCredits(person.id)));
      const pairResults: PairStat[] = [];
      for (let i = 0; i < selectedPeople.length; i += 1) {
        for (let j = i + 1; j < selectedPeople.length; j += 1) {
          const otherKeys = new Set(creditsByPerson[j].map(mediaKey));
          const titles = creditsByPerson[i].filter(credit => otherKeys.has(mediaKey(credit))).sort((a,b) => (b.vote_average || 0) - (a.vote_average || 0));
          pairResults.push({ people: [selectedPeople[i].name, selectedPeople[j].name], count: titles.length, titles: titles.slice(0, 4) });
        }
      }
      setPairStats(pairResults.sort((a,b) => b.count - a.count));
      const otherKeys = creditsByPerson.slice(1).map(credits => new Set(credits.map(mediaKey)));
      const shared = creditsByPerson[0]
        .filter(credit => otherKeys.every(keys => keys.has(mediaKey(credit))))
        .map(credit => ({ ...credit, media_type: credit.media_type || (credit.first_air_date ? 'tv' : 'movie'), matchedNames: selectedPeople.map(person => person.name) }))
        .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
      setSharedTitles(shared);
      if (shared.length) {
        setNetworkLoading(true);
        const detailResults = await Promise.all(shared.slice(0, 6).map(async item => {
          try { return await getDetails(item.id, item.media_type); } catch { return null; }
        }));
        const collaborators = new Map<number, CollaboratorStat>();
        detailResults.filter(Boolean).forEach(detail => {
          const project = titleOf(detail as MediaItem);
          (detail as NonNullable<typeof detailResults[number]>)?.credits?.crew?.forEach(person => {
            const department = (person.department || '').toLowerCase();
            if (!person.id || !person.name || (department !== 'directing' && department !== 'writing')) return;
            const current = collaborators.get(person.id) || { id: person.id, name: person.name, roles: [], projects: [] };
            const role = person.job || (department === 'directing' ? 'Director' : 'Writer');
            if (!current.roles.includes(role)) current.roles.push(role);
            if (!current.projects.includes(project)) current.projects.push(project);
            collaborators.set(person.id, current);
          });
        });
        setCollaboratorStats([...collaborators.values()].sort((a,b) => b.projects.length - a.projects.length).slice(0, 12));
        setNetworkLoading(false);
      } else {
        setCollaboratorStats([]);
      }
      if (!shared.length) setMatcherError(pairResults.some(pair => pair.count > 0)
        ? 'No single title includes every selected person. The pairwise collaboration map below shows who has worked together.'
        : 'No shared credits were found for this combination. Try another person or remove one selection.');
    } catch {
      setNetworkLoading(false);
      setMatcherError('Could not compare credits. Please try again in a moment.');
    } finally { setMatcherBusy(false); }
  };

  const loadMoreCompanyTitles = async () => {
    if (!profileTarget || profileTarget.kind !== 'company' || profileLoading || companyPage >= companyPages) return;
    setProfileLoading(true);
    try {
      const next = companyPage + 1;
      const result = await getCompanyCredits(profileTarget.id, next);
      setProfileCredits(current => [...current, ...result.results]);
      setCompanyPage(next);
    } catch { setProfileError('Could not load more productions.'); }
    finally { setProfileLoading(false); }
  };

  const openTitle = (item: MediaItem) => {
    setProfileTarget(null);
    onOpenMedia({ ...item, media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie') });
  };

  return <div className="ps-page">
    <section className="ps-hero">
      <div className="ps-hero-orbit ps-orbit-one"/><div className="ps-hero-orbit ps-orbit-two"/>
      <div className="ps-hero-copy">
        <span className="ps-kicker"><Sparkles size={13}/> THE MINDS & FACES BEHIND CINEMA</span>
        <h1>People <em>&amp;</em> Studios</h1>
        <p>Discover the talent, creative partnerships and production houses behind the stories you love.</p>
        <div className="ps-hero-stats"><span><UserRound size={15}/> Global talent</span><span><Building2 size={15}/> Production houses</span><span><Network size={15}/> Shared credits</span></div>
      </div>
      <div className="ps-hero-art"><div className="ps-art-frame ps-frame-back"><img src={imageUrl(people[2]?.profile_path,'h632')} alt=""/></div><div className="ps-art-frame ps-frame-front"><img src={imageUrl(people[0]?.profile_path,'h632')} alt=""/></div><div className="ps-art-stamp"><Clapperboard size={20}/><b>MOVEAN</b><small>CAST / CREW / CRAFT</small></div></div>
      <div className="ps-hero-bottom"><span>01 / DISCOVER THE CREATORS</span><span>SCROLL TO EXPLORE ↓</span></div>
    </section>

    <section className="ps-directory-section">
      <div className="ps-section-head"><div><span className="ps-kicker">THE CREATIVE UNIVERSE</span><h2>Explore the <em>industry</em></h2><p>Find the people shaping the screen and the studios bringing their visions to life.</p></div><div className="ps-directory-tabs"><button className={directoryTab==='people'?'active':''} onClick={()=>{setDirectoryTab('people');setDirectoryQuery('');setRoleFilter('All');}}><Users size={15}/> People</button><button className={directoryTab==='companies'?'active':''} onClick={()=>{setDirectoryTab('companies');setDirectoryQuery('');}}><Building2 size={15}/> Studios</button></div></div>
      <label className="ps-directory-search"><Search size={18}/><input value={directoryQuery} onChange={e=>setDirectoryQuery(e.target.value)} placeholder={directoryTab==='people'?'Search actors, directors, writers…':'Search production companies…'}/>{directoryQuery&&<button onClick={()=>setDirectoryQuery('')} aria-label="Clear search"><X size={15}/></button>}<kbd>TMDB</kbd></label>
      {directoryTab==='people' && <div className="ps-role-filters">{['All','Acting','Directing','Writing','Production'].map(role=><button key={role} className={roleFilter===role?'active':''} onClick={()=>setRoleFilter(role)}>{role}</button>)}</div>}
      {directoryError && <p className="ps-error">{directoryError}</p>}
      {directoryLoading && <div className="ps-loading"><LoaderCircle size={19}/> Loading the directory…</div>}
      {directoryTab==='people' ? <div className="ps-people-grid">{visiblePeople.map((p,index)=><button className="ps-person-card" key={p.id} onClick={()=>setProfileTarget({kind:'person',id:p.id,name:p.name})}><span className="ps-person-index">{String(index+1).padStart(2,'0')}</span><div className="ps-person-photo">{p.profile_path?<img loading="lazy" src={imageUrl(p.profile_path,'h632')} alt=""/>:<UserRound size={34}/>}<span className="ps-card-open">↗</span></div><div className="ps-person-meta"><b>{p.name}</b><small>{p.known_for_department || 'Film professional'}</small></div></button>)}</div>
      : <div className="ps-studio-grid">{visibleCompanies.map((c,index)=><button className="ps-studio-card" key={c.id} onClick={()=>setProfileTarget({kind:'company',id:c.id,name:c.name})}><span className="ps-studio-index">STUDIO / {String(index+1).padStart(2,'0')}</span><div className="ps-studio-logo">{c.logo_path?<img loading="lazy" src={imageUrl(c.logo_path,'w300')} alt=""/>:<Building2 size={32}/>}</div><b>{c.name}</b><small>{c.origin_country || 'International production company'}</small><span className="ps-studio-link">Explore productions <ArrowRight size={14}/></span></button>)}</div>}
      {!directoryLoading && directoryTab==='people' && !visiblePeople.length && <div className="ps-empty">No people found. Try another spelling.</div>}
      {!directoryLoading && directoryTab==='companies' && !visibleCompanies.length && <div className="ps-empty">No studios found. Try another company name.</div>}
    </section>

    <section className="ps-matcher-section">
      <div className="ps-matcher-glow"/>
      <div className="ps-matcher-intro"><span className="ps-kicker"><Network size={14}/> COLLABORATION INTELLIGENCE</span><h2>Find the <em>connection.</em></h2><p>Choose two to five actors, directors or writers. MOVEAN compares their filmographies and finds the movies and series they worked on together.</p><div className="ps-matcher-note"><Check size={14}/> Results include titles credited to every selected person.</div></div>
      <div className="ps-matcher-workspace">
        <div className="ps-matcher-top"><span>CAST &amp; CREW MATCHER</span><span>01 — 05 PEOPLE</span></div>
        <label className="ps-matcher-input"><Search size={18}/><input value={matcherQuery} onChange={e=>setMatcherQuery(e.target.value)} placeholder="Search a person to add…"/>{matcherSearching&&<LoaderCircle size={16} className="ps-spin"/>}</label>
        {matcherSuggestions.length>0&&<div className="ps-suggestions">{matcherSuggestions.map(p=><button key={p.id} onClick={()=>addPerson(p)}><span>{p.profile_path?<img src={imageUrl(p.profile_path,'w185')} alt=""/>:<UserRound size={19}/>}</span><b>{p.name}</b><small>{p.known_for_department||'Film professional'}</small><strong>+ Add</strong></button>)}</div>}
        <div className="ps-selected-people">{selectedPeople.map((p,index)=><div className="ps-selected-chip" key={p.id}><span className="ps-chip-number">{index+1}</span>{p.profile_path?<img src={imageUrl(p.profile_path,'w185')} alt=""/>:<UserRound size={18}/>}<span><b>{p.name}</b><small>{p.known_for_department||'Film professional'}</small></span><button onClick={()=>{setSelectedPeople(old=>old.filter(x=>x.id!==p.id));setSharedTitles([]);setPairStats([]);setCollaboratorStats([]);setHasSearched(false);}} aria-label={`Remove ${p.name}`}><X size={14}/></button></div>)}
          {!selectedPeople.length&&<div className="ps-empty-selection"><Users size={25}/><span>Your collaboration lineup will appear here.</span><small>Add at least two people to begin.</small></div>}
        </div>
        <div className="ps-matcher-actions"><span>{selectedPeople.length}/5 selected</span><button disabled={selectedPeople.length<2||matcherBusy} onClick={()=>void findSharedTitles()}>{matcherBusy?<><LoaderCircle size={16} className="ps-spin"/> Comparing credits…</>:<><Network size={16}/> Find shared projects <ArrowRight size={15}/></>}</button><button className="ps-reset" disabled={!selectedPeople.length&&!hasSearched} onClick={()=>{setSelectedPeople([]);setSharedTitles([]);setPairStats([]);setCollaboratorStats([]);setMatcherError('');setHasSearched(false);setResultType('all');}}>Reset</button></div>
        {matcherError&&<p className="ps-matcher-error">{matcherError}</p>}
        {hasSearched&&!matcherBusy&&(sharedTitles.length>0||pairStats.length>0)&&<div className="ps-match-results">
          <div className="ps-match-heading"><div><span>COLLABORATION REPORT</span><h3>{sharedTitles.length} all-member {sharedTitles.length===1?'match':'matches'}</h3></div><span><Star size={13}/> Sorted by rating</span></div>
          <div className="ps-match-insights">
            <div className="ps-insight-stat"><small>PEOPLE ANALYZED</small><b>{selectedPeople.length}</b><span>Selected creators</span></div>
            <div className="ps-insight-stat"><small>PAIR CONNECTIONS</small><b>{pairStats.filter(pair=>pair.count>0).length}</b><span>Pairs with shared credits</span></div>
            <div className="ps-insight-stat"><small>FULL TEAM PROJECTS</small><b>{sharedTitles.length}</b><span>Credits shared by everyone</span></div>
            <div className="ps-insight-timeline"><div><small>COLLABORATION TIMELINE</small><span>{yearStats.length ? yearStats[0][0]+' — '+yearStats[yearStats.length-1][0] : 'No dated credits'}</span></div><div className="ps-year-bars">{yearStats.map(([year,count])=><span key={year} title={year+': '+count+' titles'} style={{height:(16+count/Math.max(1,...yearStats.map(x=>x[1]))*54)+'px'}}><i>{year.slice(2)}</i></span>)}</div></div>
          </div>
          <div className="ps-pairwise-head"><div><span>NETWORK OVERLAP</span><b>Who worked together?</b></div><small>Pairwise credits · any shared project</small></div>
          <div className="ps-network-visual" role="img" aria-label="Collaboration network showing selected people and shared project connections"><svg viewBox="0 0 100 100" aria-hidden="true">{pairStats.map(pair=>{const a=graphPoints[selectedPeople.findIndex(person=>person.name===pair.people[0])];const b=graphPoints[selectedPeople.findIndex(person=>person.name===pair.people[1])];return a&&b?<line key={pair.people.join('-')} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={pair.count>0?'is-connected':'is-unconnected'} strokeWidth={Math.min(2.8,.7+pair.count/18)}/>:null;})}</svg>{graphPoints.map((point,index)=><div className="ps-network-node" key={point.person.id} style={{left:point.x+'%',top:point.y+'%'}}><b>{index+1}</b><span>{point.person.name}</span></div>)}</div>
          <div className="ps-pairwise-grid">{pairStats.map((pair,index)=><article className="ps-pair-card" key={pair.people.join('-')}><div className="ps-pair-line"><span>{String(index+1).padStart(2,'0')}</span><b>{pair.people[0]}</b><i>↔</i><b>{pair.people[1]}</b></div><strong>{pair.count}</strong><small>shared {pair.count===1?'project':'projects'}</small>{pair.titles.length>0&&<div className="ps-pair-titles">{pair.titles.map(title=><span key={mediaKey(title)}>{titleOf(title)}</span>)}</div>}</article>)}</div>
          {(networkLoading||collaboratorStats.length>0)&&<div className="ps-creative-network"><div className="ps-creative-network-head"><div><span>CREATIVE DNA</span><b>Directors &amp; writers connected to this lineup</b><small>Credits analyzed from up to six shared projects</small></div>{networkLoading&&<LoaderCircle size={16} className="ps-spin"/>}</div>{collaboratorStats.length>0?<div className="ps-creative-nodes">{collaboratorStats.map(person=><article key={person.id} className="ps-creative-node"><span className="ps-creative-node-icon"><Clapperboard size={15}/></span><b>{person.name}</b><div>{person.roles.slice(0,3).map(role=><i key={role}>{role}</i>)}</div><small>{person.projects.length} connected {person.projects.length===1?'title':'titles'}</small></article>)}</div>:networkLoading?<div className="ps-network-loading">Mapping shared directors and writers…</div>:<div className="ps-network-loading">No directing or writing credits were returned for the shared titles.</div>}</div>}
          <div className="ps-results-toolbar"><div><b>Projects with the entire lineup</b><small>Only titles credited to every selected person</small></div><select value={resultType} onChange={event=>setResultType(event.target.value as 'all'|'movie'|'tv')} aria-label="Filter shared projects"><option value="all">Films &amp; series</option><option value="movie">Films only</option><option value="tv">Series only</option></select></div>
          {filteredSharedTitles.length>0?<div className="ps-match-grid">{filteredSharedTitles.slice(0,24).map(item=><button className="ps-match-card" key={mediaKey(item)} onClick={()=>openTitle(item)}><div className="ps-match-poster">{item.poster_path?<img loading="lazy" src={imageUrl(item.poster_path,'w342')} alt=""/>:<Film size={28}/>}<span>{item.media_type==='tv'?'SERIES':'FILM'}</span><b>↗</b></div><strong>{titleOf(item)}</strong><small>{yearOf(item)||'Year unknown'} · ★ {(item.vote_average||0).toFixed(1)}</small><span className="ps-match-credit">All {selectedPeople.length} selected people</span></button>)}</div>:<div className="ps-empty">No {resultType==='movie'?'film':resultType==='tv'?'series':'titles'} match this filter. Switch the filter to see the full overlap.</div>}
          {filteredSharedTitles.length>24&&<p className="ps-match-footnote">Showing 24 of {filteredSharedTitles.length} matching projects.</p>}
        </div>}
      </div>
    </section>

    <footer className="ps-footer"><span>MOVEAN / PEOPLE &amp; STUDIOS</span><span>EVERY STORY HAS A CREATIVE DNA.</span></footer>

    {profileTarget&&<div className="ps-profile-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setProfileTarget(null);}}><section className="ps-profile-modal" role="dialog" aria-modal="true" aria-label={profileTarget.name+' profile'}><button className="ps-profile-close" onClick={()=>setProfileTarget(null)} aria-label="Close profile"><X size={19}/></button><div className="ps-profile-hero">{profileTarget.kind==='person'?<img src={imageUrl(profilePerson?.profile_path,'h632')} alt=""/>:<div className="ps-profile-company-logo">{profileCompany?.logo_path?<img src={imageUrl(profileCompany.logo_path,'w300')} alt=""/>:<Building2 size={42}/>}</div>}<div><span className="ps-kicker">{profileTarget.kind==='person'?'TALENT / PROFILE':'STUDIO / PROFILE'}</span><h2>{profilePerson?.name||profileCompany?.name||profileTarget.name}</h2><p>{profileTarget.kind==='person'?profilePerson?.known_for_department||'Film professional':[profileCompany?.headquarters,profileCompany?.origin_country].filter(Boolean).join(' · ')||'Production company'}</p>{profilePerson?.homepage&&<a href={profilePerson.homepage} target="_blank" rel="noreferrer">Official website ↗</a>}{profileCompany?.homepage&&<a href={profileCompany.homepage} target="_blank" rel="noreferrer">Official website ↗</a>}</div></div>{profileLoading&&<div className="ps-loading"><LoaderCircle size={18}/> Loading credits…</div>}{profileError&&<p className="ps-error">{profileError}</p>}{(profilePerson||profileCompany)&&<ProfileView key={profileTarget.kind+profileTarget.id} person={profilePerson} company={profileCompany} credits={profileCredits} onOpen={openTitle}/>}{profileTarget.kind==='company'&&companyPage<companyPages&&<button className="ps-load-more" disabled={profileLoading} onClick={()=>void loadMoreCompanyTitles()}>{profileLoading?'Loading…':'Load more productions'} <ArrowDownUp size={14}/></button>}</section></div>}
  </div>;
}
