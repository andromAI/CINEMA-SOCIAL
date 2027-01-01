import TmdbImage from './TmdbImage';
import { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Clapperboard, Compass, Film, Sparkles, ArrowUpRight, Check, Circle, GitBranch, Layers3, Orbit, Search, X } from 'lucide-react';
import { getDetails, getSimilarTitles, imageUrl } from './api';
import type { MediaItem, MediaType } from './types';

type Props = { watchlist: MediaItem[]; onOpen: (item: MediaItem) => void; onSave: (item: MediaItem) => void };
type TimelineEntry = { title: string; year: string; id: number; phase: number; type?: 'tv' };
const mcuTimeline: TimelineEntry[] = [
 {title:'Captain America: The First Avenger',year:'1943–1945',id:1771,phase:1},
 {title:'Captain Marvel',year:'1995',id:299537,phase:1},
 {title:'Iron Man',year:'2010',id:1726,phase:1},
 {title:'Iron Man 2',year:'2011',id:10138,phase:1},
 {title:'The Incredible Hulk',year:'2011',id:1724,phase:1},
 {title:'Thor',year:'2011',id:10195,phase:1},
 {title:'The Avengers',year:'2012',id:24428,phase:1},
 {title:'Thor: The Dark World',year:'2013',id:76338,phase:2},
 {title:'Iron Man 3',year:'2013',id:68721,phase:2},
 {title:'Captain America: The Winter Soldier',year:'2014',id:100402,phase:2},
 {title:'Guardians of the Galaxy',year:'2014',id:118340,phase:2},
 {title:'Guardians of the Galaxy Vol. 2',year:'2014',id:283995,phase:2},
 {title:'Avengers: Age of Ultron',year:'2015',id:99861,phase:2},
 {title:'Ant-Man',year:'2015',id:102899,phase:2},
 {title:'Captain America: Civil War',year:'2016',id:271110,phase:3},
 {title:'Black Widow',year:'2016',id:497698,phase:4},
 {title:'Black Panther',year:'2016',id:284054,phase:3},
 {title:'Spider-Man: Homecoming',year:'2016',id:324857,phase:3},
 {title:'Doctor Strange',year:'2016–2017',id:284052,phase:3},
 {title:'Thor: Ragnarok',year:'2017',id:284053,phase:3},
 {title:'Ant-Man and the Wasp',year:'2018',id:363088,phase:3},
 {title:'Avengers: Infinity War',year:'2018',id:299536,phase:3},
 {title:'Avengers: Endgame',year:'2018–2023',id:299534,phase:3},
 {title:'WandaVision',year:'2023',id:85271,phase:4,type:'tv'},
 {title:'The Falcon and the Winter Soldier',year:'2023',id:88396,phase:4,type:'tv'},
 {title:'Spider-Man: Far From Home',year:'2024',id:429617,phase:3},
 {title:'Shang-Chi and the Legend of the Ten Rings',year:'2024',id:566525,phase:4},
 {title:'Eternals',year:'2024',id:524434,phase:4},
 {title:'Spider-Man: No Way Home',year:'2024',id:634649,phase:4},
 {title:'Doctor Strange in the Multiverse of Madness',year:'2025',id:453395,phase:4},
 {title:'Hawkeye',year:'2024',id:88329,phase:4,type:'tv'},
 {title:'Moon Knight',year:'2025',id:92782,phase:4,type:'tv'},
 {title:'Black Panther: Wakanda Forever',year:'2025',id:505642,phase:4},
];
const milestones = [
 {year:'1940s',label:'The First Avenger',id:1771,kind:'FOUNDATION'},
 {year:'1995',label:'Captain Marvel',id:299537,kind:'COSMIC'},
 {year:'2010',label:'Iron Man',id:1726,kind:'THE BEGINNING'},
 {year:'2012',label:'The Avengers',id:24428,kind:'ASSEMBLY'},
 {year:'2016',label:'Civil War',id:271110,kind:'DIVISION'},
 {year:'2018',label:'Infinity War',id:299536,kind:'THE SNAP'},
 {year:'2023',label:'Endgame',id:299534,kind:'AFTERMATH'},
];
const graphNodes = [
 {id:'shield',x:7,y:51,label:'S.H.I.E.L.D.',sub:'Origins',tone:'blue'},
 {id:'cap',x:20,y:27,label:'Steve Rogers',sub:'Captain America',tone:'red'},
 {id:'tony',x:37,y:55,label:'Tony Stark',sub:'Iron Man',tone:'gold'},
 {id:'avengers',x:53,y:27,label:'Avengers',sub:'Team',tone:'gold'},
 {id:'thor',x:69,y:55,label:'Thor',sub:'Asgard',tone:'blue'},
 {id:'guardians',x:88,y:26,label:'Guardians',sub:'Cosmic',tone:'purple'},
 {id:'strange',x:78,y:80,label:'Doctor Strange',sub:'Mystic',tone:'purple'},
 {id:'wanda',x:47,y:84,label:'Wanda',sub:'Multiverse',tone:'red'},
 {id:'spider',x:25,y:83,label:'Spider-Man',sub:'Legacy',tone:'blue'},
];
const graphEdges = [['shield','cap'],['cap','tony'],['tony','avengers'],['avengers','thor'],['thor','guardians'],['avengers','wanda'],['wanda','strange'],['tony','spider'],['strange','guardians'],['cap','spider'],['tony','wanda']];
const phases = [1,2,3,4];
const HobbitIds = { first:  49051, second: 57158, third: 122917 };
type UniverseTitle = [title: string, id: number, type: MediaType];
const universeOptions: { id: string; label: string; title: string; description: string; titles: UniverseTitle[] }[] = [
 {id:'marvel',label:'Marvel',title:'MCU Universe',description:'Explore the Marvel Cinematic Universe through its story timeline, character connections and essential milestones.',titles:[]},
 {id:'dc',label:'DC',title:'DC Universe',description:'Explore the worlds and stories of DC films.',titles:[['Man of Steel',49521,'movie'],['Batman v Superman: Dawn of Justice',209112,'movie'],['Wonder Woman',297762,'movie'],['Aquaman',297802,'movie'],['The Batman',414906,'movie'],['The Suicide Squad',436969,'movie']]},
 {id:'star-wars',label:'Star Wars',title:'Star Wars Universe',description:'Travel through the Skywalker saga and the wider Star Wars galaxy.',titles:[['Star Wars',11,'movie'],['The Empire Strikes Back',1891,'movie'],['Return of the Jedi',1892,'movie'],['The Force Awakens',140607,'movie'],['The Last Jedi',181808,'movie'],['The Rise of Skywalker',181812,'movie']]},
 {id:'wizarding-world',label:'Wizarding World',title:'Wizarding World',description:'Discover the Harry Potter films and the Fantastic Beasts stories.',titles:[['Harry Potter and the Philosopher’s Stone',671,'movie'],['Harry Potter and the Chamber of Secrets',672,'movie'],['Harry Potter and the Prisoner of Azkaban',673,'movie'],['Harry Potter and the Goblet of Fire',674,'movie'],['Fantastic Beasts and Where to Find Them',259316,'movie'],['Fantastic Beasts: The Crimes of Grindelwald',338952,'movie']]},
 {id:'middle-earth',label:'Middle-earth',title:'Middle-earth',description:'Explore the cinematic journey through The Lord of the Rings and The Hobbit.',titles:[['The Fellowship of the Ring',120,'movie'],['The Two Towers',121,'movie'],['The Return of the King',122,'movie'],['An Unexpected Journey',  HobbitIds.first,'movie'],['The Desolation of Smaug',  HobbitIds.second,'movie'],['The Battle of the Five Armies',  HobbitIds.third,'movie']]}
];

