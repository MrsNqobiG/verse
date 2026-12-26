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

// The ruler's edges against the lines of text it should be hugging: no line of words may be cut by either edge.
const ruling = (page: Page) => page.evaluate(() => {
  const r = document.querySelector('.ruler')!.getBoundingClientRect(), box = document.querySelector('.pages-box')?.getBoundingClientRect(), lines: DOMRect[] = [];
  document.querySelectorAll('.bible .v').forEach((v) => { const w = document.createRange(); w.selectNodeContents(v.querySelector('span:last-of-type') ?? v); lines.push(...[...w.getClientRects()].filter((l) => l.height > 16 && (!box || (l.left < box.right && l.right > box.left)))); });
  const cut = lines.filter((l) => (l.top + 4 < r.top + 2 && l.bottom - 4 > r.top) || (l.top + 4 < r.bottom && l.bottom - 4 > r.bottom - 2)).length;
  return { top: r.top, bottom: r.bottom, cut, inside: new Set(lines.filter((l) => l.top >= r.top && l.bottom <= r.bottom).map((l) => Math.round(l.top))).size, fromPage: box ? r.top - box.top : 0, pageLeft: box ? box.bottom - r.bottom : 0 };
});

test('the reading ruler sits on two whole lines, moves by a line and lets taps through (ACC-016)', async ({ page }) => {
  await start(page, '/bible?ref=John%203&v=kjv'); await expect(page.locator('#v3')).toBeVisible();
  await button(page, 'Text and reading options').click(); await page.getByRole('switch', { name: 'Reading ruler' }).click(); await inside(page, 'Reading options'); await settle(page); expect(await serious(page)).toEqual([]);
  await page.keyboard.press('Escape'); await settle(page); const ruler = page.locator('.ruler'); await expect(ruler).toBeVisible();
  const whole = async (what: string) => { await expect.poll(async () => { const r = await ruling(page); return [r.cut, r.inside]; }, { message: what }).toEqual([0, 2]); return ruling(page); };
  await whole('at first'); await page.evaluate(() => scrollBy(0, 307)); const before = await whole('after scrolling');
  await button(page, 'Move the ruler down a line').click(); const after = await whole('a line down'); expect(after.top - before.top).toBeGreaterThan(15); expect(after.top).toBeLessThan(before.bottom);
  await button(page, 'Move the ruler up a line').focus(); await page.keyboard.press('Enter'); expect((await whole('back up')).top).toBeCloseTo(before.top, 0);
  // The verse under the ruler still opens.
  const at = await page.evaluate(() => { const r = document.querySelector('.ruler')!.getBoundingClientRect(); for (let y = r.top + 6; y < r.bottom - 4; y += 4) for (let x = 40; x < 280; x += 20) if ((document.elementFromPoint(x, y) as HTMLElement | null)?.closest('.v')) return { x, y }; return null; });
  expect(at, 'a verse under the ruler').not.toBeNull(); await page.mouse.click(at!.x, at!.y); await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape'); await settle(page);
  await fits(page, 'ruler'); expect(await serious(page)).toEqual([]);
  await page.reload(); await expect(ruler).toBeVisible();
});

test('the ruler starts each page at the top when you turn pages (ACC-016)', async ({ page }) => {
  await start(page, '/bible?ref=John%203&v=kjv', { 'reader-options': { move: 'pages', ruler: true } }); await expect(page.locator('#v3')).toBeAttached(); await settle(page);
  const atTop = () => expect.poll(async () => { const r = await ruling(page); return r.cut === 0 && r.fromPage > -8 && r.fromPage < 12; }).toBe(true);
  await atTop(); const down = button(page, 'Move the ruler down a line'); await down.click(); await down.click(); expect((await ruling(page)).fromPage).toBeGreaterThan(20);
  await button(page, 'Next page').click(); await atTop();
  for (let i = 0; i < 30; i++) await down.click();
  const last = await ruling(page); expect(last.cut).toBe(0); expect(last.pageLeft).toBeGreaterThan(-8);
  // The arrows take a row of their own, and the page buttons stay clear of the tab bar.
  expect(await page.evaluate(() => document.querySelector('.dock')!.getBoundingClientRect().top - document.querySelector('.pages-nav')!.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
  await fits(page, 'ruler with pages'); expect(await serious(page)).toEqual([]);
});

for (const [what, url, store] of [['Hebrew', '/bible?ref=Genesis%201', { version: 'wlc' }], ['versions compared verse by verse', '/bible?ref=John%203', { version: 'kjv', 'compare-versions': ['bsb'] }]] as const) test(`the ruler sits on whole lines in ${what} (ACC-016)`, async ({ page }) => {
  await start(page, url, { ...store, 'reader-options': { ruler: true } }); if ('compare-versions' in store) { await button(page, 'Compare versions').click(); await expect(page.locator('.v-alt').nth(5)).not.toContainText('Loading'); }
  await settle(page); await page.evaluate(() => scrollBy(0, 260));
  // Every line of words on the screen, in any version, against the ruler's two edges.
  const cut = () => page.evaluate(() => {
    const r = document.querySelector('.ruler')!.getBoundingClientRect(), hit: string[] = []; let within = 0;
    document.querySelectorAll('.bible :is(.v, .v-alt)').forEach((v) => { const w = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.parentElement!.closest('sup, .sr-only, .moved, .vlab')) continue; const t = document.createRange(); t.selectNodeContents(n); for (const l of t.getClientRects()) { const mid = (l.top + l.bottom) / 2, core = l.height * .3; if (Math.abs(mid - r.top) < core || Math.abs(mid - r.bottom) < core) hit.push(n.textContent!.slice(0, 20)); else if (mid > r.top && mid < r.bottom) within++; } } });
    return { hit, within: within > 0 };
  });
  await expect.poll(cut).toEqual({ hit: [], within: true });
  for (let i = 0; i < 6; i++) { await button(page, 'Move the ruler down a line').click(); expect(await cut(), `after ${i + 1}`).toEqual({ hit: [], within: true }); }
});

