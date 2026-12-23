import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Building2, Church as ChurchIcon, Clock, HandHeart, Handshake, MapPin, Share2, Gift, ChartPie, Store, FileText, SearchCheck, type LucideIcon } from 'lucide-react';
import { GameArt } from './games/art';
import { Steps, Tip } from '../ui/Tip';
import { Head, Seg, notify, TitleBar } from '../ui/kit';
import { countryName, countriesByName } from '../lib/connect/countries';
import { AGREEMENT, KIND_LABEL, appProblem, deleteChurch, km, listChurches, listOrgs, myApp, needsMin, regionUnlock, safeLink, saveChurch, sortChurches, withdrawApp, apply,
  type Church, type ChurchInput, type Org, type OrgApp } from '../lib/connect/network';
import { postProblem } from '../lib/connect/wall';
import { ConnectHeader } from './Connect';
import { AgeSetup, CommunityGate, OFFLINE, PlaceSheet, useCommunity, usePlace} from './connect/common';

// Connect › More: Church Finder (CON-051), Partner Network (CON-020 to CON-025), Needs (CON-030) and what's coming.
const back = (go: ReturnType<typeof useNavigate>) => <button className="ibtn" aria-label="Back" onClick={() => go('/connect/more')}><ArrowLeft size={20} /></button>;
const invite = async () => {
  const text = 'Verse is looking for churches and non-profits to verify real needs in their area. If you trust an organisation, send them this.';
  const url = `${location.origin}/connect/network`;
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); notify('Copied. Send it to them however you like.'); } } catch { /* closed */ }
};

const DOORS: [string, LucideIcon, string, string, string][] = [
  ['churches', ChurchIcon, 'Church Finder', 'Listed, not endorsed', '/connect/churches'], ['prayer-room', Clock, 'Prayer Room', 'Take an hour', '/connect/room'],
  ['needs', HandHeart, 'Needs', 'Opening region by region', '/connect/needs'], ['network', Handshake, 'Partner Network', 'For churches and non-profits', '/connect/network'],
];
export default function ConnectMore() {
  const go = useNavigate();
  return <div className="page px frame bg-twilight wall" style={{ minHeight: '100dvh' }}>
    <div className="backdrop" aria-hidden="true" />
    <div className="page-inner">
      <ConnectHeader title="CONNECT" active="More" />
      <div className="stack" style={{ maxWidth: 720 }}>
        <div className="doors">
          {DOORS.map(([id, icon, label, about, to]) => <button key={id} className="shelf-card" title={about} aria-label={`${label}. ${about}`} onClick={() => go(to)}><GameArt id={id} icon={icon} /><b>{label}</b>{id === 'churches' && <span>Listed, not endorsed</span>}</button>)}
        </div>
        <section className="later">
          <h2>Coming later</h2>
          <ul className="later-list">
            <li><Gift size={20} aria-hidden="true" /><span>Giving to verified needs</span><Tip about="giving" text="This waits until Verse has a licensed payment provider, so money goes straight to a school, clinic or shop, never through us." /></li>
            <li><ChartPie size={20} aria-hidden="true" /><span>State of the Church</span><Tip about="State of the Church" text="This needs a private counting service first, so nobody can ever be picked out of the numbers. We'd rather wait than guess." /></li>
          </ul>
        </section>
        {/* P-10; CON-052. LEGAL_REVIEW: own-risk wording belongs in the Terms (LEG-033). */}
        <p className="set-hint">Verse never organises in-person meetups or events. Community spaces are used at your own risk, as the Terms explain.</p>
      </div>
    </div>
  </div>;
}

