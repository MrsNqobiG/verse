import { Link } from 'react-router-dom';
import { Phone, X } from 'lucide-react';
import { firstLine, placeOf, whereCc } from '../lib/care/lines';
import type { Need } from '../lib/care/notice';
import { lastTap, useCare, type Care } from '../lib/care/useCare';

const SAYS: Record<Need, [string, string]> = {
  self: ['That sounds really heavy.', 'You don’t have to carry it on your own. Someone will talk with you now, whatever you’ve done or haven’t done.'],
  hurt: ['What’s happening to you isn’t okay.', 'It isn’t your fault, and you don’t have to sort it out alone. There are people whose whole job is helping with this.'],
};

/** Sits near somewhere people write. If the words sound like danger, it quietly shows a number (SUP-009). It never stops
 *  anyone writing, keeping or posting. The country comes from the phone's clock, which can be wrong for someone travelling, so the
 *  button names it, and the country they pick on Help is used from then on. `care` comes from useCare in the screen, so the card can move with it: `here` says
 *  whether this is the place for it now. The reason goes along to Help only when it opens in this tab: opened in another,
 *  it would wait here for whoever opens Help next. */
export function CareCard({ care, here = true }: { care: Care; here?: boolean }) {
  const need = here ? care.need : undefined, cc = whereCc(), line = need && firstLine(cc, need), way = line?.ways[0];
  return <div role="status">{need && <div className="care">
    <button className="ibtn" type="button" aria-label="Put this away" onClick={care.away}><X size={18} /></button>
    <p className="care-h">{SAYS[need][0]}</p>
    <p>{SAYS[need][1]}</p>
    <div className="care-ways">
      {way && <a className="care-call" href={way.href}><Phone size={18} aria-hidden="true" /><span>Call {way.show}<small>{line.name}, {placeOf(cc)?.name}{line.free || way.free ? '. Free' : ''}</small></span></a>}
      <Link className="care-more" to="/help" onClick={(e) => { if (e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) lastTap.hurt = need === 'hurt'; }}>{way ? 'Other numbers and countries' : 'Find someone to talk to'}</Link>
    </div>
    <p className="care-small">Only your phone noticed. We haven’t saved this or told anyone.</p>
  </div>}</div>;
}
/** For a box that stays on the screen, or a card that sits outside the part that closes. */
export default function CareNote({ text }: { text: string }) { return <CareCard care={useCare(text)} />; }
