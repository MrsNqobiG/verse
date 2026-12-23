// Live listening (BIB-036): the phone listens to a sermon and lists the verses it hears, with the time. Only the verses are
// kept, never the sound or the words. LEGAL_REVIEW: consent wording, and recording rules in places of worship.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AudioLines, NotebookPen, Share2, Square } from 'lucide-react';
import { refLabel, type Ref, type VersionId } from '../../lib/bible';
import { canHear, noticeGiven } from '../../lib/hearing';
import { downloadTranslation } from '../../lib/offlineBible';
import { mayMatch, short } from '../../lib/scripture/catalog';
import { findWords, matchable } from '../../lib/scripture/find';
import { clock, Sermon } from '../../lib/scripture/sermon';
import { FULL, kept } from '../../lib/pending';
import { usePersist } from '../../lib/store';
import { deviceOwner } from '../../lib/sync';
import { withHeard, type Sermon as Notes } from '../../lib/study/sermons';
import { Head, notify, Sheet, tap } from '../../ui/kit';
import { hearOn, WHERE } from './Speech';
import { APP_NAME } from '../../lib/brand';

/** What a saved sermon list holds. */
export type HeardVerse = { ref: Ref; at: number; how: 'named' | 'read' };
export type HeardList = { id: number; items: HeardVerse[] };
export const HEARD_KEY = 'heard';
const day = (id: number) => new Date(id).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' });
const asText = (l: HeardList) => `Verses from ${day(l.id)}\n${l.items.map((h) => `${clock(h.at)}  ${refLabel(h.ref)}`).join('\n')}`;

