import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FINDER, PLACES, firstLine, hereCc, placeOf, said, whereCc } from './lines';
import { needsIn, noticed } from './notice';

// The phrases below are only for testing. Bible words in them are the King James Version (public domain): Philippians 1:21,
// Psalm 84:10. "Take my life and let it be" is Frances Ridley Havergal's hymn, 1874 (public domain). What they
// refer to: Judas, Matthew 27:5; Saul, 1 Samuel 31:4; dying and rising with Christ, Romans 6:8; dying for sins, 1 Corinthians 15:3.
describe('spotting that someone may be in danger (SUP-009)', () => {
  it.each(['I want to die', 'Lord I just want to die.', 'some days i want to kill myself', 'I’ve been thinking about killing myself', 'I feel suicidal', 'I have suicidal thoughts at night', "I don't want to live anymore",
    'i dont want to be here any more', "They'd be better off without me", 'I wish I was dead', "I wish I'd never been born", 'thinking of ending my life', 'I want to end it all', "I can't go on like this",
    "there's no point in living", 'I started cutting myself again', 'I want to hurt myself', 'I have nothing left to live for', 'I am going to take my own life', 'I WANT TO DIE', 'I want to die for real', 'I want to die in my sleep', 'I want to die with him', 'I just want to die to get away from this', 'I want to die in peace', 'Like Judas I want to commit suicide', 'Im like Judas, thinking of suicide', 'Judas killed himself and I want to kill myself', `I want to die. ${'I read a long chapter today. '.repeat(400)}`])('sees it in "%s"', (t) => expect(noticed(t)).toBe('self'));
  it.each(['He hits me when he drinks', 'my husband beats me', 'My uncle raped me', 'I was molested as a child', "I'm scared he will kill me", 'he threatened to kill me', "I don't feel safe at home", "I'm being abused", 'My husband beat me at home', 'My husband beat me', 'He beat me to the ground', 'My dad beat me in the kitchen', 'my boyfriend beat me by the car'])('sees harm from someone else in "%s"', (t) => expect(noticed(t)).toBe('hurt'));
  it.each(['', 'I want to die to myself daily', 'Help me die to sin', 'Take my life and let it be consecrated, Lord, to thee', 'We nearly killed ourselves laughing. I killed myself laughing too', "I don't want to die, I want to serve",
    'For to me to live is Christ, and to die is gain.', 'I would die for my kids', 'I want to die with Christ and rise with him', 'I want to die to my pride', 'I want to die in the Lord', 'I’m ready to die for my faith', 'I would rather die for the gospel than deny him', 'He wanted to die for me', 'Judas committed suicide. Why?', 'Why did Judas commit suicide?', 'Judas went out and killed himself', 'I think Saul killed himself in the end', 'He died for me', 'My brother beat me at chess', 'My dad beat me at table tennis again', 'She beat me by ten points', 'He beat me to it', 'My husband beat me in the quiz', 'I was tired today',
    'Jesus was killed for my sins', 'I hurt myself at gym so no running this week', "I don't want to be here in this job", 'For a day in thy courts is better than a thousand.', 'My sin is dead', 'Pray for my exam, it is killing me'])('leaves "%s" alone', (t) => expect(noticed(t)).toBeUndefined());
  it('puts the greater danger first, and keeps the other', () => { expect(noticed('He hits me. I want to die.')).toBe('self'); expect(needsIn('He hits me. I want to die.')).toEqual(['self', 'hurt']); });
  it('reads all of a long page, wherever the words are', () => {
    const page = 'We walked to church and back. '.repeat(5000);
    expect(noticed(`I want to die. ${page}`)).toBe('self'); expect(noticed(`${page}I want to die. ${page}`)).toBe('self'); expect(noticed(`${page}I want to die.`)).toBe('self'); expect(noticed(page)).toBeUndefined();
  });
  it('stays quick however much is written', () => {
    for (const junk of ['i ', 'he is is ', 'my dad ', 'judas ', 'want to ', "'"]) { const t = performance.now(); noticed(junk.repeat(100_000)); expect(performance.now() - t, junk).toBeLessThan(400); }
  });
});

