// The podcast player (MED-030): a small bar above the tabs once something has played, and the full player behind it.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Headphones, ListMusic, Pause, Play, RotateCcw, RotateCw, Share2, SkipForward, Trash2, X } from 'lucide-react';
import { Clamp, Fold, Sheet, notify, tap } from '../ui/kit';
import { chapterAt, clock, keyOf, RATES, shareLink, type Item } from '../lib/content/podQueue';
import { podPlayer, usePod } from '../lib/content/podPlayer';

export async function shareEpisode(i: Item, t = 0) {
  const url = shareLink(i, t), title = i.ep.title;
  if (navigator.share) try { await navigator.share({ title, text: title, url }); return; } catch (e) { if ((e as Error)?.name === 'AbortError') return; } // they closed the share sheet; anything else, copy it instead
  try { await navigator.clipboard.writeText(url); notify('Link copied. Send it to them however you like.'); } catch { notify("Your phone wouldn't share or copy the link. Try Share again."); }
}
export function Art({ src, size }: { src: string; size: number }) {
  return src ? <img src={src} alt="" width={size} height={size} /> : <span className="pod-ph" aria-hidden="true"><Headphones size={size / 2.5} /></span>;
}

export default function PodBar() {
  const s = usePod(), p = podPlayer(), [open, setOpen] = useState(false);
  const showing = s.status !== 'idle' && !!s.now, playing = s.status === 'playing' || s.status === 'loading';
  useEffect(() => { if (!showing) setOpen(false); }, [showing]);
  useEffect(() => { const on = () => setOpen(true); window.addEventListener('verse-pod-open', on); return () => window.removeEventListener('verse-pod-open', on); }, []);
  const title = s.now?.ep.title ?? '';
  // Said once per episode, not on every second or pause.
  return <>
    <p className="sr-only" role="status">{showing ? `Podcast: ${title}` : ''}</p>
    {showing && s.now && <section className="pod-bar" aria-label="Podcast player">
      <button className="pod-bar-main" onClick={() => { tap(); setOpen(true); }} aria-label={`Open the player: ${title}`}>
        <Art src={s.now.show.image} size={44} />
        <span><b>{title}</b><span>{s.status === 'failed' ? "Didn't load" : s.now.show.title}</span></span>
      </button>
      <button className="ibtn" aria-label={playing ? 'Pause podcast' : 'Play podcast'} onClick={() => { tap(); p.toggle(); }}>{playing ? <Pause size={22} /> : <Play size={22} />}</button>
      <button className="ibtn" aria-label="Close podcast player" onClick={() => { tap(); p.close(); }}><X size={20} /></button>
    </section>}
    <Sheet open={open && showing} onClose={() => setOpen(false)} title="Now playing" icon={Headphones} tall>{s.now && <Full />}</Sheet>
  </>;
}

const SLEEP = [[0, 'Off'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], ['end', 'End of this episode']] as const;

function Full() {
  const s = usePod(), p = podPlayer(), it = s.now!;
  const [drag, setDrag] = useState<number | null>(null);
  const playing = s.status === 'playing' || s.status === 'loading', at = drag ?? s.t, ch = it.ep.chapters ?? [], here = chapterAt(ch, at);
  const drop = () => { if (drag !== null) { p.seek(drag); setDrag(null); } };
  // A screen reader's swipe up or down changes the slider with no key or finger to let go of, so its own change counts too.
  const slider = useRef<HTMLInputElement>(null);
  useEffect(() => { const el = slider.current; const on = () => { p.seek(Number(el!.value)); setDrag(null); }; el?.addEventListener('change', on); return () => el?.removeEventListener('change', on); }, [p]);
  return <div className="pod-full">
    <div className="pod-head"><Art src={it.show.image} size={112} /><div><h3>{it.ep.title}</h3><p>{it.show.title}</p>{here >= 0 && <p>{ch[here].title}</p>}</div></div>
    {s.status === 'failed' && <p className="note-card" role="alert">This episode didn't load. Check your connection, then press play to try again.</p>}
    <div className="pod-seek" data-vaul-no-drag>
      <input ref={slider} type="range" min={0} max={Math.max(1, Math.floor(s.d))} step={1} value={Math.min(at, Math.max(1, s.d))} disabled={!s.d} aria-label="Place in the episode" aria-valuetext={s.d ? `${clock(at)} of ${clock(s.d)}` : clock(at)}
        onChange={(e) => setDrag(Number(e.target.value))} onPointerUp={drop} onKeyUp={drop} onBlur={drop} />
      <div><span>{clock(at)}</span><span>{s.d ? clock(s.d) : ''}</span></div>
    </div>
    <div className="pod-keys">
      <button className="ibtn" aria-label="Back 15 seconds" onClick={() => { tap(); p.skip(-15); }}><RotateCcw size={24} /><span aria-hidden="true">15</span></button>
      <button className="pod-go" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { tap(); p.toggle(); }}>{playing ? <Pause size={30} /> : <Play size={30} />}</button>
      <button className="ibtn" aria-label="Forward 30 seconds" onClick={() => { tap(); p.skip(30); }}><RotateCw size={24} /><span aria-hidden="true">30</span></button>
    </div>
    <div className="pod-opts">
      <label><span className="field-label">Speed</span><select className="field2" value={s.rate} onChange={(e) => p.rate(Number(e.target.value))}>{RATES.map((r) => <option key={r} value={r}>{r}×</option>)}</select></label>
      <label><span className="field-label">Stop playing</span><select className="field2" value={String(s.sleep)} onChange={(e) => p.sleep(e.target.value === 'end' ? 'end' : Number(e.target.value))}>{SLEEP.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</select></label>
    </div>
    <button className="btn-ghost block" onClick={() => void shareEpisode(it, s.t)}><Share2 size={16} aria-hidden="true" />{s.t >= 10 ? `Share from ${clock(s.t)}` : 'Share'}</button>
    {ch.length > 0 && <Fold icon={ListMusic} title={`Chapters (${ch.length})`}>
      <ol className="pod-marks">{ch.map((c, i) => <li key={c.at}><button aria-current={i === here || undefined} onClick={() => { tap(); p.seek(c.at); }}><span>{clock(c.at)}</span>{c.title}</button></li>)}</ol>
    </Fold>}
    <section aria-labelledby="pod-next">
      <div className="pod-next"><h4 id="pod-next">Up next</h4>{s.queue.length > 0 && <button className="link" onClick={() => { tap(); p.next(); }}><SkipForward size={16} aria-hidden="true" />Skip to next</button>}</div>
      {s.queue.length === 0 ? <p className="hint">Nothing queued. Add an episode from any show and it plays after this one.</p>
        : <ol className="pod-queue">{s.queue.map((q, i) => { const k = keyOf(q), name = q.ep.title; return <li key={k}>
            <button className="pod-q" onClick={() => { tap(); p.play(q); }} aria-label={`Play ${name}`}><b>{name}</b><span>{q.show.title}</span></button>
            {s.queue.length > 1 && <><button className="ibtn" disabled={i === 0} aria-label={`Move ${name} up`} onClick={() => p.move(k, -1)}><ChevronUp size={18} /></button>
            <button className="ibtn" disabled={i === s.queue.length - 1} aria-label={`Move ${name} down`} onClick={() => p.move(k, 1)}><ChevronDown size={18} /></button></>}
            <button className="ibtn" aria-label={`Remove ${name}`} onClick={() => p.remove(k)}><Trash2 size={18} /></button>
          </li>; })}</ol>}
    </section>
    {it.ep.summary && <Clamp text={it.ep.summary} lines={4} className="row-sub" />}
  </div>;
}
