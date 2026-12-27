import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CareCard } from '../components/CareNote';
import { useCare } from '../lib/care/useCare';
import { useNavigate } from 'react-router-dom';
import { Award, Clock, Flag, Globe, MapPin, SlidersHorizontal, Trash2, Flame, Lock } from 'lucide-react';
import { Tip } from '../ui/Tip';
import { Icon } from '../components/Icons';
import TopActions from '../components/TopActions';
import { usePersist } from '../lib/store';
import { haptic, play } from '../lib/sound';
import { notify, Sheet, tap } from '../ui/kit';
import Earth from '../ui/Earth';
import { calm, morph } from '../lib/motion';
import { lightsFor } from '../lib/connect/globe';
import type { SkyMotion } from '../ui/sky/Sky';
import { countryName, countriesByName } from '../lib/connect/countries';
import { TOPICS, applyFilters, badges, byTab, castLots, countryOfDay, filterCount, NO_FILTERS, postProblem, prayedLine, prayerNotices, streak, topLands, verseRef,
  type Filters, type Post, type PrayLog, type Tab, type Topic } from '../lib/connect/wall';
import { deletePost, loadWall, markAnswered, myPosts, postPrayer, prayFor } from '../lib/connect/cloud';
import { addNotice } from '../lib/connect/notices';
import { shareCard } from '../lib/connect/card';
import { AgeSetup, CommunityGate, OFFLINE, PlaceSheet, ReportSheet, ago, useCommunity, usePlace } from './connect/common';
import PrivateList, { TOPIC, today, usePrivateList, type Req } from './connect/PrivateList';

// Prayer Wall (CON-001 to CON-012), mockup set-1/04. The shared wall lives on Firestore; "My list" stays on the phone.
export const CONNECT_CHIPS = [['Prayer Wall', '/connect'], ['Verse Drop', '/connect/drop'], ['Partners', '/connect/partners'], ['Play', '/connect/play'], ['More', '/connect/more']] as const;
const FIRST_USE = 'This is just a starting point. Pray as the Spirit leads.'; // CON-004 first-use note, spec wording
type View = 'wall' | 'answered' | 'mine' | 'list';

export function ConnectHeader({ title, active }: { title: string; active: string }) {
  const go = useNavigate();
  // Five names don't fit a phone: bring the one you're on into view.
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    let gone = false;
    const centre = () => { const n = nav.current, on = n?.querySelector<HTMLElement>('[aria-current]'); if (!gone && n && on) n.scrollLeft = on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2; };
    centre(); document.fonts?.ready.then(centre); // the names grow when the font arrives
    return () => { gone = true; };
  }, [active]);
  return <>
    <header className="hdr3">
      <h1>{title === 'PLAY' ? 'Play' : 'Connect'}</h1>
      <div className="right"><TopActions /></div>
    </header>
    <nav ref={nav} className="con-nav" aria-label="Connect sections">
      {CONNECT_CHIPS.map(([l, to]) => <button key={l} aria-current={l === active ? 'page' : undefined} onClick={() => go(to)}>{l}</button>)}
    </nav>
  </>;
}

type Lot = { kind: 'wall'; post: Post } | { kind: 'list'; req: Req };

