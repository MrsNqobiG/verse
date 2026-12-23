import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleHelp, Heart, Lightbulb, MapPin, Plus, Star, Trash2, TriangleAlert, User, Volume2 } from 'lucide-react';
import { parseRef } from '../../lib/bible';
import { speak } from '../../lib/a11y';
import { usePersist } from '../../lib/store';
import { ICONS, addNode, backing, connect, newMap, nudge, outline, removeNode, type Node, type StudyMap } from '../../lib/study/mapping';
import { CROSSREF_SOURCE, connections, type Link } from '../../lib/study/original';
import { threadPlan } from '../../lib/study/themes';
import { encode } from '../../lib/study/data';
import { versesIn } from '../../lib/study/plans';
import { usePlans } from '../../lib/study/usePlans';
import { Head, Seg, notify, tap } from '../../ui/kit';
import { mapDraft } from '../../lib/study/together';
import ShareSheet from './ShareSheet';
import { Page, useLoad, useLog, useMinutes } from './bits';

const GLYPH: Record<string, typeof User> = { person: User, place: MapPin, question: CircleHelp, heart: Heart, warning: TriangleAlert, light: Lightbulb };
const WORD: Record<string, string> = { person: 'Person', place: 'Place', question: 'Question', heart: 'Feeling', warning: 'Trouble', light: 'Idea' };

/** Study maps (STU-022, STU-007). Drag if you like; every move also has a button, and the outline says it all in words. */
export default function MapScreen() {
  const [params, setParams] = useSearchParams();
  const [last] = usePersist('study:last', 'Luke 19');
  const [maps, setMaps] = usePersist<StudyMap[]>('study:maps', []);
  const m = maps.find((x) => x.id === params.get('id')), ref = params.get('ref') ?? last;
  const { log, add } = useLog(); const mins = useMinutes();
  if (m) return <Edit key={m.id} m={m} set={(n) => setMaps((l) => l.map((x) => (x.id === n.id ? n : x)))} remove={() => { if (window.confirm(`Delete the map "${m.title}"? This can't be undone.`)) { setMaps((l) => l.filter((x) => x.id !== m.id)); setParams({}); } }}
    back={() => { if (m.nodes.length > 1 && !log.some((a) => a.kind === 'map' && a.ref === m.ref && a.at > Date.now() - 36e5)) add({ kind: 'map', ref: m.ref, mins: mins(), connections: m.edges.length || undefined, skill: m.key ? 'judging' : m.edges.length ? 'connecting' : 'mapping' }); setParams({}); }} />;
  return <Page title="Maps" hint="A whole passage on one page: who, where, what joins to what, and the verse that holds it up.">
    <button className="btn-sunset block" onClick={() => { const n = newMap(ref, ref, Date.now()); setMaps((l) => [n, ...l]); setParams({ id: n.id }); }}><Plus size={18} aria-hidden="true" />New map for {ref}</button>
    {maps.length > 0 && <div className="group">{maps.map((x) => <button key={x.id} className="row" onClick={() => { tap(); setParams({ id: x.id }); }}><span className="row-label">{x.title}<small className="row-sub">{x.nodes.length} notes, {x.edges.length} {x.edges.length === 1 ? 'link' : 'links'}</small></span></button>)}</div>}
  </Page>;
}

