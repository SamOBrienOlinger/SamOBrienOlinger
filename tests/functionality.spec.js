const { test, expect } = require('@playwright/test');

test('theme follows the system until a saved choice overrides it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const menu = page.locator('.menu-toggle');
  await menu.click();
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await menu.click();
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('each mobile navigation link closes the menu and reaches its section', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const menu = page.locator('.menu-toggle');
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  for (const [name, id] of [['Software', 'work'], ['Research', 'research'], ['People', 'people'], ['Contact', 'contact'], ['Home', 'top']]) {
    await menu.click();
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`#${id}`)).toBeFocused();
  }
  await expect(page.locator('#contact-email'))
    .toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await page.locator('.back-to-top').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(2);
});

test('reduced motion keeps the hero readable and the carousel remains manual', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const words = page.locator('#hero-title > span');
  await expect(words).toHaveCount(3);
  const styles = await words.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    return { opacity: style.opacity, transform: style.transform, animation: style.animationName };
  }));
  expect(styles).toEqual(Array.from({ length: 3 }, () => ({ opacity: '1', transform: 'none', animation: 'none' })));
  await expect(page.locator('[data-carousel]')).toHaveAttribute('data-rotation', 'paused');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('#hero-title')).toHaveClass(/is-revealing/);
  await expect(words.first()).toHaveCSS('animation-timing-function', 'ease-out');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#hero-title')).not.toHaveClass(/is-revealing/);
});
