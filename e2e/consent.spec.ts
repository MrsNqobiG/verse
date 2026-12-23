import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The "Turn on" buttons outside You write the yes down before anything is switched on (LEG-002). Signed in, with stand-ins for
// the cloud, in the browser only.
test.setTimeout(90_000);
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const FAKES: Record<string, string> = {
  'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false;
    export const watchUser = async (cb) => { cb({ uid: 'me', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
};
const open = async (page: Page, path: string, full: boolean) => {
  for (const [f, body] of Object.entries(FAKES)) await page.route((u) => u.pathname === `/${f}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${f}?real';\n${body}` }));
  await page.addInitScript((noRoom) => {
    localStorage.setItem('verse:onboarded', 'true'); localStorage.setItem('verse:usage-days', '[]');
    const put = Storage.prototype.setItem; if (noRoom) Storage.prototype.setItem = function (k, v) { if (k === 'verse:consent-log') throw new DOMException('full', 'QuotaExceededError'); put.call(this, k, v); };
  }, full);
  await page.goto(path);
};
const serious = async (page: Page) => {
  await page.waitForTimeout(650); await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity));
  return (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
};
const kept = (page: Page, what: string) => page.evaluate((w) => ({ on: !!JSON.parse(localStorage.getItem('verse:consents') ?? '{}')[w], log: JSON.parse(localStorage.getItem('verse:consent-log') ?? '[]').filter((c: { what: string }) => c.what === w) }), what);

for (const [path, name, what] of [['/connect/partners', 'Turn on partner chat', 'chat'], ['/connect/room', 'Turn on the Prayer Room', 'community']] as const) {
  test(`${what}: the yes is recorded, with its time and wording`, async ({ page }) => {
    await open(page, path, false); await expect(page.getByRole('button', { name }).first()).toBeVisible({ timeout: 40_000 }); expect(await serious(page)).toEqual([]);
    await page.getByRole('button', { name }).first().click();
    await expect.poll(async () => (await kept(page, what)).on).toBe(true);
    expect((await kept(page, what)).log).toEqual([{ what, yes: true, at: expect.stringMatching(/^20\d\d-/), version: expect.stringMatching(/^20\d\d-/) }]);
  });
  test(`${what}: a yes that can't be recorded turns nothing on, and says so`, async ({ page }) => {
    await open(page, path, true); await page.getByRole('button', { name }).first().click();
    await expect(page.getByText(/couldn't record that yes/)).toBeVisible();
    await page.evaluate(() => { for (let i = Number(setTimeout(() => {})); i > 0; i--) clearTimeout(i); }); // the message stays up while axe reads it
    expect(await kept(page, what)).toEqual({ on: false, log: [] });
    expect(await serious(page)).toEqual([]); await expect(page.getByText(/couldn't record that yes/)).toBeVisible();
  });
}
