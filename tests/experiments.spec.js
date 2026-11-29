const { test, expect } = require('@playwright/test');

test('composition presets change real layout and remain inside the available page', async ({ page }) => {
  await page.goto('./creative-preview.html#composition-lab');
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
  await page.goto('./creative-preview.html#experiments');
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
  await page.goto('./creative-preview.html#motion-studio');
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

for (const state of ['playing', 'paused', 'finished']) {
  test(`resizing ${state} motion clears the old endpoint and replay uses the new width`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('./creative-preview.html#motion-studio');
    const signal = page.locator('[data-motion-eased]');
    const duration = page.locator('#motion-duration');
    await duration.focus();
    await duration.press(state === 'finished' ? 'Home' : 'End');
    const beforeWidth = await signal.evaluate(element => element.parentElement.clientWidth);
    await page.getByRole('button', { name: 'Play / replay' }).click();
    if (state === 'paused') await page.getByRole('button', { name: 'Pause', exact: true }).click();
    if (state === 'finished') await expect(page.locator('[data-motion-status]')).toContainText('Both arrived together');
    if (state === 'playing') expect(await signal.evaluate(element => element.getAnimations()[0].playState)).toBe('running');
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(page.locator('[data-motion-status]')).toContainText('Motion reset to the start');
    await expect(page.locator('[data-motion-pause]')).toBeDisabled();
    await expect(page.locator('[data-motion-pause]')).toHaveText('Pause');
    const reset = await page.locator('[data-motion-steady], [data-motion-eased]').evaluateAll(elements => elements.map(element => {
      const signalBox = element.getBoundingClientRect();
      const trackBox = element.parentElement.getBoundingClientRect();
      return { animations: element.getAnimations().length, offset: Math.abs(signalBox.left - trackBox.left), trackWidth: element.parentElement.clientWidth, contained: signalBox.right <= trackBox.right + 1 };
    }));
    for (const result of reset) {
      expect(result.animations).toBe(0);
      expect(result.offset).toBeLessThanOrEqual(1);
      expect(result.trackWidth).toBeLessThan(beforeWidth);
      expect(result.contained).toBe(true);
    }
    await duration.focus();
    await duration.press('Home');
    await page.getByRole('button', { name: 'Play / replay' }).click();
    await expect(page.locator('[data-motion-status]')).toContainText('Both arrived together');
    const destinations = await page.locator('[data-motion-steady], [data-motion-eased]').evaluateAll(elements => elements.map(element => {
      const signalBox = element.getBoundingClientRect();
      const trackBox = element.parentElement.getBoundingClientRect();
      return { endGap: Math.abs(signalBox.right - trackBox.right), contained: signalBox.left >= trackBox.left - 1 && signalBox.right <= trackBox.right + 1 };
    }));
    for (const result of destinations) {
      expect(result.contained).toBe(true);
      expect(result.endGap).toBeLessThanOrEqual(1);
    }
  });
}

test.describe('experiments without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('keeps a coherent static preview and explains the available source', async ({ page }) => {
    await page.goto('./creative-preview.html#experiments');
    await expect(page.locator('.experiment-fallback')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'A layout that listens.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Follow the whale' })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Explore the SVG artwork' })).toHaveAttribute('href', /experiments\.html$/);
  });
});

test('motion preference removes travel and SVG controls preserve keyboard access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./creative-preview.html#motion-studio');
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
