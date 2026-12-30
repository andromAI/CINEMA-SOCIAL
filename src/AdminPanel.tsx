import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Activity, Film, LayoutDashboard, MessageSquare, Settings, Shield, Users, Plus, Trash2, Save, RefreshCw, ExternalLink } from 'lucide-react';
import { supabase } from './supabase';

type Tab = 'overview'|'titles'|'users'|'moderation'|'homepage'|'settings'|'logs';
type LinkRow = {id:string;media_id:number;media_type:'movie'|'tv';title:string;url:string;poster_url:string|null;is_featured:boolean;created_at:string};
type ProfileRow = {id:string;email:string|null;display_name:string;is_suspended:boolean};
type CommentRow = {id:string;author_name:string;body:string;media_id:number;media_type:string;created_at:string};
const tabs: {id:Tab;label:string;icon:typeof LayoutDashboard}[] = [
 {id:'overview',label:'Overview',icon:LayoutDashboard},{id:'titles',label:'Film & series',icon:Film},{id:'users',label:'Users',icon:Users},
 {id:'moderation',label:'Moderation',icon:MessageSquare},{id:'homepage',label:'Homepage',icon:Activity},{id:'settings',label:'Site settings',icon:Settings},{id:'logs',label:'Activity log',icon:Shield}
];
export default function AdminPanel({user}:{user:User}) {
 const [tab,setTab]=useState<Tab>('overview'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [links,setLinks]=useState<LinkRow[]>([]),[profiles,setProfiles]=useState<ProfileRow[]>([]),[comments,setComments]=useState<CommentRow[]>([]),[logs,setLogs]=useState<any[]>([]);
 const [title,setTitle]=useState(''),[mediaId,setMediaId]=useState(''),[mediaType,setMediaType]=useState<'movie'|'tv'>('movie'),[url,setUrl]=useState(''),[poster,setPoster]=useState(''),[featured,setFeatured]=useState(true);
 const [announcement,setAnnouncement]=useState(''),[siteName,setSiteName]=useState('MOVEAN'),[userSearch,setUserSearch]=useState('');
 const notify=(s:string)=>{setMessage(s);window.setTimeout(()=>setMessage(''),4000)};
 const load=async()=>{
  if(!supabase)return;setBusy(true);
  const [l,p,c,a,settings]=await Promise.all([
   supabase.from('admin_media_links').select('*').order('created_at',{ascending:false}),
   supabase.from('profiles').select('id,email,display_name,is_suspended').order('created_at',{ascending:false}).limit(200),
   supabase.from('movie_comments').select('id,author_name,body,media_id,media_type,created_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('admin_audit_logs').select('*').order('created_at',{ascending:false}).limit(100),
   supabase.from('site_settings').select('key,value')
  ]);
  if(l.data)setLinks(l.data as LinkRow[]);if(p.data)setProfiles(p.data as ProfileRow[]);if(c.data)setComments(c.data as CommentRow[]);if(a.data)setLogs(a.data);
  if(settings.data){const s=Object.fromEntries(settings.data.map(x=>[x.key,x.value]));setSiteName(String(s.site_name||'MOVEAN'));setAnnouncement(String(s.announcement||''));}
  setBusy(false);
 };
 useEffect(()=>{void load();},[]);
 const audit=async(action:string,entity:string,details:unknown={})=>{await supabase?.from('admin_audit_logs').insert({admin_id:user.id,admin_email:user.email,action,entity,details});};
 const saveTitle=async()=>{
  if(!supabase||!title.trim()||!/^https?:\\/\\//i.test(url.trim()))return notify('Title and a valid http(s) URL are required.');
  const id=Number(mediaId);if(!Number.isInteger(id)||id<=0)return notify('Enter a valid TMDB media ID.');
  const {error}=await supabase.from('admin_media_links').upsert({media_id:id,media_type:mediaType,title:title.trim(),url:url.trim(),poster_url:poster.trim()||null,is_featured:featured,created_by:user.id},{onConflict:'media_type,media_id'});
  if(error)return notify(error.message);await audit('upsert_media_link',title,{media_id:id,url});setTitle('');setMediaId('');setUrl('');setPoster('');await load();notify('Title link saved.');
 };
 const removeTitle=async(row:LinkRow)=>{if(!supabase)return;if(!confirm('Remove this homepage link?'))return;const {error}=await supabase?.from('admin_media_links').delete().eq('id',row.id);if(error)return notify(error.message);await audit('delete_media_link',row.title,{id:row.id});await load();};
 const suspend=async(p:ProfileRow)=>{if(!supabase)return;const next=!p.is_suspended;const {error}=await supabase?.from('profiles').update({is_suspended:next}).eq('id',p.id);if(error)return notify(error.message);await audit(next?'suspend_user':'restore_user',p.email||p.id);await load();};
 const removeComment=async(c:CommentRow)=>{if(!supabase)return;if(!confirm('Delete this comment?'))return;const {error}=await supabase?.from('movie_comments').delete().eq('id',c.id);if(error)return notify(error.message);await audit('delete_comment',c.id,{author:c.author_name});await load();};
 const saveSettings=async()=>{if(!supabase)return;const rows=[{key:'site_name',value:siteName},{key:'announcement',value:announcement}];const {error}=await supabase.from('site_settings').upsert(rows,{onConflict:'key'});if(error)return notify(error.message);await audit('update_site_settings','site_settings',{siteName});notify('Settings saved.');};
 const stats=[['Registered users',profiles.length,Users],['Homepage titles',links.length,Film],['Comments loaded',comments.length,MessageSquare],['Audit events',logs.length,Activity]] as const;
 return <section className="admin-shell">
  <header className="admin-hero"><div><span className="admin-kicker">MOVEAN CONTROL CENTER</span><h1>Super Admin</h1><p>Full-site operations · signed in as {user.email}</p></div><button onClick={()=>void load()} disabled={busy}><RefreshCw size={15}/> Refresh</button></header>
  <nav className="admin-tabs">{tabs.map(t=><button key={t.id} className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}><t.icon size={16}/>{t.label}</button>)}</nav>
  {message&&<div className="admin-message">{message}</div>}
  {tab==='overview'&&<><div className="admin-stat-grid">{stats.map(([label,value,Icon])=><article key={label}><Icon size={18}/><small>{label}</small><b>{value}</b></article>)}</div><div className="admin-panel-card"><h2>System overview</h2><p>Manage catalog links, members, community content, homepage messaging and site configuration from one place.</p><div className="admin-quick-actions">{tabs.slice(1).map(t=><button key={t.id} onClick={()=>setTab(t.id)}><t.icon size={16}/>{t.label} <span>→</span></button>)}</div></div></>}
  {tab==='titles'&&<div className="admin-panel-card"><h2>Homepage title links</h2><p>Attach an external URL to a TMDB movie or series. Featured entries can be displayed on the homepage.</p><div className="admin-form-grid"><label>Title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Interstellar"/></label><label>TMDB ID<input value={mediaId} onChange={e=>setMediaId(e.target.value)} inputMode="numeric" placeholder="157336"/></label><label>Type<select value={mediaType} onChange={e=>setMediaType(e.target.value as 'movie'|'tv')}><option value="movie">Movie</option><option value="tv">TV series</option></select></label><label>External URL<input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://..."/></label><label className="wide">Poster URL (optional)<input value={poster} onChange={e=>setPoster(e.target.value)} placeholder="https://..."/></label><label className="admin-check"><input type="checkbox" checked={featured} onChange={e=>setFeatured(e.target.checked)}/> Feature on homepage</label></div><button className="admin-primary" onClick={()=>void saveTitle()}><Plus size={16}/> Save title link</button><div className="admin-table-wrap"><table><thead><tr><th>Title</th><th>Type / ID</th><th>URL</th><th>Featured</th><th/></tr></thead><tbody>{links.map(row=><tr key={row.id}><td>{row.title}</td><td>{row.media_type} · {row.media_id}</td><td><a href={row.url} target="_blank" rel="noreferrer">Open <ExternalLink size={12}/></a></td><td>{row.is_featured?'Yes':'No'}</td><td><button className="admin-danger" onClick={()=>void removeTitle(row)}><Trash2 size={14}/></button></td></tr>)}</tbody></table>{!links.length&&<p className="admin-empty">No title links yet.</p>}</div></div>}
  {tab==='users'&&<div className="admin-panel-card"><h2>Member management</h2><input className="admin-search" value={userSearch} onChange={e=>setUserSearch(e.target.value)} placeholder="Search by email or display name"/><div className="admin-table-wrap"><table><thead><tr><th>Member</th><th>Status</th><th>Account ID</th><th>Action</th></tr></thead><tbody>{profiles.filter(p=>(p.email||'').toLowerCase().includes(userSearch.toLowerCase())||p.display_name.toLowerCase().includes(userSearch.toLowerCase())).map(p=><tr key={p.id}><td><b>{p.display_name}</b><small>{p.email}</small></td><td>{p.is_suspended?'Suspended':'Active'}</td><td><code>{p.id.slice(0,8)}…</code></td><td><button className={p.is_suspended?'admin-primary':'admin-danger'} onClick={()=>void suspend(p)}>{p.is_suspended?'Restore':'Suspend'}</button></td></tr>)}</tbody></table></div></div>}
  {tab==='moderation'&&<div className="admin-panel-card"><h2>Community moderation</h2><p>Review and remove inappropriate or reported comments.</p><div className="admin-moderation-list">{comments.map(c=><article key={c.id}><div><b>{c.author_name}</b><small>{c.media_type} #{c.media_id} · {new Date(c.created_at).toLocaleString()}</small><p>{c.body}</p></div><button className="admin-danger" onClick={()=>void removeComment(c)}><Trash2 size={14}/> Delete</button></article>)}{!comments.length&&<p className="admin-empty">No comments found.</p>}</div></div>}
  {tab==='homepage'&&<div className="admin-panel-card"><h2>Homepage control</h2><p>Manage featured title entries in the Film &amp; series tab and publish a site-wide announcement.</p><label>Announcement<textarea value={announcement} onChange={e=>setAnnouncement(e.target.value)} placeholder="Write an announcement for MOVEAN members…"/></label><button className="admin-primary" onClick={()=>void saveSettings()}><Save size={15}/> Publish announcement</button><p className="admin-hint">Featured titles: {links.filter(x=>x.is_featured).length}</p></div>}
  {tab==='settings'&&<div className="admin-panel-card"><h2>General settings</h2><label>Site display name<input value={siteName} onChange={e=>setSiteName(e.target.value)}/></label><label>Announcement<textarea value={announcement} onChange={e=>setAnnouncement(e.target.value)}/></label><button className="admin-primary" onClick={()=>void saveSettings()}><Save size={15}/> Save settings</button></div>}
  {tab==='logs'&&<div className="admin-panel-card"><h2>Admin activity log</h2><div className="admin-table-wrap"><table><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Entity</th></tr></thead><tbody>{logs.map(row=><tr key={row.id}><td>{new Date(row.created_at).toLocaleString()}</td><td>{row.admin_email}</td><td>{row.action}</td><td>{row.entity}</td></tr>)}</tbody></table></div></div>}
 </section>;
}

export function FeaturedHomepageLinks() {
 const [items,setItems]=useState<LinkRow[]>([]);
 const [announcement,setAnnouncement]=useState('');
 useEffect(()=>{if(!supabase)return;let live=true;Promise.all([
  supabase.from('admin_media_links').select('*').eq('is_featured',true).order('created_at',{ascending:false}).limit(12),
  supabase.from('site_settings').select('value').eq('key','announcement').maybeSingle()
 ]).then(([links,setting])=>{if(!live)return;if(links.data)setItems(links.data as LinkRow[]);if(setting.data?.value)setAnnouncement(setting.data.value);});return()=>{live=false;};},[]);
 if(!items.length&&!announcement)return null;
 return <section className="admin-home-featured"><div className="section-heading"><div><span className="eyebrow">CURATED BY MOVEAN</span><h2>Featured on MOVEAN</h2></div></div>{announcement&&<p className="admin-home-announcement">{announcement}</p>}<div className="admin-home-links">{items.map(item=><a key={item.id} href={item.url} target="_blank" rel="noreferrer"><span>{item.media_type==='tv'?'SERIES':'FILM'}</span><b>{item.title}</b><small>Open link ↗</small></a>)}</div></section>;
}
