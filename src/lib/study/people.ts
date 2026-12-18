// The Family lens for any chapter: who the people named in it are related to. One shared family tree for the whole
// Bible. Relationships come only from the text (each person lists where they're recorded). DRAFT until checked
// (PIPE-001) against a published genealogy dataset, e.g. Theographic Bible Metadata (CC BY-SA 4.0) or the STEPBible TIPNR names data.
export const PEOPLE_SOURCES = 'Sources to verify: Theographic Bible Metadata · STEPBible TIPNR (proper names)';

export type Person = {
  id: string;
  name: string;
  also?: string[]; // other names in the text (Abram, Israel, Simon)
  tag?: string; // tells apart people who share a name
  books: string[]; // where they appear, so "John" in Genesis finds no one
  only?: string[]; // for common names: the only chapters where the name means this person ("Mark 6")
  parents?: string[];
  spouses?: string[];
  siblings?: string[]; // only where no parents are named (Mary, Martha and Lazarus)
  kin?: [id: string, how: string][];
  ref: string;
};

const P = (id: string, name: string, books: string, ref: string, more: Partial<Person> = {}): Person => ({ id, name, books: books.split(','), ref, ...more });
const OT_FAMILY = 'Genesis,Exodus,Numbers,Deuteronomy,Joshua,1 Chronicles,Matthew,Luke,John,Acts,Romans,Galatians,Hebrews,James';