export default function Connect() {
  const go = useNavigate();
  const c = useCommunity();
  const ready = c.state === 'ready' ? c : null;
  const [view, setView] = usePersist<View>('connect-view', 'wall');
  const [saved, setTab] = usePersist<Tab>('connect-tab', 'world');
  const tab: Tab = saved === 'nation' ? 'nation' : 'world'; // older installs may hold For You, Near Me or My Church
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [place, , shared] = usePlace();
  const [log, setLog] = usePersist<PrayLog[]>('connect-praylog', []);
  const [seen, setSeen] = usePersist<Record<string, number>>('connect-seen', {});
  const [lotSeen, setLotSeen] = usePersist<boolean>('connect-lot-seen', false);
  const [list, saveList] = usePrivateList();

  const [posts, setPosts] = useState<Post[] | null>(null);
  const [next, setNext] = useState<unknown>(null);
  const [mine, setMine] = useState<Post[] | null>(null);
  const [lot, setLot] = useState<Lot | null>(null);
  const [writing, setWriting] = useState<null | { body: string; tag: Topic; from?: string }>(null);
  const [sheet, setSheet] = useState<'' | 'filters' | 'place' | 'badges'>('');
  const [reporting, setReporting] = useState<{ path: string; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  // The country the Earth is turned to, and how many times it has rippled for a prayer (CON-004).
  const [focus, setFocus] = useState<string | null>(null);
  const [ripples, setRipples] = useState(0);
  const [casting, setCasting] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const [sky] = usePersist<SkyMotion>('sky', 'full');

  // One nation (the My nation tab or the country filter) is asked of Firestore directly; World pages through everything.
  const scope = tab === 'nation' ? shared.cc : filters.cc;
  const load = useCallback(async (more = false) => {
    try { const r = await loadWall(more ? next ?? undefined : undefined, scope); setPosts((p) => more && p ? [...p, ...r.posts] : r.posts); setNext(r.next); }
    catch { setPosts((p) => p ?? []); notify(OFFLINE); }
  }, [next, scope]);
  const loadMine = useCallback(async (uid: string) => {
    try {
      const m = await myPosts(uid); setMine(m);
      // CON-060: prayers since you last looked become in-app notices (push comes with the Worker).
      const fresh = prayerNotices(seen, m);
      fresh.forEach((n, i) => addNotice(n.title, n.body, '/connect', i === 0));
      if (fresh.length || m.some((p) => seen[p.id] !== p.prayed)) setSeen(Object.fromEntries(m.map((p) => [p.id, p.prayed])));
    } catch { setMine([]); }
  }, [seen]);
  const uid = ready?.uid;
  useEffect(() => { if (uid) loadMine(uid); }, [uid]);
  useEffect(() => { if (uid) { setPosts(null); setNext(null); load(); } }, [uid, scope]);

  const prayedIds = useMemo(() => new Set(log.map((l) => l.pid)), [log]);
  const mineIds = useMemo(() => new Set((mine ?? []).map((p) => p.id)), [mine]);
  const open = (posts ?? []).filter((p) => !p.answered);
  const answered = (posts ?? []).filter((p) => p.answered).sort((a, b) => (b.answered ?? 0) - (a.answered ?? 0));
  const feed = applyFilters(byTab(open, tab, shared.cc), filters);
  const nation = countryOfDay(open);
  const prayedToday = log.filter((l) => today(l.at)).length;
  const witness = (posts ?? []).filter((p) => p.answered && prayedIds.has(p.id)).length;

  const lights = useMemo(() => lightsFor(posts ?? []), [posts]);

  /** True once the prayer is counted. The Earth ripples from that country only then. */
  const pray = async (p: Post) => {
    if (!ready || busy || prayedIds.has(p.id)) return;
    setBusy(p.id); play('achievement'); haptic([10, 40, 20]);
    try {
      const cc = place.discreet ? '' : place.cc;
      const counted = await prayFor(ready.uid, p, cc);
      const first = counted && p.prayed === 0;
      if (p.cc) { window.clearTimeout(timer.current); setFocus(p.cc); setRipples((n) => n + 1); timer.current = window.setTimeout(() => setFocus(null), 3200); }
      setLog([{ pid: p.id, at: Date.now(), cc: p.cc, first }, ...log].slice(0, 2000));
      if (counted) setPosts((ps) => ps?.map((x) => x.id === p.id ? { ...x, prayed: x.prayed + 1, lands: cc ? { ...x.lands, [cc]: (x.lands[cc] ?? 0) + 1 } : x.lands } : x) ?? null);
      notify(!counted ? 'You already prayed for this one. Bless you twice.' : first ? 'First to pray. They\'ll see someone did.' : 'Prayed. They\'ll see the count go up, never your name.');
    } catch { notify(OFFLINE); } finally { setBusy(''); }
  };
  // Cast Lots (CON-004): wall-wide, weighted toward the fewest prayers, skipping my own and ones I've prayed for.
  const cast = () => {
    if (casting) return;
    const pool = open.filter((p) => !mineIds.has(p.id) && !prayedIds.has(p.id));
    const pick = castLots(pool);
    if (!pick) { notify(open.length ? 'You\'ve prayed for every request here. Look at you, Epaphras (Colossians 4:12).' : 'The wall is quiet. Be the first to post.'); return; }
    // First the Earth turns to where the request comes from and its light flares, then the request rises.
    window.clearTimeout(timer.current);
    const show = () => { setCasting(false); play('success'); setLot({ kind: 'wall', post: pick }); };
    setLot(null); setFocus(pick.cc || null); haptic(12);
    if (!pick.cc || calm()) { show(); return; }
    setCasting(true); timer.current = window.setTimeout(show, 1250);
  };
  const closeLot = () => { setLot(null); setLotSeen(true); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setFocus(null), 600); };

  const submit = async (e: React.FormEvent, f: FormData) => {
    e.preventDefault();
    if (!ready?.profile || !writing) return;
    const body = writing.body.trim(), problem = postProblem(body); if (problem) return notify(problem);
    const v = String(f.get('verse') ?? '').trim(), ref = v ? verseRef(v) : null;
    if (v && !ref) return notify('That verse doesn\'t look right. Try something like Psalm 46:1.');
    setBusy('post'); care.sent(body); // what goes up, even if they change the box before it has gone
    try {
      // Posts carry a country only. Under 18 they are always anonymous too (decisions 20 Dec 2026; the rules check both).
      const teen = !ready.profile.adult;
      await postPrayer(ready.uid, { name: !teen && f.get('named') ? ready.profile.name : '', tag: writing.tag, body, verse: ref?.label, cc: shared.cc });
      if (writing.from) saveList(list.map((r) => r.id === writing.from ? { ...r, shared: true } : r));
      play('success'); setWriting(null); setView('mine'); notify('On the wall. People will start praying.');
      load(); loadMine(ready.uid);
    } catch { notify(OFFLINE); } finally { setBusy(''); }
  };
  const fromList = (r: Req) => { setView('wall'); setWriting({ body: r.body, tag: (TOPICS as readonly string[]).includes(r.tag) ? r.tag as Topic : 'Other', from: r.id }); };

  // One for the whole screen, both boxes: the card outlasts the form and follows them from tab to tab (SUP-009).
  const [listDraft, setListDraft] = useState(''), [listTopic, setListTopic] = useState(TOPIC), care = useCare([writing?.body ?? '', listDraft]);
  const cardInside = view === 'list' || (view === 'wall' && !!ready && posts !== null); // those two show it by their own form
  const wallBody = () => {
    // Your own list lives on this phone, so it opens without an account.
    if (view === 'list') return <PrivateList draft={listDraft} setDraft={setListDraft} topic={listTopic} setTopic={setListTopic} care={care} lot={(req) => setLot({ kind: 'list', req })} onShare={ready?.canPost ? fromList : undefined} />;
    if (!ready) return <div className="gate"><CommunityGate c={c} what="the Prayer Wall" /></div>;
    if (posts === null) return <p className="set-hint" role="status">Loading the wall…</p>;
    if (view === 'mine') return <Mine posts={mine} log={log} witness={witness} onBadges={() => setSheet('badges')} reload={() => loadMine(ready.uid)} />;
    const shown = view === 'answered' ? answered : feed;
    return <>
      {view === 'wall' && <>
        <div className="con-tabs sub" role="group" aria-label="Whose requests">
          {([['world', 'World'], ['nation', place.cc && !place.discreet ? countryName(place.cc) : 'My nation']] as const).map(([id, l]) =>
            <button key={id} className="chip" aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}
        </div>
        <div className="con-bar">
          <button className="btn-ghost" onClick={() => setSheet('filters')}><SlidersHorizontal size={16} aria-hidden="true" />Filters{filterCount(filters) ? ` · ${filterCount(filters)}` : ''}</button>
          <button className="btn-ghost" onClick={() => setSheet('place')}><MapPin size={16} aria-hidden="true" />{place.discreet ? 'Discreet' : countryName(place.cc) || 'Your country'}</button>
          {ready.canPost && <button className="btn-ghost" aria-expanded={!!writing} onClick={() => setWriting(writing ? null : { body: '', tag: 'Family' })}>+ Ask for prayer</button>}
        </div>
        {!ready.profile && <AgeSetup uid={ready.uid} onDone={ready.setProfile} />}
        {ready.paused && <p className="note-card" role="status"><Flag size={16} aria-hidden="true" />A moderator has paused your posting for now. You can still read.</p>}
        <CareCard care={care} />
        {writing && <Compose writing={writing} setWriting={setWriting} busy={busy === 'post'} onSubmit={submit} name={ready.profile?.name ?? ''} teen={!ready.profile?.adult} where={place.discreet ? 'Discreet mode: no country is shown.' : countryName(shared.cc) || 'No country set'} />}
      </>}
      {shown.length === 0 && <p className="set-hint" style={{ margin: '16px 4px' }}>{view === 'answered' ? 'Answered prayers show up here when people come back to say so.'
        : tab === 'nation' && !shared.cc ? 'Pick your country to see requests from your nation.'
        : filterCount(filters) ? 'Nothing matches those filters yet.' : 'Nothing here yet. The first request could be yours.'}</p>}
      {shown.map((p) => <PostCard key={p.id} p={p} mine={mineIds.has(p.id)} prayed={prayedIds.has(p.id)} busy={busy === p.id}
        onPray={() => pray(p)} onReport={() => setReporting({ path: `wall/${p.id}`, text: p.body })} />)}
      {view === 'wall' && next !== null && <button className="btn-ghost block" onClick={() => load(true)}>Show older requests</button>}
    </>;
  };

  return (
    <div className="page px frame bg-twilight wall" style={{ minHeight: '100dvh' }}>
      <div className="backdrop" aria-hidden="true" />
      <div className="page-inner">
        <ConnectHeader title="CONNECT" active="Prayer Wall" />
        <div className="connect-grid">
          <section className="map-card" aria-labelledby="live">
            <div className="live">
              <h2 id="live">{ready && posts ? `${open.length} request${open.length === 1 ? '' : 's'} · you prayed ${prayedToday} today` : 'Pray for someone you\'ll never meet'}</h2>
              {ready && <p>{posts ? (answered.length ? `${answered.length} answered so far. Keep going.` : 'Real requests from around the world.') : 'Loading the wall…'}</p>}
            </div>
            <Earth lights={lights} focus={focus} prayed={ripples} still={sky !== 'full'} onPick={(cc) => { tap(); setView('wall'); setTab('world'); setFilters({ ...NO_FILTERS, cc }); setFocus(cc); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setFocus(null), 4000); }}
              label={lights.length ? `The Earth at night. Open prayer requests are lit in ${lights.slice(0, 8).map((l) => `${countryName(l.cc)} (${l.n})`).join(', ')}${lights.length > 8 ? ` and ${lights.length - 8} more countries` : ''}.` : 'The Earth at night.'} />
            <button className={`cast${ready ? '' : ' ghost'}`} data-busy={casting} aria-busy={casting} data-sound="none" onClick={() => (ready && view !== 'list' ? cast() : setView('list'))}><Icon n="lots" size={28} />{ready && view !== 'list' ? 'Cast Lots · Pray for someone' : 'Open my prayer list'}</button>
          </section>
          <div className="con-under">
            {ready && nation && view === 'wall' && <button className="con-nation" onClick={() => { setTab('world'); setFilters({ ...NO_FILTERS, cc: nation }); }}>
              <Globe size={24} aria-hidden="true" /><span><b>Pray for the Nations: {countryName(nation)}</b>{open.filter((p) => p.cc === nation).length} open request{open.filter((p) => p.cc === nation).length === 1 ? '' : 's'}</span></button>}
            <div className="con-links">
              <button onClick={() => go('/connect/room')}><Clock size={20} aria-hidden="true" />Prayer Room</button>
              <button onClick={() => setSheet('badges')}><Award size={20} aria-hidden="true" />My badges</button>
            </div>
          </div>
          <div>
            <div className="con-tabs" role="group" aria-label="Show">
              {([['wall', 'Wall'], ['answered', 'Answered'], ['mine', 'Mine'], ['list', 'My list']] as const).filter(([id]) => ready || id === 'wall' || id === 'list').map(([id, l]) =>
                <button key={id} className="chip" aria-pressed={view === id || (!ready && id === 'wall' && view !== 'list')} onClick={() => { if (id !== view) morph(() => setView(id)); }}>{l}</button>)}
            </div>
            <CareCard care={care} here={!cardInside} />
            {wallBody()}
          </div>
        </div>
      </div>
      <Sheet open={sheet === 'filters'} onClose={() => setSheet('')} title="Filters"><FilterForm f={filters} set={setFilters} done={() => setSheet('')} /></Sheet>
      <PlaceSheet open={sheet === 'place'} onClose={() => setSheet('')} />
      <Sheet open={sheet === 'badges'} onClose={() => setSheet('')} title="My badges"><Badges log={log} witness={witness} /></Sheet>
      {ready && <ReportSheet target={reporting} uid={ready.uid} onClose={() => setReporting(null)} />}
      {lot && <div className="toast lot" role="dialog" aria-modal="false" aria-label="Something to pray for">
        {lot.kind === 'wall' && lot.post.cc && <p className="lot-from"><i aria-hidden="true" />{countryName(lot.post.cc)}</p>}
        <p style={{ fontSize: 19, marginBottom: 8 }}>{lot.kind === 'wall' ? lot.post.body : lot.req.body}</p>
        <p style={{ color: 'rgba(250,248,255,.65)', fontSize: 14 }}>"The lot is cast into the lap; but the whole disposing thereof is of the LORD." Proverbs 16:33</p>
        {(!lotSeen || lot.kind === 'list') && <p style={{ color: 'rgba(250,248,255,.65)', fontSize: 14, margin: '4px 0 0' }}>{FIRST_USE}</p>}
        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          <button className="prayed" data-sound="none" onClick={() => {
            if (lot.kind === 'wall') { pray(lot.post); setLot(null); setLotSeen(true); return; }
            if (!today(lot.req.last)) { play('achievement'); saveList(list.map((r) => r.id === lot.req.id ? { ...r, prayed: r.prayed + 1, last: Date.now() } : r)); }
            closeLot();
          }}>I prayed</button>
          <button className="reply" onClick={closeLot}>Close</button>
        </div>
      </div>}
    </div>
  );
}

