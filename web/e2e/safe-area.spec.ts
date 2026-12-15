// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './helpers';

// A phone's own edges: a status bar with a notch above, the home indicator
// below. The page fills the whole screen (viewport-fit=cover), so the app
// keeps its content off them. Chromium can pretend to be such a phone.
const INSETS = { top: 47, bottom: 34, left: 0, right: 0 };

test.beforeEach(async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || !isMobile, 'Chromium emulates a phone’s edges');
  await mockApi(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: INSETS });
});

const box = async (page: Page, selector: string) => {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`${selector} is not on screen`);
  return b;
};

test('the app keeps off the status bar and the home indicator', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer textarea')).toBeVisible();
  const height = page.viewportSize()!.height;

  // The app's frame keeps its content below the status bar: its first
  // visible row starts there.
  const shell = page.locator('#root .pad-safe-area').first();
  expect(await shell.evaluate((e) => getComputedStyle(e).paddingTop)).toBe(`${INSETS.top}px`);
  const top = await shell.evaluate((e) =>
    Math.min(
      ...[...e.children]
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => r.top),
    ),
  );
  expect(top).toBeGreaterThanOrEqual(INSETS.top);
  // The composer ends above the home indicator.
  const composer = await box(page, 'footer');
  expect(composer.y + composer.height).toBeLessThanOrEqual(height - INSETS.bottom);
  expect(composer.y + composer.height).toBeGreaterThan(height - INSETS.bottom - 40);

  // The channel drawer too.
  await page.getByRole('button', { name: 'Toggle sidebar' }).first().click();
  const drawer = page.locator('[data-mobile="true"][data-sidebar="sidebar"]');
  await expect(drawer).toBeVisible();
  const links = await drawer.getByRole('link').all();
  for (const link of links.slice(0, 3)) {
    const b = await link.boundingBox();
    if (b) expect(b.y).toBeGreaterThanOrEqual(INSETS.top);
  }
});
