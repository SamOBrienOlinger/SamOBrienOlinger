const { test, expect } = require('@playwright/test');

test('one visit to selected work offers side-by-side thumbnails and usable project links', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await page.evaluate(() => window.portfolioFontReady);
    const explore = page.getByRole('link', { name: 'Explore my work' });
    if (testInfo.project.use.hasTouch) await explore.tap();
    else await explore.press('Enter');
    await expect(page).toHaveURL(/#selected-projects$/);
    const selected = page.locator('#selected-projects');
    await expect(selected).toBeFocused();
    await expect(selected.locator('.selected-projects-intro')).toHaveCount(0);
    await expect(page.locator('#work-panel')).toHaveJSProperty('open', false);
    const cards = selected.locator('li');
    for (const [index, card] of (await cards.all()).entries()) {
      await expect(card.locator('.selected-project-category')).toBeHidden();
      await expect(card.locator('p:visible')).toHaveCount(1);
      const thumb = await card.locator('img').boundingBox();
      const title = await card.getByRole('heading').boundingBox();
      expect(thumb.x + thumb.width).toBeLessThan(title.x);
      expect(Math.abs(thumb.y + thumb.height / 2 - title.y - title.height / 2)).toBeLessThan(2);
      for (const link of await card.getByRole('link').all()) {
        // Read height directly to avoid rounding when Firefox subtracts fractional coordinates.
        const bounds = await link.evaluate(a => {
          const { height, bottom } = a.getBoundingClientRect();
          return { height, bottom };
        });
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        if (width === 390 && index < 2) {
          expect(bounds.bottom).toBeLessThanOrEqual(height);
          expect(await link.evaluate(a => {
            const rect = a.getBoundingClientRect();
            return rect.top >= document.querySelector('.site-header').getBoundingClientRect().bottom
              && a.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
          })).toBe(true);
        }
      }
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await selected.evaluate(section => {
      const root = document.documentElement;
      return root.scrollWidth <= root.clientWidth + 1 && [...section.querySelectorAll('li, a, h3')].every(item =>
        item.scrollWidth <= item.clientWidth + 1 && item.scrollHeight <= item.clientHeight + 1);
    })).toBe(true);
  }
});

test('the introduction preserves keyboard order, focus and image clearance at desktop and zoom widths', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => window.portfolioFontReady);
  const primary = page.getByRole('link', { name: 'Explore my work' });
  const secondary = page.getByRole('link', { name: 'Work with me' });
  for (const [width, height, split] of [[1024, 768, false], [1280, 650, false], [1366, 768, true],
    [1440, 900, true], [720, 450, false]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await primary.focus();
    await primary.press('Tab');
    await expect(secondary).toBeFocused();
    await secondary.press('Shift+Tab');
    await expect(primary).toBeFocused();
    for (const link of [primary, secondary]) {
      await expect(link).toBeInViewport({ ratio: 1 });
      await link.click({ trial: true });
    }
    const geometry = await page.locator('.hero').evaluate(hero => {
      const photo = hero.querySelector('img').getBoundingClientRect();
      const message = hero.querySelector('.hero-message').getBoundingClientRect();
      return {
        beside: photo.left > message.right && photo.top < message.bottom,
        below: photo.top >= message.bottom,
        clear: Math.min(photo.top, message.top) >= document.querySelector('.site-header').getBoundingClientRect().bottom
          && Math.max(photo.bottom, message.bottom) <= innerHeight + 1
      };
    });
    expect(geometry).toEqual({ beside: split, below: !split, clear: true });
  }
});
