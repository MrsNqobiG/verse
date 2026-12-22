import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Globe } from 'lucide-react';
import { Head, Seg } from '../ui/kit';
import { cloud } from '../lib/cloud';
import { countryName } from '../lib/connect/countries';
import { USAGE_URL } from '../lib/usage/send';
import { FLOOR, type Stats } from '../lib/usage/events';
import { GAMES } from './games';

// Usage for the team (ARC-012, ADM-013): who opens the app where, what they use, and where it lets them down.
// Super admins only, checked by the Worker. Counts only people who said yes, so read it as a sample, never a headcount.
const num = (n: number) => Math.round(n).toLocaleString('en-GB');
const short = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const land = (cc: string) => (cc === 'ZZ' ? 'Smaller countries' : cc === 'XX' ? 'Unknown' : countryName(cc));
const NAMES: Record<string, string> = { connect: 'Prayer Wall', 'connect/drop': 'Verse Drop', 'connect/room': 'Prayer Room', 'connect/more': 'More in Connect' };
const screen = (s: string) => NAMES[s] ?? s.split('/').at(-1)!.replace(/^./, (c) => c.toUpperCase());
const game = (id: string) => GAMES.find((g) => g.id === id)?.title ?? id;

function Bars({ rows, onPick, picked, empty }: { rows: { id: string; label: string; n: number; note?: string }[]; onPick?: (id: string) => void; picked?: string; empty: string }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return <p className="hint">{empty}</p>;
  const top = Math.max(...rows.map((r) => r.n));
  return <><ul className="us-bars">{rows.slice(0, all ? 200 : 8).map((r) => {
    const inner = <><span className="us-l">{r.label}{r.note && <small>{r.note}</small>}</span><b>{num(r.n)}</b><i style={{ width: `calc(${Math.max(1, (r.n / top) * 100)}% - 12px)` }} aria-hidden="true" /></>;
    return <li key={r.id}>{onPick ? <button aria-pressed={picked === r.id} onClick={() => onPick(r.id)}>{inner}</button> : <div>{inner}</div>}</li>;
  })}</ul>{rows.length > 8 && <button className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}</>;
}

const myToken = async () => (await cloud()).auth.currentUser?.getIdToken();
export default function StaffUsage({ getToken = myToken }: { getToken?: () => Promise<string | undefined> }) {
  const [days, setDays] = useState<'7' | '30' | '90'>('7');
  const [s, setS] = useState<Stats | null>(null);
  const [problem, setProblem] = useState('');
  const [cc, setCc] = useState('');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!USAGE_URL) return;
    let live = true; setS(null); setProblem('');
    (async () => {
      const token = await getToken();
      const r = await fetch(`${USAGE_URL}/stats?days=${days}`, { headers: { authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error(r.status === 403 ? 'Only a super admin can see these numbers.' : r.status === 503 ? 'The Worker still needs its two secrets. The steps are in workers/usage/wrangler.toml.' : 'The numbers didn\'t load. Try again in a minute.');
      const v = await r.json() as Stats; if (live) setS(v);
    })().catch((e: Error) => live && setProblem(e.message === 'Failed to fetch' ? 'The numbers didn\'t load. Check your connection.' : e.message));
    return () => { live = false; };
  }, [days, tries]);
  const use = useMemo(() => {
    const sum = new Map<string, number>();
    for (const u of s?.use ?? []) if (!cc || u.cc === cc) sum.set(`${u.kind}|${u.what}`, (sum.get(`${u.kind}|${u.what}`) ?? 0) + u.n);
    const pick = (k: string, name: (w: string) => string) => [...sum].filter(([x]) => x.startsWith(k + '|')).map(([x, n]) => ({ id: x, label: name(x.slice(k.length + 1)), n })).sort((a, b) => b.n - a.n);
    return { view: pick('view', screen), game: pick('game', game), fail: pick('fail', screen) };
  }, [s, cc]);
  if (!USAGE_URL) return <p className="note-card">Usage counting isn't switched on yet. It starts once the usage Worker is deployed and its address is added to the build.</p>;
  const visits = s?.days.reduce((n, d) => n + d.visits, 0) ?? 0, speed = s?.speed.find((x) => x.cc === cc)?.ms;
  const peak = Math.max(1, ...(s?.days.map((d) => d.visits) ?? []));
  return <>
    <p className="hint">Only people who said yes are counted, so this is a sample. Places with fewer than {FLOOR} visits are grouped together.</p>
    <Seg label="Period" value={days} onChange={setDays} options={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '90', label: '90 days' }]} />
    {problem ? <div className="note-card stack" role="alert"><p>{problem}</p><button className="btn-ghost" onClick={() => setTries(tries + 1)}>Try again</button></div> : !s ? <p className="hint" role="status">Loading…</p> : <>
      <Head icon={Activity} title={`${num(visits)} daily visits counted`} />
      <div className="us-days" role="img" aria-label={`Visits by day: ${s.days.map((d) => `${d.day} ${num(d.visits)}`).join(', ')}`}>{s.days.map((d) => <i key={d.day} title={`${d.day}: ${num(d.visits)}`} style={{ height: `${(d.visits / peak) * 100}%` }} />)}</div>
      {s.days.length > 0 && <p className="us-span"><span>{short(s.days[0].day)}</span><span>busiest day: {num(peak)}</span><span>{short(s.days.at(-1)!.day)}</span></p>}
      <Head icon={Globe} title="Countries" info="Tap a country to see its cities and what people use there. Tap it again for the whole world." />
      <Bars empty="No visits counted yet." picked={cc} onPick={(id) => setCc(id === cc ? '' : id)} rows={s.countries.map((c) => ({ id: c.cc, label: land(c.cc), n: c.visits, note: `${num((c.fresh / c.visits) * 100)}% new to us` }))} />
      <h3 className="us-h">Cities{cc && ` in ${land(cc)}`}{speed ? ` · opens in ${(speed / 1000).toFixed(1)} s on average` : ''}</h3>
      <Bars empty="No cities yet." rows={s.cities.filter((c) => !cc || c.cc === cc).map((c) => ({ id: `${c.cc}|${c.city}`, label: c.city || 'Smaller places', note: cc ? undefined : land(c.cc), n: c.visits }))} />
      <h3 className="us-h">Most used screens{cc && ` in ${land(cc)}`}</h3><Bars empty="Nothing yet." rows={use.view} />
      <h3 className="us-h">Games finished{cc && ` in ${land(cc)}`}</h3><Bars empty="No games finished yet." rows={use.game} />
      <Head icon={AlertTriangle} title="Where it let people down" info={"“Didn't go through” is every time someone was told something failed and to check their connection. A crash shows the kind of error and the line of our code."} />
      <h3 className="us-h">Didn't go through{cc && `, ${land(cc)}`}</h3><Bars empty="Nothing failed. Lovely." rows={use.fail} />
      <h3 className="us-h">Crashes, everywhere</h3><Bars empty="No crashes." rows={s.crashes.map((c) => ({ id: `${c.what}|${c.device}`, label: c.what, note: c.device, n: c.n }))} />
    </>}
  </>;
}
