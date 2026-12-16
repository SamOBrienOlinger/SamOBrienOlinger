const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 1024, height: 480 }, isMobile: false, hasTouch: false, reducedMotion: 'no-preference' });

test('short desktop navigation keeps the selected section active after scrolling settles', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Exercise the short desktop viewport once per browser engine.');
  test.setTimeout(45000);
  await page.goto('./');
  await page.evaluate(async () => { await window.portfolioFontReady; });
  await expect(page.locator('.menu-toggle')).toBeHidden();
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });

  for (const [name, id] of [['All projects', 'work'], ['Background', 'approach'], ['Working together', 'working-together']]) {
    const link = nav.getByRole('link', { name, exact: true });
    const section = page.locator(`#${id}`);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(page.locator(`#${id}-panel`)).toHaveAttribute('open', '');
    await expect.poll(() => section.evaluate(element => Math.abs(
      element.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
    )), { message: `${name} must settle below the sticky header at its anchor clearance` }).toBeLessThanOrEqual(1);

    // Let the final scroll event update selection; the click handler's immediate
    // selection alone must not make this assertion pass.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(link).toHaveAttribute('aria-current', 'location');
    await expect(nav.locator('[aria-current="location"]')).toHaveCount(1);
  }
});

test('a scroll-clamped Working together target stays active while Contact dropdown opens', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Exercise a tall desktop viewport once per browser engine.');
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#working-together');
  await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  const working = nav.getByRole('link', { name: 'Working together', exact: true });
  const contact = nav.locator('#contact > summary');
  await expect(page.locator('#working-together-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  const expectClampedWorkingTarget = async () => {
    await expect.poll(() => page.evaluate(() => Math.abs(
      scrollY - Math.max(0, document.documentElement.scrollHeight - innerHeight)
    )), { message: 'The tall viewport must exercise an anchor clamped at the page bottom' }).toBeLessThanOrEqual(1);
    expect(await page.locator('#working-together').evaluate(element =>
      element.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
    ), 'Working together cannot reach its normal anchor clearance in this viewport').toBeGreaterThan(1);
    // Let final layout and scroll callbacks run before checking the selected item.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(working).toHaveAttribute('aria-current', 'location');
    await expect(nav.locator('[aria-current="location"]')).toHaveCount(1);
  };
  await expectClampedWorkingTarget();

  await page.mouse.move(1400, 1100);
  await page.mouse.wheel(0, 600);
  await expect(working).toHaveAttribute('aria-current', 'location');
  await expect(nav.locator('[aria-current="location"]')).toHaveCount(1);
  await expect(page).toHaveURL(/#working-together$/);

  // The fragment is unchanged, so reselecting it must also restore its active state.
  await working.click();
  await expect(page).toHaveURL(/#working-together$/);
  await expectClampedWorkingTarget();
  await contact.click();
  await expect(page.locator('#contact')).toHaveAttribute('open', '');
  await expect(page.locator('#contact .contact-actions a')).toHaveCount(2);
  await expect(page).toHaveURL(/#working-together$/);
  // Opening the menu can reposition the reading line: aria-current should
  // follow the actual visible section, not freeze on the previous anchor.
  expect(await nav.locator('[aria-current="location"]').count()).toBeLessThanOrEqual(1);
});

test('the wordmark and navigation stay clear, contained and usable as the header reflows', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Exercise the header width and text-size matrix once per browser engine.');
  test.setTimeout(45000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
  const menu = page.locator('.menu-toggle');
  const nav = page.locator('#site-nav');
  const theme = nav.locator('.theme-toggle');
  const checkHeader = async (phase, mobile) => {
    const metrics = await page.locator('.site-header').evaluate(header => {
      const brand = header.querySelector('.brand--wordmark');
      const name = Array.from(brand.querySelectorAll('img')).find(img => img.getClientRects().length);
      const box = name.getBoundingClientRect();
      const linkBox = brand.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const visibleControls = Array.from(header.querySelectorAll('.brand, .menu-toggle, #site-nav > a, #site-nav > .nav-contact-menu > summary, .theme-toggle'))
        .filter(element => element.getClientRects().length && getComputedStyle(element).visibility === 'visible');
      const controls = visibleControls.map(element => {
        const rect = element.getBoundingClientRect();
        return { label: element.getAttribute('aria-label') || element.textContent.trim(),
          left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          width: rect.width, height: rect.height,
          fits: rect.left >= -1 && rect.right <= viewportWidth + 1
            && element.scrollWidth <= element.clientWidth + 1 };
      });
      const overlaps = [];
      for (let first = 0; first < controls.length; first++) {
        for (let second = first + 1; second < controls.length; second++) {
          const a = controls[first], b = controls[second];
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
            && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) {
            overlaps.push([a.label, b.label]);
          }
        }
      }
      const background = document.querySelector('#approach-panel').getBoundingClientRect();
      const backgroundTitle = document.querySelector('#approach-title').getBoundingClientRect();
      const backgroundToggle = document.querySelector('#approach-panel > summary .accordion-icon').getBoundingClientRect();
      return {
        brandFits: box.width > 0 && box.height > 0
          && box.left >= linkBox.left - 1 && box.right <= linkBox.right + 1
          && box.top >= linkBox.top - 1 && box.bottom <= linkBox.bottom + 1
          && box.left >= -1 && box.right <= viewportWidth + 1
          && name.scrollWidth <= name.clientWidth + 1,
        controls, overlaps,
        backgroundTitleOffset: Math.abs((backgroundTitle.left + backgroundTitle.right - background.left - background.right) / 2),
        backgroundTitleToggleOverlap: Math.min(backgroundTitle.right, backgroundToggle.right) - Math.max(backgroundTitle.left, backgroundToggle.left) > 1
          && Math.min(backgroundTitle.bottom, backgroundToggle.bottom) - Math.max(backgroundTitle.top, backgroundToggle.top) > 1,
        overflow: document.documentElement.scrollWidth > viewportWidth + 1
      };
    });
    expect(metrics.brandFits, `${phase}: wordmark image must fit its link and the viewport`).toBe(true);
    expect(metrics.overlaps, `${phase}: header controls must not overlap`).toEqual([]);
    expect(metrics.overflow, `${phase}: the header must not cause document overflow`).toBe(false);
    expect(metrics.backgroundTitleOffset, `${phase}: Background heading must stay centred within its panel`).toBeLessThanOrEqual(1);
    expect(metrics.backgroundTitleToggleOverlap, `${phase}: Background heading must not overlap its disclosure toggle`).toBe(false);
    for (const control of metrics.controls) {
      expect(control.fits, `${phase}: clipped header control ${control.label}`).toBe(true);
      expect(control.height, `${phase}: ${control.label} height`).toBeGreaterThanOrEqual(44);
      expect(control.width, `${phase}: ${control.label} width`).toBeGreaterThanOrEqual(mobile ? 44 : 24);
    }
  };
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const size of ['100%', '200%']) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
      const phase = `${width}px / ${size} text`;
      await checkHeader(phase, width < 1024);
      if (width < 1024) {
        await expect(menu).toBeVisible();
        await expect(theme).toBeHidden();
        await menu.click();
        await expect(theme).toBeVisible();
        await checkHeader(`${phase}, menu open`, true);
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
        await expect(theme).toBeHidden();
      } else {
        await expect(menu).toBeHidden();
        await expect(nav).toBeVisible();
        await expect(theme).toBeVisible();
        if (size === '100%') {
          const sameRow = await nav.evaluate(element => {
            const box = element.getBoundingClientRect();
            const brand = document.querySelector('.brand').getBoundingClientRect();
            return box.left >= brand.right
              && Math.min(box.bottom, brand.bottom) > Math.max(box.top, brand.top);
          });
          expect(sameRow, `${phase}: desktop navigation belongs alongside the wordmark`).toBe(true);
        }
        // Enlarged text may wrap; the shared checks still require every link
        // and control to remain readable, contained and free of overlap.
      }
    }
  }
});

