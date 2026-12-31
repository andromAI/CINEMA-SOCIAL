import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Bookmark, ChevronLeft, ChevronRight, Heart, ImagePlus, MessageCircle, Plus, Search, Send, Settings2, Trash2, Users, X } from 'lucide-react';
import { supabase } from './supabase';

type SocialProfile = { id:string; username:string; display_name:string; bio:string; avatar_url:string|null; cover_url:string|null; location:string; website:string; favorite_genres:string[] };
type SocialPost = { id:string; user_id:string; body:string; media_url:string|null; media_path:string|null; media_kind:'image'|'video'|null; created_at:string; profile?:SocialProfile; likes:number; comments:number; liked:boolean; saved:boolean; demo?:boolean };
type SocialStory = { id:string; user_id:string; media_url:string; media_path:string; media_kind:'image'|'video'; caption:string; created_at:string; expires_at:string; profile?:SocialProfile; demo?:boolean };
type SocialList = { id:string; user_id:string; title:string; description:string; items:Array<{id:number;media_type:string;title:string;poster_path:string|null;release_date?:string|null}>; created_at:string; profile?:SocialProfile };

const demoProfiles:SocialProfile[] = [
  {id:'demo-1',username:'framebyframe',display_name:'Frame by Frame',bio:'Scene breakdowns, hidden details and the craft of cinema.',avatar_url:null,cover_url:null,location:'MOVEAN Studio',website:'',favorite_genres:['Drama','Thriller']},
  {id:'demo-2',username:'marvelarchive',display_name:'Marvel Archive',bio:'Exploring heroes, timelines and cinematic universes.',avatar_url:null,cover_url:null,location:'Multiverse',website:'',favorite_genres:['Action','Sci-Fi']},
  {id:'demo-3',username:'indiefilmclub',display_name:'Indie Film Club',bio:'Independent films and stories worth discovering.',avatar_url:null,cover_url:null,location:'Everywhere',website:'',favorite_genres:['Indie','Drama']},
  {id:'demo-4',username:'cinemascopes',display_name:'Cinemascopes',bio:'Beautiful shots, memorable scores and film language.',avatar_url:null,cover_url:null,location:'MOVEAN Studio',website:'',favorite_genres:['Sci-Fi','Adventure']},
  {id:'demo-5',username:'thefinalcut',display_name:'The Final Cut',bio:'Reviews without spoilers. Just honest cinema talk.',avatar_url:null,cover_url:null,location:'',website:'',favorite_genres:['Mystery','Drama']},
  {id:'demo-6',username:'screenmemo',display_name:'Screen Memo',bio:'A little place for big-screen memories.',avatar_url:null,cover_url:null,location:'',website:'',favorite_genres:['Animation','Fantasy']}
];
const demoPosts:SocialPost[] = [
  {id:'demo-post-1',user_id:'demo-1',body:'A great movie does more than tell a story. It makes every frame feel intentional. What film made you notice cinematography for the first time?',media_url:null,media_path:null,media_kind:null,created_at:new Date(Date.now()-18*60000).toISOString(),profile:demoProfiles[0],likes:128,comments:24,liked:false,saved:false,demo:true},
  {id:'demo-post-2',user_id:'demo-2',body:'The best part of a cinematic universe is seeing tiny details connect across completely different stories. Which connection surprised you most? (Spoiler-free discussion, please.)',media_url:null,media_path:null,media_kind:null,created_at:new Date(Date.now()-53*60000).toISOString(),profile:demoProfiles[1],likes:96,comments:17,liked:false,saved:false,demo:true},
  {id:'demo-post-3',user_id:'demo-3',body:'Weekend watchlist idea: pick a film from a country whose cinema you have never explored. Sometimes the best discovery is the one you did not plan.',media_url:null,media_path:null,media_kind:null,created_at:new Date(Date.now()-2*3600000).toISOString(),profile:demoProfiles[2],likes:74,comments:12,liked:false,saved:false,demo:true},
  {id:'demo-post-4',user_id:'demo-4',body:'A question for film lovers: do you remember a movie more for its soundtrack, its visuals, or the characters? I am firmly on team soundtrack.',media_url:null,media_path:null,media_kind:null,created_at:new Date(Date.now()-4*3600000).toISOString(),profile:demoProfiles[3],likes:61,comments:9,liked:false,saved:false,demo:true},
  {id:'demo-post-5',user_id:'demo-5',body:'No-spoiler review club: share one sentence about a film you would recommend to almost anyone. Keep the title hidden if it is a recent release!',media_url:null,media_path:null,media_kind:null,created_at:new Date(Date.now()-7*3600000).toISOString(),profile:demoProfiles[4],likes:43,comments:8,liked:false,saved:false,demo:true}
];
const demoStories:SocialStory[] = demoProfiles.slice(0,5).map((p,i)=>({id:'demo-story-'+(i+1),user_id:p.id,media_url:'',media_path:'',media_kind:'image',caption:['Tonight’s question: what film deserves a second watch?','Marvel fans: which world should we explore next?','A new week, a new director to discover.','One unforgettable frame can tell a whole story.','Drop your spoiler-free recommendation.'][i],created_at:new Date(Date.now()-(i+1)*25*60000).toISOString(),expires_at:new Date(Date.now()+((24-i)*3600000)).toISOString(),profile:p,demo:true}));
const displayInitial = (name:string) => (name.trim()[0] || 'M').toUpperCase();
const timeAgo = (value:string) => { const diff=Math.max(0,Date.now()-new Date(value).getTime()); const mins=Math.floor(diff/60000); return mins<1?'just now':mins<60?mins+'m ago':mins<1440?Math.floor(mins/60)+'h ago':Math.floor(mins/1440)+'d ago'; };
const safeFileName = (name:string) => name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-').slice(-90) || 'upload';
const readDemoState = <T,>(key:string,fallback:T):T => { try { const raw=localStorage.getItem('movean-demo-'+key); return raw?JSON.parse(raw) as T:fallback; } catch { return fallback; } };

