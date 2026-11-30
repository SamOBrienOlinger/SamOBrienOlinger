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
  const softwareSummary = page.locator('.approach #software-panel > summary');
  await softwareSummary.press('Enter');
  await expect(page.locator('#software-panel > .accordion-content')).toBeVisible();
  await expect(page).toHaveURL(/#about$/);
  await softwareSummary.press('Space');
  await expect(page.locator('#software-panel > .accordion-content')).toBeHidden();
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
  await page.locator('#people-section-panel > summary').press('Enter');
  for (const link of await page.locator('#people .contribution-grid a').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
  }
  await page.keyboard.press('Tab');
  const peopleSummary = page.locator('#people-panel > summary');
  await expect(peopleSummary).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#people-panel > .accordion-content')).toBeVisible();
  await expect(page.locator('#people-panel .approach-principles')).toBeVisible();
  await expect(page.locator('#people-panel li')).toHaveCount(4);
  await page.keyboard.press('Tab');
  await expect(page.locator('#people-panel a[href*="linkedin.com"]')).toBeFocused();
  // The plain-language credential list now precedes the supporting diagram.
  // Check the diagram's own sequence without assuming unrelated page content.
  await page.locator('[data-credentials-venn] .credential-statement').first().focus();
  for (const name of [
    'PhD in Sociology',
    'Diploma in Software — Full Stack Software Development, view credential',
    'Experience in Community — over a decade in the community and voluntary sector, explore People',
    'Co-founder S&CT — Saggart and Citywest Together, visit the community website'
  ]) {
    await expect(page.locator('[data-credentials-venn]').getByRole('link', { name, exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
  }
  await expect(page.locator('#contact-email')).toBeFocused();
  await nav.getByRole('link', { name: 'The Work', exact: true }).click();
  await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
  await softwareSummary.press('Enter');
  const first = page.locator('#catalogue-sct > summary');
  const last = page.locator('#catalogue-allyindex > summary');
  await first.press('Enter');
  await expect(page.locator('#catalogue-sct > .work-disclosure-body')).toBeVisible();
  await last.press('Space');
  await expect(page.locator('#catalogue-allyindex > .work-disclosure-body')).toBeVisible();
  await expect(page.locator('#catalogue-sct > .work-disclosure-body')).toBeVisible();
  await expect(page.locator('[data-project="sct"] img')).toHaveCount(1);
  await expect.poll(() => page.locator('[data-project="sct"] .project-media img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator('#work-track')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