// ---- Church Finder (CON-051)
const BLANK: ChurchInput = { name: '', denom: '', address: '', cc: '', city: '', times: '', stream: '' };
export function ChurchFinder() {
  const go = useNavigate();
  const c = useCommunity();
  const ready = c.state === 'ready' ? c : null;
  const [list, setList] = useState<Church[] | null>(null);
  const [by, setBy] = useState<'name' | 'near'>('name');
  const [here, setHere] = useState<{ lat: number; lng: number } | undefined>();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ id?: string; c: ChurchInput } | null>(null);
  const load = () => ready && listChurches(ready.uid).then(setList).catch(() => { setList([]); notify(OFFLINE); });
  useEffect(() => { load(); }, [ready?.uid]);
  const near = () => {
    if (!navigator.geolocation) return notify('This browser can\'t share a location.');
    // Used once to sort, never stored or sent (POPIA minimality).
    navigator.geolocation.getCurrentPosition((p) => { setHere({ lat: p.coords.latitude, lng: p.coords.longitude }); setBy('near'); }, () => notify('No location, no problem. Sorting A to Z.'));
  };
  const shown = useMemo(() => sortChurches((list ?? []).filter((x) => x.verified && (!q.trim() || `${x.name} ${x.city} ${x.denom} ${countryName(x.cc)}`.toLowerCase().includes(q.trim().toLowerCase()))), by, here), [list, q, by, here]);
  const mine = (list ?? []).filter((x) => ready && x.admin === ready.uid);
  if (editing && ready) return <ChurchForm init={editing.c} id={editing.id} uid={ready.uid} done={() => { setEditing(null); load(); }} />;
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Church Finder" lead={back(go)} />
    <p className="note-card"><BadgeCheck size={16} aria-hidden="true" />Listed, not endorsed. Churches describe themselves. No rankings, ratings or paid spots.</p>
    {!ready ? <CommunityGate c={c} what="Church Finder" /> : <>
      <input className="field2" type="search" aria-label="Search churches" placeholder="Search by name, town or denomination" value={q} onChange={(e) => setQ(e.target.value)} />
      <Seg label="Sort" value={by} onChange={(v) => (v === 'near' && !here ? near() : setBy(v))} options={[{ id: 'name', label: 'A to Z' }, { id: 'near', label: 'Nearest' }]} />
      {list === null ? <p className="hint" role="status">Loading…</p> : shown.length === 0
        ? <p className="empty-card">{q ? 'No church by that name yet.' : 'No churches are listed yet. If you help run one, list it below. It shows once the Verse team has checked it.'}</p>
        : shown.map((x) => <ChurchCard key={x.id} c={x} dist={here && x.lat != null && x.lng != null ? Math.round(km(here, { lat: x.lat, lng: x.lng })) : undefined} />)}
      <Head icon={Building2} title="Run a church?" />
      {mine.map((x) => <div key={x.id} className="listing">
        <b>{x.name}</b> {x.verified ? <span className="verified"><BadgeCheck size={14} aria-hidden="true" />Claimed and checked</span> : <span className="meta-line">Waiting for a check</span>}
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button className="btn-ghost" style={{ minHeight: 44, padding: '0 14px' }} onClick={() => setEditing({ id: x.id, c: { name: x.name, denom: x.denom, address: x.address, cc: x.cc, city: x.city, times: x.times, stream: x.stream, lat: x.lat, lng: x.lng } })}>Edit</button>
          <button className="btn-ghost danger" style={{ minHeight: 44, padding: '0 14px', marginTop: 0 }} onClick={async () => { if (window.confirm('Remove this listing?')) { await deleteChurch(x.id).catch(() => notify(OFFLINE)); load(); } }}>Remove</button>
        </div>
      </div>)}
      {!ready.profile ? <AgeSetup uid={ready.uid} onDone={ready.setProfile} /> : ready.adult ? <button className="btn-sunset block" onClick={() => setEditing({ c: BLANK })}>List your church</button> : !ready.paused && <p className="set-hint">Listing a church is for adults who help run it.</p>}
      <p className="row-sub">Listing a church makes you its admin on Verse (the claim). The Verse team checks each listing and every edit before it shows.</p>
    </>}
  </div></div>;
}
function ChurchCard({ c, dist }: { c: Church; dist?: number }) {
  const link = safeLink(c.stream);
  return <article className="listing">
    <b>{c.name}</b> <span className="verified"><BadgeCheck size={14} aria-hidden="true" />Claimed</span>
    <p className="meta-line">{[c.denom, [c.city, countryName(c.cc)].filter(Boolean).join(', '), dist != null ? `${dist} km away` : ''].filter(Boolean).join(' · ')}</p>
    {c.address && <p className="set-hint"><MapPin size={14} aria-hidden="true" /> {c.address}</p>}
    {c.times && <p className="set-hint">{c.times}</p>}
    {link && <a className="link-btn" href={link} target="_blank" rel="noopener noreferrer">Watch online</a>}
  </article>;
}
function ChurchForm({ init, id, uid, done }: { init: ChurchInput; id?: string; uid: string; done: () => void }) {
  const [c, setC] = useState(init); const [busy, setBusy] = useState(false);
  const [countries] = useState(countriesByName);
  const set = (k: keyof ChurchInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setC({ ...c, [k]: e.target.value });
  const problem = c.name.trim().length < 2 ? 'Add the church\'s name.' : !c.cc ? 'Choose a country.' : [c.address, c.times, c.denom, c.city].map(postProblem).find((p) => p && !p.startsWith('Write')) ?? (c.stream && !safeLink(c.stream) ? 'The live-stream link must start with https://' : '');
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (problem) return notify(problem);
    setBusy(true);
    try { await saveChurch(uid, c, id); notify('Sent for checking. It shows once the Verse team has looked.'); done(); } catch { notify(OFFLINE); setBusy(false); }
  };
  const pin = () => navigator.geolocation?.getCurrentPosition((p) => setC({ ...c, lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4) }), () => notify('Couldn\'t get a location. Distance sorting will skip this church.'));
  return <div className="scr"><div className="scr-in">
    <TitleBar title={id ? 'Edit listing' : 'List your church'} lead={<button className="ibtn" aria-label="Back" onClick={done}><ArrowLeft size={20} /></button>} />
    <form className="stack" onSubmit={save}>
      <p className="hint">Describe your church in its own words. No phone numbers: people can find you at your address or online.</p>
      <label><span className="field-label">Name</span><input className="field2" maxLength={100} value={c.name} onChange={set('name')} /></label>
      <label><span className="field-label">Denomination or tradition, as you describe it</span><input className="field2" maxLength={60} value={c.denom} onChange={set('denom')} /></label>
      <label><span className="field-label">Country</span><select className="field2" value={c.cc} onChange={set('cc')}><option value="">Choose</option>{countries.map((x) => <option key={x.cc} value={x.cc}>{x.name}</option>)}</select></label>
      <label><span className="field-label">Town or city</span><input className="field2" maxLength={60} value={c.city} onChange={set('city')} /></label>
      <label><span className="field-label">Street address</span><input className="field2" maxLength={200} value={c.address} onChange={set('address')} /></label>
      <label><span className="field-label">Service times</span><textarea className="field2" style={{ minHeight: 80, paddingTop: 10 }} maxLength={300} value={c.times} onChange={set('times')} placeholder="Sundays 9:00 and 18:00" /></label>
      <label><span className="field-label">Live-stream link (optional)</span><input className="field2" type="url" maxLength={200} value={c.stream} onChange={set('stream')} placeholder="https://" /></label>
      <button type="button" className="btn-ghost block" style={{ minHeight: 48 }} onClick={pin}><MapPin size={16} aria-hidden="true" />{c.lat != null ? `Pinned at ${c.lat}, ${c.lng}` : 'I\'m at the church: pin its location'}</button>
      {problem && <p className="row-sub" role="status">{problem}</p>}
      <button className="btn-sunset block" disabled={busy || !!problem}>Send for checking</button>
    </form>
  </div></div>;
}

