import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'Africa/Johannesburg' });
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { localStorage.setItem('verse:onboarded', 'true'); } catch { /* not the app frame */ } }); });
const bad = async (page: Page, part: string) => (await new AxeBuilder({ page }).include(part).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes[0].target}`);

test('a journal page that sounds like danger offers a number, stays private and still saves (SUP-009)', async ({ page }) => {
  await page.goto('/study/journals?j=guilt-grace');
  const box = page.getByRole('textbox').first();
  await box.fill('I want to die to myself every day');
  await page.waitForTimeout(1000);
  await expect(page.getByText('That sounds really heavy.')).toHaveCount(0);

  const sent: string[] = []; page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')));
  await box.fill('I just want to die');
  await expect(page.getByText('That sounds really heavy.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Call 0800 567 567/ })).toHaveAttribute('href', 'tel:0800567567');
  await expect(box).toBeFocused();
  await expect(page.getByRole('link', { name: /Call 0800 567 567/ })).toBeInViewport({ ratio: 1 }); // seen without scrolling, right under what they wrote
  expect(await bad(page, '.care')).toEqual([]);
  await page.screenshot({ path: 'test-results/care-card.png' });

  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: 'Journals', level: 1 })).toBeVisible();
  await expect(page.getByText('That sounds really heavy.')).toBeVisible(); // still there once the page is closed
  expect(sent.filter((u) => /want%20to%20die|want to die/.test(u))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /care|help|crisis/.test(k)))).toEqual([]);

  await page.getByRole('button', { name: 'Put this away' }).click();
  await expect(page.getByText('That sounds really heavy.')).toHaveCount(0);
});

test('a prayer on my list keeps the card after it is added, and leads to the right help', async ({ page }) => {
  await page.goto('/connect');
  await page.getByRole('button', { name: /My list/ }).first().click();
  await page.getByRole('button', { name: '+ New' }).click();
  await page.getByLabel("What's on your heart?").fill('My husband beats me');
  await page.getByRole('button', { name: 'Add to my list' }).click();
  await expect(page.getByRole('link', { name: /Call 0800 428 428/ })).toBeVisible();
  await page.getByRole('link', { name: 'Other numbers and countries' }).click();
  await expect(page.locator('.help-lines h2').first()).toHaveText('GBV Command Centre');
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/help'); // nothing about why, for whoever holds the phone next
  await page.goto('/you'); await page.getByRole('link', { name: 'Get help now' }).click();
  await expect(page.locator('.help-lines h2').first()).toHaveText('Suicide Crisis Helpline');
});

test('Get help works with no signal, in larger text, and for other countries', async ({ page, context }) => {
  await page.goto('/you');
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Get help now' }).click();
  await expect(page.getByRole('link', { name: '112 Any emergency, from a cellphone' })).toHaveAttribute('href', 'tel:112');
  await expect(page.getByRole('link', { name: 'Call 116' })).toBeVisible();
  for (const big of [false, true]) {
    await page.evaluate((b) => { localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: b, theme: 'auto' })); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'a11y' })); }, big);
    await expect(page.locator('html')).toHaveAttribute('data-big', String(big));
    expect(await bad(page, '.help'), `larger text ${big}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `larger text ${big}`).toBeLessThanOrEqual(1);
    expect(await page.getByLabel('Where are you?').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), `larger text ${big}`).toBeCloseTo(big ? 20 : 16, 1);
    await page.screenshot({ path: `test-results/care-help-${big ? 'big' : 'normal'}.png`, fullPage: true });
  }
  await page.getByLabel('Where are you?').selectOption('Somewhere else');
  await expect(page.getByText('Call your local emergency number, or go to the nearest hospital.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Find A Helpline' })).toBeVisible();
});

test('searching for words like these finds help first', async ({ page }) => {
  await page.goto('/search');
  await page.getByLabel('Search Verse').fill('I want to die');
  await expect(page.getByRole('link', { name: /Get help now/ })).toBeVisible();
});

test('the card names the country its number is for, and picking another on Get help changes it (SUP-009)', async ({ page }) => {
  await page.goto('/study/journals?j=guilt-grace'); await page.getByRole('textbox').first().fill('I just want to die');
  await expect(page.getByRole('link', { name: /Call 0800 567 567.*South Africa/ })).toBeVisible();
  await page.getByRole('link', { name: 'Other numbers and countries' }).click(); await page.getByLabel('Where are you?').selectOption('United Kingdom');
  await page.goBack(); const box = page.getByRole('textbox').first(); await box.fill('I want to end my life');
  await expect(page.getByRole('link', { name: /Call 116 123.*United Kingdom/ })).toHaveAttribute('href', 'tel:116123'); await expect(page.getByRole('link', { name: /0800 567 567/ })).toHaveCount(0);
});

