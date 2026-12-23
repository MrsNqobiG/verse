// The Arena (GAM-001 online mode, GAM-008): duel the computer or a stranger, then see where you and your country stand.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Cpu, Globe, IdCard, Swords, Trophy } from 'lucide-react';
import { Head, Seg, Sheet, TitleBar, notify, tap } from '../../ui/kit';
import { newSeed } from '../../lib/games/lots';
import { usePersist } from '../../lib/store';
import { BOTS, DUELS, duelTitle, isDuel, type BotId, type DuelId } from '../../lib/arena/duel';
import { DAY, findDuel, forget, getCard, myDay, myDuels, myRow, settle, standing, type Card, type Duel as DuelDoc, type Result } from '../../lib/arena/cloud';
import { flag, handleName, initials } from '../../lib/arena/names';
import { DUELS_A_DAY, cupGame, division } from '../../lib/arena/season';
import { OFFLINE } from '../connect/common';
import { ArenaGate, CardSettings, useArena } from './useArena';
import { Nations, Players } from './Boards';
import Duel, { type Match } from './Duel';

type Tab = 'duel' | 'players' | 'nations';
export default function Arena() {
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab: Tab = (['players', 'nations'] as const).find((t) => t === params.get('tab')) ?? 'duel';
  const a = useArena();
  const [game, setGame] = usePersist<string>('arena-game', cupGame());
  const picked: DuelId = isDuel(game) ? game : 'quiz';
  const [bot, setBot] = usePersist<BotId>('arena-bot', 'gentle');
  const [match, setMatch] = useState<Match | null>(null);
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(false);
  const ready = a.state === 'ready' ? a : null;

  const begin = (m: Match) => { setRound((n) => n + 1); setMatch(m); window.scrollTo(0, 0); };
  const vsBot = () => { tap(); begin({ game: picked, seed: newSeed(), bot }); };
  const vsWorld = async () => {
    if (!ready || busy) return;
    tap(); setBusy(true);
    try { begin({ duel: await findDuel(ready.uid, ready.card, picked), uid: ready.uid, card: ready.card }); }
    catch { notify((await myDay(ready.uid).catch(() => null))?.m === DUELS_A_DAY ? `That's ${DUELS_A_DAY} duels today. The computer's still up if you are.` : OFFLINE); setMatch(null); }
    finally { setBusy(false); }
  };
  if (match) return <Duel key={round} match={match} onExit={() => setMatch(null)} onAgain={'duel' in match ? vsWorld : vsBot} />;

  return <div className="scr arena"><div className="scr-in">
    <TitleBar title="Arena" lead={<button className="ibtn" aria-label="Back to Play" onClick={() => go('/connect/play')}><ArrowLeft size={20} /></button>}
      trail={ready && <button className="ibtn" aria-label="My player card" onClick={() => setSettings(true)}><IdCard size={20} /></button>} />
    <Seg label="Arena" value={tab} onChange={(t) => setParams(t === 'duel' ? {} : { tab: t }, { replace: true })} options={[{ id: 'duel', label: 'Duel', icon: Swords }, { id: 'players', label: 'Players', icon: Trophy }, { id: 'nations', label: 'Nations', icon: Globe }]} />
    {tab === 'duel' ? <>
      {ready && <Me card={ready.card} onOpen={() => setSettings(true)} />}
      <fieldset className="ar-games"><legend className="ar-h">Pick your game</legend>
        {DUELS.map((d) => <label key={d.id} className="ar-game"><input type="radio" name="duel" aria-label={`${d.title}. ${d.blurb}`} checked={picked === d.id} onChange={() => { tap(); setGame(d.id); }} />
          <span><b>{d.title}</b><small>{d.blurb}</small></span>{d.id === cupGame() && <em>Nations Cup</em>}</label>)}
      </fieldset>
      <section className="glass ar-card" aria-labelledby="vs-bot">
        <Head id="vs-bot" icon={Cpu} title="Play the computer" />
        <p className="row-sub">Free, no account, and it works with no signal.</p>
        <fieldset className="ar-bots"><legend className="sr-only">How good is it?</legend>{BOTS.map((b) => <label key={b.id}><input type="radio" name="bot" aria-label={`${b.name}, ${b.label}`} checked={bot === b.id} onChange={() => { tap(); setBot(b.id); }} /><span><b>{b.name}</b><small>{b.label}</small></span></label>)}</fieldset>
        <p className="row-sub" aria-live="polite">{BOTS.find((b) => b.id === bot)?.note}</p>
        <button className="btn-ghost block" onClick={vsBot}>Play {BOTS.find((b) => b.id === bot)?.name}</button>
      </section>
      {ready ? <section className="glass ar-card" aria-labelledby="vs-world">
        <Head id="vs-world" icon={Swords} title="Play someone" />
        <p className="row-sub">You both get the same ten questions. Play yours now; they play theirs when they can, within a day.</p>
        <button className="btn-sunset block" disabled={busy} onClick={vsWorld}>{busy ? 'Looking for someone…' : 'Find an opponent'}</button>
      </section> : <><h2 className="ar-h">Play someone</h2><ArenaGate a={a} what="Playing strangers" /></>}
      {ready && <Mine uid={ready.uid} card={ready.card} onOpen={(d) => begin({ duel: d, uid: ready.uid, card: ready.card })} />}
    </> : !ready ? <ArenaGate a={a} what="The leaderboard" />
      : tab === 'players' ? <Players card={ready.card} /> : <Nations card={ready.card} onPlay={() => { setGame(cupGame()); setParams({}, { replace: true }); window.scrollTo(0, 0); }} />}
    {ready && <Sheet open={settings} onClose={() => setSettings(false)} title={handleName(ready.card)} icon={IdCard}><CardSettings uid={ready.uid} card={ready.card} onChange={ready.setCard} /></Sheet>}
  </div></div>;
}

