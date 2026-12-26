// Watch and listen parties (MED-060, MED-061, MED-065, MED-066) for the Partners and Circles someone already has: the same
// invite link, the same 18+ check, the same chat and reporting. The video plays in YouTube's own player on every phone;
// only "where we are" is shared. Nothing is drawn over the player, and nobody's sound starts without their own tap.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Clapperboard, Crown, Flag, HeartHandshake, Link2, LogOut, MessageCircle, MoreHorizontal, Music2, Pin, Plus, Power, RefreshCw, Search, Send, SkipForward, Users, X } from 'lucide-react';
import { REPORT_REASONS, blockedReason, getGroup, report, send, watchGroups, watchMessages, type Group, type Message } from '../../lib/chat';
import { SEED, listMedia, lookUp, matches } from '../../lib/content/catalog';
import { parseLink, thumbUrl } from '../../lib/content/embeds';
import { VIDEOS } from '../../lib/media';
import { FAULT_TEXT, type MediaPlayer, type PlayFault, type PlayState } from '../../lib/content/player';
import { MAX_ASKS, REACTIONS, REACT_MS, clock, embedOf, follow, hostGone, hostMoved, lineUp, pinRef, quietAt, readPin, seats, target, trackOf, waiting, type Party as TParty, type Reaction, type Track } from '../../lib/content/party';
import { ask, comeIn, endParty, getUp, nameOf, partiesIn, passOver, playNext, putOn, react, serverNow, setHow, startParty, takeOver, tell, unask, vote, watchParty, type Named } from '../../lib/content/partyCloud';
import { usePersist } from '../../lib/store';
import { Head, Row, Seg, Sheet, notify, tap } from '../../ui/kit';
import { Go, Page } from '../study/bits';
import { offline, useMember, useWatch } from '../study/useMember';
import { SanctionNote, holdsBack, useSanction } from '../connect/Sanction';
import { Thumb, YouTubeFrame } from './Player';

const FAILED = "That didn't go through. Try again in a bit.";
const attempt = async (f: () => Promise<unknown>) => { if (offline()) return false; try { await f(); return true; } catch { notify(FAILED); return false; } };
/** Draws again when the host's time is up, a second late so the rules agree (they go by the server's clock). */
function useHostDeadline(until: number) {
  const [n, again] = useState(0);
  useEffect(() => { const left = until + 1000 - serverNow(); if (left <= 0) return; const i = window.setTimeout(() => again((x) => x + 1), left); return () => window.clearTimeout(i); }, [until, n]);
}
/** Firestore holds a write until there's signal, so a phone with none would wait here for good. */
const soon = <T,>(p: Promise<T>, ms = 10_000) => Promise.race([p, new Promise<never>((_, no) => { window.setTimeout(() => no(new Error('No answer')), ms); })]);
const who = (g: Group, u: string, me: string) => u === me ? 'You' : g.names[u] ?? 'Someone who left';
const WORD = { listen: { one: 'song', party: 'Listen party' }, watch: { one: 'video', party: 'Watch party' } } as const;

export default function Party() {
  const [params] = useSearchParams(), go = useNavigate(), m = useMember(), gid = params.get('g');
  if (m.state !== 'ready') return <Page title="Together" hint="The same song or video at the same time, with a friend or a Circle of up to twelve.">
    {m.state === 'loading' ? <p className="hint" role="status">Loading…</p>
      : m.state === 'off' ? <p className="hint">This needs the online part of the app, which isn't switched on in this build yet.</p>
      : m.state === 'young' ? <p className="hint">Parties are for grown-ups, 18 and up. Everything else in Content is all yours.</p>
      : m.state === 'unreachable' ? <><p className="hint" role="status">We couldn't reach your account just now, so we can't open parties. Check your connection.</p><button className="btn quiet block" onClick={m.retry}>Try again</button></>
      : <button className="btn-sunset block" onClick={() => go('/connect/partners')}>Set up Partners and Circles</button>}
  </Page>;
  return gid ? <Room key={gid} gid={gid} uid={m.uid} /> : <Pick uid={m.uid} />;
}

function Pick({ uid }: { uid: string }) {
  const groups = useWatch<Group[]>((cb, no) => watchGroups(uid, cb, no), uid), go = useNavigate(), [params] = useSearchParams();
  const [on, setOn] = useState<Record<string, TParty>>({});
  const list = groups && groups !== 'err' ? groups : [], ids = list.map((g) => g.id).join();
  useEffect(() => { let live = true; if (ids) partiesIn(ids.split(',')).then((x) => live && setOn(x)).catch(() => {}); return () => { live = false; }; }, [ids]);
  const v = params.get('v'), k = params.get('k');
  return <Page title="Together" hint="Who's coming?" back={() => go('/content')}>
    {groups === null ? <p className="hint" role="status">Loading…</p> : groups === 'err' ? <p className="hint">We couldn't fetch your groups. Check your connection, then open this again.</p>
      : list.length ? <div className="group">{list.map((g) => { const p = on[g.id], now = p && !hostGone(p, g.memberIds, serverNow());
        return <Go key={g.id} icon={g.kind === 'partner' ? HeartHandshake : Users} label={g.name} to={`/content/party?g=${g.id}${v ? `&v=${v}${k ? `&k=${k}` : ''}` : ''}`}
          sub={now ? `${WORD[p.kind].party} on now, hosted by ${who(g, p.host, uid)}` : g.memberIds.filter((x) => x !== uid).map((x) => g.names[x]).join(', ') || 'Waiting for someone to join'} />; })}</div>
      : <><p>Nobody here yet. Parties are better with people.</p><button className="btn-sunset block" onClick={() => go('/connect/partners')}>Start a Partner or a Circle</button></>}
  </Page>;
}

