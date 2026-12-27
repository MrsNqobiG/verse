import { describe, expect, it } from 'vitest';
import { bestHeard, commandFor, spokenRef } from './spoken';
import { parseRef } from './bible';

describe('reading a spoken verse (ARC-008, BIB-033)', () => {
  it.each([
    ['John 3:16', 'John 3:16'], ['john three sixteen', 'John 3:16'], ['John 3 16', 'John 3:16'], ['John 316', 'John 3:16'], ['John chapter 3 verse 16', 'John 3:16'],
    ['John chapter three, verse sixteen.', 'John 3:16'], ['Romans eight twenty eight', 'Romans 8:28'], ['Romans 828', 'Romans 8:28'], ['romans eight twenty-eight', 'Romans 8:28'], ['John 1010', 'John 10:10'], ['John 36', 'John 3:6'],
    ['first Corinthians 13 verses 4 to 7', '1 Corinthians 13:4-7'], ['1st Corinthians 13 4 through 7', '1 Corinthians 13:4-7'], ['one corinthians thirteen', '1 Corinthians 13'], ['second Timothy one seven', '2 Timothy 1:7'],
    ['Psalm 23', 'Psalms 23'], ['Psalm twenty three', 'Psalms 23'], ['psalm twenty three one', 'Psalms 23:1'], ['Psalm one nineteen', 'Psalms 119'], ['psalm one nineteen one oh five', 'Psalms 119:105'], ['Psalm one hundred and nineteen verse eleven', 'Psalms 119:11'],
    ['Psalm one hundred twenty one', 'Psalms 121'], ['Psalm 119 105', 'Psalms 119:105'], ['psalm one oh three', 'Psalms 103'], ['psalm one three', 'Psalms 1:3'], ['Psalm 231', 'Psalms 23:1'],
    ['acts to 38', 'Acts 2:38'], ['Acts 2 38', 'Acts 2:38'], ['axe two thirty eight', 'Acts 2:38'], ['mark for 12', 'Mark 4:12'], ['Song of Songs two four', 'Song of Solomon 2:4'], ['revelations 21 4', 'Revelation 21:4'],
    ['Habakuk 3 17', 'Habakkuk 3:17'], ['Philipians 4 13', 'Philippians 4:13'], ['filipinos four thirteen', 'Philippians 4:13'], ['numbers six twenty four', 'Numbers 6:24'], ['Jude 3', 'Jude 1:3'], ['Jude one twenty four', 'Jude 1:24'],
    ['please open the book of Isaiah chapter 40 verse 31', 'Isaiah 40:31'], ['go to Genesis 1', 'Genesis 1'], ['Matthew 5 to 7', 'Matthew 5'], ['Exodus 20 3-17', 'Exodus 20:3-17'], ['look fifteen', 'Luke 15'],
  ])('%s', (said, ref) => { expect(spokenRef(said)).toBe(ref); expect(parseRef(ref), 'the reader opens it').toHaveLength(1); });
  it.each(['peace be still', 'the lord is my shepherd', 'love your enemies', 'John', 'mark my words', 'for God so loved the world', 'Romans 50 3', 'two or three gathered', 'ask and it shall be given to you', '', 'job'])('leaves "%s" to word search', (said) => expect(spokenRef(said)).toBeNull());
  it('prefers a guess that is a passage over a likelier one that is not', () => {
    expect(bestHeard(['romance ate twenty ache', 'Romans 8 28'])).toBe('Romans 8:28');
    expect(bestHeard(['Peace, be still.', 'peas be still'])).toBe('Peace, be still');
    expect(bestHeard([])).toBe('');
  });
});
describe('voice commands (ACC-003)', () => {
  it.each([['open Bible', '/bible'], ['get help', '/help'], ['I need help', '/help'], ['talk to someone', '/help'], ['go to study', '/study'], ['home', '/today'], ['Show me the prayer wall', '/connect'], ['music', '/content'], ['open games please', '/connect/play'], ['John three sixteen', '/bible?ref=John%203%3A16']])('%s', (s, go) => expect(commandFor(s)).toEqual({ go }));
  it('hears the rest', () => {
    expect(commandFor('sounds off')).toEqual({ sound: false }); expect(commandFor('turn the sound on')).not.toEqual({ sound: false }); expect(commandFor('stop')).toEqual({ stop: true });
    expect(commandFor('Next chapter.')).toEqual({ say: 'next chapter' });
    expect(commandFor('I walked home yesterday')).toEqual({ say: 'i walked home yesterday' }); // talk nearby moves nothing
  });
});
