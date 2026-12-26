import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// A reported pinned moment shows a moderator the video it offered, only once they choose to look (MED-060, SAFE-006), even
// after the sender deletes it. The cloud is swapped for stand-ins; what a report may hold is in rules-tests/party.rules.test.ts.
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const FAKES: Record<string, string> = {
  'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false;
    export const watchUser = async (cb) => { cb({ uid: 'mod', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
  'src/lib/moderation.ts': `export const roleOf = async () => 'moderator'; export const openCase = async () => {}; export const sanctionOf = async () => null;
    export const watchReports = async (u, cb) => { cb([{ id: 'r1', by: 'ana', gid: 'g1', mid: 'gone', about: 'ben', text: 'Pinned 1:05', ref: 'aaaaaaaaaaa@65', kind: 'pin', reason: 'Something sexual', at: Date.now(), status: 'open', priority: 'urgent' },
      { id: 'r2', by: 'ana', gid: 'g1', mid: 'm4', about: 'ben', text: 'Look', ref: 'ccccccccccc@20', reason: 'Hate speech', at: Date.now(), status: 'open', priority: 'normal' }, { id: 'r3', by: 'ana', gid: 'g1', mid: 'm4', about: 'ben', text: 'Look', reason: 'Hate speech', at: Date.now(), status: 'open', priority: 'normal' }]); return () => {}; };
    export const groupFor = async () => ({ name: 'Tuesday Table', kind: 'circle', church: '', names: { ana: 'Ana', ben: 'Ben' }, memberIds: ['ana', 'ben'] });
    export const context = async () => [{ id: 'm2', from: 'ana', text: 'Morning', ref: 'Romans 8', at: Date.now() }, { id: 'm3', from: 'ben', text: 'Look at this', ref: 'bbbbbbbbbbb@10', at: Date.now() }, { id: 'm4', from: 'ben', text: 'Swapped', ref: 'ddddddddddd@30', kind: 'pin', at: Date.now() }];`,
};
const setUp = async (page: import('@playwright/test').Page, path: string) => {
  await page.addInitScript(() => { for (const [k, v] of Object.entries({ onboarded: true, consents: { chat: true, community: true }, 'usage-days': [] })) localStorage.setItem(`verse:${k}`, JSON.stringify(v)); });
  for (const [file, js] of Object.entries(FAKES)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.goto(path);
};
const clean = async (page: import('@playwright/test').Page) => expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`)).toEqual([]);
test('a moderator can see what a reported pin pointed to', async ({ page }) => {
  await setUp(page, '/admin?r=r1');
  const link = page.getByRole('link', { name: 'Open the video it points to, at 1:05' });
  await expect(page.getByText('Morning')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Points to: Romans 8')).toBeVisible();
  await expect(page.getByText('Points to: bbbbbbbbbbb@10')).toBeVisible(); await expect(page.locator('a[href*="bbbbbbbbbbb"]')).toHaveCount(0); // not a pin, so not offered as a video
  await expect(link).toHaveCount(0); // sexual content stays covered until they choose, and a verse on another message is no video
  await clean(page);
  await page.getByRole('button', { name: 'Show the message' }).click();
  await expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=aaaaaaaaaaa&t=65s');
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44); await clean(page);
});
test('the reported message is shown as it was filed, whatever stands in its place now (SAFE-006)', async ({ page }) => {
  await setUp(page, '/admin?r=r2'); const box = page.locator('.evidence');
  await expect(page.getByText('Swapped')).toBeVisible({ timeout: 20_000 });
  const show = page.getByRole('button', { name: 'Show the message' }); if (await show.count()) await show.click();
  await expect(box).toContainText('Points to: ccccccccccc@20'); await expect(box.getByRole('link')).toHaveCount(0);
  await page.goto('/admin?r=r3'); await expect(page.getByText('Swapped')).toBeVisible({ timeout: 20_000 }); if (await show.count()) await show.click();
  await expect(box).toContainText('Look'); await expect(box).not.toContainText('Points to'); await expect(box.getByRole('link')).toHaveCount(0);
});
