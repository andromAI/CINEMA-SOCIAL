import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ExternalLink, Play, Search, ShieldCheck, Video } from 'lucide-react';
import './VideoDiscovery.css';

const API = 'https://movean-video.shabestaniarmia6.workers.dev';
type Result = { id:string; title:string; description:string; thumbnail:string|null; channel:string|null; publishedAt:string|null; source:'youtube'|'archive'; watchUrl:string; embedUrl:string|null; mediaType:'trailer'|'clip'|'full_movie'|'unknown'; rights:string };
type Payload = { results?:Result[]; providers?:{youtube?:string;archive?:string}; error?:string };

export default function VideoDiscovery({title}:{title:string}) {
  const [query,setQuery]=useState(title), [source,setSource]=useState<'all'|'youtube'|'archive'>('all');
  const [results,setResults]=useState<Result[]>([]), [selected,setSelected]=useState<Result|null>(null);
  const [loading,setLoading]=useState(false), [error,setError]=useState(''), [providers,setProviders]=useState<Payload['providers']>({});
  const [searched,setSearched]=useState(false);
  const [workerStatus,setWorkerStatus]=useState<'checking'|'online'|'offline'>('checking');
  const search=async(e?:FormEvent)=>{
    e?.preventDefault(); const term=query.trim(); if(term.length<2){setError('Enter at least two characters.');return;}
    setLoading(true);setError('');setSelected(null);
    try { const url=new URL('/api/search',API);url.searchParams.set('q',term);url.searchParams.set('source',source);
      const res=await fetch(url.toString());const data=await res.json() as Payload;
      if(!res.ok)throw new Error(data.error||'Video service unavailable.');
      setResults(data.results||[]);setProviders(data.providers||{});setSearched(true);
    } catch(err){setError(err instanceof Error?err.message:'Could not connect to video service.');setResults([]);setSearched(true);}
    finally{setLoading(false);}
  };
  useEffect(()=>{
    let active=true;
    fetch(API+'/health').then(async response=>{const health=await response.json() as {ok?:boolean};if(active)setWorkerStatus(response.ok&&health.ok?'online':'offline');}).catch(()=>{if(active)setWorkerStatus('offline');});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{setQuery(title);setSelected(null);},[title]);
  useEffect(()=>{void search(); /* initial lookup for the selected title */},[title]);
  return <section className="video-discovery">
    <div className="video-discovery-heading"><div><span className="eyebrow"><Video size={13}/> VIDEO DISCOVERY</span><h2>Watch clips &amp; available films</h2><p>Search embeddable videos and Internet Archive records.</p></div><span className={"video-service-badge "+workerStatus}>● {workerStatus==="online"?"Worker online":workerStatus==="checking"?"Connecting…":"Worker unavailable"}</span></div>
    <form className="video-search-form" onSubmit={search}><label><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search videos..." aria-label="Search videos"/></label><select value={source} onChange={e=>setSource(e.target.value as typeof source)} aria-label="Video source"><option value="all">All sources</option><option value="youtube">YouTube</option><option value="archive">Internet Archive</option></select><button disabled={loading}>{loading?'Searching…':'Search videos'}</button></form>
    {providers?.youtube==='missing_api_key'&&source!=='archive'&&<p className="video-provider-note">YouTube search needs the server-side YOUTUBE_API_KEY. Internet Archive search is available now.</p>}
    {error&&<p className="video-error">{error}</p>}
    {selected?.embedUrl&&<div className="video-player-panel"><div className="video-player-frame"><iframe src={selected.embedUrl+'?autoplay=1&rel=0'} title={selected.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div><div className="video-player-caption"><div><b>{selected.title}</b><small>{selected.channel||'YouTube'} · Official YouTube embed</small></div><button onClick={()=>setSelected(null)}>Close player</button></div></div>}
    {loading?<div className="video-loading">Searching video sources…</div>:results.length?<div className="video-results-grid">{results.map(item=><article className="video-result-card" key={item.id}><button className="video-result-thumb" onClick={()=>item.embedUrl?setSelected(item):window.open(item.watchUrl,'_blank','noopener,noreferrer')} aria-label={item.embedUrl?'Play '+item.title:'Open '+item.title}>{item.thumbnail?<img src={item.thumbnail} alt="" loading="lazy"/>:<Video size={28}/>}<span className="video-play-icon">{item.embedUrl?<Play size={18} fill="currentColor"/>:<ExternalLink size={17}/>}</span></button><div className="video-result-info"><span className="video-source-label">{item.source==='youtube'?'YOUTUBE':'INTERNET ARCHIVE'} · {item.mediaType.replace('_',' ').toUpperCase()}</span><h3>{item.title}</h3><p>{item.channel||'Source unavailable'}{item.publishedAt?' · '+item.publishedAt.slice(0,4):''}</p><div className="video-result-actions">{item.embedUrl?<button onClick={()=>setSelected(item)}><Play size={13}/> Play here</button>:<a href={item.watchUrl} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Open source</a>}</div></div></article>)}</div>:searched&&!error?<div className="video-empty"><Video size={24}/><b>No matching videos found.</b><span>Try another phrase or source.</span></div>:null}
    <div className="video-rights-note"><ShieldCheck size={15}/><span>YouTube plays through its official embed; uploader rights are not automatically verified. Check each Internet Archive item's license and rights statement before use.</span></div>
  </section>;
}