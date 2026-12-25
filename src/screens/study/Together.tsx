import { useContext, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Armchair, BookOpen, Check, EyeOff, Flag, HandHeart, HeartHandshake, MessageCircle, MoreHorizontal, PenLine, Plus, Trash2, Users, X } from 'lucide-react';
import { BOOKS, parseRef, refLabel } from '../../lib/bible';
import { REPORT_REASONS, blocks as stopsChat, report, watchGroup, watchGroups, type Group } from '../../lib/chat';
import { usePersist } from '../../lib/store';
import { LENGTHS, type Length, type Level } from '../../lib/study/session';
import { LIMIT, QUIET_MINS, WHAT_LABEL, chaptersIn, goalLine, minsLeft, names, roleIn, seated, textProblem, visible, type Chair, type Goal, type GroupStudy, type Share, type Shared } from '../../lib/study/together';
import { FEED_PAGE, STUDY_PAGE, dropGoal, getUp, mark, put, sitDown, startGoal, startStudy, takeBack, tickGoal, watchFeed, watchGoals, watchOn, watchQuiet, watchStudies } from '../../lib/study/togetherCloud';
import { Clamp, Fold, Head, Row, Seg, Sheet, notify, tap } from '../../ui/kit';
import { ago } from '../connect/common';
import { SanctionNote, useSanction } from '../connect/Sanction';
import { Go, Page, RefLink } from './bits';
import GroupStudyRoom from './GroupStudyRoom';
import ShareSheet from './ShareSheet';
import { Paused, offline, useMember, useWatch } from './useMember';

