import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Every screen: loads without errors, has no serious accessibility problems (contrast included, MASTERY discipline 27), and doesn't scroll sideways on a phone.
const SCREENS = ['/welcome', '/today', '/bible', '/study', '/content', '/connect', '/connect/drop', '/connect/room', '/connect/more', '/connect/churches', '/connect/network', '/connect/needs', '/connect/play', '/connect/partners', '/admin', '/sources', '/study/plans', '/study/planner', '/study/focus', '/you', '/search', '/notifications', '/help', '/today/week'];

for (const path of SCREENS) {
  test(`${path} is clean on a phone`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // The script also runs in blank and embedded frames, where storage is blocked.
    await page.addInitScript(() => { try { localStorage.setItem('verse:onboarded', 'true'); } catch { /* not the app frame */ } });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).join(' | ')})`);
    expect(serious, 'accessibility').toEqual([]);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sideways, 'sideways scroll (px)').toBeLessThanOrEqual(1);
    expect(errors, 'page errors').toEqual([]);
  });
}