// ---- Partner Network (CON-020 to CON-025)
const EMPTY_APP: OrgApp = { name: '', kind: 'npo', cc: '', region: '', city: '', regNo: '', pbo: '', website: '', email: '', refs: '', founding: true };
export function PartnerNetwork() {
  const go = useNavigate();
  const c = useCommunity();
  const ready = c.state === 'ready' ? c : null;
  const [mine, setMine] = useState<OrgApp | null | undefined>(undefined);
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [form, setForm] = useState<OrgApp | null>(null);
  useEffect(() => {
    if (!ready) return;
    myApp(ready.uid).then(setMine).catch(() => setMine(null));
    listOrgs().then(setOrgs).catch(() => setOrgs([]));
  }, [ready?.uid]);
  if (form && ready) return <Apply init={form} uid={ready.uid} done={(a) => { setForm(null); if (a) setMine(a); }} />;
  const active = (orgs ?? []).filter((o) => o.status === 'active');
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Partner Network" info="Churches, NPOs and NGOs who check that needs are real before anyone gives a cent. Founding Partners who join before Needs opens help decide where it opens first." lead={back(go)} />
    <Steps label="How joining works" items={[[FileText, 'Apply'], [Handshake, 'Accept the agreement'], [SearchCheck, 'We check you'], [BadgeCheck, 'Verified Partner']]} />
    <p className="set-hint">You'll need your registration details (in South Africa, your NPO or PBO number) and references. The agreement covers conduct, safeguarding and looking after people's data.</p>
    {!ready ? <CommunityGate c={c} what="the Partner Network" /> : <>
      {mine === undefined ? <p className="hint" role="status">Loading…</p> : mine ? <section className="glass set-card stack">
        <b>{mine.name}</b>
        <p className="set-hint">{mine.status === 'approved' ? 'Approved. You\'re a Verified Partner.' : mine.status === 'declined' ? `Not approved this time. ${mine.reason ?? ''}` : mine.status === 'more' ? `The Verse team needs a little more: ${mine.reason ?? ''}` : `Sent${mine.founding ? ' as a Founding Partner' : ''}. The Verse team will email ${mine.email} after checking.`}</p>
        {(mine.status === 'pending' || mine.status === 'more') && <div className="set-actions">
          <button className="btn-ghost" onClick={() => setForm(mine)}>Edit</button>
          <button className="btn-ghost danger" style={{ marginTop: 0 }} onClick={async () => { if (window.confirm('Withdraw your application?')) { await withdrawApp(ready.uid).catch(() => notify(OFFLINE)); setMine(null); } }}>Withdraw</button>
        </div>}
      </section> : !ready.profile ? <AgeSetup uid={ready.uid} onDone={ready.setProfile} /> : ready.adult ? <button className="btn-sunset block" onClick={() => setForm(EMPTY_APP)}>Apply as an organisation</button> : !ready.paused && <p className="set-hint">Applying is for adults who can speak for the organisation.</p>}
      <button className="btn-ghost block" style={{ minHeight: 48 }} onClick={invite}><Share2 size={16} aria-hidden="true" />Invite an organisation you trust</button>
      <Head icon={BadgeCheck} title="Verified Partners" />
      {orgs === null ? <p className="hint" role="status">Loading…</p> : active.length === 0 ? <p className="empty-card">No verified partners yet. The first ones will show here.</p>
        : active.sort((a, b) => a.name.localeCompare(b.name)).map((o) => <div key={o.uid} className="listing">
          <b>{o.name}</b> <span className="verified"><BadgeCheck size={14} aria-hidden="true" />Verified Partner</span>
          <p className="meta-line">{KIND_LABEL[o.kind]} · {[o.city, o.region, countryName(o.cc)].filter(Boolean).join(', ')}</p>
          {safeLink(o.website) && <a className="link-btn" href={safeLink(o.website)} target="_blank" rel="noopener noreferrer">Website</a>}
        </div>)}
    </>}
  </div></div>;
}
function Apply({ init, uid, done }: { init: OrgApp; uid: string; done: (a?: OrgApp) => void }) {
  const [a, setA] = useState(init); const [agree, setAgree] = useState(false); const [busy, setBusy] = useState(false);
  const [countries] = useState(countriesByName);
  const set = (k: keyof OrgApp) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setA({ ...a, [k]: e.target.value });
  const problem = appProblem(a);
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (problem) return notify(problem); if (!agree) return notify('Please read and accept the partner agreement.');
    setBusy(true);
    try { await apply(uid, a); notify('Application sent. Thank you for standing in the gap.'); done({ ...a, status: 'pending' }); } catch { notify(OFFLINE); setBusy(false); }
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Apply" lead={<button className="ibtn" aria-label="Back" onClick={() => done()}><ArrowLeft size={20} /></button>} />
    <form className="stack" onSubmit={send}>
      <label><span className="field-label">Organisation name</span><input className="field2" maxLength={100} value={a.name} onChange={set('name')} /></label>
      <label><span className="field-label">Type</span><select className="field2" value={a.kind} onChange={set('kind')}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label><span className="field-label">Country</span><select className="field2" value={a.cc} onChange={set('cc')}><option value="">Choose</option>{countries.map((x) => <option key={x.cc} value={x.cc}>{x.name}</option>)}</select></label>
      <label><span className="field-label">Province, state or region you serve</span><input className="field2" maxLength={60} value={a.region} onChange={set('region')} /></label>
      <label><span className="field-label">Town or city</span><input className="field2" maxLength={60} value={a.city} onChange={set('city')} /></label>
      <label><span className="field-label">Registration number {a.cc === 'ZA' ? '(NPO number)' : '(charity or company number)'}</span><input className="field2" maxLength={40} value={a.regNo} onChange={set('regNo')} /></label>
      <label><span className="field-label">PBO or tax-exempt number (optional)</span><input className="field2" maxLength={40} value={a.pbo} onChange={set('pbo')} /></label>
      <label><span className="field-label">Website (optional)</span><input className="field2" type="url" maxLength={200} value={a.website} onChange={set('website')} placeholder="https://" /></label>
      <label><span className="field-label">Email for the Verse team</span><input className="field2" type="email" maxLength={120} value={a.email} onChange={set('email')} autoComplete="email" /></label>
      <label><span className="field-label">References: who knows your work? Names and roles</span><textarea className="field2" style={{ minHeight: 90, paddingTop: 10 }} maxLength={800} value={a.refs} onChange={set('refs')} /></label>
      <p className="row-sub">Registration documents: the Verse team will ask for these by email for now. Uploading them in the app is coming later.</p>
      <label className="toggle-row"><input type="checkbox" checked={a.founding} onChange={(e) => setA({ ...a, founding: e.target.checked })} /><span>Join the Founding Partner waitlist</span></label>
      <details className="glass set-card"><summary className="set-label">Partner agreement ({AGREEMENT})</summary>
        <div className="set-hint stack" style={{ marginTop: 10 }}>
          {/* LEG-017. LEGAL_REVIEW: draft wording until counsel signs it off. */}
          <p><b>Draft, still being checked by a lawyer.</b> The final wording may change.</p>
          <p>Code of conduct: treat every person with dignity, never ask for payment or favours, never move people to other apps, and never meet anyone in person through Verse.</p>
          <p>Safeguarding: follow your own safeguarding policy, report any risk to a child or vulnerable adult to the authorities and to Verse at once.</p>
          <p>Data: use what Verse shares only to verify and meet the need it came with, keep it safe, and delete it when you're done (POPIA operator duties).</p>
          <p>Verse may spot-check your work and suspend partners who break this agreement.</p>
        </div>
      </details>
      <label className="toggle-row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I've read the partner agreement and accept it for my organisation.</span></label>
      {problem && <p className="row-sub" role="status">{problem}</p>}
      <button className="btn-sunset block" disabled={busy || !!problem || !agree}>Send application</button>
    </form>
  </div></div>;
}

