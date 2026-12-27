import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The staff queues on a 375px phone (ADM-001, SAFE-002), with stand-ins for the server. What the server really gives is
// tested in rules-tests/reportQueue.rules.test.ts.
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const FAKES: Record<string, string> = {
  'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false;
    export const watchUser = async (cb) => { cb({ uid: 'max', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
  'src/lib/moderation.ts': `const r = (i, x) => ({ id: 'r' + i, by: 'ana', gid: 'g1', mid: 'm1', about: 'ben', text: 'nasty', reason: 'Something else', at: Date.now() - i * 6e4, status: 'open', priority: 'normal', ...x });
    export const roleOf = async () => 'moderator'; export const countAbout = async () => 412; export const sanctionOf = async () => null; export const context = async () => [];
    export const groupFor = async () => ({ name: 'Tuesday Table', kind: 'circle', church: '', names: { ben: 'Ben' }, memberIds: ['ana', 'ben'] });
    export const watchReports = async (u, cb) => { if (window.__many < 0) return () => {}; cb([r(1, { reason: 'Something sexual', priority: 'urgent' }), ...Array.from({ length: window.__many ?? 2 }, (_, i) => r(i + 2))]); return () => {}; };`,
  'src/lib/connect/staff.ts': `export const postReports = async () => { if (window.__cut) throw new Error('offline'); return []; }; export const applications = postReports;
    const c = { id: 'c1', name: 'Grace Church', denom: 'Baptist', address: '1 Main Rd', cc: 'ZA', city: 'Durban', times: 'Sundays 9:00', stream: '' };
    export const churchesToCheck = async () => { await postReports(); return [{ ...c, times: window.__edited ? 'Sundays 11:00' : c.times }]; };
    export const verifyChurch = async () => { window.__edited = true; throw new Error('changed'); };`,
  'src/lib/connect/network.ts': `export const listOrgs = async () => []; export const needsMin = async () => 3;`,
};
const open = async (page: Page, many = 2) => {
  await page.addInitScript((n) => { (window as unknown as Record<string, unknown>).__many = n; localStorage.setItem('verse:onboarded', 'true'); }, many);
  for (const [file, js] of Object.entries(FAKES)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.goto('/admin');
  await expect(page.getByText(many < 0 ? 'Urgent …' : 'Urgent 1')).toBeVisible({ timeout: 20_000 });
};
const clean = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  const bad = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect.soft(bad, 'accessibility').toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'sideways scroll (px)').toBeLessThanOrEqual(1);
};

test('the queue says when there may be more reports than it shows', async ({ page }) => {
  await open(page, 300);
  await expect(page.getByText('Normal 300+')).toBeVisible();
  await expect(page.getByText(/There may be more than shown here/)).toBeVisible();
  await clean(page);
});
test('a report shows how many others there are about that person, also ones that are not loaded', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Normal 2', { exact: true })).toBeVisible(); expect(await page.getByText(/There may be more/).count()).toBe(0);
  await page.getByRole('button', { name: /Something sexual/ }).click();
  await expect(page.getByText(/411 other reports about this person/)).toBeVisible();
});
test('when the chat reports cannot be reached, it says so and never says nothing is waiting', async ({ page }) => {
  await open(page, -1);
  await expect(page.getByText(/can't reach the reports yet, so there may be some waiting/)).toBeVisible({ timeout: 15_000 });
  expect(await page.getByText('Nothing waiting here.').count()).toBe(0);
  await clean(page);
});
test('when the Connect reports cannot be loaded, it never says nothing is waiting', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { (window as unknown as Record<string, unknown>).__cut = true; });
  await page.locator('.scr-in').getByText('Connect', { exact: true }).click();
  await expect(page.getByText(/couldn't load the reports, so there may be some waiting/)).toBeVisible();
  expect(await page.getByText('Nothing waiting here.').count()).toBe(0);
  await clean(page);
  await page.evaluate(() => { (window as unknown as Record<string, unknown>).__cut = false; });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Nothing waiting here.')).toBeVisible();
});
test('partners and churches that cannot be loaded are never called empty', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { (window as unknown as Record<string, unknown>).__cut = true; });
  await page.locator('.scr-in').getByText('Connect', { exact: true }).click();
  for (const [tab, what] of [['Partners', 'applications'], ['Churches', 'listings']]) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByText(`We couldn't load the ${what}, so there may be some waiting`, { exact: false })).toBeVisible();
    expect(await page.getByText(/Nothing waiting here|No applications waiting/).count()).toBe(0);
  }
  await clean(page);
});
test('a church that changed its listing is shown again instead of being listed', async ({ page }) => {
  await open(page); page.on('dialog', (d) => void d.accept('Called them'));
  await page.locator('.scr-in').getByText('Connect', { exact: true }).click(); await page.getByRole('tab', { name: 'Churches' }).click();
  await expect(page.getByText('Sundays 9:00')).toBeVisible();
  await page.getByRole('button', { name: 'List it' }).click();
  await expect(page.getByText(/This changed since you opened it, so nothing was saved/)).toBeVisible();
  await expect(page.getByText('Sundays 11:00')).toBeVisible();
  await clean(page);
});