function PostCard({ p, mine, prayed, busy, onPray, onReport }: { p: Post; mine: boolean; prayed: boolean; busy: boolean; onPray: () => void; onReport: () => void }) {
  const go = useNavigate();
  const where = countryName(p.cc);
  return <article className="glass req">
    <div className="meta"><span><span className="who">{p.name || 'Anonymous'}</span> · {p.tag}{where ? ` · ${where}` : ''} · {p.answered ? `answered ${ago(p.answered)}` : ago(p.at)}</span></div>
    <p className="body">{p.body}</p>
    {p.verse && <button className="req-verse" onClick={() => go(`/bible?ref=${encodeURIComponent(p.verse!)}`)}>Holding on to {p.verse}</button>}
    {p.update && <p className="upd"><b>Update: </b>{p.update}</p>}
    <p className="prayed-line">{prayedLine(p, mine)}</p>
    <div className="acts">
      {!mine && !p.answered && <button className="prayed" data-sound="none" disabled={busy} aria-pressed={prayed} onClick={onPray}><Icon n="hands" size={22} />{prayed ? 'You prayed' : 'I prayed'}</button>}
      <span style={{ flex: 1 }} />
      {p.answered && <button className="icon-btn" aria-label="Share this answered prayer" onClick={() => shareCard('Answered prayer', p.update ? `${p.body} Update: ${p.update}` : p.body)}><Icon n="share" /></button>}
      {!mine && <button className="icon-btn" aria-label="Report this request" onClick={onReport}><Flag size={20} aria-hidden="true" /></button>}
    </div>
  </article>;
}