export const FAILED = "That didn't go through. Try again in a bit.";
/** Shown for a listener that was refused or couldn't connect. */
export const Reach = ({ v, what }: { v: unknown; what: string }) => (v === null ? <p className="hint" role="status">Loading…</p> : v === 'err' ? <p className="hint">We couldn't fetch {what}. Check your connection, then open this again.</p> : null);
/** The look-up failed, so we don't know whether they are set up. Never send them to sign up again. */
export const Unreachable = ({ retry }: { retry: () => void }) => <><p className="hint" role="status">We couldn't reach your account just now. Check your connection.</p><button className="btn quiet block" onClick={() => { tap(); retry(); }}>Try again</button></>;
/** Run one change, and say so if it fails. */
export const attempt = async (f: () => Promise<unknown>) => { if (offline()) return false; try { await f(); return true; } catch { notify(FAILED); return false; } };
type P = { g: Group; uid: string };

/** Study together (STU-018, STU-100, STU-102 to STU-104, STU-107), for the Partners and Circles someone already has. */
export default function Together() {
  const [params] = useSearchParams(), go = useNavigate(), m = useMember();
  if (m.state !== 'ready') return <Page title="Study together" hint="One friend, or a Circle of up to twelve. You choose what they see, one thing at a time.">
    {m.state === 'loading' ? <p className="hint" role="status">Loading…</p>
      : m.state === 'off' ? <p className="hint">This needs the online part of the app, which isn't switched on in this build yet.</p>
      : m.state === 'young' ? <p className="hint">Partners and Circles are for grown-ups, 18 and up. Everything else in Study is all yours.</p>
      : m.state === 'unreachable' ? <Unreachable retry={m.retry} />
      : <button className="btn-sunset block" onClick={() => go('/connect/partners')}>Set up Partners and Circles</button>}
  </Page>;
  const gid = params.get('g');
  return gid ? <Inside key={gid} gid={gid} uid={m.uid} /> : <Pick uid={m.uid} />;
}

function Pick({ uid }: { uid: string }) {
  const groups = useWatch<Group[]>((cb, no) => watchGroups(uid, cb, no), uid), go = useNavigate();
  return <Page title="Study together" hint="Pick your people." back={() => go('/study/ways')}>
    <Reach v={groups} what="your groups" />
    {groups && groups !== 'err' && (groups.length
      ? <div className="group">{groups.map((g) => <Go key={g.id} icon={g.kind === 'partner' ? HeartHandshake : Users} label={g.name} sub={g.memberIds.filter((x) => x !== uid).map((x) => g.names[x]).join(', ') || 'Waiting for someone to join'} to={`/study/together?g=${g.id}`} />)}</div>
      : <><p>Nobody here yet. Start with one friend who'll ask how Romans is going.</p><button className="btn-sunset block" onClick={() => go('/connect/partners')}>Start a Partner or a Circle</button></>)}
  </Page>;
}

const TABS = [{ id: 'feed', label: 'Feed' }, { id: 'study', label: 'Study' }, { id: 'goals', label: 'Goals' }, { id: 'quiet', label: 'Quiet' }] as const;
type Tab = (typeof TABS)[number]['id'];
function Inside({ gid, uid }: { gid: string; uid: string }) {
  const [params, setParams] = useSearchParams(), go = useNavigate();
  // Live, so people who join or leave while this is open are counted at once.
  const g = useWatch<Group | 'gone'>((cb, no) => watchGroup(gid, (x) => cb(x ?? 'gone'), no), gid), sanction = useSanction(uid);
  const home = () => go('/study/together');
  if (!g || g === 'err') return <Page title="Study together" back={home}><Reach v={g} what="this group" /></Page>;
  if (g === 'gone' || !g.memberIds.includes(uid)) return <Page title="Study together" back={home}><p className="hint">You're not in this group any more.</p></Page>;
  const tab = TABS.find((t) => t.id === params.get('t'))?.id ?? 'feed', sid = params.get('s'), p = { g, uid };
  const note = <SanctionNote of={sanction} />;
  if (sid) return <Paused.Provider value={!sanction.known || stopsChat(sanction.s)}><GroupStudyRoom key={sid} {...p} sid={sid} note={note} back={() => setParams({ g: gid, t: 'study' })} /></Paused.Provider>;
  return <Paused.Provider value={!sanction.known || stopsChat(sanction.s)}><Page title={g.name} hint={g.memberIds.length > 1 ? `With ${names(g.memberIds.filter((x) => x !== uid), g, uid)}` : 'Just you so far.'} back={home}>
    {note}
    <Seg<Tab> label="What to do together" value={tab} onChange={(t) => setParams({ g: gid, t }, { replace: true })} options={TABS.map((t) => ({ ...t }))} />
    {tab === 'feed' ? <Feed {...p} /> : tab === 'study' ? <Studies {...p} /> : tab === 'goals' ? <Goals {...p} /> : <Quiet {...p} />}
    <button className="btn quiet block" onClick={() => go(`/connect/partners?g=${gid}`)}><MessageCircle size={16} aria-hidden="true" />Open the chat</button>
  </Page></Paused.Provider>;
}

// ---- The feed (STU-102, STU-104)
function Feed({ g, uid }: P) {
  const [max, setMax] = useState(FEED_PAGE), paused = useContext(Paused);
  const all = useWatch<Share[]>((cb, no) => watchFeed(g.id, cb, no, max), g.id, max);
  const [blocks] = usePersist<string[]>('chat-blocks', []);
  const [writing, setWriting] = useState(false);
  const list = all && all !== 'err' ? visible(all, blocks) : [];
  return <section className="stack" aria-label="Feed">
    <button className="btn-sunset block" disabled={paused} onClick={() => { tap(); setWriting(true); }}><PenLine size={17} aria-hidden="true" />Share something you noticed</button>
    <Reach v={all} what="the feed" />
    {all && all !== 'err' && !list.length && <p className="hint">Quiet in here. Journals, maps and lines from your log each have a Share button, and nothing goes until you press it.</p>}
    <ul className="tg-feed">{list.map((s) => <li key={s.id}><Item s={s} g={g} uid={uid} /></li>)}</ul>
    <Older all={all} max={max} label="Show older shares" onMore={() => setMax(max + FEED_PAGE)} />
    <ShareSheet draft={writing ? { what: 'insight', ref: '', text: '' } : null} only={g} onClose={() => setWriting(false)} />
  </section>;
}

/** There may be more than the list holds. Everything stays within reach, so anyone can still delete their own (STU-102). */
const Older = ({ all, max, label, onMore }: { all: unknown[] | null | 'err'; max: number; label: string; onMore: () => void }) => (Array.isArray(all) && all.length >= max ? <button className="btn quiet block" onClick={() => { tap(); onMore(); }}>{label}</button> : null);

function Item({ s, g, uid }: P & { s: Share }) {
  const paused = useContext(Paused);
  const [open, setOpen] = useState(false), [menu, setMenu] = useState(false);
  const mine = s.from === uid, who = mine ? 'You' : g.names[s.from] ?? 'Someone who left';
  const verse = s.ref ? parseRef(s.ref.replace('–', '-'))[0] : undefined;
  const flip = (what: 'amens' | 'prayed') => { tap(); void attempt(() => mark(g.id, s.id, uid, what, !s[what].includes(uid))); };
  return <article className="tg-item" aria-label={`${who}, ${WHAT_LABEL[s.what]}`}>
    <header><b>{who}</b><span>{WHAT_LABEL[s.what]} · <time dateTime={new Date(s.at).toISOString()}>{ago(s.at)}</time></span>
      {(mine || !s.hidden) && <button className="ibtn" aria-label={`More about ${mine ? 'your' : `${who}'s`} share`} onClick={() => setMenu(true)}><MoreHorizontal size={18} /></button>}</header>
    {s.hidden ? <p className="hint">Removed by a moderator.</p> : <>
      <Clamp text={s.text} lines={8} className="tg-text" />
      {verse && <RefLink to={refLabel(verse)} />}
      <div className="btn-row">
        <button className="chip" aria-pressed={s.amens.includes(uid)} disabled={paused && !s.amens.includes(uid)} onClick={() => flip('amens')}><Check size={15} aria-hidden="true" />Amen</button>
        <button className="chip" aria-pressed={s.prayed.includes(uid)} disabled={paused && !s.prayed.includes(uid)} onClick={() => flip('prayed')}><HandHeart size={15} aria-hidden="true" />I prayed</button>
        <button className="chip" aria-expanded={open} onClick={() => { tap(); setOpen(!open); }}><MessageCircle size={15} aria-hidden="true" />Comments</button>
      </div>
      {s.amens.length > 0 && <p className="srcs">Amen from {names(s.amens, g, uid)}</p>}
      {s.prayed.length > 0 && <p className="srcs">Prayed: {names(s.prayed, g, uid)}</p>}
      {open && <Comments s={s} g={g} uid={uid} />}
    </>}
    <ItemMenu item={menu ? s : null} g={g} uid={uid} onClose={() => setMenu(false)} />
  </article>;
}

function Comments({ s, g, uid }: P & { s: Share }) {
  const all = useWatch<Shared[]>((cb, no) => watchOn(g.id, s.id, cb, no), s.id);
  const [blocks] = usePersist<string[]>('chat-blocks', []);
  return <div className="stack">
    <Reach v={all} what="the comments" />
    {all && all !== 'err' && <Said items={visible(all, blocks)} g={g} uid={uid} owner={s.from} empty="No comments yet." />}
    <Say label="Add a comment" max={LIMIT.comment} send={(text) => put(g.id, uid, { kind: 'comment', on: s.id, text })} />
  </div>;
}

/** A plain list of what people wrote, each with its own menu. */
export function Said({ items, g, uid, owner, empty }: P & { items: Shared[]; owner?: string; empty: string }) {
  const [menu, setMenu] = useState<Shared | null>(null);
  return <>
    {items.length ? <ul className="tg-said">{items.map((c) => { const who = c.from === uid ? 'You' : g.names[c.from] ?? 'Someone who left'; return <li key={c.id}>
      <p><b>{who}</b> {c.hidden ? <i>Removed by a moderator.</i> : c.text}</p>
      {(c.from === uid || !c.hidden) && <button className="ibtn" aria-label={`More about what ${c.from === uid ? 'you' : who} wrote: ${c.text.slice(0, 40)}`} onClick={() => setMenu(c)}><MoreHorizontal size={18} /></button>}</li>; })}</ul> : <p className="hint">{empty}</p>}
    <ItemMenu item={menu} g={g} uid={uid} owner={owner} onClose={() => setMenu(null)} />
  </>;
}
export function Say({ label, max, send }: { label: string; max: number; send: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), paused = useContext(Paused);
  const problem = text.trim() ? textProblem(text, max) : '';
  if (paused) return null;
  return <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (!text.trim() || problem || busy) return; tap(); setBusy(true); if (await attempt(() => send(text))) setText(''); setBusy(false); }}>
    <label><span className="field-label">{label}</span><textarea className="field2 area short" rows={2} value={text} onChange={(e) => setText(e.target.value)} /></label>
    {problem && <p className="hint" role="alert">{problem}</p>}
    <button className="btn quiet" disabled={!text.trim() || !!problem || busy}>Send</button>
  </form>;
}

/** Delete, report or hide, for anything written here (SAFE-001, SAFE-005). `owner` can clear comments under their own share. */
export function ItemMenu({ item, g, uid, owner, onClose }: P & { item: Shared | null; owner?: string; onClose: () => void }) {
  const [blocks, setBlocks] = usePersist<string[]>('chat-blocks', []);
  const [asking, setAsking] = useState(false);
  const close = () => { setAsking(false); onClose(); };
  const mine = item?.from === uid;
  const remove = async () => {
    if (!item || !window.confirm(item.kind === 'share' ? 'Delete this for everyone? The comments under it go too.' : 'Delete this for everyone?')) return;
    if (await attempt(() => takeBack(g.id, item))) { notify('Deleted.'); close(); }
  };
  return <Sheet open={!!item} onClose={close} title={asking ? "What's wrong?" : mine ? 'Yours' : 'This one'} icon={asking ? Flag : MoreHorizontal}>{item && (asking
    ? <div className="stack"><p className="hint">A person on our team will look at it. They never tell {g.names[item.from] ?? 'them'} who reported it. If someone is in danger right now, call your local emergency number.</p>
      <div className="group">{REPORT_REASONS.map((r) => <Row key={r} icon={Flag} label={r} onClick={async () => { if (await attempt(() => report(uid, g.id, item, r, 'shared'))) { notify('Reported. Thank you for looking out for people.'); close(); } }} />)}</div></div>
    : <div className="group">
      {(mine || owner === uid) && <Row icon={Trash2} tint="gold" label="Delete for everyone" onClick={() => void remove()} />}
      {!mine && !item.hidden && <Row icon={Flag} tint="gold" label="Report this" onClick={() => setAsking(true)} />}
      {!mine && <Row icon={EyeOff} label={`Hide everything from ${g.names[item.from] ?? 'them'}`} onClick={() => { setBlocks([...new Set([...blocks, item.from])]); notify("Hidden on this phone, here and in the chat. They won't know."); close(); }} />}
    </div>)}</Sheet>;
}

// ---- Group study: the list (STU-018)
function Studies({ g, uid }: P) {
  const [max, setMax] = useState(STUDY_PAGE), paused = useContext(Paused);
  const all = useWatch<GroupStudy[]>((cb, no) => watchStudies(g.id, cb, no, max), g.id, max), [, setParams] = useSearchParams();
  const [last] = usePersist('study:last', 'Luke 19'), [level] = usePersist<Level>('study:level', 2);
  const [ref, setRef] = useState(last), [length, setLength] = useState<Length>('15'), [busy, setBusy] = useState(false);
  const r = parseRef(ref)[0], open = (s: string) => setParams({ g: g.id, t: 'study', s });
  const list = all && all !== 'err' ? all : [], live = list.filter((s) => roleIn(s, g, uid) !== 'ended'), done = list.filter((s) => roleIn(s, g, uid) === 'ended');
  const start = async (e: React.FormEvent) => {
    e.preventDefault(); if (!r || busy) return; setBusy(true);
    let id = ''; if (await attempt(async () => { id = await startStudy(g.id, uid, { ref: `${r.book} ${r.chapter}`, length, level }); })) open(id); setBusy(false);
  };
  const say = (s: GroupStudy) => ({ leading: "You're leading", following: `${g.names[s.leader]} is leading`, stuck: 'Waiting for someone to lead', ended: `Finished · ${ago(s.at)}` })[roleIn(s, g, uid)];
  return <section className="stack" aria-label="Group study">
    <Reach v={all} what="your studies" />
    {live.length > 0 && <><Head icon={Users} title="Going on now" /><div className="group">{live.map((s) => <Go key={s.id} icon={BookOpen} tint="gold" label={s.ref} sub={say(s)} onClick={() => open(s.id)} />)}</div></>}
    <form className="stack" onSubmit={(e) => void start(e)}><Head icon={Plus} title="Start one" />
      <p className="hint">You turn the pages, and everyone's phone follows. Questions and the map belong to all of you.</p>
      <label><span className="field-label">Chapter</span><input className="field2" value={ref} onChange={(e) => setRef(e.target.value)} aria-invalid={!r} /></label>
      {!r && <p className="hint" role="alert">We can't find that chapter. Try something like Luke 19.</p>}
      <fieldset><legend className="field-label">How long have you got?</legend><div className="chip-row">{LENGTHS.map((l) => <button key={l.id} type="button" className="chip" aria-pressed={length === l.id} onClick={() => { tap(); setLength(l.id); }}>{l.label}</button>)}</div></fieldset>
      <button className="btn-sunset block" disabled={!r || busy || paused}>Start and lead</button></form>
    {done.length > 0 && <Fold icon={BookOpen} title="Finished studies"><div className="group">{done.map((s) => <Go key={s.id} icon={BookOpen} label={s.ref} sub={say(s)} onClick={() => open(s.id)} />)}</div></Fold>}
    <Older all={all} max={max} label="Show older studies" onMore={() => setMax(max + STUDY_PAGE)} />
  </section>;
}

// ---- Group goals (STU-103)
function Goals({ g }: P) {
  const all = useWatch<Goal[]>((cb, no) => watchGoals(g.id, cb, no), g.id);
  const [book, setBook] = useState('Mark'), [busy, setBusy] = useState(false), paused = useContext(Paused);
  const list = all && all !== 'err' ? all : [], going = list.some((x) => x.book === book);
  return <section className="stack" aria-label="Goals">
    <p className="hint">Read a book between you. Tick a chapter when you've read it. Nobody can see who ticked what, so there's nobody to be behind.</p>
    <Reach v={all} what="your goals" />
    {list.map((x) => <div key={x.book} className="tg-goal">
      <Head icon={BookOpen} title={x.book} /><p role="status">{goalLine(x)}</p>
      <div className="tg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (new Set(x.read).size / x.total) * 100)}%` }} /></div>
      <Fold icon={Check} title={`Chapters of ${x.book}`} defaultOpen={x.total <= 30}><div className="tg-chaps" role="group" aria-label={`Chapters of ${x.book}`}>{Array.from({ length: x.total }, (_, i) => i + 1).map((n) => <button key={n} aria-pressed={x.read.includes(n)} disabled={paused} aria-label={`Chapter ${n}`} onClick={() => { tap(); void attempt(() => tickGoal(g.id, x.book, n, !x.read.includes(n))); }}>{n}</button>)}</div></Fold>
      <button className="link" disabled={paused} onClick={() => { if (window.confirm(`Stop reading ${x.book} together? The ticks go for everyone.`)) void attempt(() => dropGoal(g.id, x.book)); }}><X size={15} aria-hidden="true" />Stop this one</button>
    </div>)}
    {all && all !== 'err' && <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (busy || going) return; setBusy(true); if (await attempt(() => startGoal(g.id, book, chaptersIn(book)))) notify(`${book} it is.`); setBusy(false); }}><Head icon={Plus} title="Pick a book" />
      <label><span className="field-label">Book</span><select className="field2" value={book} onChange={(e) => setBook(e.target.value)}>{BOOKS.map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}</select></label>
      <button className="btn block" disabled={busy || going || paused}>{going ? `You're already reading ${book}` : 'Read it together'}</button></form>}
  </section>;
}

// ---- The quiet room (STU-107, SUP-002). No microphone, no camera, no minutes kept (STU-105).
function Quiet({ g, uid }: P) {
  const all = useWatch<Chair[]>((cb, no) => watchQuiet(g.id, cb, no), g.id);
  const [now, setNow] = useState(() => Date.now()), [busy, setBusy] = useState(false), paused = useContext(Paused);
  const chairs = all && all !== 'err' ? all : [], here = seated(chairs, now).filter((c) => g.memberIds.includes(c.uid)), mine = here.find((c) => c.uid === uid);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 15_000); return () => window.clearInterval(t); }, []);
  useEffect(() => { setNow(Date.now()); }, [all]);
  // A chair whose time has passed is swept up by whoever is looking.
  const stale = chairs.filter((c) => c.until < now - 60_000).map((c) => c.uid).join();
  useEffect(() => { if (stale && navigator.onLine) stale.split(',').forEach((u) => { getUp(g.id, u).catch(() => undefined); }); }, [stale]);
  // My own round just ended while I was looking.
  const until = mine?.until;
  useEffect(() => { if (!until) return; const t = window.setTimeout(() => { setNow(Date.now()); notify("That's time. Stay, stretch, or go and make tea."); }, Math.max(0, until - Date.now())); return () => window.clearTimeout(t); }, [until]);
  const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const act = async (f: () => Promise<unknown>) => { if (busy) return; tap(); setBusy(true); await attempt(f); setBusy(false); };
  return <section className="stack" aria-label="Quiet room">
    <p className="hint">Sit and study at the same time, without talking. No microphone, no camera. It only shows who's here and until when.</p>
    <Reach v={all} what="the quiet room" />
    {all && all !== 'err' && <>
      <div role="status">{here.length ? <ul className="tg-chairs">{here.map((c) => <li key={c.uid}><Armchair size={22} aria-hidden="true" /><span><b>{c.uid === uid ? 'You' : g.names[c.uid]}</b> until {clock(c.until)}</span></li>)}</ul> : <p>Every chair is empty. Somebody has to sit down first.</p>}</div>
      {mine ? <><p>About {minsLeft(mine.until, now)} {minsLeft(mine.until, now) === 1 ? 'minute' : 'minutes'} left. Go and open your Bible. Your chair is kept.</p><div className="btn-row"><button className="btn quiet" disabled={busy} onClick={() => void act(() => getUp(g.id, uid))}>Get up now</button></div></>
        : <fieldset className="stack"><legend className="field-label">Sit down for</legend><div className="btn-row">{QUIET_MINS.map((n) => <button key={n} type="button" className="btn" disabled={busy || paused} onClick={() => void act(() => sitDown(g.id, uid, n))}>{n} minutes</button>)}</div></fieldset>}
    </>}
  </section>;
}
