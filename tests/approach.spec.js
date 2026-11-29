const { test, expect } = require('@playwright/test');

test('The Work and The Approach are primary sections, with Research and People nested', async ({ page }) => {
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  await expect(nav.locator('a[href^="#"]')).toHaveText(['Home', 'The Work', 'The Approach', 'Contact']);
  await expect(page.locator('#software-title')).toHaveText('The Work');
  await expect(page.getByRole('heading', { level: 2, name: 'The Approach', exact: true })).toHaveCount(1);
  const approach = page.locator('#approach');
  await expect(approach.locator(':scope > section')).toHaveCount(2);
  await expect(approach.locator(':scope > section').first()).toHaveAttribute('id', 'research');
  await expect(approach.locator(':scope > section').last()).toHaveAttribute('id', 'people');
  await expect(approach.getByRole('heading', { level: 3, name: 'Research', exact: true })).toHaveCount(1);
  await expect(approach.getByRole('heading', { level: 3, name: 'People', exact: true })).toHaveCount(1);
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
  await expect(mainNav.getByRole('link', { name: 'The Approach' })).toHaveAttribute('aria-current', 'location');
  const subnav = page.getByRole('navigation', { name: 'Explore The Approach' });
  for (const name of ['Research', 'People']) {
    await subnav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#' + name.toLowerCase() + '$'));
    await expect(page.locator('#' + name.toLowerCase())).toBeFocused();
    await expect(page.locator('#research-panel')).not.toHaveAttribute('open', '');
    await expect(page.locator('#people-panel')).not.toHaveAttribute('open', '');
  }
});