function Compose({ writing, setWriting, busy, onSubmit, name, teen, where }: { teen: boolean; writing: { body: string; tag: Topic; from?: string }; setWriting: (w: { body: string; tag: Topic; from?: string } | null) => void; busy: boolean; onSubmit: (e: React.FormEvent, f: FormData) => void; name: string; where: string }) {
  const problem = writing.body.trim() ? postProblem(writing.body) : '';
  return <form className="glass req compose" onSubmit={(e) => onSubmit(e, new FormData(e.currentTarget))}>
    <label className="set-label" htmlFor="wall-body">What can people pray for?</label>
    <textarea id="wall-body" className="field" rows={3} maxLength={500} autoFocus value={writing.body} onChange={(e) => setWriting({ ...writing, body: e.target.value })} placeholder="Keep out anything that could identify someone else." aria-describedby="wall-problem" />
    <p id="wall-problem" className="set-hint" role="status">{problem}</p>
    <div className="chips" role="radiogroup" aria-label="Theme" style={{ marginTop: 6 }}>{TOPICS.map((t) => <button key={t} type="button" role="radio" className="chip" aria-checked={writing.tag === t} onClick={() => setWriting({ ...writing, tag: t })}>{t}</button>)}</div>
    <label className="set-label" htmlFor="wall-verse" style={{ marginTop: 10 }}>A verse you're holding on to (optional)</label>
    <input id="wall-verse" name="verse" className="field" placeholder="Psalm 46:1" autoComplete="off" />
    {teen ? <p className="set-hint" style={{ marginTop: 12 }}>Under 18, your requests always say Anonymous.</p>
      : <label className="toggle-row" style={{ marginTop: 12 }}><input type="checkbox" name="named" /><span>Show my first name ({name || 'from your profile'}). Otherwise it says Anonymous.</span></label>}
    <p className="set-hint" style={{ marginTop: 8 }}>Place shown: {where}</p>
    <div className="acts"><button className="prayed" type="submit" disabled={busy || !writing.body.trim() || !!problem}>Post to the wall</button><button type="button" className="reply" onClick={() => setWriting(null)}>Cancel</button></div>
  </form>;
}

