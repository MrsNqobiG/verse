// Where to send someone who needs a person now (SUP-009). Every number here was read on the page in `source` on the
// day in CHECKED: the service's own site, never a list someone else keeps. A number nobody could confirm that way is
// left out, and the page sends people to a finder instead. Somebody must ring each one before launch.
export const CHECKED = '2026-12-25';
export const FINDER = 'https://findahelpline.com';

export type Way = { how: 'call' | 'text' | 'whatsapp'; show: string; href: string; body?: string; note?: string; /** Where only this way is free, not the whole service. */ free?: boolean };
export type Line = { name: string; what: string; when?: string; free?: boolean; for: 'self' | 'hurt' | 'child'; ways: Way[]; source: string };
export type Place = { cc: string; name: string; urgent: { what: string; number: string; source: string }[]; lines: Line[] };

const call = (show: string): Way => ({ how: 'call', show, href: `tel:${show.replace(/[^\d*#+]/g, '').replace(/#/g, '%23')}` });
const text = (show: string, body?: string): Way => ({ how: 'text', show, body, href: `sms:${show.replace(/\s/g, '')}${body ? `?&body=${encodeURIComponent(body)}` : ''}` });
const CHILDLINE = 'https://www.childlinesa.org.za/contact-us/';
const SAMARITANS: Line = { name: 'Samaritans', what: 'For anyone who is struggling, about anything.', when: 'Day and night, every day', free: true, for: 'self', ways: [call('116 123')], source: 'https://www.samaritans.org' };

export const PLACES: Place[] = [
  { cc: 'ZA', name: 'South Africa',
    urgent: [{ what: 'Any emergency, from a cellphone', number: '112', source: CHILDLINE }, { what: 'Police', number: '10111', source: CHILDLINE }, { what: 'Ambulance', number: '10177', source: CHILDLINE }],
    lines: [
      { name: 'Suicide Crisis Helpline', what: 'For when you want to die, or you’re scared for someone who does. Run by SADAG.', when: 'Day and night', free: true, for: 'self', ways: [call('0800 567 567')], source: 'https://www.sadag.org' },
      { name: 'Lifeline', what: 'A trained counsellor, about anything that’s too much.', for: 'self', ways: [call('0861 322 322'), { how: 'whatsapp', show: '060 715 4415', href: 'https://wa.me/27607154415' }], source: 'https://lifelinesa.co.za' },
      { name: 'GBV Command Centre', what: 'For when someone is hurting you, or forcing you into anything.', for: 'hurt', ways: [call('0800 428 428'), call('*120*7867#'), { ...text('31531', 'help'), note: 'For people with a disability' }], source: 'https://gbv.org.za/contact-us/' },
      { name: 'Childline', what: 'For anyone under 18, about anything at all.', when: 'Day and night', free: true, for: 'child', ways: [call('116')], source: 'https://www.childlinesa.org.za/about/how-we-help/crisis-line/' },
    ] },
  { cc: 'AU', name: 'Australia', urgent: [{ what: 'Any emergency', number: '000', source: 'https://www.lifeline.org.au' }],
    lines: [{ name: 'Lifeline', what: 'For anyone who is struggling, about anything.', when: 'Day and night', for: 'self', ways: [call('13 11 14'), text('0477 13 11 14')], source: 'https://www.lifeline.org.au' }] },
  { cc: 'CA', name: 'Canada', urgent: [{ what: 'Any emergency', number: '911', source: 'https://988.ca' }],
    lines: [{ name: '9-8-8 Suicide Crisis Helpline', what: 'For when you want to die, or you’re scared for someone who does.', when: 'Day and night, every day', for: 'self', ways: [call('988'), text('988')], source: 'https://988.ca' }] },
  { cc: 'IE', name: 'Ireland', urgent: [],
    lines: [{ name: 'Pieta', what: 'For when you want to die, or you’re hurting yourself.', when: 'Day and night, every day', for: 'self', ways: [{ ...call('1800 247 247'), free: true }, { ...text('51444', 'HELP'), note: 'Your normal text rate applies' }], source: 'https://www.pieta.ie/how-we-can-help/helpline/' }, SAMARITANS] },
  { cc: 'NZ', name: 'New Zealand', urgent: [{ what: 'Any emergency', number: '111', source: 'https://1737.org.nz' }],
    lines: [{ name: '1737', what: 'A trained counsellor, about anything.', when: 'Day and night', free: true, for: 'self', ways: [call('1737'), text('1737')], source: 'https://1737.org.nz/how-1737-works' }] },
  { cc: 'GB', name: 'United Kingdom', urgent: [{ what: 'Any emergency', number: '999', source: 'https://giveusashout.org/about-us/faq/' }],
    lines: [SAMARITANS, { name: 'Shout', what: 'For when typing is easier than talking.', when: 'Day and night', for: 'self', ways: [{ ...text('85258', 'SHOUT'), note: 'Free, though a few small networks may charge' }], source: 'https://giveusashout.org/about-us/faq/' }] },
  { cc: 'US', name: 'United States', urgent: [],
    lines: [{ name: '988 Suicide & Crisis Lifeline', what: 'For when you want to die, or you’re scared for someone who does.', when: 'Day and night, every day', free: true, for: 'self', ways: [call('988'), text('988')], source: 'https://988lifeline.org' }] },
];
export const placeOf = (cc: string) => PLACES.find((p) => p.cc === cc);

const ZONES: [RegExp, string][] = [
  [/^Africa\/Johannesburg$/, 'ZA'], [/^Europe\/London$|^GB$/, 'GB'], [/^Europe\/Dublin$/, 'IE'], [/^Pacific\/(Auckland|Chatham)$/, 'NZ'], [/^Australia\//, 'AU'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Montreal|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay|Swift_Current|Dawson)$/, 'CA'],
  [/^America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Nome|Sitka|Indiana\/.+|Indianapolis|Kentucky\/.+|North_Dakota\/.+|Menominee)$|^Pacific\/Honolulu$/, 'US'],
];
/** The country the phone's clock is set to, or '' when that doesn't settle it. Worked out each time and never kept or sent. */
export function hereCc(zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''): string {
  return ZONES.find(([re]) => re.test(zone))?.[1] ?? '';
}
/** The country they said they're in on Get help. It wins over the clock until the app closes, and is never kept or sent. */
export const said: { cc?: string } = {};
export const whereCc = () => said.cc ?? hereCc();
/** The one line to show first for what someone wrote. */
export const firstLine = (cc: string, need: 'self' | 'hurt') => placeOf(cc)?.lines.find((l) => l.for === need);
