import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Voice control, start to finish with nothing but words after the first tap (ACC-003). The recogniser is a stand-in: say()
// is what the phone heard. docs/MASTERY.md: phone work is checked at 375px, the narrowest common phone.
test.use({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });

test.setTimeout(90_000); // each test walks through several screens

type W = Window & { said?: (...g: string[]) => void; SpeechRecognition: unknown; webkitSpeechRecognition: unknown };
const start = async (page: Page, store: Record<string, unknown> = {}) => {
  await page.addInitScript((kv) => {
    const w = window as unknown as W;
    class Fake { onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror = null;
      start() { w.said = (...g) => this.onresult?.({ resultIndex: 0, results: [Object.assign(g.map((transcript) => ({ transcript })), { isFinal: true })] }); } stop() { this.onend?.(); } abort() { w.said = undefined; } }
    w.SpeechRecognition = Fake; w.webkitSpeechRecognition = Fake;
    for (const [k, v] of Object.entries({ onboarded: true, ...kv })) if (localStorage.getItem(`verse:${k}`) === null) localStorage.setItem(`verse:${k}`, JSON.stringify(v));
  }, store);
  await page.goto('/you'); await page.getByRole('switch', { name: /Voice control/ }).click();
  await expect(page.getByRole('button', { name: 'Listening. Tap to stop' })).toBeVisible();
};
const say = (page: Page, ...g: string[]) => page.evaluate((w) => (window as unknown as W).said!(...w), g);
const said = (page: Page) => page.locator('.voice-said');
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations
  .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);

test('the list of things to say opens by voice or by button, and closes by voice', async ({ page }) => {
  await start(page); await say(page, 'what can I say'); const sheet = page.getByRole('dialog', { name: 'What you can say' });
  await expect(sheet).toBeVisible(); await expect(sheet).toContainText('answer B'); await page.waitForTimeout(600);
  expect(await serious(page)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await say(page, 'close'); await expect(sheet).toHaveCount(0);
  await page.getByRole('button', { name: 'What you can say' }).click(); await expect(sheet).toBeVisible();
});

test('switches, places, and going back, all by voice', async ({ page }) => {
  await start(page); await say(page, 'turn on larger text'); await expect(page.getByRole('switch', { name: /Larger text/ })).toHaveAttribute('aria-checked', 'true');
  await say(page, 'open journal'); await expect(page).toHaveURL(/study\/journals/); await say(page, 'go back'); await expect(page).toHaveURL(/\/you$/);
  await say(page, 'I was talking about the larger text on my phone'); await expect(page.getByRole('switch', { name: /Larger text/ })).toHaveAttribute('aria-checked', 'true');
  await say(page, 'voice off'); await expect(page.locator('.mic-on')).toHaveCount(0); await expect(page.locator('html')).not.toHaveAttribute('data-voice');
});

test('numbers show on what can be pressed, and the number presses it', async ({ page }) => {
  await start(page); await say(page, 'go to today'); await expect(page).toHaveURL(/today/); await page.waitForTimeout(500);
  await say(page, 'show numbers'); await expect(page.locator('.voice-tag').first()).toBeVisible(); await expect(said(page)).toHaveText('Say a number to press it');
  expect(await serious(page)).toEqual([]);
  // Nothing hidden behind the tab bar gets a number: only the five tabs have one down there.
  const dock = (await page.locator('.dock').boundingBox())!; expect(await page.locator('.voice-tag').evaluateAll((l, y) => l.filter((t) => t.getBoundingClientRect().bottom > y).length, dock.y + 8)).toBe(5);
  // The Study tab, by whatever number it was given.
  const tab = (await page.locator('.dock .tab', { hasText: 'Study' }).boundingBox())!, tags = await page.locator('.voice-tag').evaluateAll((l) => l.map((t) => { const r = t.getBoundingClientRect(); return { n: t.textContent!, x: r.x, y: r.y }; }));
  const near = tags.sort((a, b) => Math.hypot(a.x - tab.x, a.y - tab.y) - Math.hypot(b.x - tab.x, b.y - tab.y))[0];
  await say(page, `number ${near.n}`); await expect(page).toHaveURL(/study/); await expect(page.locator('.voice-tag')).toHaveCount(0);
});

test('the Bible a verse at a time, and quiet while it reads out loud', async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { Audio: unknown }).Audio = class { paused = true; playbackRate = 1; duration = 0; currentTime = 0; play() { this.paused = false; return new Promise(() => undefined); } pause() { this.paused = true; } }; });
  await start(page, { version: 'kjv' }); await say(page, 'romance ate twenty ache', 'Romans 8 28'); await expect(page.locator('#v28')).toBeInViewport({ timeout: 30_000 }); await expect(page.locator('#v12')).not.toBeInViewport();
  const at = () => page.evaluate(() => JSON.parse(localStorage.getItem('verse:reader-place') ?? '{}'));
  await say(page, 'verse twelve'); await expect.poll(async () => (await at()).verse).toBe(12);
  await say(page, 'next verse'); await expect.poll(async () => (await at()).verse).toBe(13); await expect(page.locator('#v13')).toBeInViewport();
  await say(page, 'listen'); await expect(page.locator('.round[data-label=Listen]')).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(500);
  await say(page, 'next chapter'); await say(page, 'go to study'); await expect(page).toHaveURL(/bible/); expect((await at()).key).toBe('Romans 8');
  await say(page, 'stop'); await expect(page.locator('.round[data-label=Listen]')).toHaveAttribute('aria-pressed', 'false');
  await say(page, 'next chapter'); await expect(page.getByRole('button', { name: /^Book and chapter: Romans 9/ })).toBeVisible();
});

test('a game can be played by saying the letter, and the letters show', async ({ page }) => {
  await start(page); await say(page, 'open games'); await expect(page).toHaveURL(/play/);
  await page.evaluate(() => { history.pushState({}, '', '/connect/play?game=quiz-night'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.locator('.game-name')).toBeVisible(); await say(page, 'play on my own'); await say(page, 'start the round');
  const b = page.locator('.bq-opt').nth(1); await expect(b).toBeVisible();
  expect(await b.evaluate((e) => getComputedStyle(e, '::before').content)).toContain('counter');
  await say(page, 'answer be'); await expect(page.locator('.verse-reveal').first()).toBeVisible();
});

test('writing by voice lands in the box, and can be taken back', async ({ page }) => {
  await start(page); await say(page, 'search'); await expect(page).toHaveURL(/search/);
  await say(page, 'type Prayer room'); const box = page.getByRole('searchbox').or(page.getByRole('textbox')).first(); await expect(box).toHaveValue('Prayer room');
  await say(page, 'scratch that'); await expect(box).toHaveValue('');
});
