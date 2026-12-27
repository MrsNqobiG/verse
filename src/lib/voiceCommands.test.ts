import { describe, expect, it } from 'vitest';
import { commandFor } from './spoken';
import { flat, SAYINGS, understand, type Act, type Named, type Screen } from './voiceCommands';

const c = (name: string, more: Partial<Named> = {}): Named => ({ names: [flat(name)], seen: true, ...more });
const screen = (controls: Named[], more: Partial<Screen> = {}): Screen => ({ controls, answers: [], numbered: null, ...more });
const hear = (s: Screen, ...said: string[]) => understand(said, s);

describe('pressing by name (ACC-003)', () => {
  const s = screen([c('Listen to this chapter'), c('Close'), c('Delete'), c('Let’s play 2 rounds'), c('Highlights', { seen: false }), c('Larger text', { on: false }), c('Sounds', { on: true }), c('Bible'), c('Hope & healing')]);
  it.each<[string, Act | null]>([
    ['Close.', { press: 1 }], ['lets play two rounds', { press: 3 }], ['hope and healing', { press: 8 }], ['press the highlights button', { press: 4 }], ['open highlights', { press: 4 }], ['tap listen', { press: 0 }], ['press rounds', { press: 3 }],
    ['turn on larger text', { press: 5 }], ['turn on sounds', null], ['listen', { press: 0 }], ['Bible', { press: 7 }], ['go to Bible', null], ['go to study', null], ['John three sixteen', null], ['open John 3', null],
    ['highlights', null], ['go back', { back: true }], ['open my journal', { go: '/study/journals' }], ['scroll down', { scroll: 'down' }], ['go to the top', { scroll: 'top' }],
  ])('%s', (said, act) => expect(hear(s, said)).toEqual(act));
  it('leaves talk nearby alone, even with a button’s name in it', () => {
    for (const t of ['we need to close the gate', 'did you delete that', 'the bible says', 'my journal is on the table', 'I scrolled down', 'open the window', 'listen to me', 'let me share something', 'one two three', 'back in a minute']) expect(hear(s, t), t).toBeNull();
  });
  it('asks for "press" before anything hard to undo, and never guesses at one', () => {
    expect(hear(s, 'delete')).toEqual({ say: 'To press “delete”, say “press delete”.' }); expect(hear(s, 'press delete')).toEqual({ press: 2 });
    expect(hear(screen([c('Yes, delete my account')]), 'press account')).toMatchObject({ say: expect.stringContaining('Nothing here is called “account”') });
  });
  it('numbers them when several match, rather than guessing', () => {
    const two = screen([c('Share'), c('Save'), c('Share')]); expect(hear(two, 'share')).toEqual({ choose: [0, 2] });
    const n = { ...two, numbered: [0, 2] }; expect(hear(n, 'number two')).toEqual({ press: 2 }); expect(hear(n, 'two')).toEqual({ press: 2 }); expect(hear(n, 'number to')).toEqual({ press: 2 }); expect(hear(n, 'to')).toBeNull(); expect(hear(n, 'three')).toBeNull(); expect(hear(two, 'two')).toBeNull();
  });
  it('never does something serious from a stray number, half a name or "share"', () => {
    const s = screen([c('Remove from my list'), c('Share to the Prayer Wall'), c('Continue'), c('Share with Ana')], { numbered: [0, 1] });
    expect(hear(s, 'one')).toEqual({ say: 'To press that one, say “number 1”.' }); expect(hear(s, 'number one')).toEqual({ press: 0 }); expect(hear(s, 'press number two')).toEqual({ press: 1 });
    expect(hear(s, 'share')).toBeNull(); expect(hear(s, 'press share')).toMatchObject({ say: expect.stringContaining('Nothing here') }); expect(hear(s, 'press share to the prayer wall')).toEqual({ press: 1 }); expect(hear(s, 'press remove')).toEqual({ press: 0 });
    expect(hear(s, 'continue')).toEqual({ say: 'To press “continue”, say “press continue”.' }); expect(hear(s, 'press continue')).toEqual({ press: 2 });
    expect(hear(screen([c('Account, delete')]), 'press account')).toMatchObject({ say: expect.stringContaining('Nothing here') });
  });
  it('prefers what is on screen to the same name further down', () => expect(hear(screen([c('Share this', { seen: false }), c('Share')]), 'press share')).toEqual({ press: 1 }));
  it('takes a good second guess over a poor first one', () => expect(hear(s, 'clothes', 'close')).toEqual({ press: 1 }));
  it('only flips a switch that needs flipping', () => { expect(hear(s, 'turn off larger text')).toEqual({ say: 'That’s already off.' }); expect(hear(screen([c('Dwell to click', { on: true })]), 'switch off dwell to click')).toEqual({ press: 0 }); });
  it('says so when asked for something that is not there', () => expect(hear(s, 'press banana')).toEqual({ say: 'Nothing here is called “banana”. Say “show numbers” to pick by number.' }));
});

describe('answers, lots, prayer and typing (ACC-003)', () => {
  const quiz = screen([c('Exit'), c('Moses'), c('Aaron'), c('Miriam')], { answers: [1, 2, 3] });
  it.each([['answer B', 2], ['Answer be.', 2], ['answer see', 3], ['option 1', 1], ['answer number two', 2], ['Aaron', 2]])('%s', (said, press) => expect(hear(quiz, said)).toEqual({ press }));
  it('is honest about an answer that is not there', () => { expect(hear(quiz, 'answer e')).toEqual({ say: 'That answer isn’t here.' }); expect(hear(screen([]), 'answer b')).toEqual({ say: 'There’s no question to answer on this screen.' }); });
  it('knows the ordinary words for buttons that go by other names', () => {
    const s = screen([c('Ana: draw 6 lots'), c('I prayed'), c('Share this answered prayer as a card'), c('Next question')]);
    expect(['draw a lot', 'pray for this', 'share', 'next'].map((t) => hear(s, t))).toEqual([{ press: 0 }, { press: 1 }, { press: 2 }, { press: 3 }]);
  });
  it('reads the chapter for "listen", even scrolled away and with "Listen for verses" beside it', () => {
    const s = screen([{ names: ['listen to this chapter', 'listen'], seen: false }, c('Listen for verses', { seen: false })]); for (const t of ['listen', 'read this aloud', 'read it to me']) expect(hear(s, t), t).toEqual({ press: 0 });
  });
  it('keeps what is typed as it was said', () => { expect(hear(quiz, 'Type Lord, thank You for today.')).toEqual({ type: 'Lord, thank You for today.' }); expect(hear(quiz, 'scratch that')).toEqual({ untype: true }); });
});

it('everything on the help sheet does what it says (docs/MASTERY.md, 17)', () => {
  const s = screen([c('Share'), c('Larger text', { on: false }), c('Draw a lot'), c('I prayed'), c('Close'), c('Listen to this chapter'), c('Moses'), c('Aaron')], { answers: [6, 7], numbered: [0, 1, 2] });
  const forTheReader = ['next chapter', 'next verse', 'verse twelve']; // heard by screens/Bible.tsx, tested in e2e/voice.spec.ts
  for (const [said] of SAYINGS.flatMap((g) => g.say)) {
    if (said === 'the name of a button') continue;
    const a = hear(s, said), cmd = commandFor(said); if (a) expect('say' in a, said).toBe(false); else expect('say' in cmd, said).toBe(forTheReader.includes(said));
  }
});
