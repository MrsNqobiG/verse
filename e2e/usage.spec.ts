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
  await ask(page).getByRole('button', { name: 'Yes, share' }).click({ timeout: 20_000 });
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