// Withhold the deferred script until the browser has actually rendered the header.
// Reuse the two extra phone profiles for the single-column navigation layout.
test.describe('navigation startup', () => {
  test.use({ viewport: { width: 720, height: 450 } });
  const application = /\/script\.js(?:\?|$)/;

  async function duringStartup(page, check) {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let intercepted = false;
    await page.route(application, async route => {
      intercepted = true;
      await gate;
      await route.continue();
    });
    try {
      await page.goto('./', { waitUntil: 'commit' });
      await expect.poll(() => intercepted).toBe(true);
      await expect(page.locator('.hero')).toBeVisible();
      await check();
    } finally {
      release();
    }
    await page.waitForLoadState('load');
    await expect(page.locator('.theme-toggle')).not.toHaveAttribute('hidden', '');
  }

  const geometry = page => page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      header: document.querySelector('[data-header]').getBoundingClientRect().height,
      main: document.querySelector('main').getBoundingClientRect().top + scrollY,
      hero: document.querySelector('.hero').getBoundingClientRect().top + scrollY
    };
  });

  test('the closed menu keeps the header and hero stable', async ({ page }, testInfo) => {
    const name = testInfo.project.name;
    if (['Android Chrome 412', 'iOS WebKit 393'].includes(name)) {
      await page.setViewportSize({ width: 320, height: 640 });
    } else if (['Desktop Chrome', 'Desktop WebKit'].includes(name)) {
      await page.setViewportSize({ width: 1023, height: 768 });
    }
    const menu = page.locator('.menu-toggle');
    const nav = page.locator('#site-nav');
    let before;
    await duringStartup(page, async () => {
      before = await geometry(page);
      await expect(menu).toBeVisible();
      await expect(nav).toBeHidden();
      await menu.press('Enter');
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
      await expect(nav.getByRole('link', { name: 'All projects' })).toBeVisible();
      const contact = nav.locator('#contact > summary');
      await contact.press('Enter');
      await expect(nav.locator('a[href^="mailto:"]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(contact).toBeFocused();
      await expect(nav.locator('#contact')).not.toHaveAttribute('open', '');
      await expect(nav).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toBeFocused();
      await expect(nav).toBeHidden();
    });
    const after = await geometry(page);
    for (const key of Object.keys(before)) {
      expect(Math.abs(after[key] - before[key]), key).toBeLessThanOrEqual(1);
    }
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(nav).toBeHidden();
  });

  test('an open menu retains focus and closes with one click after handover', async ({ page }) => {
    const menu = page.locator('.menu-toggle');
    const link = page.locator('#site-nav > a[href="#work"]');
    await duringStartup(page, async () => {
      await menu.press('Enter');
      await link.focus();
      await expect(link).toBeFocused();
    });
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(link).toBeFocused();
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(link).toBeHidden();
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(menu).toBeHidden();
    await expect(link).toBeVisible();
  });

  test('focus leaving just before handover still dismisses the menu', async ({ page }) => {
    // Put the final focus change and the application's first statement in the
    // same frame so this race does not depend on network or rendering speed.
    await page.route(application, async route => {
      const response = await route.fetch();
      const moveFocus = `document.querySelector('.menu-toggle').click();
        document.querySelector('#site-nav > a').focus();
        document.querySelector('main').focus();`;
      await route.fulfill({ response, body: moveFocus + '\n' + await response.text() });
    });
    await page.goto('./');
    await expect(page.locator('.theme-toggle')).not.toHaveAttribute('hidden', '');
    await expect(page.locator('main')).toBeFocused();
    await expect(page.locator('.menu-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#site-nav')).toBeHidden();
  });

  test('the menu and Contact work if the application request fails', async ({ page }) => {
    let blocked = false;
    await page.route(application, route => {
      blocked = true;
      return route.abort();
    });
    await page.goto('./');
    expect(blocked).toBe(true);
    const menu = page.locator('.menu-toggle');
    const nav = page.locator('#site-nav');
    await menu.press('Enter');
    await expect(nav.getByRole('link', { name: 'All projects' })).toBeVisible();
    const contact = nav.locator('#contact > summary');
    await contact.press('Enter');
    await expect(nav.locator('a[href^="mailto:"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(nav.locator('#contact')).not.toHaveAttribute('open', '');
    await expect(contact).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(nav).toBeHidden();
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('all four destinations and native Contact remain accessible', async ({ page }) => {
      await page.goto('./');
      const nav = page.locator('#site-nav');
      await expect(page.locator('.menu-toggle')).toBeHidden();
      await expect(nav.locator(':scope > a')).toHaveCount(4);
      for (const link of await nav.locator(':scope > a').all()) await expect(link).toBeVisible();
      await nav.locator('#contact > summary').press('Enter');
      await expect(nav.locator('a[href^="mailto:"]')).toBeVisible();
    });
  });
});