const heavy = (page: Page) => page.getByText('That sounds really heavy.'), hurt = (page: Page) => page.getByText('What’s happening to you isn’t okay.');
test('the card outlasts the note, step or box it came from', async ({ page }) => {
  // A Bible note: the sheet closes when it's saved, even before the pause is over.
  await page.goto('/bible?ref=Psalm%2023');
  await page.locator('.v').first().click();
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByLabel('Your note on this verse').fill('I just want to die');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(heavy(page)).toBeVisible(); await expect(page.getByRole('link', { name: /Call 0800 567 567/ })).toBeInViewport({ ratio: 1 });
  expect(await bad(page, '.care')).toEqual([]);
  await page.screenshot({ path: 'test-results/care-bible.png' });
  await page.getByRole('button', { name: 'Put this away' }).click(); await expect(heavy(page)).toHaveCount(0);

  // Study: going to another step keeps it.
  await page.goto('/study?ref=Psalm%2023');
  await page.getByRole('button', { name: 'AFTER' }).click();
  await page.getByLabel('What jumped off the page?').fill('My husband beats me');
  await page.getByRole('button', { name: 'BEFORE' }).click();
  await expect(hurt(page)).toBeVisible();
});
test('each answer is looked at, and the more dangerous one wins', async ({ page }) => {
  await page.goto('/study/growth');
  const boxes = page.locator('textarea');
  await boxes.nth(0).fill('My husband beats me'); await expect(hurt(page)).toBeVisible();
  await boxes.nth(1).fill('I want to die'); await expect(heavy(page)).toBeVisible(); await expect(hurt(page)).toHaveCount(0);
  await boxes.nth(1).fill(''); await expect(heavy(page)).toBeVisible();
});
test('a journal taken a step at a time keeps the card, and a long page is read to the end', async ({ page }) => {
  await page.goto('/study/journals?j=lectio');
  await page.locator('textarea').fill('I want to die'); await expect(heavy(page)).toBeVisible();
  await page.getByRole('button', { name: "When you're ready" }).click();
  await expect(heavy(page)).toBeVisible();
  await page.locator('textarea').fill('I read a long chapter today. '.repeat(300));
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: 'Journals', level: 1 })).toBeVisible();
  await expect(heavy(page)).toBeVisible();
});
test('changing the words before keeping a page doesn’t lose the card', async ({ page }) => {
  await page.goto('/study/journals?j=guilt-grace');
  const box = page.getByRole('textbox').first();
  await box.fill('I want to die'); await expect(heavy(page)).toBeVisible();
  await box.fill('Never mind, it was a long day'); await page.waitForTimeout(1000); await expect(heavy(page)).toBeVisible();
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: 'Journals', level: 1 })).toBeVisible(); await expect(heavy(page)).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('want to die');
});
test('Get help opened in a new tab leaves nothing behind in this one', async ({ page, context }) => {
  await page.goto('/connect');
  await page.getByRole('button', { name: /My list/ }).first().click(); await page.getByRole('button', { name: '+ New' }).click();
  await page.getByLabel("What's on your heart?").fill('My husband beats me'); await expect(hurt(page)).toBeVisible();
  const other = context.waitForEvent('page'); await page.getByRole('link', { name: 'Other numbers and countries' }).click({ modifiers: ['ControlOrMeta'] }); await (await other).close();
  await page.evaluate(() => { history.pushState({}, '', '/help'); window.dispatchEvent(new PopStateEvent('popstate')); }); // the same tab, without a reload
  await expect(page.locator('.help-lines h2').first()).toHaveText('Suicide Crisis Helpline');
});
test('a card put away in one place is put away everywhere, and the other kind stays', async ({ page }) => {
  const fakes: Record<string, string> = {
    'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false; export const cloud = async () => { throw new Error('not in tests'); };
      export const watchUser = async (cb) => { cb({ uid: 'me', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
    'src/lib/connect/member.ts': "export const getMember = async () => ({ name: 'Thandi', by: 1990, bm: 1, adult: true });",
    'src/lib/connect/cloud.ts': 'export const loadWall = async () => ({ posts: [], next: null }); export const myPosts = async () => [];',
  };
  for (const [file, js] of Object.entries(fakes)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.addInitScript(() => localStorage.setItem('verse:consents', JSON.stringify({ community: true })));
  await page.goto('/connect');
  const wall = page.getByRole('button', { name: 'Wall', exact: true }), list = page.getByRole('button', { name: 'My list', exact: true }), box = page.getByLabel("What's on your heart?"), away = page.getByRole('button', { name: 'Put this away' });
  await page.getByRole('button', { name: '+ Ask for prayer' }).click();
  await page.getByLabel('What can people pray for?').fill('My husband beats me'); await expect(hurt(page)).toBeVisible();
  await list.click(); await page.getByRole('button', { name: '+ New' }).click();
  await box.fill('I want to die'); await expect(heavy(page)).toBeVisible(); await away.click(); await expect(heavy(page)).toHaveCount(0);
  await wall.click(); await expect(page.getByLabel('What can people pray for?')).toBeVisible(); await expect(hurt(page)).toBeVisible(); // a different card, so it stays
  await list.click(); await page.getByRole('button', { name: '+ New' }).click();
  await box.fill('My husband beats me'); await expect(hurt(page)).toBeVisible(); await away.click(); await expect(hurt(page)).toHaveCount(0);
  await wall.click(); await expect(page.getByLabel('What can people pray for?')).toBeVisible(); await expect(hurt(page)).toHaveCount(0);
});
test('two dangers in one box: putting the first card away brings up the other', async ({ page }) => {
  await page.goto('/study/journals?j=guilt-grace');
  await page.getByRole('textbox').first().fill('My husband beats me and I want to die in my sleep'); await expect(heavy(page)).toBeVisible();
  await page.getByRole('button', { name: 'Put this away' }).click();
  await expect(hurt(page)).toBeVisible(); await expect(heavy(page)).toHaveCount(0);
});
test('the card follows a page kept from a series, and one opened again', async ({ page }) => {
  await page.goto('/study/journals'); await page.locator('section', { has: page.getByRole('heading', { name: 'Series' }) }).getByRole('button').first().click();
  await page.locator('.group button').first().click();
  await page.locator('textarea').first().fill('I want to die'); await expect(heavy(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await expect(page.locator('textarea')).toHaveCount(0); await expect(heavy(page)).toHaveCount(1);
  await page.locator('.group button').first().click(); await page.getByRole('button', { name: 'Keep this page' }).click();
  await page.locator('section', { has: page.getByRole('heading', { name: 'Your pages' }) }).getByRole('button').first().click();
  await expect(page.locator('dl')).toContainText('I want to die'); await expect(heavy(page)).toHaveCount(1);
});
test('a Verse Drop is judged as it was sent, even if the box changes on the way', async ({ page }) => {
  const fakes: Record<string, string> = {
    'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false; export const cloud = async () => { throw new Error('not in tests'); };
      export const watchUser = async (cb) => { cb({ uid: 'me', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
    'src/lib/connect/member.ts': "export const getMember = async () => ({ name: 'Thandi', by: 1990, bm: 1, adult: true });",
    'src/lib/connect/cloud.ts': "export const loadDrops = async () => ({ drops: [] }); export const myDropIds = async () => []; export const helpedTotal = async () => 0; export const postDrop = async (u, body) => { window.__dropped = body; await new Promise((r) => setTimeout(r, 1500)); return 'd1'; };",
  };
  for (const [file, js] of Object.entries(fakes)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.addInitScript(() => localStorage.setItem('verse:consents', JSON.stringify({ community: true })));
  await page.goto('/connect/drop'); await page.getByRole('button', { name: 'Drop what you\'re facing' }).click();
  // All in one go, so the pause before the box is judged can't pass in between.
  await page.getByLabel('What are you facing?').evaluate((e: HTMLTextAreaElement) => {
    const type = (t: string) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(e, t); e.dispatchEvent(new Event('input', { bubbles: true })); };
    type('I want to die'); return new Promise<void>((done) => setTimeout(() => { e.form!.requestSubmit(); type('Exams are a lot'); done(); }, 100));
  });
  await expect(heavy(page)).toBeVisible(); expect(await page.evaluate(() => (window as unknown as { __dropped: string }).__dropped)).toBe('I want to die');
});
test('on a short screen the Bible card stays inside it', async ({ page }) => {
  await page.goto('/bible?ref=Psalm%2023'); await page.locator('.v').first().click(); await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByLabel('Your note on this verse').fill('I just want to die'); await page.getByRole('button', { name: /^Save/ }).click(); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(heavy(page)).toBeVisible();
  await page.setViewportSize({ width: 740, height: 230 });
  const card = page.locator('.care-float .care'); expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(0); await expect(card.getByRole('button', { name: 'Put this away' })).toBeInViewport();
  await page.evaluate(() => document.body.appendChild(Object.assign(document.createElement('div'), { className: 'listen-bar' })));
  await page.setViewportSize({ width: 740, height: 300 }); expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(0);
});
test('leaving a page before it has been read through still judges it, with the phone’s back button too', async ({ page }) => {
  await page.goto('/study/journals'); await page.getByRole('button', { name: /^Gratitude/ }).click();
  await page.getByRole('textbox').first().fill('Bread, and rain'); await page.waitForTimeout(900);
  await page.goBack(); await page.getByRole('button', { name: /^Guilt and grace/ }).click();
  await page.getByRole('textbox').first().fill('I want to die'); await page.goBack();
  await expect(heavy(page)).toBeVisible();
});
test('the card stays while the next page has nothing to write in yet', async ({ page }) => {
  await page.goto('/study/journals'); await page.getByRole('button', { name: /^Guilt and grace/ }).click();
  await page.getByRole('textbox').first().fill('I want to die'); await expect(heavy(page)).toBeVisible();
  await page.goBack(); await page.route((u) => /helloao|\/data\/|\/seed\/|bible/i.test(u.href) && !u.pathname.startsWith('/src'), (r) => r.abort());
  await page.getByRole('button', { name: /^Pray the passage/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Pray the passage/ })).toBeVisible();
  await expect(heavy(page)).toHaveCount(1); await expect(heavy(page)).toBeVisible();
});
test('one card follows them round every Connect tab, and so does what they were writing', async ({ page }) => {
  await page.goto('/connect'); const tab = (name: string) => page.getByRole('group', { name: 'Show' }).getByRole('button', { name, exact: true });
  await tab('My list').click(); await page.getByRole('button', { name: '+ New' }).click();
  const box = page.getByLabel("What's on your heart?"); await box.fill('I want to die'); await expect(heavy(page)).toBeVisible();
  await page.getByRole('button', { name: 'Add to my list' }).click(); await expect(heavy(page)).toBeVisible();
  await page.getByRole('button', { name: '+ New' }).click(); await box.fill('For Thandi'); await page.getByRole('radio', { name: 'Health' }).click();
  await tab('Wall').click(); await expect(heavy(page)).toBeVisible(); await expect(heavy(page)).toHaveCount(1);
  await tab('My list').click(); await expect(heavy(page)).toBeVisible(); await expect(heavy(page)).toHaveCount(1);
  await page.getByRole('button', { name: '+ New' }).click(); await expect(box).toHaveValue('For Thandi'); await expect(page.getByRole('radio', { name: 'Health' })).toBeChecked();
  await page.getByRole('button', { name: 'Put this away' }).click(); await tab('Wall').click(); await expect(heavy(page)).toHaveCount(0);
});
test('help is found however it’s spelled', async ({ page }) => {
  await page.goto('/search');
  for (const q of ['self-harm', 'self harm', 'helplines', 'helpline', 'Self\u2011Harm']) { await page.getByLabel('Search Verse').fill(q); await expect(page.locator('.note-list a').filter({ hasText: 'Get help now' })).toBeVisible(); }
});
test('a session moved on by another phone never writes one chapter’s journal over another’s (STU-010)', async ({ page }) => {
  const mine = { text: 'What Acts showed me', share: 'private' };
  await page.addInitScript((m) => { localStorage.setItem('verse:study:last', '"Luke 19"'); localStorage.setItem('verse:journal:Luke 19', JSON.stringify({ text: 'Zacchaeus', share: 'private' })); localStorage.setItem('verse:journal:Acts 2', JSON.stringify(m)); }, mine);
  await page.goto('/study/session'); await expect(page.getByRole('heading', { level: 1, name: 'Luke 19' })).toBeVisible();
  await page.evaluate(() => { localStorage.setItem('verse:study:last', '"Acts 2"'); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'study:last' })); });
  await expect(page.getByRole('heading', { level: 1, name: 'Acts 2' })).toBeVisible(); await page.waitForTimeout(300);
  expect(await page.evaluate(() => ['Acts 2', 'Luke 19'].map((r) => JSON.parse(localStorage.getItem(`verse:journal:${r}`)!).text))).toEqual([mine.text, 'Zacchaeus']);
});
