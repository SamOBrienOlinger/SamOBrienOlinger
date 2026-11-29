const { test, expect } = require('@playwright/test');

test('composition presets change real layout and remain inside the available page', async ({ page }) => {
  await page.goto('./#composition-lab');
  const frame = page.locator('[data-composition-frame]');
  await page.getByRole('button', { name: 'Mobile', exact: true }).click();
  await expect(page.locator('#composition-width')).toHaveValue('320');
  await expect(page.locator('[data-composition-measure]')).toContainText('Requested: 320 px');
  const mobileColumns = await page.locator('.composition-story').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(mobileColumns).toBe(1);
  await page.getByRole('button', { name: 'Desktop', exact: true }).click();
  await expect(page.locator('#composition-width')).toHaveValue('1000');
  expect(await frame.evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.getByRole('button', { name: 'Reset width' }).click();
  await expect(page.locator('#composition-width')).toHaveValue('720');
});

test('all experiments reflow across representative widths and enlarged text', async ({ page }) => {
  await page.goto('./#experiments');
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const fontSize of ['100%', '200%']) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, fontSize);
      const overflow = await page.locator('#experiments').evaluate(section => {
        const boundary = section.getBoundingClientRect();
        return [...section.querySelectorAll('h2, h3, h4, p, button, select, input, .composition-frame, .motion-comparison, .ocean-scene')].flatMap(element => {
          const rect = element.getBoundingClientRect();
          return rect.width && (rect.right > boundary.right + 1 || rect.left < boundary.left - 1) ? [element.tagName + ': ' + element.textContent.trim().slice(0, 45)] : [];
        });
      });
      expect(overflow, `${width}px / ${fontSize} text`).toEqual([]);
    }
  }
});

test('motion compares real animations and supports pause, resume and reset', async ({ page }) => {
  await page.goto('./#motion-studio');
  await page.locator('#motion-duration').focus();
  await page.locator('#motion-duration').press('End');
  await page.getByRole('button', { name: 'Play / replay' }).click();
  await expect(page.locator('[data-motion-status]')).toContainText('Playing 2000 ms');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('[data-motion-status]')).toContainText('paused');
  expect(await page.locator('[data-motion-eased]').evaluate(el => el.getAnimations()[0].playState)).toBe('paused');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.getByRole('button', { name: 'Reset motion' }).click();
  await expect(page.locator('#motion-duration')).toHaveValue('900');
  await expect(page.locator('[data-motion-pause]')).toBeDisabled();
});

test.describe('experiments without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('keeps a coherent static preview and explains the available source', async ({ page }) => {
    await page.goto('./#experiments');
    await expect(page.locator('.experiment-fallback')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'A layout that listens.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Follow the whale' })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Explore the SVG artwork' })).toHaveAttribute('href', /experiments\.html$/);
  });
});

test('motion preference removes travel and SVG controls preserve keyboard access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#motion-studio');
  await page.getByRole('button', { name: 'Play / replay' }).click();
  await expect(page.locator('[data-motion-status]')).toContainText('without travel');
  expect(await page.locator('[data-motion-eased]').evaluate(el => el.getAnimations().length)).toBe(0);
  const whale = page.getByRole('button', { name: 'Follow the whale' });
  await whale.focus();
  await page.keyboard.press('Enter');
  await expect(whale).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-ocean-scene]')).toHaveAttribute('data-discovery', 'whale');
  await page.getByRole('button', { name: 'Light the diving bell' }).click();
  await expect(page.locator('[data-scene-heading]')).toHaveText('Make the next step visible.');
  await page.getByRole('button', { name: 'Reset scene' }).click();
  await expect(page.locator('[data-ocean-scene]')).toHaveAttribute('data-discovery', 'overview');
  await expect(whale).toHaveAttribute('aria-pressed', 'false');
});
