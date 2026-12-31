import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock3, Trash2, Search, Film, CalendarClock, History, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { MediaItem } from './types';
import { supabase } from './supabase';
import { imageUrl } from './api';

type ViewedRow = { id:string; media_id:number; media_type:'movie'|'tv'; title:string; poster_path:string|null; vote_average:number|null; release_date:string|null; overview:string|null; viewed_at:string };
type Retention = '7'|'30'|'90'|'never';
const titleOf=(item:MediaItem)=>item.title||item.name||'Untitled';
const poster=(path:string|null)=>imageUrl(path,'w342')||'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500';

export default function ViewedPage({user,onOpen}:{user:User;onOpen:(item:MediaItem)=>void}) {
  const [items,setItems]=useState<ViewedRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [query,setQuery]=useState('');
  const [type,setType]=useState<'all'|'movie'|'tv'>('all');
  const [retention,setRetention]=useState<Retention>(()=>{try{return (localStorage.getItem('movean-view-retention-'+user.id) as Retention)||'30';}catch{return '30';}});
  const [autoCleanup,setAutoCleanup]=useState(()=>{try{return localStorage.getItem('movean-view-auto-'+user.id)!=='false';}catch{return true;}});
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    if(!supabase){setLoading(false);return;}
    setLoading(true);
    const {data,error}=await supabase.from('user_view_history').select('id,media_id,media_type,title,poster_path,vote_average,release_date,overview,viewed_at').eq('user_id',user.id).order('viewed_at',{ascending:false}).limit(500);
    if(!error)setItems((data||[]) as ViewedRow[]);
    setLoading(false);
  },[user.id]);
  useEffect(()=>{void load();},[load]);
  const cleanup=useCallback(async(days:number|null)=>{
    if(!supabase)return;
    setBusy(true);
    try{
      let request=supabase.from('user_view_history').delete().eq('user_id',user.id);
      if(days!==null)request=request.lt('viewed_at',new Date(Date.now()-days*86400000).toISOString());
      const {error}=await request;
      if(error)throw error;
      await load();
    }catch(e){window.alert('پاکسازی انجام نشد: '+(e instanceof Error?e.message:'خطای نامشخص'));}
    finally{setBusy(false);}
  },[load,user.id]);
  useEffect(()=>{
    if(!autoCleanup||retention==='never'||!supabase)return;
    const days=Number(retention);
    void (async()=>{
      const cutoff=new Date(Date.now()-days*86400000).toISOString();
      await supabase.from('user_view_history').delete().eq('user_id',user.id).lt('viewed_at',cutoff);
      await load();
    })();
  },[autoCleanup,retention,user.id,load]);
  const changeRetention=(value:Retention)=>{setRetention(value);try{localStorage.setItem('movean-view-retention-'+user.id,value);}catch{}};
  const changeAuto=(value:boolean)=>{setAutoCleanup(value);try{localStorage.setItem('movean-view-auto-'+user.id,String(value));}catch{}};
  const removeOne=async(id:string)=>{if(!supabase)return;const {error}=await supabase.from('user_view_history').delete().eq('id',id).eq('user_id',user.id);if(error){window.alert(error.message);return;}setItems(old=>old.filter(x=>x.id!==id));};
  const filtered=useMemo(()=>items.filter(x=>(type==='all'||x.media_type===type)&&x.title.toLowerCase().includes(query.toLowerCase())),[items,type,query]);
  const groups=useMemo(()=>filtered.reduce<Record<string,ViewedRow[]>>((acc,item)=>{const key=new Date(item.viewed_at).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});(acc[key]??=[]).push(item);return acc;},{}),[filtered]);
  return <section className="page-section viewed-page">
    <div className="section-heading"><div><span className="eyebrow">YOUR CINEMA ACTIVITY</span><h1>Viewed</h1><p>Films and series whose detail pages you have opened. Reopening a title moves it to the top.</p></div><span className="viewed-total"><History size={16}/> {items.length} titles</span></div>
    <section className="viewed-settings"><div className="viewed-settings-title"><CalendarClock size={20}/><div><b>History cleanup</b><span>Choose how long viewing history stays in your account.</span></div></div><label>Keep history for<select value={retention} onChange={e=>changeRetention(e.target.value as Retention)}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="never">Forever</option></select></label><label className="viewed-auto-toggle"><input type="checkbox" checked={autoCleanup} onChange={e=>changeAuto(e.target.checked)}/> Automatic cleanup</label><button disabled={busy||!items.length} onClick={()=>void cleanup(retention==='never'?null:Number(retention))}>{busy?'Cleaning…':retention==='never'?'Clear all history':'Clean up now'}</button></section>
    <div className="viewed-toolbar"><label><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search viewed titles…"/></label><div><button className={type==='all'?'active':''} onClick={()=>setType('all')}>All</button><button className={type==='movie'?'active':''} onClick={()=>setType('movie')}>Movies</button><button className={type==='tv'?'active':''} onClick={()=>setType('tv')}>Series</button></div></div>
    {loading?<div className="empty-panel">Loading viewing history…</div>:!filtered.length?<div className="empty-panel"><Clock3 size={28}/><h2>{items.length?'No matching titles':'Nothing viewed yet'}</h2><p>Open a film or series page and it will appear here automatically.</p></div>:Object.entries(groups).map(([date,rows])=><section className="viewed-day" key={date}><h2>{date}</h2><div className="viewed-grid">{rows.map(item=><article className="viewed-card" key={item.id}><button className="viewed-card-open" onClick={()=>onOpen({id:item.media_id,media_type:item.media_type,title:item.title,poster_path:item.poster_path,vote_average:item.vote_average||0,release_date:item.release_date||undefined,overview:item.overview||''})}><img src={poster(item.poster_path)} alt=""/><span><b>{item.title}</b><small>{item.media_type==='tv'?'SERIES':'FILM'} · {item.release_date?.slice(0,4)||'—'}</small><small>Viewed {new Date(item.viewed_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></span></button><button className="viewed-remove" aria-label={'Remove '+item.title} title="Remove from history" onClick={()=>void removeOne(item.id)}><Trash2 size={16}/></button></article>)}</div></section>)}
    <p className="viewed-footnote">Automatic cleanup runs when MOVEAN is opened or this page is visited. It does not run as a background server job while the app is closed.</p>
  </section>;
}
