// The verse checker's eyes (PIPE-002): reads every piece of text in the source and finds the Bible references and quotations in
// it, so new content is checked without anyone having to register it. Used by scripts/content-check.mjs and pipeline.test.ts
// only, never by the app itself. It imports nothing of ours, so Node can run it as it is.
import ts from 'typescript';

export type Found = { book: string; chapter: number; verse?: number; endChapter: number; end?: number; text: string };
export type Quote = { quote: string; refs: Found[]; line: number };
const NAMES = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Psalm', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Song of Songs', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'];
const SAME: Record<string, string> = { Psalm: 'Psalms', 'Song of Songs': 'Song of Solomon' };
const REF = new RegExp(`(?<![A-Za-z0-9])(${[...NAMES].sort((a, b) => b.length - a.length).join('|')}) (\\d+)(?::(\\d+)(?:[–-](\\d+)(?::(\\d+))?)?)?`, 'g'); // the whole number, however silly, so a wrong one can't pass as its first digits

/** Every full reference in a piece of writing: "Psalm 23", "John 3:16", "Acts 20:9–10", "Genesis 1:1–2:3". */
export const refsIn = (s: string): Found[] => [...s.matchAll(REF)].map((m) => ({
  text: m[0], book: SAME[m[1]] ?? m[1], chapter: +m[2], verse: m[3] ? +m[3] : undefined,
  endChapter: m[5] ? +m[4] : +m[2], end: m[5] ? +m[5] : m[4] ? +m[4] : m[3] ? +m[3] : undefined,
}));
/** Does it exist? `versesIn` says how many verses a chapter has, 0 when there is no such chapter. */
export function exists(r: Found, versesIn: (book: string, chapter: number) => number) {
  const n = versesIn(r.book, r.chapter); if (!n) return false; if (r.verse === undefined) return true;
  return r.verse > 0 && r.end! > 0 && r.verse <= n && r.end! <= versesIn(r.book, r.endChapter) && (r.endChapter > r.chapter || (r.endChapter === r.chapter && r.end! >= r.verse));
}
/** The single verses a reference covers. */
export function spread(r: Found, versesIn: (book: string, chapter: number) => number): string[] {
  const out: string[] = []; if (!r.verse) return out;
  for (let c = r.chapter; c <= r.endChapter; c++) for (let v = c === r.chapter ? r.verse : 1; v <= (c === r.endChapter ? r.end! : versesIn(r.book, c)); v++) out.push(`${r.book} ${c}:${v}`);
  return out;
}

// Double quote marks, or curly single ones. ’ is also an apostrophe (don’t, Jesus’ feet), so a single quotation runs to the last
// one before the next ‘ or the next reference (blanked out as \0 first). Taking in too much fails the check out loud; stopping early would let wrong words through.
const QUOTED = /[“"]([^”"]{4,})[”"]|‘([^‘\0]{4,})’(?!\p{L})/gu;
/** The words a file can put on screen (strings and markup, never comments), and what it quotes from the Bible. */
export function scan(file: string, source: string) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const texts: { text: string; line: number }[] = [], quotes: Quote[] = [];
  const at = (n: ts.Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const see = (n: ts.Node) => {
    if (ts.isStringLiteralLike(n) || ts.isJsxText(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail) {
      const text = (n as ts.LiteralLikeNode).text, line = at(n); if (text.trim()) texts.push({ text, line });
      // Words in quote marks beside a reference must be in that verse.
      const refs = refsIn(text).filter((r) => r.verse);
      if (refs.length) for (const m of text.replace(REF, (r) => '\0'.repeat(r.length)).matchAll(QUOTED)) { const quote = m[1] ?? m[2]; if (!quote.includes('\0')) quotes.push({ quote, refs, line }); }
    }
    if (ts.isObjectLiteralExpression(n)) { // { ref: 'John 11:35', quote: 'Jesus wept.' }, and whoRef with whoQuote
      const has = new Map(n.properties.flatMap((p) => (ts.isPropertyAssignment(p) && ts.isStringLiteralLike(p.initializer) ? [[ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name) ? p.name.text : p.name.getText(sf), p.initializer.text] as const] : [])));
      for (const [k, q] of has) if (/quote$/i.test(k)) { const ref = has.get(k.replace(/quote$/i, (w) => (w[0] === 'Q' ? 'Ref' : 'ref'))); if (ref) quotes.push({ quote: q, refs: refsIn(ref), line: at(n) }); }
    }
    ts.forEachChild(n, see);
  };
  see(sf); return { texts, quotes };
}