type P = { g: Group; uid: string };
function Room({ gid, uid }: { gid: string; uid: string }) {
  const go = useNavigate(), [params] = useSearchParams();
  const [g, setG] = useState<Group | null | undefined | 'err'>(undefined);
  const standing = useSanction(uid), held = holdsBack(standing);
  // Which party I tapped to go into, by when it began. 'mine' is one I have just started, until the server says when that was.
  const [entered, setInside] = useState<number | 'mine' | null>(null);
  useEffect(() => { if (held) setInside(null); }, [held]); // once it lifts they choose to come back in, so sound never starts by itself
  useEffect(() => { let live = true; getGroup(gid).then((x) => live && setG(x)).catch(() => live && setG('err')); return () => { live = false; }; }, [gid]);
  const p = useWatch<TParty | { off: true }>((cb, no) => watchParty(gid, (x) => cb(x ?? { off: true }), no), gid);
  const over = !!p && p !== 'err' && 'off' in p;
  const nowOn = p && p !== 'err' && !('off' in p) ? p : null, inside = !!nowOn && (entered === 'mine' || entered === nowOn.began);
  // Every party is a new invitation, one started over this one included: they tap to go in, or sound would start by itself.
  useEffect(() => { if (over) setInside(null); }, [over]);
  useEffect(() => { if (entered === 'mine' && nowOn?.mark) setInside(nowOn.began); }, [entered, nowOn?.mark, nowOn?.began]);
  const stranger = !!g && g !== 'err' && !g.memberIds.includes(uid);
  useEffect(() => { if (stranger) go(`/connect/partners?join=${gid}`, { replace: true }); }, [stranger, gid, go]);
  // Someone who joined the group since I opened this has no name yet: fetch the group again.
  const unknown = !!g && g !== 'err' && !!p && p !== 'err' && !('off' in p) && Object.keys(p.here).some((u) => !g.memberIds.includes(u));
  useEffect(() => { if (unknown) getGroup(gid).then((x) => x && setG(x)).catch(() => {}); }, [unknown, gid]);
  const back = () => go('/content/party');
  if (g === null) return <Page title="Together" back={back}><p className="hint">This group doesn't exist any more.</p></Page>;
  if (g === 'err' || p === 'err') return <Page title="Together" back={back}><p className="hint">We couldn't open this party. Check your connection, then try again.</p></Page>;
  // One of mine the server hasn't answered for yet has no start time to go in by, so there's no door until it has.
  if (!g || !p || stranger || !standing.known || (!('off' in p) && !p.mark)) return <Page title="Together" back={back}><p className="hint" role="status">Loading…</p></Page>;
  // SAFE-005: a pause takes effect at once, even mid-party, and not knowing isn't the same as all clear.
  if (held) return <Page title={g.name} back={back}><SanctionNote of={standing} />{!standing.failed && <p className="hint">Parties are part of chat, so they open again when chat does.</p>}</Page>;
  const k = params.get('k'), as = k === 'listen' || k === 'watch' ? k : undefined;
  if ('off' in p) return <Start g={g} uid={uid} first={params.get('v')} as={as} back={back} onStart={() => setInside('mine')} />;
  if (inside) return <Live p={p} g={g} uid={uid} onLeave={() => { setInside(null); go('/content/party'); }} />;
  return <Door p={p} g={g} uid={uid} first={params.get('v')} as={as} back={back} onIn={() => { tap(); setInside(p.began); }} onStart={() => setInside('mine')} />;
}

function useName(t: Track): Named | null {
  const [n, setN] = useState<{ id: string; is: Named | null }>({ id: '', is: null });
  useEffect(() => { let live = true; nameOf(t).then((is) => live && setN({ id: t.id, is })); return () => { live = false; }; }, [t.id, t.kind]);
  return n.id === t.id ? n.is : null;
}

