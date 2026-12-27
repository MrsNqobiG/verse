import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The Bible section (BIB-001 to BIB-040) on a 375px phone, in light, sepia and dark. Needs the network: texts come from the
// Free Use Bible API.
test.setTimeout(90_000); // a cold dev server on a busy laptop
test.use({ viewport: { width: 375, height: 812 } });
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze())
  .violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')} ${v.nodes[0].failureSummary}`);
const fits = async (page: Page, what: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what} scrolls sideways`).toBeLessThanOrEqual(0);
const inside = async (page: Page, what: string) => expect(await page.evaluate(() => { const s = document.querySelector('.sheet-body'); return s ? s.scrollWidth - s.clientWidth : 0; }), `${what} scrolls sideways`).toBeLessThanOrEqual(0);
// Sheets slide in and buttons fade from the dark default to the chosen theme. axe must see the finished colours, however slow
// the machine, so this waits for every animation that ends to end.
const settle = async (page: Page) => { await page.waitForTimeout(650); await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity), undefined, { timeout: 10_000 }); };
const start = async (page: Page, url: string, store: Record<string, unknown> = {}) => {
  await page.addInitScript((s) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('verse:onboarded', 'true'); for (const [k, v] of Object.entries(s)) localStorage.setItem(`verse:${k}`, JSON.stringify(v)); }, store);
  await page.goto(url); await expect(page.locator('.v').first()).toBeVisible({ timeout: 40_000 });
};
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

for (const theme of ['light', 'sepia', 'dark']) test(`the reader and its sheets are readable in ${theme}`, async ({ page }) => {
  test.setTimeout(90_000);
  await start(page, '/bible?ref=John%203', { a11y: { dwell: false, big: false, theme }, highlights: { 'John 3:2': 'gold', 'John 3:3': 'violet' }, notes: { 'John 3:4': 'Born again' }, 'reader-options': { red: true } });
  await settle(page); await fits(page, 'reader'); expect(await serious(page)).toEqual([]);
  for (const [name, title] of [[/^Book and chapter/, 'Choose a book'], [/^Version:/, 'Choose a version'], ['Text and reading options', 'Reading options'], [/^Saved:/, 'Saved'], [/Listen for verses/, 'Listen for verses'], [/Told elsewhere|Same event/, 'Same event, different books']] as const) {
    await button(page, name).first().click(); await expect(page.getByRole('dialog', { name: title })).toBeVisible(); await settle(page);
    await inside(page, title); expect(await serious(page), title).toEqual([]);
    await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.locator('#v3').click(); await settle(page); await inside(page, 'verse menu'); expect(await serious(page), 'verse menu').toEqual([]);
});

test('moving about: book, chapter and verse, swipe, arrows and typed references (BIB-010, BIB-031, BIB-035)', async ({ page }) => {
  await start(page, '/bible?ref=Psalm%2023');
  await button(page, /^Book and chapter/).click(); await page.getByRole('button', { name: 'Romans', exact: true }).click(); await button(page, 'Romans 8').click();
  await page.getByRole('button', { name: 'Verse 28', exact: true }).click();
  await expect(page.locator('#v28')).toBeInViewport({ timeout: 15_000 });
  await button(page, /Next chapter/).click(); await expect(button(page, /^Book and chapter: Romans 9/)).toBeVisible();
  await expect(page.locator('#v3')).toBeVisible();
  await page.locator('.reading-area').evaluate((el) => { const at = (type: string, clientX: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientX, clientY: 400 })); at('pointerdown', 60); at('pointerup', 300); });
  await expect(button(page, /^Book and chapter: Romans 8/)).toBeVisible();
  for (const [typed, want] of [['jn3 16', /John 3/], ['1 cor 13', /1 Corinthians 13/], ['Ps 23', /Psalm 23/]] as const) { await page.locator('#q').fill(typed); await page.keyboard.press('Enter'); await expect(button(page, /^Book and chapter/)).toHaveAccessibleName(want); }
});

test('reading options change the page and stay (BIB-011)', async ({ page }) => {
  await start(page, '/bible?ref=John%203&v=kjv');
  await expect(page.locator('.sec-head')).toHaveCount(0); // the KJV has no section headings
  await button(page, /^Version:/).click(); await page.getByRole('button', { name: /Berean Standard Bible/ }).first().click(); await expect(page.locator('.sec-head').first()).toBeVisible();
  const size = () => page.locator('#v3').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)); const before = await size();
  await button(page, 'Text and reading options').click(); await button(page, 'Bigger text').click(); await page.getByRole('tab', { name: 'Paragraphs' }).click(); await page.getByRole('switch', { name: 'Verse numbers' }).click(); await page.getByRole('switch', { name: 'Section headings' }).click();
  await page.getByRole('tab', { name: 'Sepia' }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia'); await page.getByRole('tab', { name: 'Bookish' }).click(); await page.keyboard.press('Escape');
  await expect(page.locator('.para').first()).toBeVisible(); await expect(page.locator('.sec-head')).toHaveCount(0); await expect(page.locator('#v3 sup')).toBeHidden(); expect(await size()).toBeGreaterThan(before);
  await fits(page, 'paragraphs'); expect(await serious(page)).toEqual([]);
  await page.reload(); await expect(page.locator('.para').first()).toBeVisible();
});

test('turning pages goes through the chapter and on to the next (BIB-011)', async ({ page }) => {
  await start(page, '/bible?ref=John%203', { 'reader-options': { move: 'pages' } });
  const at = page.locator('.pages-nav [role=status]'); await expect(at).toHaveText(/Page 1 of ([2-9]|\d\d)/);
  const count = Number((await at.textContent())!.match(/of (\d+)/)![1]);
  await expect(page.locator('#v1')).toBeInViewport(); await button(page, 'Next page').click(); await expect(at).toHaveText(/Page 2/); await expect(page.locator('#v1')).not.toBeInViewport();
  await fits(page, 'pages'); expect(await serious(page)).toEqual([]);
  await page.locator('.pages-box').focus(); for (let i = 2; i < count; i++) await page.keyboard.press('ArrowRight'); await expect(at).toHaveText(`Page ${count} of ${count}`);
  // Every verse is whole on some page: none is cut off at the foot.
  expect(await page.locator('.pages-box').evaluate((b) => { const r = b.getBoundingClientRect(); return [...b.querySelectorAll('.v')].filter((v) => [...v.getClientRects()].some((x) => x.bottom > r.bottom + 2)).length; })).toBe(0);
  await button(page, 'Next chapter').first().click(); await expect(button(page, /^Book and chapter: John 4/)).toBeVisible();
});

test('the same words, whatever a version numbers them (BIB-006, BIB-024)', async ({ page }) => {
  await start(page, '/bible?ref=Psalm%2023', { version: 'kjv', highlights: { 'Psalms 23:2': 'rose' }, 'compare-versions': ['dra'] });
  await button(page, 'Compare versions').click(); await expect(page.locator('.v-alt').first()).toContainText('The Lord ruleth me'); await expect(page.locator('.v-alt .moved').first()).toContainText('22:1');
  await button(page, 'Compare versions').click();
  await button(page, /^Version:/).click(); await page.getByRole('button', { name: /Douay-Rheims/ }).first().click();
  await expect(button(page, /^Book and chapter: Psalm 22/)).toBeVisible(); await expect(page.locator('#v2')).toHaveAttribute('data-hue', 'rose');
  // "Psalm 23" typed in Douay is its own 23; the psalm most Bibles call 23 is offered beside it.
  await page.locator('#q').fill('Psalm 23'); await page.keyboard.press('Enter'); await page.getByRole('button', { name: /Psalm 23 in most Bibles is Psalm 22 in DRA/ }).click(); await expect(page.locator('#v1')).toContainText('The Lord ruleth me');
});

test('a verse some versions leave out shows as a gap with a reason (BIB-024)', async ({ page }) => {
  await start(page, '/bible?ref=Matthew%2017', { version: 'bsb', 'compare-versions': ['kjv'] }); await button(page, 'Compare versions').click();
  await expect(page.locator('.gap').filter({ hasText: 'early manuscripts' })).toBeVisible(); await expect(page.locator('.v-alt').filter({ hasText: 'this kind goeth not out' })).toBeVisible();
  await fits(page, 'compare');
});

test('each church’s books show only when chosen (BIB-005)', async ({ page }) => {
  await start(page, '/bible?ref=Malachi%204', { version: 'kjv' }); await button(page, /^Book and chapter/).click(); await expect(page.getByRole('button', { name: /^Tobit/ })).toHaveCount(0);
  await page.getByRole('radio', { name: /^Catholic/ }).click(); await page.getByRole('button', { name: /^Tobit/ }).click(); await page.getByRole('button', { name: 'Tobit 1', exact: true }).click(); await button(page, 'Read from the start').click();
  await expect(page.locator('.v').first()).toContainText(/Tobit/); await expect(page.locator('.notices')).toContainText('World English Bible');
});

test('highlights in your own colour, notes, and a file of everything (BIB-012)', async ({ page }) => {
  await start(page, '/bible?ref=John%203'); await page.locator('#v16').click();
  await page.getByRole('button', { name: 'New', exact: true }).click(); await page.getByLabel('What it means to you').fill('Promises'); await button(page, 'Add colour').click(); await page.getByRole('button', { name: 'Promises', exact: true }).click();
  await expect(page.locator('#v16')).toHaveAccessibleName(/highlighted/);
  await page.locator('#v16').click({ button: 'right' }); await button(page, /Add a note/).click(); await page.locator('#note').fill('Hold on to this'); await button(page, 'Save note').click();
  await button(page, /^Saved:/).click(); await expect(page.locator('.saved-list')).toContainText('Promises');
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save everything as a file').click()]);
  const text = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8'); expect(text).toContain('John 3:16'); expect(text).toContain('Hold on to this'); expect(text).toMatch(/For God so loved/);
});

test('the same event in all four Gospels (BIB-025)', async ({ page }) => {
  await start(page, '/bible?ref=John%206'); await button(page, /Told elsewhere/).click(); await button(page, /The Feeding of the Five Thousand/).first().click();
  await expect(page.locator('.account')).toHaveCount(4); await expect(page.locator('.account').nth(3)).toContainText('five barley loaves', { timeout: 20_000 });
  await settle(page); await inside(page, 'parallels'); expect(await serious(page)).toEqual([]);
});

test('search by theme, by words and by story gives ranked choices (BIB-030 to BIB-034)', async ({ page }) => {
  test.setTimeout(120_000);
  await start(page, '/bible?ref=John%203', { version: 'kjv' }); await page.locator('#q').fill('verses about fear'); await page.keyboard.press('Enter');
  await expect(page.locator('.theme').first()).toContainText('OpenBible.info', { timeout: 20_000 }); await expect(page.locator('.theme .hit').first()).toContainText('KJV');
  await page.locator('#q').fill('God loved the world so much he gave his only son'); await page.keyboard.press('Enter');
  await button(page, 'Download KJV').click(); const first = page.locator('.find-part').filter({ hasText: 'By the words' }).locator('.hit');
  await expect(first.first()).toContainText('John 3:16', { timeout: 60_000 }); expect(await first.count()).toBeGreaterThan(2);
  await button(page, /Show the verses around John 3:16/).first().click(); await expect(page.locator('.context').first()).toContainText('eternal life');
  await settle(page); await fits(page, 'results'); expect(await serious(page)).toEqual([]);
  await page.locator('#q').fill('Zacchaeus'); await page.keyboard.press('Enter'); await expect(page.locator('.find-part').filter({ hasText: 'By what happened' }).locator('.hit').first()).toContainText('Luke 19');
});

/** A stand-in for the browser's own speech to text, which hears one reference. */
const preacher = async (page: Page) => {
  await page.addInitScript(() => {
    class Fake { continuous = false; interimResults = false; lang = ''; onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror = null;
      start() { setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'turn with me to first Corinthians thirteen verse four' }], { isFinal: true })] }), 400); } stop() { this.onend?.(); } }
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = Fake;
  });
};
test('live listening asks first, then lists the verses it hears (BIB-036)', async ({ page }) => {
  await preacher(page);
  await start(page, '/bible?ref=John%203'); await button(page, /Listen for verses/).click(); await expect(page.getByRole('dialog')).toContainText(/Chrome sends the sound to Google/);
  await button(page, 'I understand, start listening').click(); await expect(page.locator('.heard li')).toHaveCount(1); await expect(page.locator('.heard')).toContainText('1 Corinthians 13:4'); await expect(page.locator('.heard')).toContainText('Mentioned');
  await settle(page); expect(await serious(page)).toEqual([]);
  await button(page, 'Save this list').click(); await button(page, 'Stop listening').first().click(); await expect(page.locator('.theme summary')).toContainText('1 verse');
  expect(await page.evaluate(() => localStorage.getItem('verse:heard'))).not.toContain('turn with me'); // only verses are kept, never the words
  // Into Sermon Notes (STU-017), and back to listening from there. It says first that notes can be backed up.
  await expect(page.getByText(/Sermon notes are different: if you’ve turned on Back up and sync/)).toBeVisible(); await settle(page); await inside(page, 'heard list'); expect(await serious(page)).toEqual([]);
  await button(page, 'Put these in my sermon notes').first().click(); await expect(page.getByRole('textbox', { name: 'Notes', exact: true })).toHaveValue(/^1 Corinthians 13:4 \(0:0\d in\)$/);
  await settle(page); await fits(page, 'sermon notes'); expect(await serious(page)).toEqual([]); expect(await page.evaluate(() => localStorage.getItem('verse:study:sermons'))).not.toContain('turn with me');
  await page.goto('/study/sermon'); await button(page, 'Listen for the verses').click(); await expect(page.getByRole('dialog', { name: 'Listen for verses' })).toBeVisible(); await expect(page).not.toHaveURL(/listen/);
});

const heardOne = async (page: Page, store: Record<string, unknown> = {}) => {
  await preacher(page); await start(page, '/bible?ref=John%203', store); await button(page, /Listen for verses/).click(); await button(page, 'I understand, start listening').click();
  await expect(page.locator('.heard li')).toHaveCount(1); await button(page, 'Stop listening').first().click();
};
const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(`verse:${k}`) ?? '[]'), key);

test('a heard list never reaches the next person to sign in (BIB-036, LEG-001)', async ({ page }) => {
  await heardOne(page, { 'sync-meta': { uid: 'first' } });
  // Another tab signs someone else in, and this one has not been told: the button checks for itself.
  await page.evaluate(() => localStorage.setItem('verse:sync-meta', JSON.stringify({ uid: 'second' })));
  await button(page, 'Put these in my sermon notes').click(); await expect(page.getByText(/changed accounts/)).toBeVisible();
  await expect(page.locator('.heard li')).toHaveCount(0); expect(await stored(page, 'study:sermons')).toEqual([]);
  // Heard again by the second person, who then signs out in this tab: gone at once.
  await button(page, /^(Start listening|I understand, start listening)$/).click(); await expect(page.locator('.heard li')).toHaveCount(1);
  await page.evaluate(() => { localStorage.setItem('verse:sync-meta', '{}'); window.dispatchEvent(new CustomEvent('verse-sync', { detail: {} })); });
  await expect(page.locator('.heard li')).toHaveCount(0); await expect(button(page, 'Stop listening')).toHaveCount(0);
});

test('heard verses join notes changed in another tab, and a full phone is told the truth (STU-017)', async ({ page }) => {
  await heardOne(page);
  await page.evaluate(() => { const at = Date.now(); localStorage.setItem('verse:study:sermons', JSON.stringify([{ id: 'elsewhere', at, title: 'Grace', notes: 'Typed in another tab', point: '', challenge: '', todo: '' }])); });
  await page.evaluate(() => { const put = Storage.prototype.setItem; (window as unknown as { room: () => void }).room = () => { Storage.prototype.setItem = put; }; Storage.prototype.setItem = function (k, v) { if (k === 'verse:study:sermons') throw new DOMException('full', 'QuotaExceededError'); put.call(this, k, v); }; });
  await button(page, 'Put these in my sermon notes').click(); await expect(page.getByText(/out of space/)).toBeVisible(); await expect(page.locator('.heard li')).toHaveCount(1);
  await page.evaluate(() => (window as unknown as { room: () => void }).room()); await button(page, 'Put these in my sermon notes').click();
  await expect(page.getByRole('textbox', { name: 'Notes', exact: true })).toHaveValue(/^Typed in another tab\n1 Corinthians 13:4 \(0:0\d in\)$/);
  const all = await stored(page, 'study:sermons'); expect(all).toHaveLength(1); expect(all[0]).toMatchObject({ id: 'elsewhere', title: 'Grace' });
});

test('a card from the Bible is the same card Study makes, and leaves the rest of the deck alone (BIB-014, STU-016)', async ({ page }) => {
  await start(page, '/bible?ref=Psalm%2023'); const card = (ref: string, right: number) => ({ id: `${ref}|`, ref, front: '', due: '2030-01-01', every: 7, right, wrong: 0, seen: right });
  await page.evaluate((d) => localStorage.setItem('verse:study:cards', JSON.stringify(d)), [card('Psalms 23:1', 2), card('Romans 8:1', 5)]); // made in another tab
  await page.locator('#v1').click(); await button(page, 'Learn it by heart').click(); await expect(page.getByText("You've already got that one.")).toBeVisible(); expect(await stored(page, 'study:cards')).toHaveLength(2);
  await page.locator('#v2').click(); await button(page, 'Learn it by heart').click(); await expect(page.getByText('Added to your memory cards in Study.')).toBeVisible();
  const deck = await stored(page, 'study:cards'); expect(deck.map((c: { ref: string }) => c.ref)).toEqual(['Psalms 23:1', 'Romans 8:1', 'Psalms 23:2']); expect(deck[1].right).toBe(5);
  await page.evaluate(() => { const put = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'verse:study:cards') throw new DOMException('full', 'QuotaExceededError'); put.call(this, k, v); }; });
  await page.locator('#v3').click(); await button(page, 'Learn it by heart').click(); await expect(page.getByText(/out of space/)).toBeVisible(); expect(await stored(page, 'study:cards')).toHaveLength(3);
});

test('a verse goes into the memory cards once, from its menu (BIB-014, STU-016)', async ({ page }) => {
  await start(page, '/bible?ref=John%203'); const deck = () => page.evaluate(() => JSON.parse(localStorage.getItem('verse:study:cards') ?? '[]').map((c: { ref: string }) => c.ref));
  await page.locator('#v16').click(); await button(page, 'Learn it by heart').click(); await expect(page.getByText('Added to your memory cards in Study.')).toBeVisible(); expect(await deck()).toEqual(['John 3:16']);
  await page.locator('#v16').click(); await button(page, 'Learn it by heart').click(); await expect(page.getByText("You've already got that one.")).toBeVisible(); expect(await deck()).toEqual(['John 3:16']);
  await page.goto('/study/cards'); await expect(page.getByRole('heading', { name: 'Your cards (1)' })).toBeVisible({ timeout: 40_000 });
});

test('a verse card has the words as its description (BIB-040)', async ({ page }) => {
  await start(page, '/bible?ref=John%203', { version: 'kjv' }); await page.locator('#v16').click(); await button(page, 'Make a card').click();
  await expect(page.getByRole('img', { name: /For God so loved.*John 3:16, King James Version\./ })).toBeVisible(); await page.getByRole('radio', { name: 'Parchment' }).click(); await settle(page); await inside(page, 'card'); expect(await serious(page)).toEqual([]);
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save picture').click()]); expect(file.suggestedFilename()).toBe('John-3-16.png');
});

test('each word is highlighted as the phone reads it, readable in every theme, and goes when it stops (BIB-013)', async ({ page }) => {
  test.setTimeout(120_000);
  // Psalm 23 and John 3 below are from the World English Bible, public domain, loaded from the Free Use Bible API.
  // A phone voice that says where it is only when told to, so the test can look at each word.
  await page.addInitScript(() => {
    const said: { text: string; onstart?: () => void; onboundary?: (e: unknown) => void }[] = [];
    (window as unknown as { reach: (i: number, at: string) => void }).reach = (i, at) => { said[i].onstart?.(); said[i].onboundary?.({ name: 'word', charIndex: said[i].text.indexOf(at) }); };
    Object.defineProperty(window, 'speechSynthesis', { value: { speak: (u: (typeof said)[number]) => said.push(u), cancel() { said.length = 0; }, getVoices: () => [{ name: 'Test', lang: 'en-GB', localService: true }], addEventListener() {} } });
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class { constructor(public text: string) {} };
  });
  const lit = () => page.evaluate(() => [...(CSS.highlights.get('spoken') ?? [])].map((r) => (r as Range).toString())), reach = (i: number, at: string) => page.evaluate(([n, w]) => (window as unknown as { reach: (i: number, at: string) => void }).reach(n as number, w as string), [i, at] as const);
  await start(page, '/bible?ref=Psalm%2023&v=web', { version: 'web' }); await button(page, 'Listen to this chapter').click();
  await reach(0, 'shepherd'); expect((await lit()).join()).toMatch(/^shepherd\W?$/); await expect(page.locator('#v1')).toHaveClass(/reading/);
  await reach(1, 'green'); expect(await lit()).toEqual(['green']); await expect(page.locator('#v2')).toHaveClass(/reading/); expect(await page.locator('#v2').getAttribute('aria-label')).toContain('green pastures');
  await button(page, 'Stop listening').first().click(); expect(await lit()).toEqual([]);
  await page.goto('/bible?ref=John%203&v=web'); await expect(page.locator('#v16')).toBeVisible({ timeout: 40_000 }); await button(page, 'Listen to this chapter').click();
  await reach(2, 'born'); expect(await lit()).toEqual(['born']); // words of Jesus, set in red
  // The word has to stand out from its own background by 4.5 to 1, in light, sepia and dark.
  const contrast = await page.evaluate(() => ['light', 'sepia', 'dark'].map((theme) => {
    document.documentElement.dataset.theme = theme; const s = getComputedStyle(document.querySelector('#v3 > span:last-child')!, '::highlight(spoken)');
    const lum = (c: string) => { const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((x) => { const v = Number(x) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x); return { back: s.backgroundColor, ratio: (a + 0.05) / (b + 0.05) };
  }));
  expect(new Set(contrast.map((c) => c.back)).size).toBe(3); for (const c of contrast) expect(c.ratio).toBeGreaterThan(4.5);
});

test('Heart finishing her download never reads or marks a chapter you have left (BIB-013)', async ({ page }) => {
  // Heart's worker, answered by hand: the download ends when the test says so, and everything she is asked to say is kept.
  await page.addInitScript(() => {
    const w = window as unknown as { asked: string[]; arrive: () => void; Worker: unknown; speechSynthesis: unknown }; w.asked = [];
    w.Worker = class { onmessage?: (e: unknown) => void; constructor() { w.arrive = () => this.onmessage?.({ data: { type: 'ready' } }); } addEventListener() {} terminate() {} postMessage(m: { type: string; text?: string }) { if (m.type === 'say') w.asked.push(m.text!); } };
    Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, getVoices: () => [{ name: 'Test', lang: 'en-GB', localService: true }], addEventListener() {} } });
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {};
  });
  const asked = () => page.evaluate(() => (window as unknown as { asked: string[] }).asked);
  await start(page, '/bible?ref=Psalm%2023', { version: 'web' }); await button(page, 'Listen to this chapter').click(); await button(page, /^Use the Heart voice everywhere/).click();
  await button(page, 'Next chapter ›').click(); await expect(page.getByRole('heading', { level: 1, name: /Psalm 24/ })).toBeAttached(); await expect(page.locator('#v10')).toBeVisible();
  // Nothing is playing in the new chapter, so nothing starts by itself.
  await page.evaluate(() => (window as unknown as { arrive: () => void }).arrive()); await expect(page.getByText(/Heart is ready/)).toBeVisible(); await expect(button(page, 'Listen to this chapter')).toBeVisible(); expect(await asked()).toEqual([]);
  // Asked to read, she reads the chapter on the page.
  await button(page, 'Listen to this chapter').click(); await expect.poll(async () => (await asked())[0]).toMatch(/^The earth is /);
});

test('the sleep timer is there while listening (BIB-013)', async ({ page }) => {
  await page.addInitScript(() => { const s = { speak() {}, cancel() {}, getVoices: () => [{ name: 'Test', lang: 'en-GB', localService: true }], addEventListener() {} }; Object.defineProperty(window, 'speechSynthesis', { value: s }); (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {}; HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await start(page, '/bible?ref=John%203'); await button(page, 'Listen to this chapter').click(); await button(page, /^Sleep timer: End of this chapter/).click(); await page.getByRole('radio', { name: '15 minutes' }).click();
  await expect(button(page, /^Sleep timer: 15 minutes/)).toBeVisible(); await settle(page); await fits(page, 'listen bar'); expect(await serious(page)).toEqual([]);
});

test('the verse page: versions by full name, cross references with their words, original words and themes (BIB-020)', async ({ page }) => {
  await start(page, '/bible?ref=John%203', { version: 'kjv' }); await page.locator('#v16').click(); await button(page, /Compare translations/).click();
  await expect(page.locator('.ver-open').first()).toContainText('King James Version');
  await expect(page.locator('section:has(#vp-links) .hit').first()).toContainText('KJV', { timeout: 20_000 }); await expect(page.locator('section:has(#vp-links) .hit').first()).not.toContainText('Loading');
  await page.locator('.vp-words button').nth(2).click(); await expect(page.locator('.vp-word')).toContainText('Strong’s');
  await page.locator('.vp-themes button').first().click(); await expect(page.locator('section:has(#vp-themes) .hit').first()).toBeVisible();
  await button(page, 'Cross references').first().click(); await settle(page); await inside(page, 'verse page'); expect(await serious(page)).toEqual([]);
  await page.locator('section:has(#vp-links) .hit').first().click(); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(button(page, /^Book and chapter: John 3/)).toHaveCount(0);
});

test('a story told in your own words finds its place, on the phone itself (BIB-034, BIB-037)', async ({ page }) => {
  test.setTimeout(180_000);
  await start(page, '/bible?ref=John%203', { version: 'kjv' }); await page.locator('#q').fill('the short man who climbed a tree to see Jesus'); await page.keyboard.press('Enter');
  await button(page, 'Match by meaning').click(); const stories = page.locator('.find-part').filter({ hasText: 'By what happened' });
  await expect(button(page, 'Match by meaning')).toHaveCount(0, { timeout: 120_000 }); await expect(stories.locator('.hit').first()).toContainText('Luke 19', { timeout: 40_000 }); await expect(stories).toContainText('MiniLM');
  // Downloaded once, it needs neither site again: a fresh start with both out of reach still matches by meaning.
  let asked = 0; await page.context().route(/huggingface\.co|hf\.co|jsdelivr\.net/, (r) => { asked++; return r.abort(); });
  await page.reload(); await expect(page.locator('.v').first()).toBeVisible({ timeout: 40_000 }); await page.locator('#q').fill('the short man who climbed a tree to see Jesus'); await page.keyboard.press('Enter');
  await expect(stories.locator('.hit').first()).toContainText('Luke 19', { timeout: 40_000 }); expect(asked).toBe(0);
});

test('the mic asks first, then searches what it heard (BIB-033)', async ({ page }) => {
  await page.addInitScript(() => {
    class Fake { lang = ''; onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror = null;
      start() { setTimeout(() => { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'Romans eight verse twenty eight' }], { isFinal: true })] }); this.onend?.(); }, 300); } stop() { this.onend?.(); } abort() {} }
    (window as unknown as { SpeechRecognition: unknown; webkitSpeechRecognition: unknown }).SpeechRecognition = Fake; (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = Fake;
  });
  await start(page, '/bible?ref=John%203'); await button(page, 'Say a verse or words to search').click();
  await expect(page.getByRole('dialog', { name: 'Before you speak' })).toContainText('Chrome sends the sound to Google'); await button(page, 'Use the mic').click();
  await expect(button(page, /^Book and chapter: Romans 8/)).toBeVisible();
});

test('pages turn the right way in Hebrew (BIB-011, BIB-002)', async ({ page }) => {
  await start(page, '/bible?ref=Genesis%201', { version: 'wlc', 'reader-options': { move: 'pages' } });
  const seen = () => page.locator('.pages-box').evaluate((b) => { const r = b.getBoundingClientRect(); return [...b.querySelectorAll<HTMLElement>('.v')].filter((v) => [...v.getClientRects()].some((x) => x.left >= r.left - 2 && x.right <= r.right + 2)).map((v) => Number(v.dataset.verse)); });
  const first = await seen(); expect(first).toContain(1); await button(page, 'Next page').click(); await expect(page.locator('.pages-nav [role=status]')).toHaveText(/Page 2/);
  await expect.poll(async () => (await seen()).includes(1)).toBe(false); expect(Math.max(...await seen())).toBeGreaterThan(Math.max(...first));
  await page.locator('.pages-box').focus(); await page.keyboard.press('ArrowRight'); await expect(page.locator('.pages-nav [role=status]')).toHaveText(/Page 1/);
  await button(page, 'Compare versions').click(); await expect(page.locator('.v').first()).toHaveAttribute('dir', 'rtl'); await expect(page.locator('.v').first()).toHaveAttribute('lang', /^he/); await fits(page, 'Hebrew compare');
});

test('bigger text keeps the page you were on (BIB-010, BIB-011)', async ({ page }) => {
  await start(page, '/bible?ref=John%203:20', { 'reader-options': { move: 'pages' } });
  const at = page.locator('.pages-nav [role=status]'); await expect(at).not.toHaveText(/Page 1 of/);
  await button(page, 'Text and reading options').click(); await button(page, 'Bigger text').click(); await page.keyboard.press('Escape'); await settle(page);
  await expect(at).not.toHaveText(/Page 1 of/);
  expect(await page.locator('#v20').evaluate((v) => { const r = v.getClientRects()[0]; return r.left >= 0 && r.left < innerWidth; })).toBe(true);
});

test('a second tap on Listen stops the first recording, and only one ever plays (BIB-013)', async ({ page }) => {
  await page.addInitScript(() => { const w = window as unknown as { made: { paused: boolean }[] }; w.made = []; window.Audio = class { paused = true; playbackRate = 1; duration = 0; currentTime = 0; constructor() { w.made.push(this); } play() { this.paused = false; return new Promise(() => undefined); } pause() { this.paused = true; } } as unknown as typeof Audio; });
  await start(page, '/bible?ref=John%203', { version: 'kjv' });
  await button(page, 'Listen to this chapter').click(); await page.locator('.round[data-label=Listen]').click(); await button(page, 'Listen to this chapter').click();
  expect(await page.evaluate(() => (window as unknown as { made: { paused: boolean }[] }).made.map((a) => a.paused))).toEqual([true, false]);
});