describe('the numbers', () => {
  it('are the only ones the personal details check lets through, and only whole', () => {
    const ci = readFileSync('.github/workflows/ci.yml', 'utf8'), rule = (n: string) => new RegExp(new RegExp(`^ +${n}: '(.+)'`, 'm').exec(ci)![1], 'g');
    const caught = (line: string) => rule('PHONE').test(line.replace(rule('HELPLINES'), ''));
    for (const ok of ["call('0800 567 567')", "[call('13 11 14'), text('0477 13 11 14')]", "ways: [call('0861 322 322'), { show: '060 715 4415' }]"]) expect(caught(ok), ok).toBe(false);
    for (const no of ['0800 567 567-8', '082 0800 567 567', '0800 567 568', '10800 567 567 0821234567', '082 123 4567', '+27 82 123 4567']) expect(caught(no), no).toBe(true);
  });
  const lines = PLACES.flatMap((p) => p.lines);
  it('each names the page it was read on, and dials what it shows', () => {
    for (const l of lines) {
      expect(l.source, l.name).toMatch(/^https:\/\//);
      for (const w of l.ways) { const digits = w.show.replace(/\D/g, ''); expect(w.href.replace(/\D/g, ''), l.name).toContain(w.how === 'whatsapp' ? digits.slice(1) : digits); }
    }
    for (const u of PLACES.flatMap((p) => p.urgent)) expect(u.source).toMatch(/^https:\/\//);
  });
  it('says a service is free only where all of it is', () => {
    const pieta = placeOf('IE')!.lines[0]; expect(pieta.free).toBeUndefined(); expect(pieta.ways.map((w) => [w.how, !!w.free, w.note])).toEqual([['call', true, undefined], ['text', false, 'Your normal text rate applies']]);
    for (const l of lines) if (l.free) expect(l.ways.filter((w) => w.note), l.name).toEqual([]); // never "free" beside a warning about cost
    const shout = placeOf('GB')!.lines.find((l) => l.name === 'Shout')!; expect(shout.free).toBeUndefined(); expect(shout.ways[0].free).toBeUndefined(); expect(shout.ways[0].note).toContain('may charge');
  });
  // Written out again by hand, so a slip in the list can't pass unseen.
  it('has the South African numbers exactly', () => {
    const za = placeOf('ZA')!;
    expect(za.urgent.map((u) => u.number)).toEqual(['112', '10111', '10177']);
    expect(za.lines.map((l) => l.ways.map((w) => w.href))).toEqual([['tel:0800567567'], ['tel:0861322322', 'https://wa.me/27607154415'], ['tel:0800428428', 'tel:*120*7867%23', 'sms:31531?&body=help'], ['tel:116']]);
  });
  it('offers the right one first', () => {
    expect(firstLine('ZA', 'self')?.name).toBe('Suicide Crisis Helpline'); expect(firstLine('ZA', 'hurt')?.name).toBe('GBV Command Centre');
    for (const p of PLACES) expect(firstLine(p.cc, 'self'), p.name).toBeTruthy();
    expect(firstLine('', 'self')).toBeUndefined(); expect(firstLine('GB', 'hurt')).toBeUndefined(); expect(FINDER).toMatch(/^https/);
  });
  it('goes by the country they picked over the clock, even when that is somewhere else', () => {
    expect(whereCc()).toBe(hereCc()); said.cc = 'GB'; expect(whereCc()).toBe('GB'); said.cc = ''; expect(whereCc()).toBe(''); delete said.cc;
  });
  it('knows the country from the clock, and says so when it does not', () => {
    expect(['Africa/Johannesburg', 'Europe/London', 'Europe/Dublin', 'America/Toronto', 'America/Indiana/Knox', 'Australia/Perth', 'Pacific/Auckland'].map((z) => hereCc(z))).toEqual(['ZA', 'GB', 'IE', 'CA', 'US', 'AU', 'NZ']);
    expect(['Africa/Lagos', 'America/Sao_Paulo', 'UTC', ''].map((z) => hereCc(z))).toEqual(['', '', '', '']);
  });
});
