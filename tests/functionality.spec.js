const { test, expect } = require('@playwright/test');

test('each mobile navigation link closes the menu and reaches its section', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const menu = page.locator('.menu-toggle');
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  for (const [name, id] of [['All projects', 'work'], ['Background', 'approach'], ['Working together', 'working-together'], ['Home', 'top']]) {
    await menu.click();
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`#${id}`)).toBeFocused();
  }
  // Contact is a disclosure in the navbar, not a page-bottom anchor.
  await menu.click();
  const contact = page.locator('#site-nav #contact');
  await contact.locator(':scope > summary').click();
  await expect(contact).toHaveAttribute('open', '');
  await expect(contact.locator('.contact-button')).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await expect(contact.locator('.contact-button')).toBeVisible();
  await contact.locator(':scope > summary').press('Escape');
  await expect(contact).not.toHaveAttribute('open', '');
  await menu.click();
  await page.locator('.back-to-top').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(2);
});

test('reduced motion keeps the hero readable and project accordions manual', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const words = page.locator('#hero-title > span');
  await expect(words).toHaveCount(3);
  const styles = await words.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    return { opacity: style.opacity, transform: style.transform, animation: style.animationName };
  }));
  expect(styles).toEqual(Array.from({ length: 3 }, () => ({ opacity: '1', transform: 'none', animation: 'none' })));
  await expect(page.locator('[data-section-disclosure][open]')).toHaveCount(0);
  await expect(page.locator('#work .work-disclosure[open]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('#hero-title')).toHaveClass(/is-revealing/);
  const motion = await words.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    const milliseconds = value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000);
    return { opacity: Number(style.opacity), animation: style.animationName,
      duration: milliseconds(style.animationDuration), delay: milliseconds(style.animationDelay),
      iterations: style.animationIterationCount };
  }));
  // The original one-second fade-and-rise is intentional when motion is enabled.
  // Its three words must finish fully legible and never loop or remain hidden.
  for (const word of motion) {
    expect(word.opacity, 'Word opacity must stay in the valid fade range').toBeGreaterThanOrEqual(0);
    expect(word.opacity).toBeLessThanOrEqual(1);
    expect(word.animation).toBe('hero-word-reveal');
    expect(word.duration).toBe(1000);
    expect(word.duration + word.delay, 'The historic reveal finishes within 1.2 seconds').toBeLessThanOrEqual(1200);
    expect(word.iterations, 'The headline must not keep animating').toBe('1');
  }
  await expect.poll(() => words.evaluateAll(elements =>
    elements.every(element => Number(getComputedStyle(element).opacity) >= .999)
  ), { message: 'All three words become fully readable after the entrance' }).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#hero-title')).not.toHaveClass(/is-revealing/);
  for (const word of await words.all()) {
    await expect(word).toHaveCSS('animation-name', 'none');
    await expect(word).toHaveCSS('transform', 'none');
    await expect(word).toHaveCSS('opacity', '1');
  }
});
