import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Usage counts (ARC-012, LEG-002): nothing leaves the phone before a yes, and only the listed events after it.
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const start = async (page: Page, store: Record<string, unknown>) => {
  const sent: string[] = [];
  await page.route('https://usage.example.workers.dev/**', (r) => { sent.push(r.request().postData() ?? ''); return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); });
  await page.addInitScript((s) => { if (!localStorage.getItem('verse:onboarded')) for (const [k, v] of Object.entries({ onboarded: true, ...s })) localStorage.setItem('verse:' + k, JSON.stringify(v)); }, store);
  await page.goto('/today');
  return { sent, leave: () => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }) };
};
const ask = (page: Page) => page.getByRole('dialog', { name: 'Help us fix things faster?' });

test('asks once on the second day, and a no sends nothing', async ({ page }) => {
  const { sent, leave } = await start(page, { 'usage-days': ['2026-01-01'] });
  await expect(ask(page)).toBeVisible({ timeout: 20_000 });
  const bad = (await new AxeBuilder({ page }).include('.sheet').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => v.id);
  expect(bad).toEqual([]);
  for (const b of await ask(page).locator('.res-acts button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  await page.getByRole('button', { name: 'No thanks' }).click();
  await expect(ask(page)).toBeHidden();
  await leave(); expect(sent).toEqual([]);
  await page.reload(); await page.waitForTimeout(5000);
  await expect(ask(page)).toBeHidden();
});
test('a yes sends counts with no id, no address and nothing typed', async ({ page }) => {
  const { sent, leave } = await start(page, { 'usage-days': ['2026-01-01'] });
  await expect(ask(page).getByRole('checkbox')).not.toBeChecked({ timeout: 20_000 });
  await ask(page).getByRole('checkbox').check();
  await ask(page).getByRole('button', { name: 'Yes, share' }).click();
  await page.getByRole('link', { name: 'Bible' }).first().click();
  await expect(page).toHaveURL(/bible/);
  await expect(page.locator('main').first()).toBeVisible();
  await page.waitForTimeout(500); // let the screen settle, so its view is in the batch
  await leave();
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  const body = JSON.parse(sent[0]);
  expect(Object.keys(body).sort()).toEqual(['d', 'e', 'i']);
  expect(body.e).toContainEqual(['visit', 'new']); expect(body.e).toContainEqual(['view', 'today']); expect(body.e).toContainEqual(['view', 'bible']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('verse:consent-log')!).map((x: { what: string; yes: boolean }) => [x.what, x.yes]))).toEqual([['usage', true], ['crashReports', true]]);
});
test('opening Get help is never counted, whatever happens there (SUP-009)', async ({ page }) => {
  const sent: string[] = [];
  await page.route('https://usage.example.workers.dev/**', (r) => { sent.push(r.request().postData() ?? ''); return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); });
  const said = ['usage', 'crashReports'].map((what) => ({ what, yes: true, at: '2026-12-23T08:00:00.000Z', version: '2026-12-23' }));
  await page.addInitScript((log) => { for (const [k, v] of Object.entries({ onboarded: true, 'usage-asked': true, consents: { usage: true, crashReports: true }, 'consent-log': log })) if (!localStorage.getItem('verse:' + k)) localStorage.setItem('verse:' + k, JSON.stringify(v)); }, said);
  const leave = () => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  for (const path of ['/help', '/HELP', '/%68elp']) {
    await page.goto(path); await expect(page.getByRole('heading', { name: 'Get help now' })).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => { window.dispatchEvent(new CustomEvent('verse-note', { detail: 'Check your connection' })); window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('x') })); });
    await page.waitForTimeout(500); await leave(); expect(sent, path).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('verse:usage-visit') ?? '""'), path).toBe('""'); expect(await page.evaluate(() => localStorage.getItem('verse:usage-days') ?? '[]'), path).toBe('[]');
  }
  // Somewhere else afterwards is a visit as usual, without how long opening Get help took.
  await page.goto('/help'); await expect(page.getByRole('heading', { name: 'Get help now' })).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => { history.pushState({}, '', '/you'); window.dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.getByRole('heading', { name: 'You', level: 1 })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(500); await leave(); await expect.poll(() => sent.length).toBeGreaterThan(0);
  const e = sent.flatMap((b) => JSON.parse(b).e as string[][]); expect(e).toContainEqual(['visit', 'new']); expect(e).toContainEqual(['view', 'you']); expect(e.some(([k, w]) => k === 'load' || w === 'other')).toBe(false);
});
test('the team view reads well on a phone, and a country narrows it down', async ({ page }) => {
  const stats = {
    days: Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-${16 + i}`, visits: 40 + i * 9 })), countries: [{ cc: 'ZA', visits: 320, fresh: 80 }, { cc: 'KE', visits: 90, fresh: 60 }, { cc: 'ZZ', visits: 12, fresh: 3 }],
    cities: [{ cc: 'ZA', city: 'Johannesburg', visits: 200 }, { cc: 'ZA', city: '', visits: 9 }, { cc: 'KE', city: 'Nairobi', visits: 70 }],
    use: [{ cc: '*', kind: 'view', what: 'bible', n: 341 }, { cc: 'ZA', kind: 'view', what: 'bible', n: 300 }, { cc: 'KE', kind: 'view', what: 'connect', n: 60 }, { cc: 'ZA', kind: 'game', what: 'versle', n: 44 }, { cc: 'ZA', kind: 'fail', what: 'connect/drop', n: 3 }],
    crashes: [{ what: 'TypeError@index-Bk2x9.js:12:5521', device: 'phone', n: 4 }], speed: [{ cc: 'ZA', ms: 2140 }],
  };
  await page.route('https://usage.example.workers.dev/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization' }, contentType: 'application/json', body: JSON.stringify(stats) }));
  await page.goto('/e2e/pages/usage.html');
  await expect(page.getByText('Nairobi')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('341')).toBeVisible();
  await page.getByRole('button', { name: /South Africa/ }).click();
  await expect(page.getByText('341')).toBeHidden();
  await expect(page.getByText('Nairobi')).toBeHidden(); await expect(page.getByText('Johannesburg')).toBeVisible();
  await expect(page.getByText(/opens in 2.1 s/)).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'test-results/usage.png', fullPage: true });
});
test('discreet mode outlasts a cleared setting, until someone says yes again here (DISC-001)', async ({ page }) => {
  const yes = { what: 'usage', yes: true, at: '2026-12-23T08:00:00.000Z', version: '2026-12-23' };
  const { sent, leave } = await start(page, { consents: { usage: true, crashReports: true }, 'consent-log': [yes, { ...yes, what: 'crashReports' }], 'usage-asked': true, 'connect-place': { cc: '', region: '', city: '', church: '', discreet: true } });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('verse:usage-quiet')), { timeout: 20_000 }).toBe('true');
  await page.evaluate(() => localStorage.removeItem('verse:connect-place')); // what signing out does
  await page.goto('/you');
  const share = page.getByRole('switch', { name: 'Share how I use the app' });
  await expect(share).toHaveAttribute('aria-checked', 'false', { timeout: 20_000 });
  await leave(); expect(sent).toEqual([]);
  await share.click(); await expect(share).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Send crash reports' })).toHaveAttribute('aria-checked', 'false'); // one yes never revives the other
  await leave(); await expect.poll(() => sent.join()).toContain('visit');
});
