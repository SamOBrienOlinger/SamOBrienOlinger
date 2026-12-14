const { test, expect } = require('@playwright/test');

test('theme follows live system changes until a saved choice overrides it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');

  // Exercise live OS preferences independently of axe's auxiliary page and
  // injected audit code. This runs in every desktop and mobile project.
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-theme', 'dark');

  const menu = page.locator('.menu-toggle');
  const exposeThemeControl = async () => {
    if (await menu.isVisible() && await menu.getAttribute('aria-expanded') !== 'true') {
      await menu.click();
    }
  };
  await exposeThemeControl();
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await exposeThemeControl();
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
});

test('approved horizontal site title loads in the navbar, fits and matches the theme', async ({ page }) => {
  const pages = ['./', './creative-preview.html', './case-studies/journeys-to-ireland.html', './case-studies/saggart-citywest.html', './case-studies/spoodlespace.html', './case-studies/stopped-both-sides.html'];
  for (const path of pages) {
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      const brand = page.locator('.site-header .brand--wordmark');
      await expect(brand).toHaveCount(1);
      await expect(brand).toHaveAccessibleName(/Social Fabric Software/);
      const visibleLogo = brand.locator('.brand-wordmark-' + colorScheme);
      const hiddenLogo = brand.locator('.brand-wordmark-' + (colorScheme === 'light' ? 'dark' : 'light'));
      await expect(visibleLogo).toBeVisible();
      await expect(hiddenLogo).toBeHidden();
      await expect(visibleLogo).toHaveAttribute('alt', 'Social Fabric Software');
      await expect.poll(() => visibleLogo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      const footer = page.locator('footer').filter({ has: page.locator('.footer-credit') });
      await expect(footer).toHaveCount(1);
      await expect(footer.locator('img[src*="social-fabric-wordmark"]')).toHaveCount(0);
      await expect(footer.locator('.footer-credit')).toContainText('Sam O’Brien-Olinger');
      await expect(footer.getByText('Sam Tim Solutions', { exact: false })).toHaveCount(0);
      expect(await visibleLogo.evaluate(img => {
        const bounds = img.getBoundingClientRect();
        const link = img.closest('.brand').getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 && bounds.left >= -1
          && bounds.right <= document.documentElement.clientWidth + 1
          && bounds.left >= link.left - 1 && bounds.right <= link.right + 1
          && Math.abs(bounds.width / bounds.height - img.naturalWidth / img.naturalHeight) < 0.1;
      })).toBe(true);
    }
  }
});