/** The tap here is what lets the sound start, and why nothing plays before it. */
function Door({ p, g, uid, first, as, back, onIn, onStart }: P & { p: TParty; first: string | null; as?: TParty['kind']; back: () => void; onIn: () => void; onStart: () => void }) {
  const name = useName(p.track), here = seats(p, g.memberIds), gone = hostGone(p, g.memberIds, serverNow()), [anew, setAnew] = useState(false);
  useHostDeadline(quietAt(p));
  if (anew) return <Start g={g} uid={uid} first={first} as={as} back={() => setAnew(false)} onStart={onStart} />;
  return <Page title={g.name} back={back} className="wp-page">
    <div className="wp-door"><Thumb embed={embedOf(p.track)} music={p.kind === 'listen'} />
      <h2>{name?.title ?? WORD[p.kind].party}</h2>{name?.by && <p>{name.by}</p>}</div>
    <p className="hint">{gone ? 'The host has gone. You can pick it up from here.' : `${who(g, p.host, uid)} ${p.host === uid ? 'are' : 'is'} hosting. ${here.length > 1 ? `Here now: ${here.map((u) => who(g, u, uid)).join(', ')}.` : ''}`}</p>
    <button className="btn-sunset block" onClick={onIn}>{gone ? 'Go in' : 'Join in'}</button>
    {gone && <button className="btn quiet block" onClick={() => { tap(); setAnew(true); }}>Start something new instead</button>}
    <p className="row-sub">Sound starts when you go in. The video comes from YouTube, which may show ads and uses your data.</p>
  </Page>;
}

/** `as` is what they chose on the way here, to listen or to watch. Without it, one of our own songs means listen. */
function Start({ g, uid, first, as, back, onStart }: P & { first: string | null; as?: TParty['kind']; back: () => void; onStart: () => void }) {
  const song = SEED.some((s) => s.id === first);
  const [kind, setKind] = useState<TParty['kind']>(as ?? (first && !song ? 'watch' : 'listen')), [how, setHowTo] = useState<TParty['how']>('dj');
  const [track, setTrack] = useState<Track | null>(first ? trackOf({ platform: 'youtube', kind: 'video', id: first }) : null), [picking, setPicking] = useState(false), [busy, setBusy] = useState(false);
  const one = WORD[kind].one;
  const start = async () => {
    if (!track || busy) return; tap(); setBusy(true);
    const ok = await attempt(() => startParty(g.id, uid, { kind, how, track }));
    setBusy(false); if (!ok) return;
    onStart();
    send(g.id, uid, `I've started a ${WORD[kind].party.toLowerCase()}. Come through.`).catch(() => notify('The party is on, but the chat message didn\'t send. Tell them yourself.'));
  };
  return <Page title={g.name} hint="Nothing on yet. Put something on." back={back} className="wp-page">
    <Seg label="Kind of party" value={kind} onChange={(k) => { setKind(k); setTrack(null); }} options={[{ id: 'listen', label: 'Listen', icon: Music2 }, { id: 'watch', label: 'Watch', icon: Clapperboard }]} />
    <section className="stack" aria-label={`First ${one}`}>
      {track ? <Chosen t={track} music={kind === 'listen'} onChange={() => setPicking(true)} /> : <button className="btn block" onClick={() => setPicking(true)}><Plus size={17} aria-hidden="true" />Pick the first {one}</button>}
    </section>
    <fieldset className="stack"><legend className="field-label">Who picks what's next?</legend>
      <Seg label="Who picks what's next" value={how} onChange={setHowTo} options={[{ id: 'dj', label: 'I do' }, { id: 'vote', label: 'We vote' }]} />
      <p className="row-sub">{how === 'dj' ? 'Everyone can ask for things. Yours go first.' : 'Everyone asks, everyone votes, and the one with the most votes plays next.'}</p></fieldset>
    <button className="btn-sunset block" disabled={!track || busy} onClick={start}>Start the party</button>
    <p className="row-sub">Your group gets a message in the chat. Everyone's phone plays it from YouTube, which may show ads and uses data.</p>
    <PickSheet open={picking} kind={kind} onClose={() => setPicking(false)} onPick={(t) => { setTrack(t); setPicking(false); }} live />
  </Page>;
}
function Chosen({ t, music, onChange }: { t: Track; music: boolean; onChange: () => void }) {
  const n = useName(t);
  return <button className="pod-row track" onClick={() => { tap(); onChange(); }}><Thumb embed={embedOf(t)} music={music} /><span><b>{n?.title ?? 'From YouTube'}</b><span>{n?.by ? `${n.by}. ` : ''}Tap to change</span></span></button>;
}

