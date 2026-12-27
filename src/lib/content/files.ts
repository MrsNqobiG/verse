// Which files the content checks read (PIPE-002, PIPE-005): everything that ships. Node only, like scan.ts.
import fs from 'node:fs';
import path from 'node:path';
const under = (dir: string, want: RegExp): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => { const p = path.posix.join(dir, f.name); return f.isDirectory() ? under(p, want) : want.test(f.name) ? [p] : []; });
export const sourceFiles = () => under('src', /\.tsx?$/).filter((f) => !/\.test\.|\/content\/(scan|files)\.ts$/.test(f));
export const dataFiles = () => [...under('src', /\.json$/), ...under('public/data', /\.json$/)].filter((f) => !f.startsWith('public/data/concordance/'));
export const read = (f: string) => fs.readFileSync(f, 'utf8');
/** Verses a data file carries as { ref, text }, wherever they sit in it. */
export function versesInData(json: unknown): { ref: string; text: string }[] {
  if (!json || typeof json !== 'object') return []; const o = json as { ref?: unknown; text?: unknown };
  return [...(typeof o.ref === 'string' && typeof o.text === 'string' ? [{ ref: o.ref, text: o.text }] : []), ...Object.values(json).flatMap(versesInData)];
}