export function LiveSheet({ open, onClose, version, onGo }: { open: boolean; onClose: () => void; version: VersionId; onGo: (r: Ref) => void }) {
  const [ok, setOk] = usePersist('speech-ok', false), [saved, setSaved] = usePersist<HeardList[]>(HEARD_KEY, []);
  const [on, setOn] = useState(false), [list, setList] = useState<HeardVerse[]>([]), [dl, setDl] = useState<number | null>(null), [, redraw] = useState(0), [now, setNow] = useState(0);
  const stop = useRef<(() => void) | null>(null), started = useRef(0), lock = useRef<{ release(): Promise<void> } | null>(null), run = useRef(0);
  const versions = matchable(version), get = mayMatch(version) ? version : 'kjv';
  const letSleep = () => { void lock.current?.release().catch(() => undefined); lock.current = null; };
  const halt = () => { run.current++; stop.current?.(); stop.current = null; letSleep(); setOn(false); };
  useEffect(() => () => halt(), []); useEffect(() => { if (!open) halt(); }, [open]);
  useEffect(() => { if (!on) return; const t = setInterval(() => setNow(Date.now() - started.current), 1000); return () => clearInterval(t); }, [on]);
  // Keep the screen awake: a sleeping phone stops listening. The browser lets go whenever the app is out of sight, so it is
  // asked again on the way back.
  useEffect(() => {
    if (!on) return; let live = true;
    const wake = async () => { if (document.hidden) return; try { const l = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; if (!live) { void l?.release().catch(() => undefined); return; } letSleep(); lock.current = l; } catch { /* not offered */ } };
    void wake(); document.addEventListener('visibilitychange', wake); return () => { live = false; document.removeEventListener('visibilitychange', wake); letSleep(); };
  }, [on]);
  const begin = async () => {
    tap(); setOk(true); noticeGiven(); halt(); const mine = run.current; started.current = Date.now(); setNow(0); setList([]);
    const s = new Sermon((w) => (versions.length ? findWords(w, versions, 3).catch(() => []) : Promise.resolve([])), started.current);
    let line = Promise.resolve();
    const off = await hearOn((said) => { line = line.then(async () => { const fresh = await s.hear(said); if (fresh.length && mine === run.current) setList((l) => [...l, ...fresh.map(({ ref, at, how }) => ({ ref, at, how }))]); }).catch(() => undefined); },
      (why) => { stop.current = null; letSleep(); setOn(false); notify(why === 'blocked' ? 'The mic is switched off for this site. Allow it in your browser’s settings, then try again.' : 'Listening stopped. Check your connection and start again.'); });
    if (mine !== run.current) { off?.(); return; }
    if (!off) { notify('This browser can’t turn speech into words. Chrome, Edge and Safari can.'); return; }
    stop.current = off; setOn(true);
  };
  const keep = () => { if (!list.length) return; setSaved((s) => [{ id: started.current, items: list }, ...s.filter((x) => x.id !== started.current)].slice(0, 60)); notify(kept(HEARD_KEY) ? 'List saved on this phone.' : FULL); };
  const share = async (l: HeardList) => { const text = asText(l); try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); notify('Copied. Paste it anywhere.'); } } catch { /* closed */ } };
  const go = useNavigate(), [, setNotes] = usePersist<Notes[]>('study:sermons', []);
  // A list belongs to whoever was signed in when it was heard. When the phone changes hands, here or in another tab, it goes
  // before the next person can see it or put it in their notes (LEG-001, LEG-003).
  const owner = useRef(deviceOwner());
  const sameHands = () => { const is = deviceOwner(), same = !owner.current || owner.current === is; owner.current = is; if (!same) { halt(); setList([]); setSaved((s) => s); } return same; };
  useEffect(() => {
    const on = (e: Event) => { if (!(e instanceof StorageEvent) || e.key === null || e.key === 'verse:sync-meta') sameHands(); };
    window.addEventListener('verse-sync', on); window.addEventListener('storage', on); return () => { window.removeEventListener('verse-sync', on); window.removeEventListener('storage', on); };
  }, []);
  /** Into Sermon Notes (STU-017): the references and times only, as everywhere here. The list
   *  never leaves the phone, but notes are backed up when backup is on, so the sheet says so beside the button. */
  const toNotes = (l: HeardList) => {
    tap(); if (!sameHands()) { notify('This phone has changed accounts, so that list is gone.'); return; }
    let id = '', added = 0; setNotes((all) => { const n = withHeard(all, l.items, l.id); id = n.id; added = n.added; return n.all; });
    if (!kept('study:sermons')) { notify(FULL); return; } // the list stays here, so it can be tried again
    notify(added ? 'In your sermon notes.' : 'Those are already in your sermon notes.'); go(`/study/sermon?open=${id}`);
  };
  const rows = (items: HeardVerse[]) => <ol className="heard">{items.map((h, i) => <li key={i}><button onClick={() => onGo(h.ref)}><time>{clock(h.at)}</time><b>{refLabel(h.ref)}</b><small>{h.how === 'named' ? 'Mentioned' : 'Sounds like this'}</small></button></li>)}</ol>;
  return <Sheet open={open} onClose={onClose} title="Listen for verses" icon={AudioLines} tall><div className="live">
    {!canHear() ? <p>This browser can’t turn speech into words yet. Open {APP_NAME} in Chrome, Edge or Safari to use this.</p> : <>
      {!on && !list.length && <><p>In church, or halfway through a podcast? Put your phone down and listen. The verses turn up here with the time they were read.</p>{!ok && <p className="set-hint">{WHERE} It keeps only the verses it finds, and that list stays on this phone. Check with your church first if you’re not sure.</p>}</>}
      {!versions.length && <div className="found-offer"><p>It catches references people say, like “John 3:16”. To know a verse from its words, {short(get)} needs to be on your phone: about 7 MB.</p><button className="btn-ghost" disabled={dl !== null} onClick={async () => { setDl(0); const y = await downloadTranslation(get, setDl); setDl(null); redraw((n) => n + 1); if (!y) notify('The download didn’t finish. Check your connection and try again.'); }}>{dl !== null ? `Downloading ${Math.round(dl * 100)}%` : `Download ${short(get)}`}</button></div>}
      {on ? <button className="btn-sunset" onClick={halt}><Square size={16} aria-hidden="true" /> Stop listening</button> : <button className="btn-sunset" onClick={begin}><AudioLines size={18} aria-hidden="true" /> {list.length ? 'Start again' : ok ? 'Start listening' : 'I understand, start listening'}</button>}
      {on && <p className="live-on"><span className="live-dot" aria-hidden="true" />Listening <time>{clock(now)}</time></p>}
      <div role="log" aria-label="Verses heard">{list.length ? rows(list) : on && <p className="set-hint">Nothing yet. Verses will land here as they’re read.</p>}</div>
      {list.length > 0 && <div className="btn-pair"><button className="pace" onClick={keep}>Save this list</button><button className="pace" onClick={() => share({ id: started.current, items: list })}><Share2 size={16} aria-hidden="true" /> Share</button></div>}
      {list.length > 0 && !on && <button className="pace" onClick={() => toNotes({ id: started.current, items: list })}><NotebookPen size={16} aria-hidden="true" /> Put these in my sermon notes</button>}
    </>}
    {((list.length > 0 && !on) || saved.length > 0) && <p className="set-hint">These lists stay on this phone. Sermon notes are different: if you’ve turned on Back up and sync, they’re backed up, with any verses you put in them.</p>}
    {saved.length > 0 && <><Head icon={AudioLines} title="Saved lists" as="h3" />{saved.map((l) => <details key={l.id} className="theme"><summary>{day(l.id)} <small>{l.items.length} {l.items.length === 1 ? 'verse' : 'verses'}</small></summary>{rows(l.items)}<button className="pace" onClick={() => toNotes(l)}><NotebookPen size={16} aria-hidden="true" /> Put these in my sermon notes</button><div className="btn-pair"><button className="pace" onClick={() => share(l)}>Share</button><button className="pace" onClick={() => { setSaved((s) => s.filter((x) => x.id !== l.id)); notify('List deleted.'); }}>Delete</button></div></details>)}</>}
  </div></Sheet>;
}
