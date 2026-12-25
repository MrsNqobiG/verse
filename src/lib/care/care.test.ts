import { describe, expect, it } from 'vitest';
import { FINDER, PLACES, firstLine, hereCc, placeOf } from './lines';
import { noticed } from './notice';

describe('spotting that someone may be in danger (SUP-009)', () => {
  it.each(['I want to die', 'Lord I just want to die.', 'some days i want to kill myself', 'I’ve been thinking about killing myself', 'I feel suicidal', 'I have suicidal thoughts at night', "I don't want to live anymore",
    'i dont want to be here any more', "They'd be better off without me", 'I wish I was dead', "I wish I'd never been born", 'thinking of ending my life', 'I want to end it all', "I can't go on like this",
    "there's no point in living", 'I started cutting myself again', 'I want to hurt myself', 'I have nothing left to live for', 'I am going to take my own life', 'I WANT TO DIE'])('sees it in "%s"', (t) => expect(noticed(t)).toBe('self'));
  it.each(['He hits me when he drinks', 'my husband beats me', 'My uncle raped me', 'I was molested as a child', "I'm scared he will kill me", 'he threatened to kill me', "I don't feel safe at home", "I'm being abused"])('sees harm from someone else in "%s"', (t) => expect(noticed(t)).toBe('hurt'));
  it.each(['', 'I want to die to myself daily', 'Help me die to sin', 'Take my life and let it be consecrated, Lord, to thee', 'We nearly killed ourselves laughing. I killed myself laughing too', "I don't want to die, I want to serve",
    'To me, to live is Christ and to die is gain', 'I would die for my kids', 'I want to die with Christ and rise with him', 'Judas committed suicide. Why?', 'He died for me', 'My brother beat me at chess', 'I was tired today',
    'Jesus was killed for my sins', 'I hurt myself at gym so no running this week', "I don't want to be here in this job", 'Better is one day in your courts', 'My sin is dead', 'Pray for my exam, it is killing me'])('leaves "%s" alone', (t) => expect(noticed(t)).toBeUndefined());
  it('puts the greater danger first', () => expect(noticed('He hits me. I want to die.')).toBe('self'));
  it('stays quick however much is written', () => {
    for (const junk of ['i ', 'he is is ', 'my dad ', 'judas ', 'want to ', "'"]) { const t = performance.now(); noticed(junk.repeat(100_000)); expect(performance.now() - t, junk).toBeLessThan(400); }
  });
});

describe('the numbers', () => {
  const lines = PLACES.flatMap((p) => p.lines);
  it('each names the page it was read on, and dials what it shows', () => {
    for (const l of lines) {
      expect(l.source, l.name).toMatch(/^https:\/\//);
      for (const w of l.ways) { const digits = w.show.replace(/\D/g, ''); expect(w.href.replace(/\D/g, ''), l.name).toContain(w.how === 'whatsapp' ? digits.slice(1) : digits); }
    }
    for (const u of PLACES.flatMap((p) => p.urgent)) expect(u.source).toMatch(/^https:\/\//);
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
  it('knows the country from the clock, and says so when it does not', () => {
    expect(['Africa/Johannesburg', 'Europe/London', 'Europe/Dublin', 'America/Toronto', 'America/Indiana/Knox', 'Australia/Perth', 'Pacific/Auckland'].map((z) => hereCc(z))).toEqual(['ZA', 'GB', 'IE', 'CA', 'US', 'AU', 'NZ']);
    expect(['Africa/Lagos', 'America/Sao_Paulo', 'UTC', ''].map((z) => hereCc(z))).toEqual(['', '', '', '']);
  });
});
