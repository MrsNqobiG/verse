// Where everything comes from (PIPE-004), and what is still waiting for an expert to read it (PIPE-001). Both lists are the
// ones the tests check, so this page can't drift from what the app really uses.
import { BookOpen, Clapperboard, GraduationCap, PencilLine, Sparkles, Wrench, type LucideIcon } from 'lucide-react';
import { SubHeader } from '../components/TopActions';
import { CONTENT, type Item } from '../lib/content/review';
import { GROUPS, VERSION_LICENCES, deed, type Group, type Source } from '../lib/content/sources';
import { Fold } from '../ui/kit';

const ICON: Record<Group['id'], LucideIcon> = { bible: BookOpen, study: GraduationCap, media: Clapperboard, look: Sparkles, inside: Wrench };
const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}<span className="sr-only"> (opens in a new tab)</span></a>;
const One = ({ s }: { s: Source }) => { const d = deed(s.licence); return <li><b>{s.url ? <Out to={s.url}>{s.name}</Out> : s.name}</b><p>{s.use}{s.changed && ` ${s.changed}`}</p><small>{d ? <Out to={d}>{s.licence}</Out> : s.licence}</small></li>; };
const plain = ({ needs: w }: Item) => (w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0]);

export default function Sources() {
  const drafts = CONTENT.filter((i) => i.stage === 'draft'), checked = CONTENT.filter((i) => i.stage === 'auto_checked');
  return <div className="page px bg-twilight" style={{ minHeight: '100dvh' }}><div className="page-inner">
    <SubHeader title="Where it comes from" />
    <p className="set-hint">We don't make up Bible facts. Here's who we lean on, what they let us do, and what we're still getting checked.</p>
    <section className="glass set-card" aria-labelledby="src-h"><h2 id="src-h" className="set-title">Sources</h2>
      {GROUPS.map((g) => <Fold key={g.id} icon={ICON[g.id]} title={g.title} defaultOpen={g.id === 'bible'}>
        {g.note && <p className="set-hint">{g.note}</p>}
        <ul className="src-list">{g.items.map((s) => <One key={s.name} s={s} />)}</ul>
        {g.id === 'bible' && <><h3 className="set-label">Every version</h3><ul className="src-list tight">{VERSION_LICENCES.map((v) => <li key={v.id}><b>{v.name}</b><small>{v.licence}</small></li>)}</ul></>}
      </Fold>)}
    </section>
    <section className="glass set-card" aria-labelledby="rev-h"><h2 id="rev-h" className="set-title">What we wrote ourselves</h2>
      <p className="set-hint">A machine checks that each verse we point to exists, and that each line we quote is word for word in the King James Version. A machine can't tell whether we've been wise with it, so people who know the subject still need to read these.</p>
      <Fold icon={PencilLine} title={`Still a draft (${drafts.length})`} defaultOpen><ul className="src-list tight">{drafts.map((i) => <li key={i.id}><b>{i.title}</b><small>Waiting for a reader who knows {plain(i)}</small></li>)}</ul></Fold>
      <Fold icon={BookOpen} title={`Partly checked by a test, not yet read by an expert (${checked.length})`}><ul className="src-list tight">{checked.map((i) => <li key={i.id}><b>{i.title}</b><small>{i.proof?.says}</small></li>)}</ul></Fold>
    </section>
  </div></div>;
}
