const { test, expect } = require('@playwright/test');

test('The Work and The Approach are primary sections, with Research and The People nested', async ({ page }) => {
  await page.goto('./');
  const nav = page.locator('#site-nav');
  await expect(nav.locator('a[href^="#"]')).toHaveText(['Home', 'The Work', 'The Approach', 'Contact']);
  await expect(page.locator('#software-title')).toHaveText('The Work');
  await expect(page.getByRole('heading', { level: 2, name: 'The Approach', exact: true })).toHaveCount(1);
  const approach = page.locator('#approach');
  await expect(approach.locator(':scope > section')).toHaveCount(2);
  await expect(approach.locator(':scope > section').first()).toHaveAttribute('id', 'research');
  await expect(approach.locator(':scope > section').last()).toHaveAttribute('id', 'people');
  await expect(approach.getByRole('heading', { level: 3, name: 'Research', exact: true })).toHaveCount(1);
  await expect(approach.getByRole('heading', { level: 3, name: 'The People', exact: true })).toHaveCount(1);
  await expect(page.locator('#research-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#people-panel')).not.toHaveAttribute('open', '');
});

test('Navigation to The Approach and its subsections preserves focus and section links', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const toggle = page.locator('.menu-toggle');
  if (await toggle.isVisible()) await toggle.click();
  const mainNav = page.getByRole('navigation', { name: 'Primary' });
  await mainNav.getByRole('link', { name: 'The Approach', exact: true }).click();
  await expect(page).toHaveURL(/#approach$/);
  await expect(page.locator('#approach')).toBeFocused();
  await expect(page.locator('#site-nav a[href="#approach"]')).toHaveAttribute('aria-current', 'location');
  const subnav = page.getByRole('navigation', { name: 'Explore The Approach' });
  for (const [name, id] of [['Research', 'research'], ['The People', 'people']]) {
    await subnav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#' + id + '$'));
    await expect(page.locator('#' + id)).toBeFocused();
    await expect(page.locator('#research-panel')).not.toHaveAttribute('open', '');
    await expect(page.locator('#people-panel')).not.toHaveAttribute('open', '');
  }
});

test('professional language is specific about evidence, audiences and intended outcomes', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.hero .lede')).toContainText('social research and community experience');
  await expect(page.locator('#research .section-heading')).toContainText('applied social research and policy analysis');
  await expect(page.locator('#people .section-heading')).toContainText('community development, social inclusion and advocacy');
  await expect(page.locator('#contact .contact-copy')).toContainText('community organisations, charities, researchers, educators');
  await page.locator('#people-panel > summary').click();
  await expect(page.locator('#people-panel')).toContainText('Separate outputs from outcomes.');
});


test('collaboration options and migration case study are visible and usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const options = page.getByRole('region', { name: 'Ways we could work together' });
  await expect(options).toBeVisible();
  await expect(options.locator('li')).toHaveCount(4);
  await expect(options).toContainText('Research into practice');
  await expect(options.locator('.collaboration-note')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Discuss a collaboration' })).toHaveAttribute('href', '#contact');
  await page.locator('#journeys-spotlight-panel > summary').click();
  await page.getByRole('link', { name: 'Read the Journeys to Ireland case study', exact: true }).click();
  await expect(page).toHaveURL(/\/case-studies\/journeys-to-ireland\.html$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Journeys to Ireland');
  await expect(page.locator('#evidence')).toContainText('does not establish');
  await expect(page.locator('#next-steps')).toContainText('pilot');
  const image = page.locator('.case-study-image img');
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  await expect(page.locator('main')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.getByRole('link', { name: 'Back to selected work', exact: true }).click();
  await expect(page).toHaveURL(/\/index\.html#work$/);
});