/** What Verse lists already, or any YouTube link. YouTube says whether a link may play here. */
function PickSheet({ open, kind, live, onClose, onPick }: { open: boolean; kind: TParty['kind']; live?: boolean; onClose: () => void; onPick: (t: Track) => void }) {
  type Item = { track: Track; title: string; by: string; tag: string };
  type Pickable = Omit<Item, 'track'> & { track: Track | null };
  const [listed, setListed] = useState<Item[]>([]), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const turn = useRef(0), drop = () => { turn.current++; setBusy(false); }; // a link still being checked counts for nothing once they've moved on
  useEffect(() => { drop(); if (!open) return; setQ(''); setProblem(''); let on = true;
    listMedia().catch(() => []).then((m) => { if (!on) return;
      const all: Pickable[] = [...m, ...SEED].filter((i) => i.section === (kind === 'listen' ? 'music' : 'watch')).map((i) => ({ ...i, track: trackOf(i) }));
      const films: Pickable[] = kind === 'watch' ? VIDEOS.map((v) => ({ track: { kind: 'video', id: v.id }, title: v.title, by: v.by, tag: v.note })) : [];
      const seen = new Set<string>();
      setListed([...all, ...films].filter((i): i is Item => !!i.track && !seen.has(i.track.id) && !!seen.add(i.track.id)));
    });
    return () => { on = false; }; }, [open, kind]);
  const link = /^https?:|youtu\.?be/i.test(q.trim()), shown = link ? [] : listed.filter((i) => matches(i, q));
  const add = async () => {
    const e = parseLink(/^https?:/i.test(q.trim()) ? q : `https://${q.trim()}`), t = trackOf(e);
    if (e?.kind === 'playlist') return setProblem('Playlists can\'t stay in step on every phone. Paste one video at a time.');
    if (!t || (t.kind === 'channel' && !live)) return setProblem('That isn\'t a link to one YouTube video.');
    if (t.kind === 'channel') return onPick(t);
    if (offline()) return;
    const mine = ++turn.current; setBusy(true);
    const r = await lookUp(`https://www.youtube.com/watch?v=${t.id}`).catch(() => ({ problem: FAILED }));
    if (mine !== turn.current) return;
    setBusy(false);
    if ('problem' in r) setProblem(r.problem); else onPick(t);
  };
  return <Sheet open={open} onClose={onClose} title={kind === 'listen' ? 'Pick a song' : 'Pick a video'} icon={kind === 'listen' ? Music2 : Clapperboard} tall>
    <form className="stack wp-pick" onSubmit={(e) => { e.preventDefault(); if (link) void add(); }}>
      <label className="con-search"><Search size={18} aria-hidden="true" /><input className="field2" type="search" aria-label="Search, or paste a YouTube link" placeholder="Search, or paste a YouTube link" value={q} onChange={(e) => { setQ(e.target.value); setProblem(''); drop(); }} /></label>
      {problem && <p className="row-sub warn" role="alert">{problem}</p>}
      {link && <button className="btn block" disabled={busy}>{busy ? 'Checking with YouTube…' : 'Use this link'}</button>}
      <div className="pod-list">{shown.map((i) => <button type="button" key={i.track.id} className="pod-row track" onClick={() => { tap(); drop(); onPick(i.track); }}>
        <Thumb embed={embedOf(i.track)} music={kind === 'listen'} /><span><b>{i.title}</b><span>{[i.by, i.tag].filter(Boolean).join(', ')}</span></span></button>)}</div>
      {!link && !shown.length && <p className="hint">{q ? `Nothing listed for "${q}". Paste its YouTube link instead.` : 'Paste a YouTube link to start.'}</p>}
    </form>
  </Sheet>;
}

/** Keeps the screen on while a party plays: a locked phone stops YouTube. */
function useAwake() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null, off = false;
    const wake = async () => { if (document.hidden || !('wakeLock' in navigator)) return; try { const l = await navigator.wakeLock.request('screen'); if (off) void l.release(); else lock = l; } catch { /* low battery, or not allowed: the party still plays */ } };
    void wake(); document.addEventListener('visibilitychange', wake);
    return () => { off = true; document.removeEventListener('visibilitychange', wake); void lock?.release().catch(() => {}); };
  }, []);
}