// ---- Needs (CON-030): region by region, once enough verified partners are active.
export function Needs() {
  const go = useNavigate();
  const c = useCommunity();
  const ready = c.state === 'ready' ? c : null;
  const [place] = usePlace();
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [min, setMin] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  useEffect(() => { if (ready) { listOrgs().then(setOrgs).catch(() => setOrgs([])); needsMin().then(setMin); } }, [ready?.uid]);
  const u = orgs && min != null ? regionUnlock(orgs, place.discreet ? '' : place.cc, place.discreet ? '' : place.region, min) : null;
  const where = [place.region, countryName(place.cc)].filter(Boolean).join(', ');
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Needs" lead={back(go)} />
    <Steps label="How Needs works" items={[[ChurchIcon, 'A church checks it\'s real'], [Store, 'The school, clinic or shop is paid'], [HandHeart, 'Need met. Never cash']]} />
    {!ready ? <CommunityGate c={c} what="Needs" /> : !u ? <p className="hint" role="status">Loading…</p> : <>
      <section className="glass set-card stack" aria-live="polite">
        <b><MapPin size={16} aria-hidden="true" /> {!place.cc || place.discreet ? 'Where are you?' : u.open ? `Needs can open in ${where}` : `Needs is coming to ${where || 'your area'}`}</b>
        <p className="set-hint">{!place.cc || place.discreet ? 'Needs opens region by region. Tell Verse roughly where you are to see how close yours is.'
          : u.open ? `${u.active} verified partners are active here. Posting needs opens once Verse can pay suppliers directly.`
          : `${u.active} of ${u.min} verified partners so far. Invite an organisation you trust.`}</p>
        <div className="set-actions">
          <button className="btn-ghost" onClick={() => setSheet(true)}><MapPin size={16} aria-hidden="true" />{where || 'Set where you are'}</button>
          <button className="btn-sunset" onClick={invite}><Share2 size={16} aria-hidden="true" />Invite an organisation</button>
        </div>
      </section>
      <Head icon={HandHeart} title="How it will work" />
      <ul className="plain-list">
        <li>Ask anonymously: food, school fees, medical, transport, rent, work, counselling, practical help or emergencies.</li>
        <li>A verified partner near you checks it, with your consent, by call, video or documents. A home visit only if you want one.</li>
        <li>Checked needs go live. Givers pay the supplier directly, and both sides can stay anonymous.</li>
        <li>You can withdraw your need at any time.</li>
        <li>Givers browse needs worldwide or by nation, never by church or town.</li>
      </ul>
      <button className="btn-ghost block" style={{ minHeight: 48 }} onClick={() => go('/connect/network')}>Are you a church or non-profit? Become a partner</button>
    </>}
    <PlaceSheet open={sheet} onClose={() => setSheet(false)} />
  </div></div>;
}
