import type { Card } from './cloud';

/** Discreet mode as this phone knows it. `off` is only there once someone has turned the switch off themself. */
export type Discreet = { discreet: boolean; off?: boolean };
type Hidden = Pick<Card, 'cc' | 'hide' | 'tidy'>;

/** Whether this phone knows the country to be hidden: it hid it, or found it hidden, in discreet mode. */
export const staysHidden = (p: Discreet, before: boolean, c: Hidden | null) => !!c && (p.discreet || before) && !c.cc && !!c.hide && !c.tidy;

/** What the card needs so it follows discreet mode (DISC-001), or null. A missing setting proves nothing: signing out clears
 *  it, and it's only back once the backup is. So the card is let go only on `off`, and only by a phone that knew it hidden. */
export const cardFix = (p: Discreet, before: boolean, c: Hidden): Partial<Pick<Card, 'cc' | 'hide'>> | null =>
  p.discreet ? (c.cc || !c.hide ? { cc: '', hide: true } : null) : p.off === true && before && c.hide ? { hide: false } : null;