export const PEOPLE: Person[] = [
  P('adam', 'Adam', 'Genesis,1 Chronicles,Luke,Romans,1 Corinthians,1 Timothy', 'Genesis 2–5', { spouses: ['eve'] }),
  P('eve', 'Eve', 'Genesis,2 Corinthians,1 Timothy', 'Genesis 3:20'),
  P('cain', 'Cain', 'Genesis,Hebrews,1 John,Jude', 'Genesis 4:1', { parents: ['adam', 'eve'] }),
  P('abel', 'Abel', 'Genesis,Matthew,Luke,Hebrews', 'Genesis 4:2', { parents: ['adam', 'eve'] }),
  P('seth', 'Seth', 'Genesis,1 Chronicles,Luke', 'Genesis 4:25', { parents: ['adam', 'eve'] }),
  P('noah', 'Noah', 'Genesis,1 Chronicles,Isaiah,Ezekiel,Matthew,Luke,Hebrews,1 Peter,2 Peter', 'Genesis 5:29'),
  P('shem', 'Shem', 'Genesis,1 Chronicles,Luke', 'Genesis 5:32', { parents: ['noah'] }),
  P('ham', 'Ham', 'Genesis,1 Chronicles', 'Genesis 5:32', { parents: ['noah'] }),
  P('japheth', 'Japheth', 'Genesis,1 Chronicles', 'Genesis 5:32', { parents: ['noah'] }),
  P('terah', 'Terah', 'Genesis,Joshua,1 Chronicles,Luke', 'Genesis 11:26'),
  P('abraham', 'Abraham', OT_FAMILY + ',2 Chronicles,Nehemiah,Psalms,Isaiah,Mark,Romans,2 Corinthians', 'Genesis 11:26', { also: ['Abram'], parents: ['terah'], spouses: ['sarah', 'hagar'] }),
  P('nahor', 'Nahor', 'Genesis,Joshua,Luke', 'Genesis 11:26', { parents: ['terah'], spouses: ['milcah'] }),
  P('haran', 'Haran', 'Genesis', 'Genesis 11:27', { only: ['Genesis 11'], parents: ['terah'], tag: "Abraham's brother" }),
  P('lot', 'Lot', 'Genesis,Deuteronomy,Luke,2 Peter', 'Genesis 11:27', { parents: ['haran'] }),
  P('sarah', 'Sarah', 'Genesis,Isaiah,Romans,Hebrews,1 Peter', 'Genesis 11:29', { also: ['Sarai'] }),
  P('hagar', 'Hagar', 'Genesis,Galatians', 'Genesis 16:1'),
  P('milcah', 'Milcah', 'Genesis', 'Genesis 11:29', { parents: ['haran'] }),
  P('ishmael', 'Ishmael', 'Genesis,1 Chronicles', 'Genesis 16:15', { parents: ['abraham', 'hagar'] }),
  P('isaac', 'Isaac', OT_FAMILY + ',Mark', 'Genesis 21:3', { parents: ['abraham', 'sarah'], spouses: ['rebekah'] }),
  P('bethuel', 'Bethuel', 'Genesis', 'Genesis 22:22–23', { parents: ['nahor', 'milcah'] }),
  P('rebekah', 'Rebekah', 'Genesis,Romans', 'Genesis 22:23', { parents: ['bethuel'] }),
  P('laban', 'Laban', 'Genesis', 'Genesis 24:29', { parents: ['bethuel'] }),
  P('esau', 'Esau', 'Genesis,Deuteronomy,Joshua,1 Chronicles,Obadiah,Malachi,Romans,Hebrews', 'Genesis 25:25', { parents: ['isaac', 'rebekah'] }),
  P('jacob', 'Jacob', OT_FAMILY + ',Psalms,Isaiah,Hosea,Malachi,Mark,Romans', 'Genesis 25:26', { parents: ['isaac', 'rebekah'], spouses: ['leah', 'rachel', 'bilhah', 'zilpah'] }),
  P('leah', 'Leah', 'Genesis,Ruth', 'Genesis 29:16', { parents: ['laban'] }),
  P('rachel', 'Rachel', 'Genesis,Ruth,Jeremiah,Matthew', 'Genesis 29:16', { parents: ['laban'] }),
  P('bilhah', 'Bilhah', 'Genesis', 'Genesis 30:3'),
  P('zilpah', 'Zilpah', 'Genesis', 'Genesis 30:9'),
  ...([['reuben', 'Reuben', 'leah'], ['simeon', 'Simeon', 'leah'], ['levi', 'Levi', 'leah'], ['judah', 'Judah', 'leah'], ['issachar', 'Issachar', 'leah'], ['zebulun', 'Zebulun', 'leah'],
    ['dinah', 'Dinah', 'leah'], ['dan', 'Dan', 'bilhah'], ['naphtali', 'Naphtali', 'bilhah'], ['gad', 'Gad', 'zilpah'], ['asher', 'Asher', 'zilpah'],
    ['joseph-gen', 'Joseph', 'rachel'], ['benjamin', 'Benjamin', 'rachel']] as const)
    .map(([id, name, mother]) => P(id, name, 'Genesis', 'Genesis 29–35', { parents: ['jacob', mother], tag: id === 'joseph-gen' ? 'son of Jacob' : undefined })),
  P('asenath', 'Asenath', 'Genesis', 'Genesis 41:45'),
  P('manasseh', 'Manasseh', 'Genesis', 'Genesis 41:51', { parents: ['joseph-gen', 'asenath'], tag: 'son of Joseph' }),
  P('ephraim', 'Ephraim', 'Genesis', 'Genesis 41:52', { parents: ['joseph-gen', 'asenath'] }),
  P('tamar-gen', 'Tamar', 'Genesis,Ruth,Matthew', 'Genesis 38:6', { tag: "Judah's daughter-in-law" }),
  P('perez', 'Perez', 'Genesis,Ruth,1 Chronicles,Matthew', 'Genesis 38:29', { also: ['Pharez', 'Phares'], parents: ['judah', 'tamar-gen'] }),
  P('zerah', 'Zerah', 'Genesis,Matthew', 'Genesis 38:30', { also: ['Zarah', 'Zara'], parents: ['judah', 'tamar-gen'] }),
  P('amram', 'Amram', 'Exodus,Numbers,1 Chronicles', 'Exodus 6:20', { spouses: ['jochebed'] }),
  P('jochebed', 'Jochebed', 'Exodus,Numbers', 'Exodus 6:20'),
  P('aaron', 'Aaron', 'Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Psalms,Luke,Acts,Hebrews', 'Exodus 6:20', { parents: ['amram', 'jochebed'] }),
  P('moses', 'Moses', 'Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Psalms,Matthew,Mark,Luke,John,Acts,Romans,Hebrews,Jude', 'Exodus 6:20', { parents: ['amram', 'jochebed'], spouses: ['zipporah'] }),
  P('miriam', 'Miriam', 'Exodus,Numbers,Deuteronomy,Micah', 'Numbers 26:59', { parents: ['amram', 'jochebed'] }),
  P('zipporah', 'Zipporah', 'Exodus', 'Exodus 2:21'),
  P('gershom', 'Gershom', 'Exodus', 'Exodus 2:22', { parents: ['moses', 'zipporah'] }),
  P('elimelech', 'Elimelech', 'Ruth', 'Ruth 1:2', { spouses: ['naomi'] }),
  P('naomi', 'Naomi', 'Ruth', 'Ruth 1:2'),
  P('mahlon', 'Mahlon', 'Ruth', 'Ruth 1:2', { parents: ['elimelech', 'naomi'], spouses: ['ruth'] }),
  P('chilion', 'Chilion', 'Ruth', 'Ruth 1:2', { parents: ['elimelech', 'naomi'], spouses: ['orpah'] }),
  P('orpah', 'Orpah', 'Ruth', 'Ruth 1:4'),
  P('ruth', 'Ruth', 'Ruth,Matthew', 'Ruth 1:4', { spouses: ['boaz'], kin: [['naomi', 'mother-in-law']] }),
  P('boaz', 'Boaz', 'Ruth,1 Chronicles,Matthew,Luke', 'Ruth 2:1', { also: ['Booz'], kin: [['elimelech', 'relative']] }),
  P('obed', 'Obed', 'Ruth,1 Chronicles,Matthew,Luke', 'Ruth 4:17', { parents: ['boaz', 'ruth'] }),
  P('jesse', 'Jesse', 'Ruth,1 Samuel,1 Chronicles,Isaiah,Matthew,Luke,Acts,Romans', 'Ruth 4:17', { parents: ['obed'] }),
  P('elkanah', 'Elkanah', '1 Samuel', '1 Samuel 1:1', { spouses: ['hannah'] }),
  P('hannah', 'Hannah', '1 Samuel', '1 Samuel 1:2'),
  P('samuel', 'Samuel', '1 Samuel,1 Chronicles,Psalms,Jeremiah,Acts,Hebrews', '1 Samuel 1:20', { parents: ['elkanah', 'hannah'] }),
  P('saul', 'Saul', '1 Samuel,2 Samuel,1 Chronicles', '1 Samuel 9:2', { tag: 'king' }),
  P('jonathan', 'Jonathan', '1 Samuel,2 Samuel', '1 Samuel 14:49', { parents: ['saul'] }),
  P('michal', 'Michal', '1 Samuel,2 Samuel', '1 Samuel 14:49', { parents: ['saul'] }),
  P('david', 'David', '1 Samuel,2 Samuel,1 Kings,1 Chronicles,2 Chronicles,Psalms,Isaiah,Matthew,Mark,Luke,John,Acts,Romans,Hebrews', '1 Samuel 16:13', { parents: ['jesse'], spouses: ['michal', 'abigail', 'bathsheba'] }),
  P('abigail', 'Abigail', '1 Samuel,2 Samuel', '1 Samuel 25:3'),
  P('uriah', 'Uriah', '2 Samuel,Matthew', '2 Samuel 11:3', { spouses: ['bathsheba'] }),
  P('bathsheba', 'Bathsheba', '2 Samuel,1 Kings', '2 Samuel 11:3'),
  P('solomon', 'Solomon', '2 Samuel,1 Kings,1 Chronicles,2 Chronicles,Proverbs,Song of Solomon,Matthew,Luke,John,Acts', '2 Samuel 12:24', { parents: ['david', 'bathsheba'] }),
  P('absalom', 'Absalom', '2 Samuel,1 Kings', '2 Samuel 3:3', { parents: ['david'] }),
  P('amnon', 'Amnon', '2 Samuel', '2 Samuel 3:2', { parents: ['david'] }),
  P('rehoboam', 'Rehoboam', '1 Kings,2 Chronicles,Matthew', '1 Kings 11:43', { also: ['Roboam'], parents: ['solomon'] }),
  P('zacharias', 'Zacharias', 'Luke', 'Luke 1:5', { spouses: ['elisabeth'], tag: 'priest' }),
  P('elisabeth', 'Elisabeth', 'Luke', 'Luke 1:5', { also: ['Elizabeth'], kin: [['mary-mother', 'relative (Luke 1:36)']] }),
  P('john-baptist', 'John', 'Matthew,Mark,Luke,John,Acts', 'Luke 1:13', { tag: 'the Baptist', parents: ['zacharias', 'elisabeth'] }),
  P('joseph-nt', 'Joseph', 'Matthew,Luke,John', 'Matthew 1:16', { tag: 'husband of Mary', spouses: ['mary-mother'], only: ['Matthew 1', 'Matthew 2', 'Matthew 13', 'Luke 1', 'Luke 2', 'Luke 3', 'Luke 4', 'John 1', 'John 6'] }),
  P('mary-mother', 'Mary', 'Matthew,Mark,Luke,John,Acts', 'Luke 1:27', { tag: 'mother of Jesus', only: ['Matthew 1', 'Matthew 2', 'Matthew 12', 'Matthew 13', 'Mark 3', 'Mark 6', 'Luke 1', 'Luke 2', 'Luke 8', 'John 2', 'John 19', 'Acts 1'] }),
  P('jesus', 'Jesus', 'Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,Jude,Revelation', 'Luke 2:7', { parents: ['mary-mother'], kin: [['joseph-nt', 'legal father (Luke 3:23)']] }),
  ...(['James', 'Joses', 'Simon', 'Judas'] as const).map((n) => P(`bro-${n.toLowerCase()}`, n, 'Matthew,Mark', 'Mark 6:3', { tag: 'brother of Jesus', only: ['Matthew 13', 'Mark 6'], kin: [['jesus', 'brother (Mark 6:3); traditions differ on how']] })),
  P('zebedee', 'Zebedee', 'Matthew,Mark,Luke,John', 'Matthew 4:21'),
  P('james-zeb', 'James', 'Matthew,Mark,Luke,Acts', 'Matthew 4:21', { tag: 'son of Zebedee', parents: ['zebedee'] }),
  P('john-zeb', 'John', 'Matthew,Mark,Luke,Acts,Galatians', 'Matthew 4:21', { tag: 'son of Zebedee', parents: ['zebedee'] }),
  P('jona', 'Jona', 'Matthew,John', 'John 1:42', { also: ['Jonas'], tag: 'father of Peter' }),
  P('peter', 'Peter', 'Matthew,Mark,Luke,John,Acts,Galatians,1 Corinthians,1 Peter,2 Peter', 'John 1:42', { also: ['Simon Peter', 'Cephas'], parents: ['jona'] }),
  P('andrew', 'Andrew', 'Matthew,Mark,Luke,John,Acts', 'John 1:40', { parents: ['jona'] }),
  P('lazarus', 'Lazarus', 'John', 'John 11:1–2', { siblings: ['martha', 'mary-bethany'] }),
  P('martha', 'Martha', 'Luke,John', 'Luke 10:38', { siblings: ['lazarus', 'mary-bethany'] }),
  P('mary-bethany', 'Mary', 'Luke,John', 'Luke 10:39', { tag: 'of Bethany', only: ['Luke 10', 'John 11', 'John 12'], siblings: ['lazarus', 'martha'] }),
  P('zacchaeus', 'Zacchaeus', 'Luke', 'Luke 19:2'),
  P('herod-great', 'Herod', 'Matthew,Luke', 'Matthew 2:1', { tag: 'the Great', only: ['Matthew 2', 'Luke 1'] }),
  P('antipas', 'Herod', 'Matthew,Mark,Luke,Acts', 'Luke 3:1', { tag: 'Antipas, tetrarch', parents: ['herod-great'], only: ['Matthew 14', 'Mark 6', 'Luke 3', 'Luke 9', 'Luke 13', 'Luke 23', 'Acts 4', 'Acts 13'] }),
  P('timothy', 'Timothy', 'Acts,1 Timothy,2 Timothy,Philippians,Colossians,1 Thessalonians,2 Thessalonians,Romans,Hebrews', 'Acts 16:1', { also: ['Timotheus'], parents: ['eunice'] }),
  P('eunice', 'Eunice', '2 Timothy', '2 Timothy 1:5', { parents: ['lois'] }),
  P('lois', 'Lois', '2 Timothy', '2 Timothy 1:5'),
];

