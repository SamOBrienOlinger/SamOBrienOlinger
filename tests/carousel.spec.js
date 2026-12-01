const { test, expect } = require('@playwright/test');

const projects = ["stopped-both-sides","saggart-citywest","spoodlespace","journeys-to-ireland","allyindex","beaver","yellowknife"];

test('seven featured projects start collapsed', async ({ page }) => {
  await page.goto('./#work');
  await expect(page.locator('#work-panel')).toHaveAttribute('open', '');
  const featured = page.locator('#work .featured-disclosure');
  await expect(featured).toHaveCount(7);
  await expect(page.locator('#work .work-disclosure[open]')).toHaveCount(0);
  await expect(page.locator('#software-panel, .catalogue-disclosure')).toHaveCount(0);
  await expect(page.locator('.featured-projects > article #featured-journeys-to-ireland-panel > summary')).toBeVisible();
  await expect(page.locator('#work .project-spotlight')).toHaveCount(0);
  for (const id of projects) {
    const panel = page.locator('#featured-' + id + '-panel');
    const summary = panel.locator(':scope > summary');
    const thumbnail = summary.locator('img.work-thumbnail');
    await expect(summary).toBeVisible();
    await expect(panel.locator(':scope > .work-disclosure-body')).toBeHidden();
    await expect(thumbnail).toBeVisible();
    await expect(thumbnail).toHaveAttribute('src', `assets/images/project-thumbnails/${id}.webp`);
    await expect(thumbnail).toHaveAttribute('alt', '');
    await thumbnail.scrollIntoViewIfNeeded();
    await expect.poll(() => thumbnail.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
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

test('each featured project opens on request and keeps its image and links', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  await expect(page.locator('.featured-disclosure')).toHaveCount(projects.length);
  for (const id of projects) {
    const panel = page.locator('#featured-' + id + '-panel');
    const trigger = panel.locator(':scope > summary');
    const body = panel.locator(':scope > .work-disclosure-body');
    await expect(body).toBeHidden();
    await trigger.click();
    await expect(body).toBeVisible();
    const image = body.locator('.featured-project-image img');
    await expect(image).toHaveCount(1);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    await expect(panel.locator('.project-links a.text-link')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await trigger.click();
    await expect(body).toBeHidden();
  }
});

test('keyboard navigation skips closed project content and opens it on demand', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  const first = page.locator('#featured-saggart-citywest-panel > summary');
  const second = page.locator('#featured-spoodlespace-panel > summary');
  await first.focus();
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  await first.press('Enter');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#featured-saggart-citywest-panel .featured-project-image')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(first).toBeFocused();
  await first.press('Space');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
});
