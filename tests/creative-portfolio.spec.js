const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

test('the opening offers usable role controls on phone and desktop screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [375, 390, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('./creative-preview.html');
    const roles = page.locator('[data-encounter-role]');
    await expect(roles).toHaveCount(2);
    const bounds = await roles.evaluateAll(buttons => buttons.map(button => {
      const r = button.getBoundingClientRect();
      return { top:r.top, bottom:r.bottom, viewport:innerHeight, enabled:!button.disabled };
    }));
    for (const role of bounds) {
      expect(role.enabled).toBe(true);
      expect(role.top).toBeGreaterThanOrEqual(0);
      expect(role.bottom).toBeLessThanOrEqual(role.viewport);
    }
  }
});

test('creative portfolio navigation and legacy deep links remain available', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./creative-preview.html');
  const allyIndex = page.locator('[data-project="allyindex"]');
  await expect(allyIndex.locator('a.project-media')).toHaveAttribute('href', 'https://allyindex.socialfabricsoftware.com/');
  await expect(allyIndex.locator('.project-links a.text-link')).toHaveAttribute('href', 'https://allyindex.socialfabricsoftware.com/');
  const menu = page.locator('.menu-toggle');
  if (await menu.isVisible()) await menu.click();
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  await expect(nav.locator('a')).toHaveText(['Work', 'Experiments', 'About', 'Contact']);
  if (await menu.isVisible()) await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frontend development for learning, play and exploration.');
  await expect(page.locator('.hero #sample-encounter')).toBeVisible();
  for (const id of ['work', 'experiments', 'about', 'research', 'people', 'career-background', 'contact']) {
    await expect(page.locator(`#${id}`), `Preserve #${id}`).toHaveCount(1);
  }
  for (const id of ['research', 'people', 'career-background']) {
    await page.goto(`./creative-preview.html#${id}`);
    await expect(page.locator(`#${id}`)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});

test('interactive controls reflow at representative widths and enlarged text', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Run the complete new-component width matrix once per engine.');
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./creative-preview.html');
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const textSize of ['100%', '200%']) {
      await page.evaluate(size => { document.documentElement.style.fontSize = size; }, textSize);
      const metrics = await page.locator('#sample-encounter, #experiments, #community-demo, #draft-demo').evaluateAll(components =>
        components.map(component => {
          const parent = component.getBoundingClientRect();
          const controls = Array.from(component.querySelectorAll('button, input, select, textarea'))
            .filter(control => control.getClientRects().length && getComputedStyle(control).visibility !== 'hidden')
            .map(control => {
              const rect = control.getBoundingClientRect();
              return { name: control.getAttribute('aria-label') || control.textContent.trim() || control.id,
                width: rect.width, height: rect.height,
                fits: rect.left >= parent.left - 1 && rect.right <= parent.right + 1
                  && rect.left >= -1 && rect.right <= document.documentElement.clientWidth + 1
                  && control.scrollWidth <= control.clientWidth + 1 };
            });
          return { id: component.id, controls };
        }));
      expect(metrics.map(component => component.id).sort()).toEqual(['community-demo', 'draft-demo', 'experiments', 'sample-encounter']);
      for (const component of metrics) {
        for (const control of component.controls) {
          const label = `${width}px / ${textSize}: ${component.id}, ${control.name}`;
          expect(control.fits, `${label} is contained`).toBe(true);
          expect(control.width, `${label} target width`).toBeGreaterThanOrEqual(44);
          // Sliders retain a large interaction area even though the track itself is thin.
          expect(control.height, `${label} target height`).toBeGreaterThanOrEqual(44);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
        `${width}px / ${textSize}: no page-wide overflow`).toBe(true);
    }
  }
});

test('core navigation and project evidence remain usable with scripting disabled', async ({ browser }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  try {
    const page = await context.newPage();
    await page.goto('./creative-preview.html');
    await expect(page.locator('#work .project-links a[href*="github.com/"]')).toHaveText(['View team code']);
    await expect(page.getByRole('navigation', { name: 'Primary', exact: true }).locator('a'))
      .toHaveText(['Work', 'Experiments', 'About', 'Contact']);
    for (const id of ['sample-encounter', 'experiments', 'community-demo', 'draft-demo']) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    for (const id of ['composition-lab', 'motion-studio', 'svg-scene']) {
      await expect(page.locator(`#${id} a[href*="github.com"]`).first()).toBeVisible();
    }
    await expect(page.locator('#contact-email')).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  } finally {
    await context.close();
  }
});

test('both archived credential wallet links open safely in a new tab', async ({ page }) => {
  await page.goto('./creative-preview.html');
  const links = page.locator('a[href="https://www.credential.net/profile/samobrienolinger167622/wallet"]');
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
  }
});