function Edit({ m, set, remove, back }: { m: StudyMap; set: (m: StudyMap) => void; remove: () => void; back: () => void }) {
  const go = useNavigate();
  const { begin } = usePlans();
  const [view, setView] = useState<'map' | 'words'>('map'), [sharing, setSharing] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [text, setText] = useState(''), [icon, setIcon] = useState<string>('person');
  const [to, setTo] = useState(''), [why, setWhy] = useState(''), [check, setCheck] = useState(false);
  const box = useRef<HTMLDivElement>(null), drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const node = m.nodes.find((n) => n.id === sel), others = m.nodes.filter((n) => n.id !== sel), H = Math.max(340, ...m.nodes.map((n) => n.y * 3.4 + 90));
  // Readers' cross references for the verses on this map, fetched only when the person asks to check (STU-007).
  const refs = useMemo(() => m.nodes.map((n) => n.ref).filter((r): r is string => !!r), [m.nodes]);
  const links = useLoad(async () => { const out: Record<string, Link[]> = {}; if (check) for (const r of [...new Set(refs)]) { const x = parseRef(r)[0]; if (x?.verse) out[r] = (await connections(x.book, x.chapter))[x.verse] ?? []; } return out; }, [check, refs.join()]);
  const addIt = (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; const r = parseRef(text)[0]; set(addNode(m, { text, icon, ref: r?.verse && r.verse <= versesIn(r.book, r.chapter) ? `${r.book} ${r.chapter}:${r.verse}` : undefined }, `n${Date.now().toString(36)}`)); setText(''); };
  const move = (dx: number, dy: number) => { tap(); if (sel) set(nudge(m, sel, dx, dy)); };
  const change = (p: Partial<Node>) => set({ ...m, nodes: m.nodes.map((n) => (n.id === sel ? { ...n, ...p } : n)) });
  const thread = () => {
    const p = { ...threadPlan(m.title.slice(0, 40), refs.map((r) => { const x = parseRef(r)[0]; return encode(x.book, x.chapter, x.verse); })), id: `mine-${Date.now().toString(36)}` };
    begin(p); notify('Your thread is a plan now.'); go(`/study/plans?plan=${p.id}`);
  };
  const at = (id: string) => m.nodes.find((n) => n.id === id)!;
  return <Page title={m.title} back={back}>
    <label><span className="field-label">Name</span><input className="field2" value={m.title} maxLength={60} onChange={(e) => set({ ...m, title: e.target.value })} /></label>
    <Seg label="How to see it" value={view} onChange={setView} options={[{ id: 'map', label: 'Map' }, { id: 'words', label: 'In words' }]} />
    {view === 'map' ? <div className="map-box" ref={box} style={{ height: H }}>
      <svg aria-hidden="true" width="100%" height={H}>{m.edges.map((e) => { const a = at(e.a), b = at(e.b); return <line key={e.a + e.b} x1={`${a.x}%`} y1={a.y * 3.4 + 22} x2={`${b.x}%`} y2={b.y * 3.4 + 22} />; })}</svg>
      {!m.nodes.length && <p className="hint map-empty">Empty page. Add someone, somewhere or a verse below.</p>}
      {m.nodes.map((n) => { const G = GLYPH[n.icon ?? 'light'] ?? Lightbulb; return <button key={n.id} className="map-node" style={{ left: `${n.x}%`, top: n.y * 3.4 }} aria-pressed={sel === n.id} data-key={m.key === n.id || undefined}
        aria-label={`${WORD[n.icon ?? 'light']}: ${n.text}${m.key === n.id ? ', the key verse' : ''}`}
        onPointerDown={(e) => { drag.current = { id: n.id, x: e.clientX, y: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current, w = box.current?.clientWidth; if (!d || !w || d.id !== n.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 6) return; drag.current = { ...d, x: e.clientX, y: e.clientY, moved: true }; set(nudge(m, n.id, (dx / w) * 100, dy / 3.4)); }}
        onPointerUp={() => { window.setTimeout(() => { drag.current = null; }, 0); }} onPointerCancel={() => { drag.current = null; }}
        onClick={() => { if (drag.current?.moved) return; tap(); setSel(sel === n.id ? null : n.id); }}><G size={14} aria-hidden="true" />{n.text}{m.key === n.id && <Star size={13} aria-hidden="true" />}</button>; })}
    </div> : <><ol className="outline-words">{outline(m).map((l) => <li key={l}>{l}</li>)}</ol><div className="btn-row"><button className="chip" onClick={() => { tap(); speak(outline(m).join(' ')); }}><Volume2 size={15} aria-hidden="true" />Read it to me</button><button className="chip" onClick={() => { tap(); setSharing(true); }}>Share it</button></div></>}
    <ShareSheet draft={sharing ? mapDraft(m) : null} onClose={() => setSharing(false)} />

    {node ? <section className="card stack" aria-label={`Change ${node.text}`}><h2 className="sec-h">{node.text}</h2>
      <div className="btn-row" role="group" aria-label="Move it"><button className="ibtn" aria-label="Move left" onClick={() => move(-8, 0)}><ArrowLeft size={18} /></button><button className="ibtn" aria-label="Move right" onClick={() => move(8, 0)}><ArrowRight size={18} /></button><button className="ibtn" aria-label="Move up" onClick={() => move(0, -8)}><ArrowUp size={18} /></button><button className="ibtn" aria-label="Move down" onClick={() => move(0, 8)}><ArrowDown size={18} /></button></div>
      <label><span className="field-label">Which group is it in?</span><input className="field2" list="map-groups" value={node.group ?? ''} maxLength={30} onChange={(e) => change({ group: e.target.value || undefined })} placeholder="You name it" /></label><datalist id="map-groups">{[...new Set(m.nodes.map((n) => n.group).filter(Boolean))].map((g) => <option key={g} value={g} />)}</datalist>
      {others.length > 0 && <form className="stack" onSubmit={(e) => { e.preventDefault(); set(connect(m, node.id, to || others[0].id, why)); setWhy(''); notify('Joined.'); }}><label><span className="field-label">Join it to</span><select className="field2" value={to || others[0].id} onChange={(e) => setTo(e.target.value)}>{others.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}</select></label><label><span className="field-label">Because…</span><input className="field2" value={why} maxLength={140} onChange={(e) => setWhy(e.target.value)} /></label><button className="btn quiet">Join them</button></form>}
      <div className="btn-row"><button className="chip" aria-pressed={m.key === node.id} onClick={() => { tap(); set({ ...m, key: m.key === node.id ? undefined : node.id }); }}><Star size={14} aria-hidden="true" />This holds it all up</button><button className="chip" onClick={() => { set(removeNode(m, node.id)); setSel(null); }}><Trash2 size={14} aria-hidden="true" />Remove</button></div></section>
      : <form className="stack" onSubmit={addIt}><label><span className="field-label">Add to the map</span><input className="field2" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="Zacchaeus, the crowd, Luke 19:10" /></label>
        <div className="chip-row" role="group" aria-label="What kind of thing is it?">{ICONS.map((i) => <button key={i} type="button" className="chip" aria-pressed={icon === i} onClick={() => { tap(); setIcon(i); }}>{WORD[i]}</button>)}</div><button className="btn" disabled={!text.trim()}><Plus size={16} aria-hidden="true" />Add</button></form>}

    {m.edges.length > 0 && <section className="stack"><Head icon={Lightbulb} title="Your links" /><ul className="plain-list">{m.edges.map((e) => <li key={e.a + e.b}><span>{at(e.a).text} and {at(e.b).text}<small className="row-sub">{e.why || 'No reason yet'}{check && links && links !== 'err' ? (backing(at(e.a), at(e.b), links) === 'backed' ? ' · other readers link these too' : ` · your idea${e.why ? '' : ', so explain it'}`) : ''}</small></span><button className="ibtn" aria-label={`Remove the link between ${at(e.a).text} and ${at(e.b).text}`} onClick={() => set({ ...m, edges: m.edges.filter((x) => x !== e) })}><Trash2 size={16} /></button></li>)}</ul>
      {!check ? <button className="btn quiet" onClick={() => setCheck(true)}>See which ones other readers have made</button> : links === null ? <p className="hint" role="status">Checking…</p> : links === 'err' ? <p className="hint">That needs a connection the first time.</p> : <p className="srcs">Only links between two verses can be checked. {CROSSREF_SOURCE}</p>}</section>}
    <div className="btn-row">{new Set(refs).size > 1 && <button className="btn quiet" onClick={thread}>Turn its verses into a plan</button>}<button className="btn quiet" onClick={remove}><Trash2 size={16} aria-hidden="true" />Delete map</button></div>
  </Page>;
}
