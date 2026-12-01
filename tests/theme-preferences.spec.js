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
