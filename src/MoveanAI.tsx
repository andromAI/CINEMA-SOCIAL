import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, CircleHelp, Clapperboard, Copy, Eraser, Film, LoaderCircle, MessageCircle, Plus, Send, ShieldCheck, Sparkles, Star, UserRound } from 'lucide-react';
import type { User } from '@supabase/supabase-js';

type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; createdAt: number };
const API = 'https://movean-ai.shabestaniarmia6.workers.dev/api/chat';
const starters = [
  { icon: Film, title: 'Find my next film', prompt: 'Recommend five excellent films for someone who loves clever storytelling, memorable characters, and strong atmosphere. Explain why each one is worth watching.' },
  { icon: Clapperboard, title: 'Behind the camera', prompt: 'Explain how directors, cinematographers, editors, and composers work together to create a film.' },
  { icon: Star, title: 'Compare two titles', prompt: 'Compare two films with similar themes but very different storytelling styles. Keep the explanation spoiler-free.' },
  { icon: CircleHelp, title: 'Explain a film concept', prompt: 'Explain the difference between cinematography, mise-en-scène, and production design with clear examples.' },
];
const makeId = () => globalThis.crypto?.randomUUID?.() || String(Date.now() + Math.random());
const welcome: ChatMessage = { id: 'welcome', role: 'assistant', content: 'Welcome to MOVEAN AI. I can help you discover films and series, explore filmmaking, compare styles, and find your next favourite story. I keep discussions spoiler-free by default.', createdAt: 0 };

export default function MoveanAI({ user }: { user: User }) {
  const storageKey = 'movean-ai-chat-v1-' + user.id;
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try { const saved = JSON.parse(localStorage.getItem(storageKey) || '[]'); return Array.isArray(saved) && saved.length ? saved.slice(-40) : [welcome]; }
    catch { return [welcome]; }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [showStarters, setShowStarters] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(messages.slice(-40))); } catch { /* local storage may be unavailable */ } }, [messages, storageKey]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  const sendMessage = async (raw = input) => {
    const text = raw.trim();
    if (!text || busy) return;
    const next: ChatMessage = { id: makeId(), role: 'user', content: text.slice(0, 3000), createdAt: Date.now() };
    const history = [...messages.filter(m => m.id !== 'welcome'), next].slice(-12);
    setMessages(old => [...old, next]);
    setInput(''); setError(''); setBusy(true); setShowStarters(false);
    try {
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
      });
      const data = await response.json() as { reply?: string; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error || 'MOVEAN AI could not answer right now.');
      setMessages(old => [...old, { id: makeId(), role: 'assistant', content: data.reply!, createdAt: Date.now() }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed. Please try again.');
    } finally {
      setBusy(false);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  };
  const retryLast = async () => {
    const lastUser = messages.filter(message => message.role === 'user').slice(-1)[0];
    if (!lastUser || busy) return;
    const history = messages.filter(message => message.id !== 'welcome').slice(-12);
    setError(''); setBusy(true);
    try {
      const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }) });
      const data = await response.json() as { reply?: string; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error || 'MOVEAN AI could not answer right now.');
      setMessages(old => [...old, { id: makeId(), role: 'assistant', content: data.reply!, createdAt: Date.now() }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const clearChat = () => {
    setMessages([welcome]); setError(''); setShowStarters(true);
    try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
  };
  const copyMessage = async (message: ChatMessage) => {
    try { await navigator.clipboard.writeText(message.content); setCopied(message.id); window.setTimeout(() => setCopied(''), 1400); } catch { setError('Clipboard access is unavailable in this browser.'); }
  };

  return <section className="movean-ai-page">
    <header className="mai-hero">
      <div className="mai-orb"><span/><span/><Bot size={34}/></div>
      <div className="mai-hero-copy"><span className="mai-eyebrow"><Sparkles size={13}/> YOUR CINEMA COMPANION</span><h1>Meet <em>MOVEAN AI.</em></h1><p>A thoughtful film companion for discoveries, deep dives, creative craft, and conversations about the stories that stay with you.</p><div className="mai-trust"><span><ShieldCheck size={14}/> Spoiler-free by default</span><span><Sparkles size={14}/> Powered by Cloudflare Workers AI</span></div></div>
      <div className="mai-hero-mark"><span>MOVEAN</span><small>INTELLIGENCE / 01</small></div>
    </header>
    <div className="mai-layout">
      <aside className="mai-side">
        <div className="mai-side-title"><span>DISCOVER WHAT'S POSSIBLE</span><button onClick={() => setShowStarters(v => !v)} aria-label="Toggle prompts"><ChevronDown size={15} className={showStarters?'':'mai-chevron-closed'}/></button></div>
        {showStarters && <div className="mai-starters">{starters.map(item=><button key={item.title} onClick={()=>void sendMessage(item.prompt)} disabled={busy}><item.icon size={17}/><span><b>{item.title}</b><small>{item.prompt.slice(0,76)}…</small></span><Plus size={14}/></button>)}</div>}
        <div className="mai-side-note"><ShieldCheck size={17}/><b>Your conversations</b><p>Chat history is saved in this browser under your signed-in account. Clear it whenever you want.</p></div>
        <div className="mai-model-card"><span className="mai-live-dot"/> AI ENGINE <b>Llama 3.3 · 70B</b><small>Cloudflare Workers AI</small></div>
      </aside>
      <section className="mai-chat-panel">
        <div className="mai-chat-head"><div className="mai-chat-avatar"><Bot size={19}/></div><div><b>MOVEAN AI</b><small><i/> Ready to talk cinema</small></div><button onClick={clearChat} title="Clear conversation"><Eraser size={16}/> Clear chat</button></div>
        <div className="mai-messages">
          {messages.map(message=><article key={message.id} className={'mai-message mai-'+message.role}><div className="mai-message-avatar">{message.role==='assistant'?<Bot size={16}/>:<UserRound size={16}/>}</div><div className="mai-message-body"><div className="mai-message-meta">{message.role==='assistant'?'MOVEAN AI':'YOU'}{message.role==='assistant'&&message.id!=='welcome'&&<button onClick={()=>void copyMessage(message)} title="Copy response"><Copy size={12}/>{copied===message.id?'Copied':''}</button>}</div><p>{message.content}</p></div></article>)}
          {busy&&<article className="mai-message mai-assistant"><div className="mai-message-avatar"><Bot size={16}/></div><div className="mai-message-body"><div className="mai-message-meta">MOVEAN AI</div><div className="mai-thinking"><span/><span/><span/> Thinking about cinema…</div></div></article>}
          {error&&<div className="mai-error"><span>{error}</span><button onClick={()=>void retryLast()}>Retry</button></div>}
          <div ref={bottomRef}/>
        </div>
        <form className="mai-composer" onSubmit={e=>{e.preventDefault();void sendMessage();}}><textarea ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void sendMessage();}}} placeholder="Ask anything about films, series, or filmmaking…" rows={2} maxLength={3000}/><div className="mai-composer-bottom"><span>ENTER TO SEND · SHIFT + ENTER FOR A NEW LINE</span><button type="submit" disabled={!input.trim()||busy}>{busy?<LoaderCircle size={17} className="mai-spin"/>:<Send size={17}/>} Send</button></div></form>
        <p className="mai-disclaimer">AI can make mistakes. Verify important film facts. Spoilers are avoided unless you explicitly request them.</p>
      </section>
    </div>
  </section>;
}