for (const theme of ['light', 'sepia', 'dark'] as const) test(`words stay readable on every highlight and between the ruler's lines, ${theme} (ACC-016)`, async ({ page }) => {
  await start(page, '/bible?ref=John%203&v=kjv', { a11y: { dwell: false, big: false, theme }, highlights: { 'John 3:1': 'gold', 'John 3:2': 'violet', 'John 3:3': 'rose', 'John 3:4': 'sky' }, 'reader-options': { ruler: true, red: true } });
  await expect(page.locator('#v5')).toBeVisible(); await settle(page);
  const low = await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, bible = document.querySelector('.bible')!, css = getComputedStyle;
    const probe = bible.appendChild(document.createElement('i')), colour = (v: string) => { probe.style.color = v; return css(probe).color; };
    const lum = (layers: string[]) => { c.clearRect(0, 0, 1, 1); for (const l of layers) { c.fillStyle = l; c.fillRect(0, 0, 1, 1); } const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map((n) => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const paper = colour('var(--rd-paper)'), bad: string[] = [];
    if (css(document.querySelector('.ruler')!).backgroundColor !== 'rgba(0, 0, 0, 0)') bad.push('the ruler tints the words');
    const backs: Record<string, string[]> = { page: [paper], reading: [paper, colour('color-mix(in srgb, var(--rd-brand) 18%, transparent)')] };
    document.querySelectorAll('.v.lit').forEach((v) => { backs[v.id] = [paper, css(v).backgroundColor]; });
    if (Object.keys(backs).length < 5) bad.push('no highlights to check');
    for (const [on, back] of Object.entries(backs)) for (const ink of ['--rd-ink', '--rd-soft', '--rd-red']) {
      const a = lum(back), b = lum([...back, colour(`var(${ink})`)]), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      if (ratio < 4.5) bad.push(`${ink} on ${on}: ${ratio.toFixed(2)}`);
    }
    probe.remove(); return bad;
  });
  expect(low).toEqual([]);
});

test('wider letters and easy-read letters change the words and stay (ACC-016)', async ({ page }) => {
  await start(page, '/bible?ref=John%203&v=kjv'); await expect(page.locator('#v3')).toBeVisible();
  const look = () => page.locator('#v3').evaluate((el) => { const s = getComputedStyle(el); return { gap: parseFloat(s.letterSpacing) || 0, word: parseFloat(s.wordSpacing) || 0, size: parseFloat(s.fontSize), face: s.fontFamily }; });
  await button(page, 'Text and reading options').click(); await page.getByRole('tab', { name: 'Wide' }).first().click(); await page.getByRole('switch', { name: 'Easy-read letters on every screen' }).click();
  await expect(page.getByRole('tab', { name: 'Bookish' })).toHaveCount(0); await page.keyboard.press('Escape'); await settle(page);
  const l = await look(); expect(l.gap).toBeCloseTo(l.size * .12, 1); expect(l.word).toBeCloseTo(l.size * .16, 1); expect(l.face).toMatch(/^"?Atkinson/);
  await fits(page, 'wide letters'); await page.reload(); await expect(page.locator('#v3')).toBeVisible(); expect((await look()).face).toMatch(/^"?Atkinson/);
});