function Mine({ posts, log, onBadges, reload }: { posts: Post[] | null; log: PrayLog[]; witness: number; onBadges: () => void; reload: () => void }) {
  const [updating, setUpdating] = useState<Post | null>(null);
  const [text, setText] = useState('');
  const [armed, setArmed] = useState('');
  if (posts === null) return <p className="set-hint" role="status">Loading your requests…</p>;
  const save = async () => {
    if (!updating) return; const problem = text.trim() ? postProblem(text) : '';
    if (problem) return notify(problem);
    try { await markAnswered(updating.id, text, !!updating.answered); play('achievement'); notify('Updated. Everyone who prayed can see it now.'); setUpdating(null); reload(); } catch { notify(OFFLINE); }
  };
  const remove = async (p: Post) => {
    if (armed !== p.id) { setArmed(p.id); window.setTimeout(() => setArmed((a) => (a === p.id ? '' : a)), 4000); return; }
    try { await deletePost(p.id); notify('Taken off the wall.'); reload(); } catch { notify(OFFLINE); }
  };
  return <>
    <div className="mine-top"><button className="chip" onClick={onBadges}><Flame size={17} aria-hidden="true" />{streak(log) ? `${streak(log)} day${streak(log) === 1 ? '' : 's'} in a row` : 'Badges'}</button><Tip about="your requests" text="You see how many people prayed and from which countries. Never who." /></div>
    {posts.length === 0 && <p className="set-hint" style={{ margin: '16px 4px' }}>You haven't asked for prayer on the wall yet. Asking is brave. James 5:16 is on your side.</p>}
    {posts.map((p) => <article key={p.id} className="glass req">
      <div className="meta"><span>{p.name || 'Anonymous'} · {p.tag} · {p.answered ? `answered ${ago(p.answered)}` : ago(p.at)}</span></div>
      <p className="body">{p.body}</p>
      {p.verse && <p className="set-hint">Holding on to {p.verse}</p>}
      {p.update && <p className="upd"><b>Update: </b>{p.update}</p>}
      <p className="prayed-line">{prayedLine(p, true)}</p>
      {topLands(p.lands).length > 0 && <ul className="lands" aria-label="Countries that prayed">{topLands(p.lands).map(([cc, n]) => <li key={cc}>{countryName(cc)} · {n}</li>)}</ul>}
      <div className="acts">
        <button className="reply" onClick={() => { setUpdating(p); setText(p.update ?? ''); }}>{p.answered ? 'Edit update' : 'It\'s answered'}</button>
        <span style={{ flex: 1 }} />
        {p.answered && <button className="icon-btn" aria-label="Share this answered prayer as a card" onClick={() => shareCard('Answered prayer', p.update ? `${p.body} Update: ${p.update}` : p.body, `${p.prayed} people prayed · Verse`)}><Icon n="share" /></button>}
        <button className={`icon-btn${armed === p.id ? ' armed' : ''}`} aria-label={armed === p.id ? 'Tap again to delete' : 'Delete from the wall'} onClick={() => remove(p)}>{armed === p.id ? <span className="armed-txt">Delete?</span> : <Trash2 size={20} aria-hidden="true" />}</button>
      </div>
    </article>)}
    {updating && <form className="toast" role="dialog" aria-label="Post an update" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <label className="set-label" htmlFor="upd">{updating.answered ? 'Your update' : 'How did God answer? (optional)'}</label>
      <textarea id="upd" className="field" rows={3} maxLength={500} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="The people who prayed will love this." />
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}><button className="prayed" type="submit">{updating.answered ? 'Save' : 'Mark answered'}</button><button type="button" className="reply" onClick={() => setUpdating(null)}>Cancel</button></div>
    </form>}
  </>;
}

