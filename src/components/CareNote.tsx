import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, X } from 'lucide-react';
import { firstLine, hereCc } from '../lib/care/lines';
import { noticed, type Need } from '../lib/care/notice';

const SAYS: Record<Need, [string, string]> = {
  self: ['That sounds really heavy.', 'You don’t have to carry it on your own. Someone will talk with you now, whatever you’ve done or haven’t done.'],
  hurt: ['What’s happening to you isn’t okay.', 'It isn’t your fault, and you don’t have to sort it out alone. There are people whose whole job is helping with this.'],
};

// Put away once, the same card stays away for ten minutes on every screen, then may come back for new words.
const away: Partial<Record<Need, number>> = {};
/** Sits near somewhere people write. If the words sound like danger, it quietly shows a number (SUP-009). It never stops
 *  anyone writing, keeping or posting, and it stays up after the words are sent, until it's put away. Give it the same
 *  text the box has, and place it outside a form that closes when it's sent. */
export default function CareNote({ text }: { text: string }) {
  const [need, setNeed] = useState<Need>(), last = useRef('');
  useEffect(() => {
    const judge = (t: string) => { const n = noticed(t); if (n && Date.now() > (away[n] ?? 0)) setNeed(n); };
    // Wait for a pause, so half a sentence isn't judged. Words sent in the meantime are judged as they were.
    if (!text.trim()) { judge(last.current); last.current = ''; return; }
    last.current = text;
    const id = setTimeout(() => judge(text), 700);
    return () => clearTimeout(id);
  }, [text]);
  const line = need && firstLine(hereCc(), need), way = line?.ways[0];
  return <div role="status">{need && <div className="care">
    <button className="ibtn" aria-label="Put this away" onClick={() => { away[need] = Date.now() + 600_000; setNeed(undefined); }}><X size={18} /></button>
    <p className="care-h">{SAYS[need][0]}</p>
    <p>{SAYS[need][1]}</p>
    <div className="care-ways">
      {way && <a className="care-call" href={way.href}><Phone size={18} aria-hidden="true" /><span>Call {way.show}<small>{line.name}{line.free ? ', free' : ''}</small></span></a>}
      <Link className="care-more" to={need === 'hurt' ? '/help?for=hurt' : '/help'}>{way ? 'Other ways to get help' : 'Find someone to talk to'}</Link>
    </div>
    <p className="care-small">Only your phone noticed. We haven’t saved this or told anyone.</p>
  </div>}</div>;
}