function Live({ p, g, uid, onLeave }: P & { p: TParty; onLeave: () => void }) {
  const go = useNavigate(), host = p.host === uid, one = WORD[p.kind].one;
  const [first, setFirst] = useState(p.track); // the iframe's own address; later videos load into the same player
  const [still, setStill] = useState(false); // set with the address, never on its own: a new address reloads the player
  const [from, setFrom] = useState(0); // open where the party is: a host who comes back or tries again mustn't take everyone to the start
  // Taking my seat also sets this phone's clock by the server's. No player until that's done: a host whose phone is a minute
  // fast would open a minute ahead, and take everyone there.
  const [seat, setSeat] = useState<'taking' | 'mine' | 'failed'>('taking'), [tries, setTries] = useState(0);
  const [fault, setFault] = useState<{ n: number; why: PlayFault } | null>(null);
  const [held, setHeld] = useState(false), [slow, setSlow] = useState(false), [, again] = useState(0);
  const [sheet, setSheet] = useState<'pick' | 'more' | null>(null), [rest, setRest] = useState(false);
  const pl = useRef<MediaPlayer | null>(null), st = useRef<PlayState>('loading');
  const now = useRef({ p, host, held }); now.current = { p, host, held };
  const mem = useRef({ n: p.n, id: p.track.id, fix: 0, told: 0, next: -1, since: Date.now() });
  const name = useName(p.track), line = lineUp(p, g.memberIds), gone = !host && hostGone(p, g.memberIds, serverNow());
  /** Whether the next video waits instead of playing: I paused mine, or the host has paused everyone's. */
  const waits = (p: TParty) => now.current.held || (p.host !== uid && !p.playing);
  const spot = (p: TParty) => p.track.kind === 'video' ? target(p, serverNow()) : 0;
  useAwake(); useHostDeadline(quietAt(p));

  // My seat: taken on the way in, and again if the party was restarted. Given back on the way out.
  const lost = seat === 'mine' && !p.here[uid];
  const seated = useRef(true); useEffect(() => { seated.current = true; return () => { seated.current = false; }; }, []); // leaving stops it trying, or it would sit me down again
  useEffect(() => { if (lost) comeIn(g.id, uid, now.current.p, () => seated.current).catch(() => {}); }, [lost, g.id, uid]);
  useEffect(() => { let live = true, waiting = true; setSeat('taking');
    const into = now.current.p, going = comeIn(g.id, uid, into, () => waiting);
    soon(going).then(() => { if (!live) return;
      const { p } = now.current; mem.current.n = p.n; mem.current.id = p.track.id; mem.current.since = Date.now();
      setFirst(p.track); setFrom(spot(p)); setStill(waits(p)); setSeat('mine');
    }).catch(() => { waiting = false; if (!live) return; setSeat('failed');
      // I may have a seat all the same, so the others would see me there and a host would seem to be in. Give it back once that has
      // settled, unless I've tried again or left by then: a new try has its own seat, and leaving clears it anyway.
      void going.catch(() => {}).then(() => { if (live) return getUp(g.id, uid, into, ['here']); }).catch(() => {});
    });
    return () => { live = waiting = false; }; }, [g.id, uid, tries]);
  useEffect(() => {
    const bye = () => { void getUp(g.id, uid, now.current.p).catch(() => {}); };
    window.addEventListener('pagehide', bye);
    return () => { window.removeEventListener('pagehide', bye); bye(); };
  }, [g.id, uid]);

  // A player told to jump or change video can say "paused" on its way to playing. So while it has been asked to play and
  // hasn't yet, a pause is only theirs if it lasts. Nothing else is asked of it meanwhile, or that would undo their pause.
  const asked = useRef(false), pausing = useRef(0);
  const unsure = () => { window.clearTimeout(pausing.current); pausing.current = 0; };
  /** Known at once, not on the next draw: a check in between would press play again. */
  const hold = (on: boolean) => { now.current.held = on; setHeld(on); };
  const step = (news = false) => {
    const { p, host, held } = now.current, x = pl.current, m = mem.current, t = serverNow();
    setSlow(st.current === 'loading' && p.playing && Date.now() - m.since > 8000);
    if (!x || pausing.current) return;
    const me = { state: st.current, pos: x.position(), dur: x.duration() };
    if (host) {
      if (me.state === 'ended') {
        if (m.next === p.n) return;
        if (lineUp(p, g.memberIds).length) { m.next = p.n; const again = () => { if (m.next === p.n) m.next = -1; }; playNext(g.id, p).then((on) => { if (!on) again(); }, again); }
        else if (p.playing) tell(g.id, p, false, me.dur, me.dur).catch(() => {});
      } else if (hostMoved(p, me, t) && Date.now() - m.told > ((me.state === 'playing') === p.playing ? 2500 : 800)) {
        m.told = Date.now(); tell(g.id, p, me.state === 'playing', me.pos, me.dur).catch(() => {});
      }
      return;
    }
    const move = follow(p, me, t, m.fix, held, news);
    if (move.do === 'none') return;
    asked.current = move.do !== 'pause';
    if (move.to !== undefined) { x.seek(move.to); m.fix = t; }
    if (move.do === 'play') x.play(); else if (move.do === 'pause') x.pause();
  };
  const run = useRef(step); run.current = step;
  useEffect(() => unsure, []);
  useEffect(() => { const i = window.setInterval(() => run.current(), 1000); return () => window.clearInterval(i); }, []);
  // What the host just did reaches this phone's player at once, not on the next tick.
  useEffect(() => {
    const m = mem.current;
    // A party started over an old one counts from nought again, so the number alone doesn't say it's the same video.
    if (m.n !== p.n || m.id !== p.track.id) {
      m.n = p.n; m.id = p.track.id; m.next = -1; m.fix = 0; m.since = Date.now(); asked.current = true; unsure(); st.current = 'loading'; setFault(null);
      // Someone who paused their own phone gets the new one waiting, not playing (they tap Catch up). So does everyone while the host has it paused.
      if (first.kind === 'video' && p.track.kind === 'video' && pl.current && !fault) pl.current[waits(p) ? 'cue' : 'load'](p.track.id, spot(p));
      else { pl.current = null; setFrom(spot(p)); setStill(waits(p)); setFirst(p.track); }
    } else { m.fix = 0; if (p.playing && st.current === 'loading') m.since = Date.now(); run.current(true); } // news from the host is always followed at once
  }, [p.n, p.track.id, p.playing, p.at]);
  useEffect(() => { if (host) hold(false); }, [host]);
  // Reactions fade by themselves.
  useEffect(() => { const i = window.setTimeout(() => again((x) => x + 1), REACT_MS); return () => window.clearTimeout(i); }, [p.here]);

  const onState = (s: PlayState) => {
    const was = st.current; st.current = s; unsure();
    if (s !== 'loading') setSlow(false); else if (was !== 'loading') mem.current.since = Date.now();
    const { p, host } = now.current;
    if (!host && s === 'paused' && p.playing) {
      if (!asked.current) hold(true); // they paused it themselves
      else pausing.current = window.setTimeout(() => { pausing.current = 0; asked.current = false; if (now.current.p.playing && !now.current.host) hold(true); else run.current(true); }, 600);
    }
    if (s === 'playing') { asked.current = false; hold(false); }
    if (host) run.current();
  };
  const catchUp = () => { tap(); hold(false); mem.current.fix = 0; run.current(true); };
  const next = (id: string) => { tap(); void attempt(() => putOn(g.id, p, { kind: 'video', id })); };
  const pin = async () => {
    tap(); const at = pl.current?.position() ?? target(p, serverNow()), long = `Pinned ${clock(at)}${name ? ` in ${name.title}` : ''}`;
    if (await attempt(() => send(g.id, uid, blockedReason(long) ? `Pinned ${clock(at)}` : long, pinRef(p.track.id, at), 'pin'))) notify(`Pinned ${clock(at)} in the chat.`);
  };
  const say = (r: Reaction) => { if (rest) return; tap(); setRest(true); window.setTimeout(() => setRest(false), 1500); void attempt(() => react(g.id, uid, r, p)); };
  const invite = async () => {
    const url = `${location.origin}/content/party?g=${g.id}`, text = `Come ${p.kind === 'listen' ? 'listen' : 'watch'} with ${g.name} on Verse`;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(url); notify('Link copied. Send it to them however you like.'); } } catch { /* share sheet closed */ }
  };
  const full = waiting(p, uid).length >= MAX_ASKS;
  const askFor = (t: Track) => { setSheet(null); if (t.kind !== 'video') return;
    void attempt(async () => { const no = await ask(g.id, uid, t.id, p); if (no) notify(no === 'played' ? 'That one has already had its turn.' : `You have ${MAX_ASKS} waiting. Another place opens when one plays.`); }); };
  const cover = thumbUrl(embedOf(p.track)), here = seats(p, g.memberIds), t = serverNow();

  return <div className="scr st wp"><div className="wp-glow" aria-hidden="true" style={cover ? { backgroundImage: `url(${cover})` } : undefined} /><div className="scr-in">
    <header className="wp-top"><h1>{g.name}</h1>
      <button className="ibtn" aria-label="Invite someone" onClick={invite}><Link2 size={20} /></button>
      {host && <button className="ibtn" aria-label="Host options" onClick={() => setSheet('more')}><MoreHorizontal size={20} /></button>}
      <button className="ibtn" aria-label="Leave the party" onClick={() => { tap(); onLeave(); }}><LogOut size={20} /></button></header>

    <div className="player">{seat !== 'mine' ? <div className="player-fault" role={seat === 'failed' ? 'alert' : 'status'}><p>{seat === 'failed' ? 'We couldn\'t get you in. Check your connection, then try again.' : 'Finding your place…'}</p>
        {seat === 'failed' && <button className="btn" onClick={() => { tap(); setTries((n) => n + 1); }}><RefreshCw size={16} aria-hidden="true" />Try again</button>}</div>
      : fault?.n === p.n ? <div className="player-fault" role="alert"><p>{FAULT_TEXT[fault.why]}{fault.why === 'other' ? '' : host ? ' Play the next one.' : ' Hang on for the next one.'}</p>
        {fault.why === 'other' && <button className="btn" onClick={() => { tap(); pl.current = null; st.current = 'loading'; mem.current.since = Date.now(); mem.current.fix = 0; setFrom(spot(p)); setStill(waits(p)); setFirst(p.track); setFault(null); }}><RefreshCw size={16} aria-hidden="true" />Try again</button>}</div>
      : <YouTubeFrame key={`${first.kind}-${first.id}`} embed={embedOf(first)} start={from} wait={still} title={name?.title ?? WORD[p.kind].party} onReady={(x) => { pl.current = x; run.current(still); /* the host may have pressed play while it was loading */ }} onState={onState} onFault={(why) => { pl.current = null; st.current = 'loading'; setFault({ n: now.current.p.n, why }); }}
        onDeaf={() => { pl.current = null; st.current = 'loading'; setFault({ n: now.current.p.n, why: 'other' }); }} />}</div>
    <div className="wp-now"><div><h2>{name?.title ?? 'From YouTube'}</h2>{name?.by && <p>{name.by}</p>}</div>
      {p.track.kind === 'video' && <button className="ibtn" aria-label="Pin this moment" onClick={pin}><Pin size={20} /></button>}</div>

    <div role="status" className="wp-say">
      {gone ? <><p>The host has gone quiet.</p><button className="btn" onClick={() => { tap(); void attempt(() => takeOver(g.id, uid, pl.current?.position() ?? 0, p)); }}><Crown size={16} aria-hidden="true" />Take over as host</button></>
        : held && p.playing ? <><p>You paused it. The others carried on.</p><button className="btn" onClick={catchUp}><RefreshCw size={16} aria-hidden="true" />Catch up</button></>
        : slow && seat === 'mine' && !held ? <p>Not playing yet? Tap play on the video. An ad may be finishing.</p>
        : !p.playing && !host ? <p>{who(g, p.host, uid)} paused it.</p> : null}
    </div>

    <ul className="wp-seats" aria-label="Here now">{here.map((u) => { const s = p.here[u], r = s.r && t - s.at < REACT_MS ? REACTIONS[s.r] : null;
      return <li key={u} className={r ? 'lit' : undefined}><span className="wp-face" aria-hidden="true">{(g.names[u] ?? '?').slice(0, 1)}</span><b>{who(g, u, uid)}</b>
        <span>{r ?? (u === p.host ? 'Host' : '')}</span></li>; })}</ul>
    <p className="sr-only" role="status">{here.filter((u) => u !== uid && p.here[u].r && t - p.here[u].at < REACT_MS).map((u) => `${who(g, u, uid)}: ${REACTIONS[p.here[u].r!]}`).join('. ')}</p>
    <div className="rail-x" role="group" aria-label="React">{(Object.keys(REACTIONS) as Reaction[]).map((r) => <button key={r} className="chip" aria-disabled={rest} onClick={() => say(r)}>{REACTIONS[r]}</button>)}</div>

    <section className="stack" aria-labelledby="wp-next">
      <Head id="wp-next" icon={p.kind === 'listen' ? Music2 : Clapperboard} title="Up next" />
      {line.length === 0 ? <p className="hint">Nothing lined up. {host ? 'Add something' : `Ask for a ${one}`}, or this ends when it ends.</p>
        : <ol className="wp-line">{line.map((a) => <Next key={a.id} a={a} p={p} g={g} uid={uid} host={host} onPlay={() => next(a.id)} />)}</ol>}
      <div className="btn-row">
        <button className="btn quiet" disabled={full} onClick={() => { tap(); setSheet('pick'); }}><Plus size={16} aria-hidden="true" />{host ? `Add a ${one}` : `Ask for a ${one}`}</button>
        {host && line[0] && <button className="btn quiet" onClick={() => next(line[0].id)}><SkipForward size={16} aria-hidden="true" />Play next</button>}
      </div>
      {full && <p className="row-sub">You have {MAX_ASKS} waiting. Another place opens when one plays.</p>}
    </section>

    <Chat g={g} uid={uid} playing={host ? p.track.id : undefined} jump={(s) => { tap(); pl.current?.seek(s); }} />
    <button className="btn quiet block" onClick={() => go(`/connect/partners?g=${g.id}`)}><MessageCircle size={16} aria-hidden="true" />Open the full chat</button>
    <p className="row-sub">Played by YouTube, which may show ads. It stops if your screen locks. Captions are on where the channel has them.</p>

    <PickSheet open={sheet === 'pick'} kind={p.kind} onClose={() => setSheet(null)} onPick={askFor} />
    <Sheet open={sheet === 'more'} onClose={() => setSheet(null)} title="Host options" icon={Crown}>
      <div className="stack wp-more"><Seg label="Who picks what's next" value={p.how} onChange={(h) => void attempt(() => setHow(g.id, h, p))} options={[{ id: 'dj', label: 'I do' }, { id: 'vote', label: 'We vote' }]} />
        <div className="group"><Row icon={Power} tint="gold" label="End the party for everyone" onClick={async () => { setSheet(null); if (await attempt(() => endParty(g.id, p))) onLeave(); }} /></div>
        <p className="row-sub">If you only leave, someone else can take over.</p></div>
    </Sheet>
  </div></div>;
}

