import { test, expect } from '@playwright/test';

// A reported pinned moment shows a moderator the video it offered, only once they choose to look (MED-060, SAFE-006), even
// after the sender deletes it. The cloud is swapped for stand-ins; what a report may hold is in rules-tests/party.rules.test.ts.
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const FAKES: Record<string, string> = {
  'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false;
    export const watchUser = async (cb) => { cb({ uid: 'mod', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
  'src/lib/moderation.ts': `export const roleOf = async () => 'moderator'; export const openCase = async () => {}; export const sanctionOf = async () => null;
    export const watchReports = async (u, cb) => { cb([{ id: 'r1', by: 'ana', gid: 'g1', mid: 'gone', about: 'ben', text: 'Pinned 1:05', ref: 'aaaaaaaaaaa@65', kind: 'pin', reason: 'Something sexual', at: Date.now(), status: 'open', priority: 'urgent' }]); return () => {}; };
    export const groupFor = async () => ({ name: 'Tuesday Table', kind: 'circle', church: '', names: { ana: 'Ana', ben: 'Ben' }, memberIds: ['ana', 'ben'] });
    export const context = async () => [{ id: 'm2', from: 'ana', text: 'Morning', ref: 'Romans 8', at: Date.now() }, { id: 'm3', from: 'ben', text: 'Look at this', ref: 'bbbbbbbbbbb@10', at: Date.now() }];`,
};
test('a moderator can see what a reported pin pointed to', async ({ page }) => {
  await page.addInitScript(() => { for (const [k, v] of Object.entries({ onboarded: true, consents: { chat: true, community: true }, 'usage-days': [] })) localStorage.setItem(`verse:${k}`, JSON.stringify(v)); });
  for (const [file, js] of Object.entries(FAKES)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.goto('/admin?r=r1');
  const link = page.getByRole('link', { name: 'Open the video it points to, at 1:05' });
  await expect(page.getByText('Morning')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Points to: Romans 8')).toBeVisible();
  await expect(page.getByText('Points to: bbbbbbbbbbb@10')).toBeVisible(); await expect(page.locator('a[href*="bbbbbbbbbbb"]')).toHaveCount(0); // not a pin, so not offered as a video
  await expect(link).toHaveCount(0); // sexual content stays covered until they choose, and a verse on another message is no video
  await page.getByRole('button', { name: 'Show the message' }).click();
  await expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=aaaaaaaaaaa&t=65s');
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
