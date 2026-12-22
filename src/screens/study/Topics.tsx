import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Hammer, Search, Tags } from 'lucide-react';
import { CHRONO_SOURCE, NAVE_SOURCE, howBuilt, loadThemes, sprint, wayLabel, type Theme } from '../../lib/study/themes';
import { dayLabel, fmtMin, key, minutes } from '../../lib/study/plans';
import { usePlans } from '../../lib/study/usePlans';
import { decodeRef } from '../../lib/study/original';
import { loadTopic, loadTopicIndex, nice, searchTopics, topicLines } from '../../lib/study/topics';
import { usePersist } from '../../lib/store';
import { Fold, Seg, notify, tap } from '../../ui/kit';
import { Draft, Page, RefLink, Waiting, useLoad } from './bits';

/** Themes (STU-060 to STU-063) and topic study (STU-012). */
export default function Topics() {
  const [params, setParams] = useSearchParams();
  const themes = useLoad(loadThemes, []), index = useLoad(loadTopicIndex, []);
  const [q, setQ] = useState('');
  const t = themes && themes !== 'err' ? themes.find((x) => x.id === params.get('theme')) : undefined;
  const topic = params.get('topic');
  const hits = useMemo(() => (index && index !== 'err' ? searchTopics(index, q) : []), [index, q]);
  if (t) return <ThemeView t={t} back={() => setParams({})} />;
  if (topic) return <TopicView key={topic} name={topic} open={(n) => setParams({ topic: n })} back={() => setParams({})} />;
  const list = themes && themes !== 'err' ? themes.filter((x) => !q.trim() || x.title.toLowerCase().includes(q.trim().toLowerCase())) : [];
  return <Page title="Themes and topics" hint="Follow one idea through the whole Bible. Each theme says exactly how its passages were found.">
    <label className="stack"><span className="field-label">Search</span><input className="field2" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Forgiveness, water, Jericho" /></label>
    <Waiting v={themes} what="Fetching the themes…" />
    {[...new Set(list.map((x) => x.group))].map((g) => <section key={g} className="stack"><h2 className="sec-h">{g}</h2><div className="story-list">{list.filter((x) => x.group === g).map((x) => <button key={x.id} className="chip" onClick={() => { tap(); setParams({ theme: x.id }); }}>{x.title}</button>)}</div></section>)}
    {q.trim().length > 1 && <section className="stack"><h2 className="sec-h">Topic index</h2>{hits.length ? <div className="group">{hits.map((h) => <button key={h.name} className="row" onClick={() => { tap(); setParams({ topic: h.name }); }}><span className="row-label">{nice(h.name)}<small className="row-sub">{h.passages} {h.passages === 1 ? 'reference' : 'references'}</small></span></button>)}</div> : <p className="hint">{index === null ? 'Opening the index…' : `Nothing under "${q.trim()}". Try an older word: the index was written in the 1890s.`}</p>}</section>}
    <p className="srcs">{NAVE_SOURCE}</p>
  </Page>;
}

function ThemeView({ t, back }: { t: Theme; back: () => void }) {
  const go = useNavigate();
  const { begin, mine, wpm } = usePlans();
  const [days, setDays] = useState(30);
  const [order, setOrder] = useState<'bible' | 'time'>('bible');
  const [more, setMore] = useState(30);
  const [lens, setLens] = usePersist<string | null>('study:theme-lens', null);
  const plan = useMemo(() => sprint(t, { days, order, wpm }), [t, days, order, wpm]);
  const start = () => { notify(mine[plan.id] ? 'You already started this one. Here it is.' : 'Plan made. Day one is ready.'); begin(plan); go(`/study/plans?plan=${plan.id}`); };
  return <Page title={t.title} hint={t.blurb} back={back}>
    {t.headsUp && <p className="note-card">{t.headsUp}</p>}
    <section className="stack card"><h2 className="sec-h">Read it as a plan</h2>
      <fieldset><legend className="field-label">Days</legend><div className="chip-row">{[7, 14, 30, 60, 90].map((d) => <button key={d} className="chip" aria-pressed={days === d} onClick={() => { tap(); setDays(d); }}>{d}</button>)}</div></fieldset>
      <label><span className="field-label">Or pick your own number</span><input className="field2" type="number" inputMode="numeric" min={1} max={365} value={days} onChange={(e) => setDays(Math.min(365, Math.max(1, Math.round(Number(e.target.value)) || 1)))} /></label>
      <Seg label="Reading order" value={order} onChange={setOrder} options={[{ id: 'bible', label: 'Bible order' }, { id: 'time', label: 'Time order' }]} />
      <p className="hint">{plan.days} {plan.days === 1 ? 'day' : 'days'}, about {fmtMin(minutes(plan.items, wpm) / plan.days)} each. Day one: {dayLabel(plan.fixed![0])}.</p>
      <button className="btn-sunset block" onClick={start}>{mine[plan.id] ? 'Open this plan' : 'Start this plan'}</button>
      <button className="btn quiet block" aria-pressed={lens === t.id} onClick={() => { tap(); setLens(lens === t.id ? null : t.id); }}>{lens === t.id ? 'Stop watching for this theme' : 'Point it out in my other plans'}</button>
    </section>
    <Fold icon={Hammer} title="How this plan was built">{howBuilt(t).map((x) => <p key={x} className="hint">{x}</p>)}{order === 'time' && <p className="srcs">{CHRONO_SOURCE}</p>}<Draft /></Fold>
    <section className="stack"><h2 className="sec-h">Where it appears</h2><p className="hint">{t.p.length} passages. We show where it is. What it means is between you and the text.</p>
      <ul className="hit-list">{t.p.slice(0, more).map(([a, way, z]) => { const r = decodeRef(a), e = z ? decodeRef(z) : null, l = `${key(r)}:${r.verse}${e ? `–${e.chapter === r.chapter ? '' : `${e.chapter}:`}${e.verse}` : ''}`; return <li key={`${a}-${way}-${z}`}><RefLink to={`${key(r)}:${r.verse}`}>{l}</RefLink><span>{wayLabel(way)}</span></li>; })}</ul>
      {t.p.length > more && <button className="btn quiet" onClick={() => setMore(more + 60)}>Show more</button>}</section>
    {t.nave && <p className="srcs">{NAVE_SOURCE}</p>}
  </Page>;
}

function TopicView({ name, open, back }: { name: string; open: (n: string) => void; back: () => void }) {
  const entry = useLoad(() => loadTopic(name), [name]);
  const [more, setMore] = useState(40);
  const lines = useMemo(() => (entry && entry !== 'err' ? topicLines(entry) : []), [entry]);
  return <Page title={nice(name)} back={back} hint="As Nave wrote it. It's one person's index from the 1890s, so some of the wording shows its age.">
    {entry === 'err' && <Waiting v={entry} />}{entry === null && <p className="hint" role="status">Opening…</p>}
    <ul className="topic-lines">{lines.slice(0, more).map((l, i) => <li key={i} data-depth={l.depth}>{l.see ? <button className="link" onClick={() => open(l.see!)}><Tags size={13} aria-hidden="true" /> See {nice(l.see)}</button> : <p>{l.text}</p>}{l.refs.length > 0 && <div className="story-list">{l.refs.map((r, k) => <RefLink key={k} to={r.to}>{r.label}</RefLink>)}</div>}</li>)}</ul>
    {lines.length > more && <button className="btn quiet" onClick={() => setMore(more + 80)}><Search size={15} aria-hidden="true" />Show more</button>}
    <p className="srcs">{NAVE_SOURCE}</p>
  </Page>;
}
