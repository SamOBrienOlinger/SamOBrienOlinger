const { test, expect } = require('@playwright/test');

const projects = ['sct', 'spoodle', 'beaver', 'new-life', 'both-sides', 'yellowknife', 'allyindex'];

test('four featured projects and the catalogue start collapsed', async ({ page }) => {
  await page.goto('./#work');
  await expect(page.locator('#work-panel')).toHaveAttribute('open', '');
  const featured = page.locator('#work .featured-disclosure');
  await expect(featured).toHaveCount(4);
  await expect(page.locator('#work .work-disclosure[open]')).toHaveCount(0);
  await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('.featured-projects > article #featured-journeys-to-ireland-panel > summary')).toBeVisible();
  await expect(page.locator('#work .project-spotlight')).toHaveCount(0);
  for (const panel of await featured.all()) {
    await expect(panel.locator(':scope > summary')).toBeVisible();
    await expect(panel.locator(':scope > .work-disclosure-body')).toBeHidden();
  }
  await expect(page.locator('#work [data-carousel], #work .carousel-toolbar, #work [data-carousel-clone]')).toHaveCount(0);
  await featured.first().locator(':scope > summary').click();
  await featured.nth(1).locator(':scope > summary').click();
  await expect(featured.first().locator(':scope > .work-disclosure-body')).toBeVisible();
  await expect(featured.nth(1).locator(':scope > .work-disclosure-body')).toBeVisible();
  await featured.first().locator(':scope > summary').click();
  await expect(featured.first().locator(':scope > .work-disclosure-body')).toBeHidden();
  await expect(featured.nth(1).locator(':scope > .work-disclosure-body')).toBeVisible();
});

test('each catalogue project opens on request and keeps its image and links', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  await page.locator('#software-panel > summary').click();
  await expect(page.locator('.catalogue-disclosure')).toHaveCount(projects.length);
  for (const id of projects) {
    const panel = page.locator('#catalogue-' + id);
    const trigger = panel.locator(':scope > summary');
    const body = panel.locator(':scope > .work-disclosure-body');
    await expect(body).toBeHidden();
    await trigger.click();
    await expect(body).toBeVisible();
    await expect(panel.locator('img')).toHaveCount(1);
    const image = panel.locator('img');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    await expect(panel.locator('.project-links a.text-link')).toBeVisible();
    await expect(panel.locator('.project-links a.source-link')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await trigger.click();
    await expect(body).toBeHidden();
  }
});

test('keyboard navigation skips closed project content and opens it on demand', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  const parent = page.locator('#software-panel > summary');
  await parent.press('Enter');
  const first = page.locator('#catalogue-sct > summary');
  const second = page.locator('#catalogue-spoodle > summary');
  await first.focus();
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  await first.press('Enter');
  await expect(page.locator('#catalogue-sct > .work-disclosure-body')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#catalogue-sct .project-media')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(first).toBeFocused();
  await first.press('Space');
  await expect(page.locator('#catalogue-sct > .work-disclosure-body')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
});
