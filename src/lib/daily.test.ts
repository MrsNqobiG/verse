import { describe, expect, it } from 'vitest';
import KJV from './daily-kjv.json';
import { quoteMatches } from './bible';
import { DAILY, verseOfDay } from './daily';

describe('a verse for today', () => {
  it('quotes the King James word for word', () => {
    for (const d of DAILY) expect(quoteMatches(d.quote, (KJV as Record<string, string>)[`${d.book} ${d.chapter}:${d.verse}`] ?? ''), d.label).toBe(true);
  });
  it('gives a month of different verses', () => {
    expect(new Set(Array.from({ length: 31 }, (_, i) => verseOfDay(new Date(2026, 11, 1 + i)).label)).size).toBe(31);
  });
});
