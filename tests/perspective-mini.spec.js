const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

test('optional perspective sample switches roles, retains each response and resets', async ({ page }) => {
  await page.goto('./');
  await page.locator('#work-panel > summary').click();
  await page.locator('#featured-stopped-both-sides-panel > summary').click();
  const demo = page.locator('#perspective-peek');
  await expect(demo).not.toHaveAttribute('open', '');
  await demo.locator('summary').click();
  const publicRole = demo.locator('[data-peek-role="public"]');
  const gardaRole = demo.locator('[data-peek-role="garda"]');
  await expect(publicRole).toBeVisible();
  await expect(publicRole).toHaveAttribute('aria-pressed', 'true');
  await demo.locator('[data-peek-choice="0"]').click();
  await expect(demo.locator('[data-peek-feedback]')).toContainText('purpose and status');
  await gardaRole.click();
  await expect(gardaRole).toHaveAttribute('aria-pressed', 'true');
  await expect(demo.locator('[data-peek-feedback]')).toBeHidden();
  await demo.locator('[data-peek-choice="1"]').click();
  await expect(demo.locator('[data-peek-feedback]')).toContainText('Ambiguity');
  await publicRole.click();
  await expect(demo.locator('[data-peek-choice="0"]')).toHaveAttribute('aria-pressed', 'true');
  await demo.locator('[data-peek-reset]').click();
  await expect(publicRole).toBeFocused();
  await expect(demo.locator('[data-peek-feedback]')).toBeHidden();
  await expect(demo.locator('[data-peek-choice][aria-pressed="true"]')).toHaveCount(0);
});

test('preview reflows without horizontal document overflow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./');
    await page.locator('#work-panel > summary').click();
    await page.locator('#featured-stopped-both-sides-panel > summary').click();
    await page.locator('#perspective-peek summary').click();
    await expect(page.locator('[data-peek-choices]')).toBeVisible();
    const bounds = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
      preview: document.querySelector('#perspective-peek').getBoundingClientRect().width
    }));
    expect(bounds.page, width + 'px page').toBeLessThanOrEqual(bounds.viewport + 1);
    expect(bounds.preview, width + 'px preview').toBeLessThanOrEqual(bounds.viewport);
  }
});

test('core preview content and project links remain without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  try {
    const page = await context.newPage();
    await page.goto('./');
    await page.locator('#work-panel > summary').click();
    await page.locator('#featured-stopped-both-sides-panel > summary').click();
    const demo = page.locator('#perspective-peek');
    await demo.locator('summary').click();
    await expect(demo.locator('[data-peek-roles]')).toBeHidden();
    await expect(demo.locator('[data-peek-question]')).toContainText('What would you say first?');
    await expect(demo.getByRole('link', { name: 'Encounter source' })).toBeVisible();
    await expect(page.locator('article.featured-project')).toHaveCount(7);
  } finally {
    await context.close();
  }
});
