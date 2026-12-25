import { useNavigate } from 'react-router-dom';
import { CHECKINS, ENERGY, FEELINGS, MIND, SLEEP, flip, heavyFortnight, put, tidy, ymd, type CheckIn, type CheckIns } from '../lib/checkin';
import { usePersist } from '../lib/store';
import { notify, Sheet, tap } from '../ui/kit';

/** This phone's check-ins, and a way to change today's. */
export function useCheckIns() {
  const [raw, setRaw] = usePersist<CheckIns>(CHECKINS, {}), now = new Date(), all = tidy(raw), day = ymd(now);
  return { all, now, today: all[day] as CheckIn | undefined, save: (c: Partial<CheckIn>) => setRaw((r) => put(tidy(r), day, c, new Date())), setAll: setRaw };
}
/** CHK-009: opens the phone's own share sheet. They choose who gets it, and can change every word first. */
export async function tellSomeone() {
  const text = 'I’m having a hard time at the moment. Could you check in on me, or give me a call when you have a minute?';
  if (navigator.share) try { await navigator.share({ text }); return; } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); notify('A short message is copied. Paste it to someone you trust.'); } catch { notify('Your phone wouldn’t share or copy that. A quick “can we talk?” is plenty.'); }
}

/** CHK-012: once in two weeks at most, and only after mostly hard days. */
export function HeavyWeeks() {
  const go = useNavigate(), { all, now } = useCheckIns(), [told, setTold] = usePersist('checkins-told', '');
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14);
  if (told > ymd(since) || !heavyFortnight(all, now)) return null;
  return <section className="heavy-weeks" aria-labelledby="hw"><h2 id="hw">It’s been a heavy couple of weeks</h2>
    <p>You’ve said so most days. You don’t have to be falling apart to tell someone about it.</p>
    <div className="ci-chips"><button className="chip" onClick={() => go('/help')}>Talk to someone</button><button className="chip" onClick={() => void tellSomeone()}>Message a friend</button><button className="chip" onClick={() => { tap(); setTold(ymd(now)); }}>Not now</button></div></section>;
}

/** The optional rest of the check-in (CHK-002 to CHK-006). Saved as it's tapped; tapping again takes it off. */
export default function CheckInMore({ open, onClose }: { open: boolean; onClose: () => void }) {
  const go = useNavigate(), { today: c = {}, save, now } = useCheckIns();
  const many = (title: string, of: readonly string[], key: 'feelings' | 'mind') => <fieldset className="ci-set"><legend>{title}</legend><div className="ci-chips">{of.map((x) => <button key={x} type="button" className="chip" aria-pressed={!!c[key]?.includes(x)} onClick={() => { tap(); save({ [key]: flip(c[key], x) }); }}>{x}</button>)}</div></fieldset>;
  const one = (title: string, of: readonly string[], key: 'energy' | 'sleep') => <fieldset className="ci-set"><legend>{title}</legend><div className="ci-chips">{of.map((x) => <button key={x} type="button" className="chip" aria-pressed={c[key] === x} onClick={() => { tap(); save({ [key]: c[key] === x ? undefined : x }); }}>{x}</button>)}</div></fieldset>;
  const helps: [string, string][] = [['Support', '/study/gentle'], ['Wisdom', `/bible?ref=${encodeURIComponent(`Proverbs ${now.getDate()}`)}`], ['Celebrate', '/study/journals?j=gratitude'], ['Just my plan', '/study/plans']];
  return <Sheet open={open} onClose={onClose} title="A bit more, if you like" tall>
    {many('Any of these too?', FEELINGS, 'feelings')}
    {one('How’s your energy?', ENERGY, 'energy')}
    {one('How did you sleep?', SLEEP, 'sleep')}
    {many('What’s on your mind?', MIND, 'mind')}
    <fieldset className="ci-set"><legend>What would help today?</legend><div className="ci-chips">{helps.map(([l, to]) => <button key={l} type="button" className="chip" onClick={() => { tap(); onClose(); go(to); }}>{l}</button>)}</div></fieldset>
    <p className="ci-small">It stays on this phone. We can’t see it, it isn’t in your backup, and signing out clears it.</p>
    <button className="btn-sunset block" onClick={onClose}>Done</button>
  </Sheet>;
}