function Next({ a, p, g, uid, host, onPlay }: P & { a: ReturnType<typeof lineUp>[number]; p: TParty; host: boolean; onPlay: () => void }) {
  const n = useName({ kind: 'video', id: a.id }), title = n?.title ?? 'From YouTube', voted = p.votes[uid] === a.id, mine = a.by.includes(uid);
  return <li className="wp-item"><Thumb embed={embedOf({ kind: 'video', id: a.id })} music={p.kind === 'listen'} />
    <span className="wp-what"><b>{title}</b><span>{a.by.map((u) => who(g, u, uid)).join(', ')}{p.how === 'vote' && `, ${a.votes.length} ${a.votes.length === 1 ? 'vote' : 'votes'}`}</span></span>
    {p.how === 'vote' && <button className="chip" aria-pressed={voted} aria-label={`Vote for ${title}`} onClick={() => { tap(); void attempt(() => vote(g.id, uid, voted ? null : a.id, p)); }}><Check size={15} aria-hidden="true" />Vote</button>}
    {host && <button className="ibtn" aria-label={`Play ${title} now`} onClick={onPlay}><SkipForward size={18} /></button>}
    {(host || mine) && <button className="ibtn" aria-label={`Take ${title} off the list`} onClick={() => { tap(); void attempt(() => host && !(mine && a.by.length === 1) ? passOver(g.id, a.id, p) : unask(g.id, uid, a.id, p)); }}><X size={18} /></button>}
  </li>;
}

