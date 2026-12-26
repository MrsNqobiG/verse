import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { CircleHelp, Mic, X } from 'lucide-react';
import { hearFor, stopVoice } from '../lib/hearing';
import { SAYINGS, understand } from '../lib/voiceCommands';
import { boxOf, press, readScreen, scope, scroll, type, untype, type Control } from '../lib/voiceScreen';
import { notify, Sheet } from '../ui/kit';
import '../styles/voice.css';

type Tag = { n: number; x: number; y: number };
/** Voice control's own bit of screen (ACC-003), there only while the microphone is on: how to stop it, what was heard, numbers to pick from, and the list of things to say. */
export default function VoiceLayer() {
  const go = useNavigate(), { pathname, search } = useLocation();
  const [help, setHelp] = useState(false), [said, setSaid] = useState(''), [tags, setTags] = useState<Tag[]>([]);
  const marked = useRef<Control[] | null>(null), fade = useRef(0);
  const tell = (m: string) => { setSaid(m); window.clearTimeout(fade.current); fade.current = window.setTimeout(() => setSaid(''), 4000); };
  const place = () => setTags((marked.current ?? []).flatMap((c, i) => { const r = boxOf(c.el); return c.el.isConnected && r.bottom > 0 && r.top < innerHeight ? [{ n: i + 1, x: Math.max(4, Math.min(innerWidth - 34, r.left - 6)), y: Math.max(4, Math.min(innerHeight - 30, r.top - 8)) }] : []; }));
  const mark = (list: Control[] | null) => { marked.current = list?.length ? list : null; place(); };

  const hear = useRef<(g: string[]) => boolean>(() => false);
  hear.current = (guesses) => {
    const screen = readScreen(), all = screen.controls;
    if (marked.current) screen.numbered = marked.current.map((m) => all.findIndex((c) => c.el === m.el && c.option === m.option));
    const act = understand(guesses, screen); if (!act) return false;
    if ('press' in act) { const c = all[act.press]; if (!c) { tell('That one’s gone. Say “show numbers” again'); mark(null); return true; } mark(null); tell(press(c)); }
    else if ('choose' in act) { mark(act.choose.map((i) => all[i])); tell(`${act.choose.length} of those. Say a number`); if (!act.choose.some((i) => all[i].seen)) { all[act.choose[0]].el.scrollIntoView({ block: 'center' }); place(); } }
    else if ('number' in act) { const seen = all.filter((c) => c.seen && c.option === undefined); mark(seen); tell(seen.length ? 'Say a number to press it' : 'Nothing to press here by voice'); }
    else if ('numbers' in act) mark(null);
    else if ('scroll' in act) scroll(act.scroll);
    else if ('back' in act) { mark(null); go(-1); }
    else if ('help' in act) { mark(null); setHelp(true); }
    else if ('off' in act) { stopVoice(); notify('Voice control is off. Tap it in Settings to turn it on again.'); }
    else if ('type' in act) tell(type(act.type));
    else if ('untype' in act) tell(untype());
    else if ('go' in act) { mark(null); go(act.go); }
    else tell(act.say);
    return true;
  };
  useEffect(() => hearFor((g) => hear.current(g)), []);
  useEffect(() => { document.documentElement.dataset.voice = 'on'; return () => { delete document.documentElement.dataset.voice; window.clearTimeout(fade.current); }; }, []);
  // Numbers follow what they're on, and go when the screen changes.
  useEffect(() => { mark(null); }, [pathname, search]);
  useEffect(() => {
    if (!tags.length) return; let f = 0;
    const move = () => { cancelAnimationFrame(f); f = requestAnimationFrame(() => { if (marked.current?.some((c) => !scope().contains(c.el))) mark(null); else place(); }); };
    window.addEventListener('scroll', move, { capture: true, passive: true }); window.addEventListener('resize', move);
    return () => { cancelAnimationFrame(f); window.removeEventListener('scroll', move, true); window.removeEventListener('resize', move); };
  }, [tags.length]);

  return <>
    <div className="voice-bar" data-voice-bar>
      <button className="mic-on" aria-label="Listening. Tap to stop" onClick={stopVoice}><Mic size={18} aria-hidden="true" />Listening<X size={18} aria-hidden="true" /></button>
      <button className="voice-help" aria-label="What you can say" onClick={() => setHelp(true)}><CircleHelp size={20} aria-hidden="true" /></button>
    </div>
    {createPortal(<div data-voice-bar>
      <p className="voice-said" role="status" data-on={!!said}>{said}</p>
      {tags.map((t) => <span key={t.n} className="voice-tag" aria-hidden="true" style={{ transform: `translate(${t.x}px, ${t.y}px)` }}>{t.n}</span>)}
    </div>, document.body)}
    <Sheet open={help} onClose={() => setHelp(false)} title="What you can say" icon={Mic} tall>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must reach it to scroll */}
      <div role="group" aria-label="Things to say" tabIndex={0}>{SAYINGS.map((g) => <section key={g.title} className="voice-group"><h3>{g.title}</h3>
        <dl>{g.say.map(([s, does]) => <div key={s}><dt>{s}</dt><dd>{does}</dd></div>)}</dl></section>)}</div>
      <p className="voice-note">While Verse is reading or playing something, it only listens for “stop” and “close”. Some things still need a tap: opening other sites, and your phone’s own “are you sure” boxes. If a screen reader is talking, use earphones so the microphone doesn’t hear it.</p>
    </Sheet>
  </>;
}