const labelOf = (item: MediaItem) => item.title || item.name || 'Untitled';

export default function MovieUniversePage({watchlist,onOpen,onSave}:Props) {
 const [mode,setMode]=useState<'all'|'recommendations'>('all');
 const [selectedUniverse,setSelectedUniverse]=useState('marvel');
 const [universeItems,setUniverseItems]=useState<MediaItem[]>([]);
 const [universeLoading,setUniverseLoading]=useState(false);
 const [phase,setPhase]=useState('all');
 const [recommendations,setRecommendations]=useState<MediaItem[]>([]);
 const [loading,setLoading]=useState(false);
 const [message,setMessage]=useState('');
 const [posterMap,setPosterMap]=useState<Record<string,string>>({});
 const [selectedNode,setSelectedNode]=useState('avengers');
 const [query,setQuery]=useState('');
 const [watched,setWatched]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('movean-mcu-watched')||'[]')}catch{return[]}});
 const [universeWatched,setUniverseWatched]=useState<Record<string,string[]>>(()=>{try{return JSON.parse(localStorage.getItem('movean-universe-watched')||'{}')}catch{return{}}});
 const seeds=useMemo(()=>watchlist.slice(0,4),[watchlist]);
 const timeline=mcuTimeline.filter(x=>phase==='all'||String(x.phase)===phase).filter(x=>!query||x.title.toLowerCase().includes(query.toLowerCase()));
 const openEntry=(entry:TimelineEntry)=>onOpen({id:entry.id,title:entry.title,media_type:entry.type||'movie',poster_path:posterMap[String(entry.id)]||null,vote_average:0,overview:'Marvel Cinematic Universe timeline title.',release_date:''} as MediaItem);
 useEffect(()=>{let alive=true;const load=async()=>{const found:Record<string,string>={};for(let i=0;i<mcuTimeline.length;i+=5){const chunk=mcuTimeline.slice(i,i+5);const rows=await Promise.all(chunk.map(async entry=>{try{const d=await getDetails(entry.id,entry.type||'movie');return [String(entry.id),d.poster_path||''] as const}catch{return [String(entry.id),''] as const}}));rows.forEach(([id,path])=>{if(path)found[id]=path});if(alive)setPosterMap(old=>({...old,...found}));}};void load();return()=>{alive=false}},[]);
 useEffect(()=>{try{localStorage.setItem('movean-mcu-watched',JSON.stringify(watched))}catch{}},[watched]);
 useEffect(()=>{try{localStorage.setItem('movean-universe-watched',JSON.stringify(universeWatched))}catch{}},[universeWatched]);
 const selectedConfig=universeOptions.find(x=>x.id===selectedUniverse)||universeOptions[0];
 const currentUniverseWatched=universeWatched[selectedUniverse]||[];
 const universePercent=universeItems.length?Math.round(currentUniverseWatched.length/universeItems.length*100):0;
 const toggleUniverseWatched=(item:MediaItem)=>setUniverseWatched(old=>{const current=old[selectedUniverse]||[];const key=String(item.id);return {...old,[selectedUniverse]:current.includes(key)?current.filter(x=>x!==key):[...current,key]}});
 useEffect(()=>{const selectedUniverseConfig=universeOptions.find(x=>x.id===selectedUniverse);if(!selectedUniverseConfig||selectedUniverse==='marvel'){setUniverseItems([]);return}let alive=true;setUniverseLoading(true);Promise.all(selectedUniverseConfig.titles.map(async ([title,id,type])=>{try{const details=await getDetails(id,type);return {...details,title:details.title||String(title),media_type:type} as MediaItem}catch{return {id:Number(id),title:String(title),media_type:String(type),poster_path:null,vote_average:0,overview:'',release_date:''} as MediaItem}})).then(items=>{if(alive)setUniverseItems(items)}).finally(()=>{if(alive)setUniverseLoading(false)});return()=>{alive=false}},[selectedUniverse]);

 useEffect(()=>{let alive=true;if(!seeds.length){setRecommendations([]);return}setLoading(true);setMessage('');Promise.all(seeds.map(item=>getSimilarTitles(item).catch(()=>[] as MediaItem[]))).then(groups=>{if(!alive)return;const seen=new Set(seeds.map(x=>x.media_type+'-'+x.id));const merged=groups.flat().filter(x=>{const k=x.media_type+'-'+x.id;if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>(b.vote_average||0)-(a.vote_average||0)).slice(0,18);setRecommendations(merged);if(!merged.length)setMessage('No recommendations found yet. Add more titles to your Watchlist.')}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[seeds]);
 const selected=graphNodes.find(x=>x.id===selectedNode)||graphNodes[3];
 const toggleWatched=(entry:TimelineEntry)=>setWatched(old=>old.includes(String(entry.id))?old.filter(x=>x!==String(entry.id)):[...old,String(entry.id)]);
 const poster=(entry:TimelineEntry,size='w342')=>posterMap[String(entry.id)]?imageUrl(posterMap[String(entry.id)],size):'';
 const timelineTitle=(entry:TimelineEntry)=> <><span className="mcu-poster-wrap">{poster(entry)?<TmdbImage src={poster(entry)} alt={entry.title} loading="lazy"/>:<span className="mcu-poster-placeholder"><Film size={23}/></span>}</span><b>{entry.title}</b><small>{entry.year}</small></>;
 return <section className="page-section movie-universe-page mcu-dashboard">
  <header className="universe-hero mcu-hero">
   <div className="mcu-marvel-mark"><span className={'universe-brand-symbol brand-'+selectedUniverse}>{selectedUniverse==='marvel'?'MARVEL':selectedUniverse==='dc'?'DC':selectedUniverse==='star-wars'?'STAR WARS':selectedUniverse==='wizarding-world'?'WIZARDING WORLD':'MIDDLE-EARTH'}</span></div><div className="mcu-hero-copy"><span className="eyebrow"><Sparkles size={13}/> YOUR STORY. YOUR UNIVERSE.</span><h1>{universeOptions.find(x=>x.id===selectedUniverse)?.title}</h1><p>{universeOptions.find(x=>x.id===selectedUniverse)?.description}</p></div>
   <div className="mcu-hero-emblem"><Orbit size={42}/><small>INFINITE STORIES</small></div>
   <div className="universe-switch mcu-universe-picker">{universeOptions.map(option=><button key={option.id} className={selectedUniverse===option.id?'active':''} onClick={()=>{setSelectedUniverse(option.id);setMode('all')}}>{option.label}</button>)}</div>
   {selectedUniverse==='marvel'&&<div className="universe-switch mcu-mode-switch"><button className={mode==='all'?'active':''} onClick={()=>setMode('all')}><Layers3 size={15}/> Universe dashboard</button><button className={mode==='recommendations'?'active':''} onClick={()=>setMode('recommendations')}><Compass size={15}/> For your taste</button></div>}
  </header>
  {selectedUniverse!=='marvel'?<section className="mcu-other-universe">
    <div className="mcu-panel mcu-universe-tracker">
     <div className="mcu-panel-head"><div><span className="eyebrow">YOUR {selectedConfig.label.toUpperCase()} JOURNEY</span><h2>{selectedConfig.label} Watchlist Tracker</h2><p>Mark each title as watched and follow your progress through this universe.</p></div><span className="mcu-panel-icon"><Clapperboard size={22}/></span></div>
     <div className="mcu-tracker-body"><aside className="mcu-progress"><div className="mcu-progress-ring" style={{'--progress':universePercent+'%'} as React.CSSProperties}><b>{universePercent}%</b></div><small>YOUR PROGRESS</small><strong>{currentUniverseWatched.length} / {universeItems.length}</strong><small>titles completed</small><div className="mcu-phase-stats">{[0,1,2].map(stage=>{const group=universeItems.slice(stage*3,stage*3+3);const done=group.filter(x=>currentUniverseWatched.includes(String(x.id))).length;return <span key={stage}>CHAPTER {stage+1}<b>{done}/{group.length}</b></span>})}</div></aside>
      <div className="mcu-tracker-list"><div className="mcu-list-heading"><b>Story chapters</b><span>WATCH ORDER</span></div>{universeItems.map((item,index)=><article className="mcu-checkpoint" key={item.media_type+'-'+item.id}><span className="mcu-checkpoint-no">{String(index+1).padStart(2,'0')}</span><div className="mcu-checkpoint-copy"><b>{labelOf(item)}</b><small>Chapter {Math.floor(index/3)+1} · {item.release_date?.slice(0,4)||item.first_air_date?.slice(0,4)||'Year N/A'}</small></div>{item.poster_path&&<img src={imageUrl(item.poster_path,'w185')} alt="" loading="lazy"/>}<button aria-label={currentUniverseWatched.includes(String(item.id))?'Mark unwatched':'Mark watched'} className={currentUniverseWatched.includes(String(item.id))?'is-watched':''} onClick={()=>toggleUniverseWatched(item)}>{currentUniverseWatched.includes(String(item.id))?<Check size={16}/>:<BookmarkPlus size={16}/>}</button></article>)}</div>
     </div><div className="mcu-panel-foot"><span><Circle size={7} fill="currentColor"/> Progress saved on this device</span><span>{universePercent}% COMPLETE</span></div>
     <div className="mcu-universe-stage-bars">{[0,1,2].map(stage=>{const group=universeItems.slice(stage*3,stage*3+3);const done=group.filter(x=>currentUniverseWatched.includes(String(x.id))).length;const percent=group.length?Math.round(done/group.length*100):0;return <div className="mcu-stage-bar" key={stage}><div><b>CHAPTER {stage+1}</b><small>{done}/{group.length} completed</small></div><span><i style={{width:percent+'%'}}/></span></div>})}</div>
    </div>
    <div className="section-heading mcu-universe-collection-head"><div><span className="eyebrow">UNIVERSE COLLECTION</span><h2>{selectedConfig.label} titles</h2><p>Open a title or mark it watched in your tracker above.</p></div><span className="universe-count">{universeItems.length} titles</span></div>
    {universeLoading?<div className="catalog-loading"><span className="loading-ring"/> Loading universe collection…</div>:<div className="mcu-poster-grid">{universeItems.map((item,index)=><button className={'mcu-title-card '+(currentUniverseWatched.includes(String(item.id))?'is-completed':'')} key={item.media_type+'-'+item.id} onClick={()=>onOpen(item)}><span className="mcu-poster-wrap">{item.poster_path?<TmdbImage src={imageUrl(item.poster_path,'w342')} alt={labelOf(item)} loading="lazy"/>:<span className="mcu-poster-placeholder"><Film size={23}/></span>}{currentUniverseWatched.includes(String(item.id))&&<i className="mcu-watched-ribbon"><Check size={12}/> WATCHED</i>}</span><b>{labelOf(item)}</b><small>{item.release_date?.slice(0,4)||item.first_air_date?.slice(0,4)||'Release year unavailable'}</small><span className="mcu-card-meta"><small>CHAPTER {Math.floor(index/3)+1}</small><ArrowUpRight size={14}/></span></button>)}</div>}
   </section>::mode==='recommendations'?<section className="universe-recommendations mcu-recommendations"><div className="section-heading"><div><span className="eyebrow">BASED ON YOUR WATCHLIST</span><h2>Picked for you</h2><p>Suggestions gathered from TMDB recommendations for your saved titles.</p></div><span className="universe-count">{recommendations.length} titles</span></div>{!seeds.length?<div className="empty-panel"><BookmarkPlus size={27}/><h2>Start with your Watchlist</h2><p>Save a few films or series and MOVEAN will find related titles.</p></div>:loading?<div className="catalog-loading"><span className="loading-ring"/> Finding your next watch…</div>:recommendations.length?<div className="poster-grid">{recommendations.map(item=><button className="result-card universe-result" key={item.media_type+'-'+item.id} onClick={()=>onOpen(item)}><TmdbImage src={imageUrl(item.poster_path)||'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600'} alt={labelOf(item)} loading="lazy"/><span><b>{labelOf(item)}</b><small>{item.media_type==='tv'?'SERIES':'FILM'} · ★ {(item.vote_average||0).toFixed(1)}</small></span><i onClick={event=>{event.stopPropagation();onSave(item)}} aria-label="Save to watchlist"><BookmarkPlus size={16}/></i></button>)}</div>:<div className="empty-panel"><Film size={25}/><h2>No recommendations yet</h2><p>{message||'Try adding more titles to your Watchlist.'}</p></div>}</section>:<>
   <div className="mcu-sticky-nav"><a href="#mcu-tracker">Tracker</a><a href="#mcu-connections">Connections</a><a href="#mcu-sacred">Sacred timeline</a><a href="#mcu-gallery">Movie timeline</a><span>{mcuTimeline.length} titles</span></div>
   <div className="mcu-dashboard-grid">
    <section className="mcu-panel mcu-tracker" id="mcu-tracker"><div className="mcu-panel-head"><div><span className="eyebrow">HOW TO WATCH</span><h2>MCU Doomsday Tracker</h2><p>Track the watch order, explore key story beats and keep your personal progress locally.</p></div><span className="mcu-panel-icon"><Clapperboard size={22}/></span></div><div className="mcu-tracker-body"><aside className="mcu-progress"><div className="mcu-progress-ring" style={{'--progress':String(Math.round(watched.length/mcuTimeline.length*100))+'%'} as React.CSSProperties}><b>{Math.round(watched.length/mcuTimeline.length*100)}%</b></div><small>YOUR PROGRESS</small><strong>{watched.length} / {mcuTimeline.length}</strong><small>titles completed</small><div className="mcu-phase-stats">{phases.map(p=><span key={p}>PHASE {p}<b>{mcuTimeline.filter(x=>x.phase===p&&watched.includes(String(x.id))).length}/{mcuTimeline.filter(x=>x.phase===p).length}</b></span>)}</div></aside><div className="mcu-tracker-list"><div className="mcu-list-heading"><b>Timeline checkpoints</b><span>STORY ORDER</span></div>{mcuTimeline.slice(0,8).map((entry,index)=><article className="mcu-checkpoint" key={entry.id}><span className="mcu-checkpoint-no">{String(index+1).padStart(2,'0')}</span><div className="mcu-checkpoint-copy"><b>{entry.title}</b><small>{entry.year} · Phase {entry.phase}</small></div>{poster(entry,'w185')&&<img src={poster(entry,'w185')} alt="" loading="lazy"/>}<button aria-label={watched.includes(String(entry.id))?'Mark unwatched':'Mark watched'} className={watched.includes(String(entry.id))?'is-watched':''} onClick={()=>toggleWatched(entry)}>{watched.includes(String(entry.id))?<Check size={16}/>:<BookmarkPlus size={16}/>}</button></article>)}</div></div><div className="mcu-panel-foot"><span><Circle size={7} fill="currentColor"/> Progress is saved on this device</span><button onClick={()=>document.getElementById('mcu-gallery')?.scrollIntoView({behavior:'smooth'})}>Explore all titles <ArrowUpRight size={14}/></button></div></section>
    <section className="mcu-panel mcu-connections" id="mcu-connections"><div className="mcu-panel-head"><div><span className="eyebrow">CHARACTERS · TEAMS · WORLDS</span><h2>Avengers assembled</h2><p>Explore a visual map of major MCU connections.</p></div><GitBranch size={22}/></div><div className="mcu-graph-wrap"><svg className="mcu-graph-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{graphEdges.map(([a,b],i)=>{const from=graphNodes.find(n=>n.id===a)!;const to=graphNodes.find(n=>n.id===b)!;return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={'mcu-edge mcu-edge-'+i}/>})}</svg>{graphNodes.map(node=><button key={node.id} className={'mcu-graph-node tone-'+node.tone+(selectedNode===node.id?' selected':'')} style={{left:node.x+'%',top:node.y+'%'}} onClick={()=>setSelectedNode(node.id)}><span className="mcu-node-orbit"><i/></span><b>{node.label}</b><small>{node.sub}</small></button>)}</div><div className="mcu-graph-detail"><span className={'mcu-detail-dot tone-'+selected.tone}/><div><b>{selected.label}</b><small>{selected.sub} · Select another node to explore the map</small></div><span className="mcu-graph-legend">CONNECTION MAP</span></div></section>
    <section className="mcu-panel mcu-sacred" id="mcu-sacred"><div className="mcu-sacred-top"><div><span className="eyebrow">THE SACRED TIMELINE</span><h2>One universe. Many turning points.</h2><p>A visual path through the events that shape the MCU.</p></div><span className="mcu-sacred-stamp">TVA<br/>ARCHIVE</span></div><div className="mcu-sacred-layout"><div className="mcu-sacred-track">{milestones.map(item=>{const entry=mcuTimeline.find(x=>x.id===item.id)!;return <button className="mcu-milestone" key={item.id} onClick={()=>openEntry(entry)}><span className="mcu-milestone-year">{item.year}</span><span className="mcu-milestone-poster">{poster(entry)?<img src={poster(entry)} alt="" loading="lazy"/>:<Film size={20}/>}</span><b>{item.label}</b><small>{item.kind}</small></button>})}</div><aside className="mcu-lore"><span>ARCHIVE NOTE / 001</span><h3>Every choice creates a path.</h3><p>The MCU story moves across eras, teams and realities. Follow the milestones, then open any title to explore its full details.</p><button onClick={()=>openEntry(mcuTimeline[22])}>Open Endgame <ArrowUpRight size={14}/></button></aside></div></section>
    <section className="mcu-panel mcu-gallery" id="mcu-gallery"><div className="mcu-panel-head"><div><span className="eyebrow">THE COMPLETE COLLECTION</span><h2>MCU Timeline</h2><p>Browse the story order, phase by phase.</p></div><span className="mcu-gallery-count">{timeline.length} TITLES</span></div><div className="mcu-gallery-controls"><div className="mcu-phase-tabs"><button className={phase==='all'?'active':''} onClick={()=>setPhase('all')}>All</button>{phases.map(p=><button key={p} className={phase===String(p)?'active':''} onClick={()=>setPhase(String(p))}>Phase {p}</button>)}</div><label><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a movie or series"/></label>{query&&<button className="mcu-clear-search" onClick={()=>setQuery('')}><X size={14}/></button>}</div><div className="mcu-poster-grid">{timeline.map(entry=><button className="mcu-title-card" key={entry.id} onClick={()=>openEntry(entry)}>{timelineTitle(entry)}<span className="mcu-card-meta"><small>PHASE {entry.phase} · {entry.type==='tv'?'SERIES':'FILM'}</small>{watched.includes(String(entry.id))&&<Check size={14}/>}</span></button>)}</div></section>
   </div><div className="mcu-disclaimer">Story placement is an editorial guide. Some MCU projects overlap, and exact chronology can vary between sources.</div>
  </>}
 </section>;
}