/** My name, flag and division. Divisions only climb: a bad week never takes one away. */
function Me({ card, onOpen }: { card: Card; onOpen: () => void }) {
  const [pts, setPts] = useState<number | null>(null);
  useEffect(() => { let live = true; if (card.board) myRow('all', card.pid, 'all').then((r) => live && setPts(r?.row.pts.all ?? 0)).catch(() => {}); return () => { live = false; }; }, [card.board, card.pid]);
  const d = division(pts ?? 0);
  return <button className="ar-me" onClick={onOpen}>
    <span className="globe" style={{ ['--p' as string]: d.share }} aria-hidden="true">{flag(card.cc)}</span>
    <span className="nm"><b>{handleName(card)}</b><small>{!card.board ? 'Off the leaderboard' : pts === null ? ' ' : `${d.name} division · ${pts} ${pts === 1 ? 'point' : 'points'}${d.next ? `, ${d.toGo} to ${d.next}` : ''}`}</small></span>
    <ChevronRight size={18} aria-hidden="true" />
  </button>;
}

/** My recent duels. Finished ones collect their points here, so nobody has to sit and wait for a rival. */
function Mine({ uid, card, onOpen }: { uid: string; card: Card; onOpen: (d: DuelDoc) => void }) {
  const [list, setList] = useState<DuelDoc[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [some, setSome] = useState(false); // the list loaded, but a result in it didn't
  const [results, setResults] = usePersist<Record<string, Result>>('arena-results', {});
  const busy = useRef(false);
  const load = async () => {
    if (busy.current) return;
    busy.current = true; setFailed(false); setSome(false);
    try {
      const fresh = (await getCard(uid)) ?? card, ds = await myDuels(fresh); setList(ds.slice(0, 12)); // older ones are only here to be settled
      const got: Record<string, Result> = {};
      for (const d of ds) if (results[d.id]) got[d.id] = results[d.id]; // only the ones still listed are kept
      for (const d of ds) if ((!got[d.id] || got[d.id].counted === 'full') && ['over', 'forfeit'].includes(standing(d, card.pid))) { const r = await settle(uid, fresh, d).catch(() => { setSome(true); return null; }); if (r) got[d.id] = r; }
      setResults(got);
      // Let go only a week later, so a phone with a fast clock can't drop a duel that still counts.
      const dead = ds.filter((d) => fresh.owed?.includes(d.id) && ['missed', 'expired'].includes(standing(d, card.pid, Date.now() - 7 * DAY))).map((d) => d.id);
      if (dead.length) await forget(uid, dead);
    } catch { setFailed(true); } finally { busy.current = false; }
  };
  useEffect(() => { load(); }, [card.pid]);
  if (failed) return <p className="hint">Your duels didn't load. <button className="link" onClick={load}>Try again</button></p>;
  if (!list?.length) return null;
  return <section aria-labelledby="my-duels"><h2 id="my-duels" className="ar-h">Your duels</h2><ul className="ar-duels">{list.map((d) => {
    const st = standing(d, card.pid), r = results[d.id], rival = d.h[1 - d.p.indexOf(card.pid)];
    const text = r ? `${{ win: 'Won', draw: 'Drew', loss: 'Lost' }[r.kind]} ${r.mine}–${r.theirs ?? 0}${r.counted === 'full' ? ' · points tomorrow' : ` · +${r.pts}`}`
      : { play: 'Your turn', waiting: 'Waiting for someone to take it', 'their-turn': 'Their turn', over: 'Finished', forfeit: 'They never showed. Yours', missed: 'Ran out of time', expired: 'Nobody took it' }[st];
    const inner = <><span className="globe" aria-hidden="true">{rival ? initials(rival) : '✦'}</span><span className="nm"><b>{rival ? handleName(rival) : 'Open duel'}</b><small>{duelTitle(d.game)}</small></span><span className={`st ${r?.kind ?? st}`}>{text}</span></>;
    return <li key={d.id}>{st === 'play' ? <button onClick={() => onOpen(d)}>{inner}<ChevronRight size={18} aria-hidden="true" /></button> : <div>{inner}</div>}</li>;
  })}</ul>{some && <p className="hint" role="status">Some results didn't load. <button className="link" onClick={load}>Try again</button></p>}</section>;
}