/** The group's own chat, newest 30. Reporting, hiding and number blocking work as they do there (SAFE-001, SAFE-003). */
function Chat({ g, uid, playing, jump }: P & { /** The video on now, if this phone may move it: only pins in that one can be gone to. */ playing?: string; jump: (s: number) => void }) {
  const all = useWatch<Message[]>((cb, no) => watchMessages(g.id, cb, no, 30), g.id);
  const [blocked, setBlocked] = usePersist<string[]>('chat-blocks', []);
  const [text, setText] = useState(''), [about, setAbout] = useState<Message | null>(null), log = useRef<HTMLDivElement>(null);
  const list = useMemo(() => all && all !== 'err' ? all.filter((m) => !blocked.includes(m.from)) : [], [all, blocked]), problem = blockedReason(text);
  useEffect(() => { const l = log.current; if (l) l.scrollTop = l.scrollHeight; }, [list.length]);
  const post = async (e: React.FormEvent) => { e.preventDefault(); const t = text.trim(); if (!t || problem) return; tap(); setText(''); if (!await attempt(() => send(g.id, uid, t))) notSent(t); };
  // One that didn't send goes back in the box, unless they have started another: then it waits beside it.
  const box = useRef(''); box.current = text;
  const [unsent, setUnsent] = useState<{ id: number; t: string }[]>([]), count = useRef(0); // numbered, because two can say the same
  const notSent = (t: string) => { if (box.current) { const id = ++count.current; setUnsent((x) => [...x, { id, t }]); } else setText(t); };
  const resend = async (m: { id: number; t: string }) => { tap(); setUnsent((x) => x.filter((y) => y.id !== m.id)); if (!await attempt(() => send(g.id, uid, m.t))) setUnsent((x) => [...x, m]); };
  return <section className="stack" aria-labelledby="wp-chat"><Head id="wp-chat" icon={MessageCircle} title="Chat" />
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it scrolls, so the keyboard must be able to reach it */}
    <div ref={log} className="wp-log" role="log" aria-live="polite" aria-label="Messages" tabIndex={0}>
      {all === 'err' ? <p className="hint">We couldn't fetch the chat.</p> : all === null ? <p className="hint">Loading…</p> : list.length === 0 && <p className="hint">Quiet so far. Say something.</p>}
      {list.map((m) => { const at = m.kind === 'pin' ? readPin(m.ref) : null; return <div key={m.id} className="wp-msg"><p><b>{who(g, m.from, uid)}</b> {m.hidden ? <i>Removed by a moderator.</i> : m.text}</p>
        {at && at.id === playing && !m.hidden && <button className="chip" onClick={() => jump(at.s)}>Go to {clock(at.s)}</button>}
        {m.from !== uid && !m.hidden && <button className="ibtn" aria-label={`Report or hide ${who(g, m.from, uid)}`} onClick={() => setAbout(m)}><MoreHorizontal size={16} /></button>}</div>; })}
    </div>
    <form className="wp-send" onSubmit={post}>
      <input className="field2" aria-label="Message" placeholder="Message" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="ibtn send" aria-label="Send" disabled={!text.trim() || !!problem}><Send size={20} /></button></form>
    {problem && <p className="row-sub warn" role="alert">{problem}</p>}
    {unsent.map((m) => <div key={m.id} className="stack" role="alert"><p className="row-sub warn">This didn't send: "{m.t}"</p><button className="btn quiet" onClick={() => void resend(m)}><RefreshCw size={16} aria-hidden="true" />Send it again</button></div>)}
    <Sheet open={!!about} onClose={() => setAbout(null)} title="What's wrong?" icon={Flag}>{about && <div className="stack wp-more">
      <p className="row-sub">A person on the Verse team will look at it. The sender isn't told who reported it. If you're in danger right now, call 10111, or Childline on 116 for free.</p>
      <div className="group">{REPORT_REASONS.map((r) => <Row key={r} icon={Flag} label={r} onClick={async () => { const m = about; setAbout(null); if (await attempt(() => report(uid, g.id, m, r))) notify('Reported. Thank you for looking out for people.'); }} />)}
        <Row icon={X} label={`Hide everything from ${who(g, about.from, uid)}`} onClick={() => { setBlocked([...blocked, about.from]); setAbout(null); notify('Hidden on this phone. They won\'t know.'); }} /></div></div>}</Sheet>
  </section>;
}
