const { test, expect } = require('@playwright/test');

test('desktop navigation, focus links and project accordions work without script errors', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('Desktop'), 'Desktop navigation is checked in each desktop browser project.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./');
  await expect(page.locator('.menu-toggle')).toBeHidden();
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  await expect(nav).toBeVisible();
  await page.goto('./#about');
  await expect(page).toHaveURL(/#about$/);
  await page.locator('#work-panel > summary').click();
  const softwareSummary = page.locator('#featured-saggart-citywest-panel > summary');
  await softwareSummary.press('Enter');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  await expect(page).toHaveURL(/#about$/);
  await softwareSummary.press('Space');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeHidden();
  // Open the section hierarchy before checking the supplementary publications.
  await page.locator('#approach-panel > summary').click();
  await page.locator('#research-section-panel > summary').click();
  const researchSummary = page.locator('.approach #research-panel > summary');
  await researchSummary.press('Enter');
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator('#research-panel > .accordion-content')).toBeVisible();
  await expect(researchSummary).toBeFocused();
  // Check full keyboard tab order in desktop mode, alongside mobile activation coverage.
  const publications = page.locator('#research-publications');
  await expect(publications.locator('a').first()).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(publications.locator('a').first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(researchSummary).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(publications).toBeHidden();
  await page.locator('#research-section-panel > summary').press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('#people-section-panel > summary')).toBeFocused();
  await expect(page.locator('#people-title')).toHaveText('Experience');
  await expect(page.locator('.background-section')).toBeVisible();
  await page.locator('#people-section-panel > summary').press('Enter');
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section')).toBeVisible();
  for (const link of await page.locator('#people .contribution-grid a').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
  }
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toBeVisible();
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.locator('#people-panel a[href*="linkedin.com"]')).toBeFocused();
  // The graphic now precedes Research and Experience inside Background.
  await expect(page.locator('.background-section .credential-list')).toHaveCount(0);
  for (const name of [
    'PhD in Sociology',
    'Diploma in Full Stack Software Development',
    'Over a decade working in the Community & Voluntary sector',
    'Co-founder of Local Community Group'
  ]) {
    await expect(page.locator('[data-credentials-venn]').getByRole('link', { name, exact: true })).toBeVisible();
  }
  await page.keyboard.press('Tab');
  await expect(page.locator('#approach-panel > .hierarchy-content > [data-section-close]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.back-to-top')).toBeFocused();
  // The inactive choices precede Background in both DOM and keyboard order.
  await page.locator('#approach-panel > summary').focus();
  await page.keyboard.press('Shift+Tab');
  const workingSummary = page.locator('#working-together-panel > summary');
  await expect(workingSummary).toBeFocused();
  await workingSummary.press('Enter');
  await expect(page.locator('#approach-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  await workingSummary.press('Space');
  await expect(page.locator('#working-together .collaboration-options')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('.back-to-top')).toBeFocused();
  await nav.getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page.locator('#featured-saggart-citywest-panel')).not.toHaveAttribute('open', '');
  const first = page.locator('#featured-saggart-citywest-panel > summary');
  const last = page.locator('#featured-allyindex-panel > summary');
  await first.press('Enter');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  await last.press('Space');
  await expect(page.locator('#featured-allyindex-panel > .work-disclosure-body')).toBeVisible();
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  const mainImage = page.locator('#featured-saggart-citywest-panel .featured-project-image img');
  await expect(mainImage).toHaveCount(1);
  await expect.poll(() => mainImage.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator('.featured-projects')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
