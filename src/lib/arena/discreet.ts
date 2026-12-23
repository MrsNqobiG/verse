import type { Card } from './cloud';

export type Discreet = { discreet: boolean };
/** Who turned the discreet switch off on this phone. Written by the switch alone, never backed up, and spent on
 *  the first try, even one that fails: by a second try, another of their phones may have gone discreet again. */
export type Release = { uid: string };
export const NO_RELEASE: Release = { uid: '' };
type Hidden = Pick<Card, 'cc' | 'hide' | 'tidy'>;

/** Whether this phone knows the country to be hidden: it hid it, or found it hidden, in discreet mode. */
export const staysHidden = (p: Discreet, before: boolean, c: Hidden | null) => !!c && (p.discreet || before) && !c.cc && !!c.hide && !c.tidy;

/** What the card needs so it follows discreet mode (DISC-001), or null. The setting alone proves nothing: signing
 *  out clears it, and a backup can bring back an old one. So the card is let go only when this person turned the switch off
 *  on this phone (`released`), and only by a phone that knew it hidden. */
export const cardFix = (p: Discreet, before: boolean, c: Hidden, released = false): Partial<Pick<Card, 'cc' | 'hide'>> | null =>
  p.discreet ? (c.cc || !c.hide ? { cc: '', hide: true } : null) : released && before && c.hide ? { hide: false } : null;