function Badges({ log, witness }: { log: PrayLog[]; witness: number }) {
  const list = badges(log, witness);
  return <div className="stack">
    <p className="hint"><Lock size={15} aria-hidden="true" /> Only you see these, unless you share one.</p>
    <div className="badge-grid">{list.map((b) => <div key={b.id} className={`badge${b.earned ? ' on' : ''}`}>
      <b>{b.earned ? '★ ' : ''}{b.title}</b><span>{b.detail}</span>
      {b.earned && <button className="link-btn" onClick={() => shareCard('A Verse badge', `${b.title}. ${b.detail}.`)}>Share</button>}
    </div>)}</div>
  </div>;
}

function FilterForm({ f, set, done }: { f: Filters; set: (f: Filters) => void; done: () => void }) {
  const [countries] = useState(countriesByName);
  return <div className="stack">
    <label><span className="field-label">When</span><select className="field2" value={f.since} onChange={(e) => set({ ...f, since: e.target.value as Filters['since'] })}>
      <option value="any">Any time</option><option value="day">Last 24 hours</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option></select></label>
    <label><span className="field-label">Country</span><select className="field2" value={f.cc} onChange={(e) => set({ ...f, cc: e.target.value })}>
      <option value="">Anywhere</option>{countries.map((c) => <option key={c.cc} value={c.cc}>{c.name}</option>)}</select></label>
    <label><span className="field-label">Theme</span><select className="field2" value={f.tag} onChange={(e) => set({ ...f, tag: e.target.value })}>
      <option value="">Every theme</option>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
    <div className="set-actions"><button className="btn-ghost" onClick={() => set(NO_FILTERS)}>Clear</button><button className="btn-sunset" onClick={done}>Show requests</button></div>
  </div>;
}
