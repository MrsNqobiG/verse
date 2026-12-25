// Everything in the app that came from somewhere else, and the terms it came on (PIPE-004, spec Appendix C). The Sources page
// (/sources) shows this list, and pipeline.test.ts fails when a source or an outside address is used without being in it.
// LEGAL_REVIEW: licences are recorded as each publisher states them. A lawyer has not confirmed them.
import { VERSIONS } from '../bible';

export type Source = {
  name: string; /** What it does here, in plain words. */ use: string; licence: string; url?: string;
  /** What was changed, which CC BY asks us to say. */ changed?: string;
  /** Other names the code credits it by, and the addresses the app talks to. */ also?: string[]; hosts?: string[];
};
export type Group = { id: 'bible' | 'study' | 'media' | 'look' | 'inside'; title: string; note?: string; items: Source[] };
const BY = 'CC BY 4.0', SA = 'CC BY-SA 4.0', PD = 'Public domain';
/** The deed for a licence, when there is one to link to. */
export const deed = (licence: string) => (/CC BY-SA 4\.0/.test(licence) ? 'https://creativecommons.org/licenses/by-sa/4.0/' : /CC BY 4\.0/.test(licence) ? 'https://creativecommons.org/licenses/by/4.0/' : null);

export const GROUPS: Group[] = [
  { id: 'bible', title: 'Bible text and recordings', items: [
    { name: 'Free Use Bible API', use: 'Brings every Bible version to your phone, and the old commentaries in Study.', licence: 'Free to use. Each version keeps its own licence', url: 'https://bible.helloao.org', hosts: ['bible.helloao.org'] },
    { name: 'bible-api.com', use: 'Stands in for some versions when the first one is down.', licence: 'Serves public domain and freely licensed versions', url: 'https://bible-api.com', hosts: ['bible-api.com'] },
    { name: 'Word Project', use: 'The King James Version read aloud.', licence: 'Shared through the Free Use Bible API', hosts: ['audio.bible.helloao.org'] },
    { name: 'Berean Standard Bible', use: 'Section headings, footnotes, parallel passages, the word by word Hebrew and Greek, and its recordings.', licence: PD, url: 'https://berean.bible', also: ['BSB'] },
  ] },
  { id: 'study', title: 'Study and search', items: [
    { name: 'STEPBible, Tyndale House, Cambridge', use: 'Short definitions of Hebrew and Greek words, and how verse numbers differ between Bibles.', licence: BY, url: 'https://github.com/STEPBible/STEPBible-Data', changed: 'The numbering is cut down to the versions here.', also: ['STEPBible', 'TVTMS', 'TIPNR'] },
    { name: 'OpenBible.info', use: 'Cross references, topics, and where places are.', licence: BY, url: 'https://www.openbible.info', changed: 'Topics are shortened to the best voted.' },
    { name: 'Theographic Bible Metadata', use: 'Who appears where, families, events, and the Bible in time order.', licence: SA, url: 'https://github.com/robertrouse/theographic-bible-metadata', changed: 'Reshaped, and its dictionary text left out. Our version is shared under the same licence.' },
    { name: 'Tyndale Open Study Notes', use: 'Facts and outlines for each book. Original work by Tyndale House Publishers.', licence: SA, changed: 'Adapted. Our version is shared under the same licence.', hosts: ['www.tyndaleopenresources.com'] },
    { name: 'Nave’s Topical Bible, Orville J. Nave, 1896', use: 'Verses by topic.', licence: `${PD}. CrossWire’s edition in the Bible; BibleData by Brady Stephenson (${BY}) in Study`, url: 'https://doi.org/10.5281/zenodo.19539956', changed: 'Reshaped.', also: ["Nave's Topical", 'BibleData', 'Nave’s Topical'], hosts: ['doi.org'] },
    { name: 'History Globe, Vadym Arnaut', use: 'Bible places on the map. Many ancient sites are best guesses.', licence: BY, url: 'https://historyglobe.app', also: ['History Globe'] },
    { name: 'all-MiniLM-L6-v2', use: 'Finds a story from your own words. It runs on your phone.', licence: 'Apache 2.0', url: 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2', hosts: ['huggingface.co'] },
    { name: 'Science behind Beyond Nature', use: 'Each card names and links its own source: OpenStax, NIST, NOAA, USGS, WHO, MedlinePlus and MIT News.', licence: 'Linked, not copied', hosts: ['openstax.org', 'webbook.nist.gov', 'oceanservice.noaa.gov', 'www.usgs.gov', 'www.who.int', 'medlineplus.gov', 'news.mit.edu'] },
    { name: 'Learning research', use: 'The studies behind two lessons in How to study the Bible: Roediger and Karpicke (2006), and Cepeda and others (2006).', licence: 'Named, not copied', also: ['Roediger and Karpicke', 'Cepeda and others'] },
    { name: 'Dr Justin Sung', use: "Study is built on learning methods he teaches. He isn't involved in the app and hasn't endorsed it.", licence: 'Ideas only, nothing copied' },
    { name: 'Find A Helpline', use: 'Where we point you when things are heavy.', licence: 'Linked, not copied', url: 'https://findahelpline.com', hosts: ['findahelpline.com'] },
  ] },
  { id: 'media', title: 'Things to watch, hear and look at', items: [
    { name: 'YouTube', use: 'Plays every video and song in its own player. BibleProject’s films and the artists’ music stay theirs.', licence: 'YouTube’s terms', url: 'https://www.youtube.com', hosts: ['www.youtube.com', 'youtube.com', 'youtu.be', 'music.youtube.com', 'www.youtube-nocookie.com', 'i.ytimg.com'] },
    { name: 'Apple Podcasts', use: 'Podcast search and artwork. Episodes come from each show’s own feed.', licence: 'Apple’s terms', url: 'https://podcasts.apple.com', hosts: ['itunes.apple.com', 'podcasts.apple.com', 'www.itunes.com'] },
    { name: 'Wikimedia Commons', use: 'The paintings.', licence: PD, url: 'https://commons.wikimedia.org', hosts: ['upload.wikimedia.org', 'thumb.wikimedia.org'] },
  ] },
  { id: 'look', title: 'The sky, the maps and the letters', note: 'Each photograph is credited by name in You, under Picture credits.', items: [
    { name: 'Solar System Scope', use: 'The turning Earth, by day and by night.', licence: BY, url: 'https://www.solarsystemscope.com', changed: 'Recoloured and combined.' },
    { name: 'NASA, ESA and partners', use: 'Galaxies, exploded stars and the Milky Way.', licence: 'Free to use with credit', url: 'https://www.nasa.gov', changed: 'Recoloured.' },
    { name: 'Natural Earth', use: 'Coastlines, lakes and countries.', licence: PD, url: 'https://www.naturalearthdata.com' },
    { name: 'd3-celestial, Olaf Frohn', use: 'Where the stars and constellations go.', licence: 'BSD', url: '/licences/d3-celestial.txt', also: ['d3-celestial'] },
    { name: 'OpenStreetMap', use: 'Opens when you look for a church near you.', licence: 'Linked, not copied', url: 'https://www.openstreetmap.org', hosts: ['www.openstreetmap.org'] },
    { name: 'Atkinson Hyperlegible Next, Inter, Lora, Montserrat, Playfair Display and Josefin Sans', use: 'The typefaces.', licence: 'SIL Open Font License 1.1', url: 'https://openfontlicense.org' },
    { name: 'Lucide', use: 'The icons.', licence: 'ISC', url: 'https://lucide.dev' },
  ] },
  { id: 'inside', title: 'Under the bonnet', items: [
    { name: 'Kokoro-82M', use: 'The natural reading voice. It runs on your phone.', licence: 'Apache 2.0', url: 'https://huggingface.co/hexgrad/Kokoro-82M', also: ['Kokoro'] },
    { name: 'Transformers.js, Hugging Face', use: 'Runs the voice and the story search on your phone.', licence: 'Apache 2.0', url: 'https://github.com/huggingface/transformers.js', hosts: ['cdn.jsdelivr.net'] },
    { name: 'React and React Router', use: 'What the app is built with.', licence: 'MIT', url: 'https://react.dev' },
    { name: 'The helplines’ own websites', use: 'The numbers on Get help now, each read on that service’s own page.', licence: 'Facts only. The words are ours', hosts: ['www.childlinesa.org.za', 'www.sadag.org', 'lifelinesa.co.za', 'gbv.org.za', 'www.lifeline.org.au', '988.ca', 'www.pieta.ie', '1737.org.nz', 'giveusashout.org', 'www.samaritans.org', '988lifeline.org'] },
    { name: 'WhatsApp', use: 'Opens a chat with a helpline that has one, when you tap it.', licence: 'A link only', hosts: ['wa.me'] },
    { name: 'Firebase', use: 'Sign-in, backup and everything you do with other people.', licence: 'Google’s terms. The code is Apache 2.0', url: 'https://firebase.google.com' },
  ] },
];
export const SOURCES = GROUPS.flatMap((g) => g.items);
/** Every Bible version with the licence it carries, straight from the version list so the two can't disagree. */
export const VERSION_LICENCES = VERSIONS.map(([id, short, name, , , licence]) => ({ id, short, name, licence }));
/** The registered source a credit line is talking about. */
export const creditedIn = (line: string) => SOURCES.filter((s) => [s.name, ...(s.also ?? [])].some((n) => line.includes(n)));
export const HOSTS = new Set(SOURCES.flatMap((s) => s.hosts ?? []));