const byId = new Map(PEOPLE.map((p) => [p.id, p]));
export const person = (id: string) => byId.get(id);
export const label = (p: Person) => (p.tag ? `${p.name} (${p.tag})` : p.name);

/** People named in this chapter's text who are in the family tree. Matches whole words, alternative names included. */
export function peopleIn(book: string, chapter: number, text: string): Person[] {
  return PEOPLE.filter((p) => p.name && p.books.includes(book) && (!p.only || p.only.includes(`${book} ${chapter}`)) && [p.name, ...(p.also ?? [])].some((n) => new RegExp(`\\b${n}\\b`).test(text)));
}

export type Family = { parents: Person[]; grandparents: Person[]; spouses: Person[]; siblings: Person[]; children: Person[]; kin: { p: Person; how: string }[] };

export function familyOf(id: string): Family {
  const me = byId.get(id);
  const get = (ids?: string[]) => (ids ?? []).map((i) => byId.get(i)).filter((x): x is Person => !!x);
  if (!me) return { parents: [], grandparents: [], spouses: [], siblings: [], children: [], kin: [] };
  const parents = get(me.parents);
  const grandparents = [...new Set(parents.flatMap((p) => get(p.parents)))];
  const spouses = [...new Set([...get(me.spouses), ...PEOPLE.filter((p) => p.spouses?.includes(id))])];
  const siblings = [...new Set([
    ...get(me.siblings),
    ...(me.parents?.length ? PEOPLE.filter((p) => p.id !== id && p.parents?.some((x) => me.parents!.includes(x))) : []),
  ])];
  const children = PEOPLE.filter((p) => p.parents?.includes(id));
  const kin = [
    ...(me.kin ?? []).map(([k, how]) => ({ p: byId.get(k)!, how })),
    ...PEOPLE.filter((p) => p.kin?.some(([k]) => k === id)).map((p) => ({ p, how: p.kin!.find(([k]) => k === id)![1].replace('mother-in-law', 'daughter-in-law') })),
  ].filter((k) => k.p);
  return { parents, grandparents, spouses, siblings, children, kin };
}

/** Half-sibling, same mother or father: worth saying in families like Jacob's. */
export const halfSibling = (a: Person, b: Person) => !!a.parents && !!b.parents && a.parents.length === 2 && b.parents.length === 2 && a.parents.filter((x) => b.parents!.includes(x)).length === 1;
