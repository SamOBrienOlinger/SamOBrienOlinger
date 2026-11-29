const { test, expect } = require('@playwright/test');

test('each mobile navigation link closes the menu and reaches its section', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const menu = page.locator('.menu-toggle');
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  for (const [name, id] of [['Work', 'work'], ['Experiments', 'experiments'], ['About', 'about'], ['Contact', 'contact']]) {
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

test('motion preferences keep the introduction readable and the carousel remains manual', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const words = page.locator('#hero-title, .hero-signature p > span');
  await expect(words).toHaveCount(4);
  const styles = await words.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    return { opacity: style.opacity, transform: style.transform, animation: style.animationName };
  }));
  expect(styles).toEqual(Array.from({ length: 4 }, () => ({ opacity: '1', transform: 'none', animation: 'none' })));
  await expect(page.locator('[data-carousel]')).toHaveAttribute('data-rotation', 'paused');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const motion = await words.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    const milliseconds = value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000);
    return { opacity: Number(style.opacity), animation: style.animationName,
      duration: milliseconds(style.animationDuration), delay: milliseconds(style.animationDelay),
      iterations: style.animationIterationCount };
  }));
  for (const word of motion) {
    expect(word.opacity, 'Entrance motion must not hide the headline').toBe(1);
    if (word.animation !== 'none') {
      expect(word.duration + word.delay, 'An optional introduction entrance should finish promptly').toBeLessThanOrEqual(500);
      expect(word.iterations, 'The introduction must not keep animating').toBe('1');
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#hero-title')).not.toHaveClass(/is-revealing/);
  for (const word of await words.all()) {
    await expect(word).toHaveCSS('animation-name', 'none');
    await expect(word).toHaveCSS('transform', 'none');
    await expect(word).toHaveCSS('opacity', '1');
  }
});
