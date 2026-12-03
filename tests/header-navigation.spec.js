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

  for (const [name, id] of [['Projects', 'work'], ['Background', 'approach'], ['Working together', 'working-together']]) {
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
      const name = header.querySelector('.brand-name');
      const box = name.getBoundingClientRect();
      const walker = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
      const textBoxes = [];
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        textBoxes.push(...range.getClientRects());
      }
      const textLeft = Math.min(...textBoxes.map(rect => rect.left));
      const textRight = Math.max(...textBoxes.map(rect => rect.right));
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
        brandFits: textLeft >= box.left - 1 && textRight <= box.right + 1
          && box.left >= -1 && box.right <= viewportWidth + 1
          && name.scrollWidth <= name.clientWidth + 1,
        controls, overlaps,
        backgroundTitleOffset: Math.abs((backgroundTitle.left + backgroundTitle.right - background.left - background.right) / 2),
        backgroundTitleToggleOverlap: Math.min(backgroundTitle.right, backgroundToggle.right) - Math.max(backgroundTitle.left, backgroundToggle.left) > 1
          && Math.min(backgroundTitle.bottom, backgroundToggle.bottom) - Math.max(backgroundTitle.top, backgroundToggle.top) > 1,
        overflow: document.documentElement.scrollWidth > viewportWidth + 1
      };
    });
    expect(metrics.brandFits, `${phase}: wordmark text must fit its link and the viewport`).toBe(true);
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
