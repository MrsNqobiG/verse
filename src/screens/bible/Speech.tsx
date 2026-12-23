// Before the mic is used for searching, people are told where the sound goes (LEG-001; LEGAL_REVIEW: wording). Browsers
// that can turn speech into text on the phone itself are asked to; the rest send it to their maker.
import { Mic } from 'lucide-react';
import { APP_NAME } from '../../lib/brand';
import { borrowMic, hearingLang } from '../../lib/hearing';
import { Sheet } from '../../ui/kit';

type Rec = { start(): void; stop(): void; continuous: boolean; interimResults: boolean; lang: string; processLocally?: boolean; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
type Ctor = { new (): Rec; available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string> };
const ctor = () => { const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
/** Can this browser turn speech into text without sending it anywhere? */
export async function hearsLocally(lang: string): Promise<boolean> { try { return (await ctor()?.available?.({ langs: [lang], processLocally: true })) === 'available'; } catch { return false; } }

/** Keep listening until stopped, handing over each finished sentence. */
export async function hearOn(onSaid: (t: string) => void, onStop: (why: '' | 'blocked' | 'network') => void): Promise<(() => void) | null> {
  const C = ctor(); if (!C) return null;
  const giveBack = borrowMic(); if (!giveBack) return null;
  const lang = hearingLang(), local = await hearsLocally(lang); const r = new C(); let on = true, quick = 0, began = Date.now();
  r.continuous = true; r.interimResults = false; r.lang = lang; if (local) r.processLocally = true;
  r.onresult = (e) => { quick = 0; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onSaid(e.results[i][0].transcript); };
  r.onerror = (e) => { const why = /not-allowed|service|capture/.test(e.error) ? 'blocked' : e.error === 'network' ? 'network' : null; if (why && on) { on = false; giveBack(); onStop(why); } };
  // Browsers stop by themselves after a pause, so it starts again; one that keeps ending at once is left alone.
  r.onend = () => { if (!on) return; quick = Date.now() - began < 800 ? quick + 1 : 0; if (quick > 5) { on = false; giveBack(); onStop('network'); return; } setTimeout(() => { if (on) try { began = Date.now(); r.start(); } catch { /* already running */ } }, 200); };
  try { r.start(); } catch { giveBack(); return null; }
  return () => { on = false; r.stop(); giveBack(); };
}

export const WHERE = `Your browser turns the sound into words. Some do that on the phone; Chrome sends the sound to Google and Safari may send it to Apple. ${APP_NAME} never keeps the sound.`;
export function MicSheet({ open, onClose, onYes }: { open: boolean; onClose: () => void; onYes: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Before you speak" icon={Mic}><div className="mic-ask"><p>{WHERE}</p><p>You can always type instead.</p><button className="btn-sunset" onClick={onYes}>Use the mic</button><button className="pace" onClick={onClose}>Not now</button></div></Sheet>;
}
