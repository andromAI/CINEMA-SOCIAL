import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, CircleHelp, Clock3, Film, LifeBuoy, MessageSquareText, Search, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase } from './supabase';

type Props = { user: User | null; onSignIn: () => void; onNotice: (message: string) => void };
type TicketSummary = {id:string;subject:string;category:string;status:string;created_at:string};
const faqs = [
  { category: 'Getting started', question: 'How do I create a MOVEAN account?', answer: 'Use the account button in the top bar, sign in, and complete your profile from the account menu. Your watchlist and viewing history are linked to your account.' },
  { category: 'Discover', question: 'How do I find a film or series?', answer: 'Open Directory to browse the catalog. You can search titles, people and studios, then narrow results by type, genre, cast, studio or popularity.' },
  { category: 'Watchlist', question: 'Where can I find titles I saved?', answer: 'Open Watchlist from the main menu. Your saved titles are synced to your signed-in account. You can search, filter, sort and export your list.' },
  { category: 'Viewing history', question: 'How does Viewed work?', answer: 'MOVEAN adds a title when you open its detail page. Visit Viewed to search, filter or remove entries and configure the retention period.' },
  { category: 'Playback', question: 'A video or trailer does not play. What should I do?', answer: 'Check your connection, refresh the page and try again. Some videos may be unavailable or restricted by their host. If the issue continues, send Support the title name, device and a short description. Never send passwords or private keys.' },
  { category: 'Community', question: 'How do I publish a post or story?', answer: 'Open Explore and use the post or story composer. Community features may require a completed profile and the relevant Supabase setup.' },
  { category: 'Account', question: 'How can I change my language or appearance?', answer: 'Open the three-dot account menu at the bottom of the sidebar. Language, appearance and profile details are grouped there.' },
  { category: 'Privacy', question: 'Can I remove my viewing history?', answer: 'Yes. Open Viewed to delete individual entries or clear history. Automatic retention runs when MOVEAN is opened or the Viewed page is visited.' },
  { category: 'Support', question: 'How do I contact the MOVEAN team?', answer: 'Open Support, choose a category, describe the issue and submit your request. You can return to Support to see its current status.' },
  { category: 'Safety', question: 'What should I include in a support request?', answer: 'Describe what you expected, what happened, the page or title involved, and your device/browser. Do not include passwords, authentication codes, payment details or secret API keys.' },
];
export default function HelpSupportPage({ user, onSignIn, onNotice }: Props) {
  const [mode, setMode] = useState<'help'|'support'>('help');
  const [search, setSearch] = useState('');
  const [openFaq, setOpenFaq] = useState(0);
  const [category, setCategory] = useState('Playback');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState('normal');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [myTickets, setMyTickets] = useState<TicketSummary[]>([]);
  useEffect(() => {
    if (!user || !supabase) { setMyTickets([]); return; }
    let active = true;
    const loadTickets = async () => { const { data } = await supabase!.from('support_tickets').select('id,subject,category,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20); if (active && data) setMyTickets(data as TicketSummary[]); };
    void loadTickets();
    const channel = supabase.channel('my-support-'+user.id).on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets', filter: 'user_id=eq.'+user.id }, () => void loadTickets()).subscribe();
    return () => { active = false; void supabase?.removeChannel(channel); };
  }, [user]);
  const filtered = useMemo(() => faqs.filter(item => [item.category,item.question,item.answer].join(' ').toLowerCase().includes(search.toLowerCase())), [search]);
  const submit = async () => {
    if (!user) return onSignIn();
    if (!supabase) return onNotice('Support is not configured yet. Please try again later.');
    if (subject.trim().length < 4 || details.trim().length < 15) return onNotice('Please add a clear subject and at least 15 characters of detail.');
    setSending(true);
    const { error } = await supabase.from('support_tickets').insert({ user_id:user.id, user_email:user.email || '', category, subject:subject.trim(), details:details.trim(), priority });
    setSending(false);
    if (error) return onNotice('Your request could not be sent. Please check the support SQL migration.');
    setSubmitted(true);setSubject('');setDetails('');setPriority('normal');
    const { data } = await supabase.from('support_tickets').select('id,subject,category,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20);
    if (data) setMyTickets(data as TicketSummary[]);
    onNotice('Your support request has been sent to the MOVEAN team.');
  };
  return <section className="page-section help-support-page">
    <div className="help-hero"><div className="help-hero-glow"/><span className="eyebrow"><Sparkles size={13}/> MOVEAN CARE</span><h1>{mode==='help'?'How can we help?':'Talk to the MOVEAN team.'}</h1><p>{mode==='help'?'Guides, answers and practical tips to make your cinema experience smoother.':'Send a private request to the team and follow up from this page.'}</p><div className="help-mode-switch"><button className={mode==='help'?'active':''} onClick={()=>setMode('help')}><BookOpen size={15}/> Help Center</button><button className={mode==='support'?'active':''} onClick={()=>setMode('support')}><LifeBuoy size={15}/> Contact Support</button></div></div>
    {mode==='help' ? <><div className="help-search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search help articles, playback, watchlist…"/><span>{filtered.length} guides</span></div><div className="help-content-grid"><div className="help-faq-list"><div className="section-heading"><div><span className="eyebrow">QUICK ANSWERS</span><h2>Frequently asked questions</h2></div></div>{filtered.map((item,index)=><article className={'help-faq '+(openFaq===index?'expanded':'')} key={item.question}><button onClick={()=>setOpenFaq(openFaq===index?-1:index)}><span><small>{item.category}</small><b>{item.question}</b></span><ChevronDown size={17}/></button>{openFaq===index&&<p>{item.answer}</p>}</article>)}{!filtered.length&&<div className="help-empty"><CircleHelp size={24}/><b>No guide found</b><span>Try another search or send the team a support request.</span><button onClick={()=>setMode('support')}>Contact Support <ArrowRight size={14}/></button></div>}</div><aside className="help-side-card"><div className="help-side-icon"><ShieldCheck size={22}/></div><span className="eyebrow">GOOD TO KNOW</span><h3>Keep your account safe.</h3><p>MOVEAN support will never need your password, one-time codes or secret API keys. Share only the details needed to understand the issue.</p><button onClick={()=>setMode('support')}>Still need help? <ArrowRight size={14}/></button></aside></div></> : <div className="support-layout"><div className="support-form-card"><div className="section-heading"><div><span className="eyebrow">PRIVATE SUPPORT REQUEST</span><h2>Submit a request</h2><p>Tell us what happened. The team can review your message in Admin.</p></div><MessageSquareText size={22}/></div>{submitted&&<div className="support-success"><CheckCircle2 size={17}/> Request sent. You can submit another request whenever you need.</div>}<label>What do you need help with?<select value={category} onChange={e=>setCategory(e.target.value)}>{['Playback','Account & profile','Watchlist & history','Community','Bug report','Suggestion','Other'].map(x=><option key={x}>{x}</option>)}</select></label><label>Subject<input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={120} placeholder="A short summary of the issue"/></label><label>Details<textarea value={details} onChange={e=>setDetails(e.target.value)} rows={7} maxLength={4000} placeholder="What were you trying to do? What happened instead? Include the page or title name if relevant."/></label><div className="support-form-bottom"><label>Priority<select value={priority} onChange={e=>setPriority(e.target.value)}><option value="normal">Normal</option><option value="high">High — feature unavailable</option></select></label><span>{details.length}/4000</span></div><button className="support-submit" disabled={sending} onClick={()=>void submit()}><Send size={16}/>{sending?'Sending request…':'Send to MOVEAN Support'}</button><small className="support-privacy-note">Please do not include passwords, sign-in codes, payment information or secret keys.</small>{!user&&<button className="support-signin" onClick={onSignIn}>Sign in to send a request <ArrowRight size={14}/></button>}{user&&<div className="my-support-tickets"><div><span className="eyebrow">YOUR REQUESTS</span><b>Recent support requests</b></div>{myTickets.length?myTickets.map(ticket=><article key={ticket.id}><span><b>{ticket.subject}</b><small>{ticket.category} · {new Date(ticket.created_at).toLocaleDateString()}</small></span><i className={'ticket-status '+ticket.status}>{ticket.status}</i></article>):<p>No requests submitted yet.</p>}</div>}</div><aside className="help-side-card support-expect-card"><div className="help-side-icon"><Clock3 size={22}/></div><span className="eyebrow">WHAT HAPPENS NEXT</span><h3>Your request goes to Admin.</h3><p>After sending, the request is stored securely for the MOVEAN team. An administrator can mark it open, reviewing, resolved or closed.</p><div className="support-status-steps"><span>01 <b>Submitted</b></span><span>02 <b>Team review</b></span><span>03 <b>Status updated</b></span></div><div className="help-note"><Film size={16}/> For playback issues, include the film or series title and whether the problem affects trailers or full video.</div></aside></div>}
  </section>;
}