export default function SocialNetworkPage({ user, onNotice }: { user:User; onNotice:(message:string)=>void }) {
  const [tab,setTab]=useState<'For You'|'Friends'|'Following'|'Trending'|'Saved'>('For You');
  const [demoLikes,setDemoLikes]=useState<string[]>(()=>readDemoState('likes',[]));
  const [demoSaves,setDemoSaves]=useState<string[]>(()=>readDemoState('saves',[]));
  const [demoComments,setDemoComments]=useState<Record<string,{id:string;body:string;created_at:string}[]>>(()=>readDemoState('comments',{}));
  const [posts,setPosts]=useState<SocialPost[]>([]);
  const [stories,setStories]=useState<SocialStory[]>([]);
  const [sharedLists,setSharedLists]=useState<SocialList[]>([]);
  const [listTitle,setListTitle]=useState('My watchlist picks');
  const [listDescription,setListDescription]=useState('Films and series I want to recommend.');
  const [sharingList,setSharingList]=useState(false);
  const [people,setPeople]=useState<SocialProfile[]>([]);
  const [following,setFollowing]=useState<string[]>([]);
  const [profile,setProfile]=useState<SocialProfile|null>(null);
  const [followers,setFollowers]=useState(0);
  const [avatarFile,setAvatarFile]=useState<File|null>(null);
  const [coverFile,setCoverFile]=useState<File|null>(null);
  const [search,setSearch]=useState('');
  const [draft,setDraft]=useState('');
  const [postFile,setPostFile]=useState<File|null>(null);
  const [storyFile,setStoryFile]=useState<File|null>(null);
  const [busy,setBusy]=useState('');
  const [commentDraft,setCommentDraft]=useState<Record<string,string>>({});
  const [openComments,setOpenComments]=useState<string|null>(null);
  const [comments,setComments]=useState<Record<string,any[]>>({});
  const [storyIndex,setStoryIndex]=useState<number|null>(null);
  const [editing,setEditing]=useState(false);
  const [editName,setEditName]=useState('');
  const [editUsername,setEditUsername]=useState('');
  const [editBio,setEditBio]=useState('');
  const [editLocation,setEditLocation]=useState('');
  const [editWebsite,setEditWebsite]=useState('');
  const [editGenres,setEditGenres]=useState('');
  const postInput=useRef<HTMLInputElement>(null);
  const storyInput=useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if(!supabase) { onNotice('Supabase is not configured.'); return; }
    const [profileRes, postsRes, storiesRes, followsRes, peopleRes, followersRes, listsRes] = await Promise.all([
      supabase.from('social_profiles').select('id,username,display_name,bio,avatar_url,cover_url,location,website,favorite_genres').eq('id',user.id).maybeSingle(),
      supabase.from('social_posts').select('id,user_id,body,media_url,media_path,media_kind,created_at').order('created_at',{ascending:false}).limit(80),
      supabase.from('social_stories').select('id,user_id,media_url,media_path,media_kind,caption,created_at,expires_at').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(80),
      supabase.from('social_follows').select('following_id').eq('follower_id',user.id),
      supabase.from('social_profiles').select('id,username,display_name,bio,avatar_url,cover_url,location,website,favorite_genres').neq('id',user.id).order('created_at',{ascending:false}).limit(60),
      supabase.from('social_follows').select('follower_id',{count:'exact',head:true}).eq('following_id',user.id),
      supabase.from('social_lists').select('id,user_id,title,description,items,created_at').order('created_at',{ascending:false}).limit(40)
    ]);
    const firstError=[profileRes,postsRes,storiesRes,followsRes,peopleRes,followersRes,listsRes].find(x=>x.error)?.error;
    if(firstError){ onNotice('Social database needs the latest SQL migration: '+firstError.message); return; }
    const me=(profileRes.data||null) as SocialProfile|null;
    setProfile(me);
    if(me){setEditName(me.display_name);setEditUsername(me.username);setEditBio(me.bio||'');setEditLocation(me.location||'');setEditWebsite(me.website||'');setEditGenres((me.favorite_genres||[]).join(', '));}
    const followIds=(followsRes.data||[]).map((x:any)=>x.following_id);
    setFollowing(followIds);
    setFollowers(followersRes.count||0);
    const rawPosts=(postsRes.data||[]) as any[];
    const rawStories=(storiesRes.data||[]) as any[];
    const rawLists=(listsRes.data||[]) as any[];
    const ids=[...new Set([...rawPosts.map(x=>x.user_id),...rawStories.map(x=>x.user_id),...rawLists.map(x=>x.user_id),...(peopleRes.data||[]).map((x:any)=>x.id)])];
    const [profilesRes,likesRes,commentsRes,savesRes]=await Promise.all([
      ids.length?supabase.from('social_profiles').select('id,username,display_name,bio,avatar_url,cover_url,location,website,favorite_genres').in('id',ids):Promise.resolve({data:[],error:null} as any),
      rawPosts.length?supabase.from('social_post_likes').select('post_id,user_id').in('post_id',rawPosts.map(x=>x.id)):Promise.resolve({data:[],error:null} as any),
      rawPosts.length?supabase.from('social_post_comments').select('post_id').in('post_id',rawPosts.map(x=>x.id)):Promise.resolve({data:[],error:null} as any),
      rawPosts.length?supabase.from('social_post_saves').select('post_id').eq('user_id',user.id).in('post_id',rawPosts.map(x=>x.id)):Promise.resolve({data:[],error:null} as any)
    ]);
    const profileMap=new Map<string,SocialProfile>((profilesRes.data||[]).map((x:any)=>[x.id,x as SocialProfile] as [string,SocialProfile]));
    const likeRows=likesRes.data||[], commentRows=commentsRes.data||[], savedIds=new Set((savesRes.data||[]).map((x:any)=>x.post_id));
    setPosts(rawPosts.map(row=>({ ...row, profile:profileMap.get(row.user_id), likes:likeRows.filter((x:any)=>x.post_id===row.id).length, comments:commentRows.filter((x:any)=>x.post_id===row.id).length, liked:likeRows.some((x:any)=>x.post_id===row.id&&x.user_id===user.id), saved:savedIds.has(row.id) })));
    setStories(rawStories.map(row=>({...row,profile:profileMap.get(row.user_id)})));
    setSharedLists(rawLists.map(row=>({...row,profile:profileMap.get(row.user_id)})));
    setPeople((peopleRes.data||[]) as SocialProfile[]);
  },[user.id,onNotice]);

  useEffect(()=>{localStorage.setItem('movean-demo-likes',JSON.stringify(demoLikes));},[demoLikes]);
  useEffect(()=>{localStorage.setItem('movean-demo-saves',JSON.stringify(demoSaves));},[demoSaves]);
  useEffect(()=>{localStorage.setItem('movean-demo-comments',JSON.stringify(demoComments));},[demoComments]);

  useEffect(()=>{void load(); if(!supabase)return; const channel=supabase.channel('movean-social-live').on('postgres_changes',{event:'*',schema:'public',table:'social_posts'},()=>void load()).on('postgres_changes',{event:'*',schema:'public',table:'social_stories'},()=>void load()).on('postgres_changes',{event:'*',schema:'public',table:'social_post_likes'},()=>void load()).on('postgres_changes',{event:'*',schema:'public',table:'social_post_comments'},()=>void load()).on('postgres_changes',{event:'*',schema:'public',table:'social_follows'},()=>void load()).on('postgres_changes',{event:'*',schema:'public',table:'social_lists'},()=>void load()).subscribe(); return()=>{void supabase?.removeChannel(channel);};},[load]);

  const upload = async(file:File,kind:'posts'|'stories') => {
    if(!supabase)throw new Error('Supabase is not configured.');
    if(!['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'].includes(file.type))throw new Error('Use JPG, PNG, WEBP, GIF, MP4, WEBM or MOV.');
    if(file.size>50*1024*1024)throw new Error('File is larger than 50 MB.');
    const path=user.id+'/'+kind+'/'+crypto.randomUUID()+'-'+safeFileName(file.name);
    const {error}=await supabase.storage.from('community-media').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
    if(error)throw error;
    const {data}=supabase.storage.from('community-media').getPublicUrl(path);
    return {path,url:data.publicUrl,mediaKind:file.type.startsWith('video/')?'video' as const:'image' as const};
  };
  const publishPost=async()=>{
    if(!supabase||(!draft.trim()&&!postFile))return;
    setBusy('post');
    try{let media:any={};if(postFile)media=await upload(postFile,'posts');const {error}=await supabase.from('social_posts').insert({user_id:user.id,body:draft.trim(),media_url:media.url||null,media_path:media.path||null,media_kind:media.mediaKind||null});if(error)throw error;setDraft('');setPostFile(null);if(postInput.current)postInput.current.value='';await load();onNotice('Your post has been published.');}
    catch(e){onNotice('Post upload failed: '+(e instanceof Error?e.message:'Unknown error'));}
    finally{setBusy('');}
  };
  const publishWatchlist=async()=>{
    if(!supabase)return;
    setSharingList(true);
    try{
      const {data,error}=await supabase.from('user_watchlist').select('media_id,media_type,title,poster_path,release_date').eq('user_id',user.id).order('created_at',{ascending:false}).limit(40);
      if(error)throw error;
      if(!data?.length){onNotice('Your watchlist is empty. Add a film or series before sharing it.');return;}
      const {error:insertError}=await supabase.from('social_lists').insert({user_id:user.id,title:listTitle.trim()||'My watchlist picks',description:listDescription.trim(),items:data.map(row=>({id:row.media_id,media_type:row.media_type,title:row.title,poster_path:row.poster_path,release_date:row.release_date}))});
      if(insertError)throw insertError;
      await load();onNotice('Your watchlist has been shared with the MOVEAN community.');
    }catch(e){onNotice('Could not share list: '+(e instanceof Error?e.message:'Unknown error'));}
    finally{setSharingList(false);}
  };
  const publishStory=async()=>{
    if(!supabase||!storyFile)return;
    setBusy('story');
    try{const media=await upload(storyFile,'stories');const {error}=await supabase.from('social_stories').insert({user_id:user.id,media_url:media.url,media_path:media.path,media_kind:media.mediaKind,caption:'',expires_at:new Date(Date.now()+24*60*60*1000).toISOString()});if(error)throw error;setStoryFile(null);if(storyInput.current)storyInput.current.value='';await load();onNotice('Story published. It will expire after 24 hours.');}
    catch(e){onNotice('Story upload failed: '+(e instanceof Error?e.message:'Unknown error'));}
    finally{setBusy('');}
  };
  const reportPost=async(post:SocialPost)=>{if(!supabase)return;const reason=window.prompt('Why are you reporting this post?');if(!reason?.trim())return;const {error}=await supabase.from('content_reports').insert({reporter_id:user.id,target_type:'other',target_id:post.id,reason:'Social post report',details:reason.trim()});onNotice(error?'Report could not be submitted: '+error.message:'Thanks. Your report was submitted for review.');};
  const toggleFollow=async(target:string)=>{
    if(!supabase||target===user.id)return;setBusy('follow:'+target);const isFollowing=following.includes(target);
    const result=isFollowing?await supabase.from('social_follows').delete().eq('follower_id',user.id).eq('following_id',target):await supabase.from('social_follows').insert({follower_id:user.id,following_id:target});
    setBusy('');if(result.error){onNotice(result.error.message);return;}setFollowing(old=>isFollowing?old.filter(x=>x!==target):[...old,target]);
  };
  const toggleLike=async(post:SocialPost)=>{
    if(post.demo){setDemoLikes(old=>old.includes(post.id)?old.filter(x=>x!==post.id):[...old,post.id]);return;}
    if(!supabase)return;const next=!post.liked;setPosts(old=>old.map(x=>x.id===post.id?{...x,liked:next,likes:x.likes+(next?1:-1)}:x));
    const result=next?await supabase.from('social_post_likes').insert({post_id:post.id,user_id:user.id}):await supabase.from('social_post_likes').delete().eq('post_id',post.id).eq('user_id',user.id);
    if(result.error){setPosts(old=>old.map(x=>x.id===post.id?{...x,liked:post.liked,likes:post.likes}:x));onNotice(result.error.message);}
  };
  const toggleSave=async(post:SocialPost)=>{
    if(post.demo){const next=!demoSaves.includes(post.id);setDemoSaves(old=>next?[...old,post.id]:old.filter(x=>x!==post.id));onNotice(next?'Demo post saved on this device.':'Demo post removed from saved items.');return;}
    if(!supabase)return;const next=!post.saved;const result=next?await supabase.from('social_post_saves').insert({post_id:post.id,user_id:user.id}):await supabase.from('social_post_saves').delete().eq('post_id',post.id).eq('user_id',user.id);
    if(result.error){onNotice(result.error.message);return;}setPosts(old=>old.map(x=>x.id===post.id?{...x,saved:next}:x));onNotice(next?'Post saved.':'Post removed from saved items.');
  };
  const loadComments=async(postId:string)=>{
    const target=feedPosts.find(p=>p.id===postId);
    if(target?.demo){setComments(old=>({...old,[postId]:demoComments[postId]||[]}));setOpenComments(postId);return;}
    if(!supabase)return;setOpenComments(postId);const {data,error}=await supabase.from('social_post_comments').select('id,user_id,body,created_at').eq('post_id',postId).order('created_at',{ascending:true});if(error){onNotice(error.message);return;}
    const rows=data||[];const ids=[...new Set(rows.map((x:any)=>x.user_id))];const pr=ids.length?await supabase.from('social_profiles').select('id,username,display_name,avatar_url').in('id',ids):{data:[] as any[]};const map=new Map((pr.data||[]).map((x:any)=>[x.id,x]));setComments(old=>({...old,[postId]:rows.map((x:any)=>({...x,profile:map.get(x.user_id)}))}));
  };
  const sendComment=async(postId:string)=>{
    const body=(commentDraft[postId]||'').trim();if(!body)return;
    if(postId.startsWith('demo-post-')){const row={id:'local-'+Date.now(),body,created_at:new Date().toISOString()};setDemoComments(old=>({...old,[postId]:[...(old[postId]||[]),row]}));setComments(old=>({...old,[postId]:[...(old[postId]||[]),row]}));setCommentDraft(old=>({...old,[postId]:''}));return;}
    if(!supabase)return;const {error}=await supabase.from('social_post_comments').insert({post_id:postId,user_id:user.id,body});if(error){onNotice(error.message);return;}setCommentDraft(old=>({...old,[postId]:''}));await loadComments(postId);setPosts(old=>old.map(x=>x.id===postId?{...x,comments:x.comments+1}:x));
  };
  const saveProfile=async()=>{
    if(!supabase||!profile)return;
    const username=editUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g,'');
    if(username.length<3){onNotice('Username must contain at least 3 letters or numbers.');return;}
    setBusy('profile');
    try{
      let avatarUrl=profile.avatar_url,coverUrl=profile.cover_url;
      if(avatarFile){const uploaded=await upload(avatarFile,'posts');avatarUrl=uploaded.url;}
      if(coverFile){const uploaded=await upload(coverFile,'posts');coverUrl=uploaded.url;}
      const update={display_name:editName.trim()||'Cinema member',username,bio:editBio.trim(),location:editLocation.trim(),website:editWebsite.trim(),favorite_genres:editGenres.split(',').map(x=>x.trim()).filter(Boolean).slice(0,12),avatar_url:avatarUrl,cover_url:coverUrl,updated_at:new Date().toISOString()};
      const {error}=await supabase.from('social_profiles').update(update).eq('id',user.id);
      if(error)throw error;
      setEditing(false);setAvatarFile(null);setCoverFile(null);await load();onNotice('Profile saved.');
    }catch(e){onNotice(e instanceof Error&&'code' in e&&(e as any).code==='23505'?'That username is already taken.':e instanceof Error?e.message:'Profile could not be saved.');}
    finally{setBusy('');}
  };
  const feedPosts=[...posts,...demoPosts.filter(demo=>!posts.some(post=>post.id===demo.id))].map(post=>post.demo?{...post,liked:demoLikes.includes(post.id),saved:demoSaves.includes(post.id),likes:post.likes+(demoLikes.includes(post.id)?1:0),comments:post.comments+(demoComments[post.id]?.length||0)}:post);
  const visiblePosts=feedPosts.filter(p=>tab==='Following'||tab==='Friends'?(!p.demo&&following.includes(p.user_id)):tab==='Saved'?(p.demo?demoSaves.includes(p.id):p.saved):true);
  const sortedPosts=tab==='Trending'?[...visiblePosts].sort((a,b)=>b.likes-a.likes):visiblePosts;
  const displayPeople=[...people,...demoProfiles.filter(p=>!people.some(real=>real.username===p.username))];
  const filteredPeople=displayPeople.filter(p=>(p.display_name+' '+p.username+' '+p.bio).toLowerCase().includes(search.toLowerCase()));
  const activeStories=stories.length>=5?stories:[...stories,...demoStories.slice(0,Math.max(0,5-stories.length))];
  const story=storyIndex===null?null:activeStories[storyIndex]||null;

  return <section className="page-section social-page explore-social-page movean-social-live">
    <div className="explore-social-top"><div><span className="eyebrow">THE MOVEAN COMMUNITY</span><h1>Explore</h1><p>Share cinema moments, follow people and join the conversation.</p></div><button className="explore-create-button" onClick={()=>document.getElementById('movean-social-composer')?.focus()}><Plus size={16}/> Create post</button></div>
    <div className="explore-social-layout"><main className="explore-social-main">
      <div className="explore-social-tabs">{(['For You','Friends','Following','Trending','Saved'] as const).map(x=><button key={x} className={tab===x?'selected':''} onClick={()=>setTab(x)}>{x}</button>)}</div>
      <div className="explore-stories"><button className="explore-story add" onClick={()=>storyInput.current?.click()}><span><Plus size={23}/></span><small>Your story</small></button>{activeStories.map((s,i)=><button className={'explore-story'+(s.demo?' demo-story':'')} key={s.id} onClick={()=>setStoryIndex(i)}><span className="explore-story-ring"><b>{s.profile?.avatar_url?<img src={s.profile.avatar_url} alt=""/>:displayInitial(s.profile?.display_name||'M')}</b></span><small>{s.profile?.display_name?.split(' ')[0]||'Member'}{s.demo?' · Demo':''}</small></button>)}</div>
      <input ref={storyInput} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" hidden onChange={e=>setStoryFile(e.target.files?.[0]||null)}/>
      {storyFile&&<div className="movean-upload-preview"><span>{storyFile.name}</span><button disabled={busy==='story'} onClick={()=>void publishStory()}>{busy==='story'?'Uploading…':'Publish 24h story'}</button><button onClick={()=>{setStoryFile(null);if(storyInput.current)storyInput.current.value='';}} aria-label="Cancel story"><X size={15}/></button></div>}
      <div className="explore-composer"><div className="explore-own-avatar">{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:displayInitial(profile?.display_name||user.email||'M')}</div><textarea id="movean-social-composer" value={draft} maxLength={3000} onChange={e=>setDraft(e.target.value)} placeholder="Share a film thought, review, or moment…"/><button className="explore-composer-media" aria-label="Add photo or video" onClick={()=>postInput.current?.click()}><ImagePlus size={19}/></button></div>
      <input ref={postInput} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" hidden onChange={e=>setPostFile(e.target.files?.[0]||null)}/>
      {postFile&&<div className="movean-upload-preview"><span>{postFile.name}</span><button disabled={busy==='post'} onClick={()=>void publishPost()}>{busy==='post'?'Publishing…':'Publish post'}</button><button onClick={()=>{setPostFile(null);if(postInput.current)postInput.current.value='';}} aria-label="Remove attachment"><X size={15}/></button></div>}
      {!postFile&&(draft.trim().length>0)&&<div className="movean-publish-row"><span>{draft.length}/3000</span><button disabled={busy==='post'} onClick={()=>void publishPost()}>{busy==='post'?'Publishing…':'Publish post'}</button></div>}
      <section className="movean-shared-lists"><div className="movean-shared-lists-heading"><div><span className="eyebrow">COMMUNITY COLLECTIONS</span><h2>Shared watchlists</h2><p>Discover lists curated by MOVEAN members.</p></div><button disabled={sharingList} onClick={()=>void publishWatchlist()}>{sharingList?'Sharing…':'Share my watchlist'}</button></div><div className="movean-list-share-form"><input aria-label="Shared list title" value={listTitle} maxLength={70} onChange={e=>setListTitle(e.target.value)}/><input aria-label="Shared list description" value={listDescription} maxLength={180} onChange={e=>setListDescription(e.target.value)}/></div><div className="movean-shared-list-grid">{sharedLists.map(list=><article className="movean-shared-list-card" key={list.id}><span className="eyebrow">{list.profile?.display_name||'MOVEAN MEMBER'} · {list.items?.length||0} TITLES</span><h3>{list.title}</h3><p>{list.description}</p><div className="movean-shared-list-titles">{(list.items||[]).slice(0,4).map((item,i)=><span key={item.id+'-'+item.media_type}>{i+1}. {item.title}</span>)}</div></article>)}</div>{!sharedLists.length&&<p className="movean-shared-list-empty">No community lists yet. Share your watchlist to start the collection.</p>}</section><div className="explore-post-list">{sortedPosts.map(post=><article className={'explore-post'+(post.demo?' movean-demo-post':'')} key={post.id}>
        <div className="explore-post-head"><div className="explore-person-avatar">{post.profile?.avatar_url?<img src={post.profile.avatar_url} alt=""/>:displayInitial(post.profile?.display_name||'M')}</div><div className="explore-post-author"><b>{post.profile?.display_name||'Cinema member'}</b><span>@{post.profile?.username||'member'} · {timeAgo(post.created_at)}{post.demo?' · DEMO':''}</span></div>{post.user_id===user.id&&<button aria-label="Delete post" onClick={async()=>{if(!supabase)return;const {error}=await supabase.from('social_posts').delete().eq('id',post.id).eq('user_id',user.id);if(error)onNotice(error.message);else{if(post.media_path)await supabase.storage.from('community-media').remove([post.media_path]);await load();}}}><Trash2 size={17}/></button>}<button disabled={post.demo} aria-label="Report post" onClick={()=>void reportPost(post)}><span aria-hidden="true">•••</span></button></div>
        {post.body&&<p className="explore-post-copy">{post.body}</p>}
        {post.media_url&&<div className="movean-social-media">{post.media_kind==='video'?<video src={post.media_url} controls playsInline preload="metadata"/>:<img src={post.media_url} alt="Post media" loading="lazy"/>}</div>}
        <div className="explore-post-actions"><button title={post.demo?'Demo interaction · saved on this device':'Like'} className={post.liked?'liked':''} onClick={()=>void toggleLike(post)}><Heart size={19} fill={post.liked?'currentColor':'none'}/><span>{post.likes}</span></button><button title={post.demo?'Demo comments · saved on this device':'Comments'} onClick={()=>void loadComments(post.id)}><MessageCircle size={19}/><span>{post.comments}</span></button><button onClick={()=>{if(navigator.share)void navigator.share({title:'MOVEAN post',text:post.body,url:window.location.href}).catch(()=>undefined);else onNotice('Share is not available in this browser.');}}><Send size={18}/><span>Share</span></button><button className={post.saved?'saved':''} onClick={()=>void toggleSave(post)} aria-label="Save post"><Bookmark size={18} fill={post.saved?'currentColor':'none'}/></button></div>
        {openComments===post.id&&<div className="movean-comments"><div className="movean-comments-list">{(comments[post.id]||[]).map(c=><div key={c.id}><b>{c.profile?.display_name||'Cinema member'}</b><span>{c.body}</span></div>)}</div><div className="explore-comment-box"><input maxLength={2000} value={commentDraft[post.id]||''} onChange={e=>setCommentDraft(old=>({...old,[post.id]:e.target.value}))} placeholder="Write a comment…"/><button onClick={()=>void sendComment(post.id)}>Send</button></div></div>}
      </article>)}</div>
      {!sortedPosts.length&&<div className="movean-following-empty"><Users size={24}/><b>{tab==='Following'?'Your Following feed is empty':tab==='Saved'?'No saved posts yet':'No posts yet'}</b><span>{tab==='Following'?'Follow members to see their posts here.':tab==='Saved'?'Save posts to find them here later.':'Be the first to share a cinema moment.'}</span></div>}
    </main><aside className="explore-social-rail">
      <section className="explore-profile-card"><div className="explore-profile-cover" style={profile?.cover_url?{backgroundImage:'url('+profile.cover_url+')'}:undefined}/><div className="explore-profile-body"><div className="explore-own-avatar large">{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:displayInitial(profile?.display_name||user.email||'M')}</div><b>{profile?.display_name||'Cinema member'}</b><span>@{profile?.username||'new-member'}</span><div className="explore-profile-stats"><span><b>{posts.filter(x=>x.user_id===user.id).length}</b> Posts</span><span><b>{following.length}</b> Following</span><span><b>{followers}</b> Followers</span></div><button onClick={()=>setEditing(true)}>Edit profile <Settings2 size={14}/></button></div></section>
      <section className="explore-suggest-card"><div className="explore-rail-title"><div><span className="eyebrow">YOUR NEXT CONNECTION</span><h3>People to follow</h3></div><Users size={18}/></div><label className="explore-people-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find people…"/></label>{filteredPeople.map(person=><div className={'explore-suggest-person'+(person.id.startsWith('demo-')?' movean-demo-person':'')} key={person.id}><div className="explore-person-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:displayInitial(person.display_name)}</div><div><b>{person.display_name}</b><span>@{person.username}{person.id.startsWith('demo-')?' · Demo profile':''}</span><small>{person.bio||'MOVEAN member'}</small></div><button disabled={person.id.startsWith('demo-')||busy==='follow:'+person.id} className={following.includes(person.id)?'following':''} onClick={()=>void toggleFollow(person.id)}>{following.includes(person.id)?'Following':'Follow'}</button></div>)}{!filteredPeople.length&&<p className="explore-no-people">No people found.</p>}</section>
    </aside></div>
    {editing&&<div className="movean-social-modal-backdrop" onClick={()=>setEditing(false)}><div className="movean-social-modal" onClick={e=>e.stopPropagation()}><button className="movean-modal-close" onClick={()=>setEditing(false)}><X size={18}/></button><span className="eyebrow">YOUR CINEMA IDENTITY</span><h2>Edit profile</h2><label>Display name<input value={editName} maxLength={60} onChange={e=>setEditName(e.target.value)}/></label><label>Username<input value={editUsername} maxLength={24} onChange={e=>setEditUsername(e.target.value)}/></label><label>Bio<textarea value={editBio} maxLength={300} onChange={e=>setEditBio(e.target.value)}/></label><label>Location<input value={editLocation} maxLength={80} onChange={e=>setEditLocation(e.target.value)}/></label><label>Website<input value={editWebsite} maxLength={200} onChange={e=>setEditWebsite(e.target.value)}/></label><label>Favorite genres (comma separated)<input value={editGenres} onChange={e=>setEditGenres(e.target.value)}/></label><label>Avatar image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setAvatarFile(e.target.files?.[0]||null)}/></label><label>Cover image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCoverFile(e.target.files?.[0]||null)}/></label><button className="explore-create-button" disabled={busy==='profile'} onClick={()=>void saveProfile()}>{busy==='profile'?'Saving…':'Save profile'}</button></div></div>}
    {story&&<div className="movean-story-viewer"><button className="movean-story-close" onClick={()=>setStoryIndex(null)}><X size={22}/></button><div className="movean-story-top"><b>{story.profile?.display_name||'Cinema member'}</b><span>{timeAgo(story.created_at)}</span></div>{story.demo?<div className="movean-demo-story-card"><span>MOVEAN COMMUNITY · DEMO</span><strong>{story.caption}</strong><small>Sample story · expires in 24h</small></div>:story.media_kind==='video'?<video src={story.media_url} controls autoPlay playsInline/>:<img src={story.media_url} alt="Story"/>}{story.caption&&!story.demo&&<p>{story.caption}</p>}{story.user_id===user.id&&<button className="movean-story-delete" onClick={async()=>{if(!supabase)return;const {error}=await supabase.from('social_stories').delete().eq('id',story.id).eq('user_id',user.id);if(error){onNotice(error.message);return;}await supabase.storage.from('community-media').remove([story.media_path]);setStoryIndex(null);await load();}}>Delete story</button>}<div className="movean-story-nav"><button disabled={storyIndex===0} onClick={()=>setStoryIndex(x=>x===null?null:Math.max(0,x-1))}><ChevronLeft/></button><button disabled={storyIndex===activeStories.length-1} onClick={()=>setStoryIndex(x=>x===null?null:Math.min(activeStories.length-1,x+1))}><ChevronRight/></button></div></div>}
  </section>;
}
