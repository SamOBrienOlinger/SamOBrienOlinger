const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

async function heroGeometry(page) {
  return page.locator('.portfolio-home .hero-copy').evaluate(copy => {
    const heading = copy.querySelector('#hero-title');
    const lede = copy.querySelector('.lede');
    const photograph = copy.querySelector('.hero-image img');
    const identity = copy.querySelector('.hero-introduction');
    const box = element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const headingBox = box(heading), ledeBox = box(lede), imageBox = box(photograph), identityBox = box(identity);
    const bounds = box(copy), viewportWidth = document.documentElement.clientWidth;
    const readable = element => {
      for (let ancestor = element; ancestor && ancestor !== copy.parentElement; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor);
        if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) < .99) return false;
      }
      return element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0;
    };
    const textElements = Array.from(copy.querySelectorAll('.hero-name, .hero-role, #hero-title > span, .lede'));
    const textFits = textElements.every(element => {
      const parent = box(element);
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        for (const fragment of range.getClientRects()) {
          if (fragment.left < parent.left - 1 || fragment.right > parent.right + 1
            || fragment.left < -1 || fragment.right > viewportWidth + 1) return false;
          // Tight headline leading can extend visible glyphs beyond their line
          // boxes. Reject actual clipping by an ancestor, rather than that
          // harmless ink overflow.
          for (let ancestor = element; ancestor && ancestor !== copy.parentElement; ancestor = ancestor.parentElement) {
            const style = getComputedStyle(ancestor), boundary = box(ancestor);
            if (['hidden', 'clip'].includes(style.overflowX)
              && (fragment.left < boundary.left - 1 || fragment.right > boundary.right + 1)) return false;
            if (['hidden', 'clip'].includes(style.overflowY)
              && (fragment.top < boundary.top - 1 || fragment.bottom > boundary.bottom + 1)) return false;
          }
        }
      }
      return element.scrollWidth <= element.clientWidth + 1;
    });
    const boxes = [headingBox, ledeBox, imageBox, identityBox];
    const wordBoxes = Array.from(heading.children, box);
    const gap = (a, b) => Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
    return {
      heading: headingBox, lede: ledeBox, image: imageBox, identity: identityBox,
      readable: [...textElements, photograph].every(readable),
      contained: boxes.every(rect => rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
        && rect.left >= -1 && rect.right <= viewportWidth + 1 && rect.width > 0 && rect.height > 0),
      separate: boxes.every((rect, index) => boxes.slice(index + 1).every(next => gap(rect, next) >= -1)),
      textFits,
      wordStack: wordBoxes.length === 3 && wordBoxes.slice(1).every((rect, index) => rect.top >= wordBoxes[index].bottom - 1),
      paragraphFont: parseFloat(getComputedStyle(lede).fontSize),
      headingFont: parseFloat(getComputedStyle(heading).fontSize),
      uncropped: photograph.complete && photograph.naturalWidth > 0 && getComputedStyle(photograph).objectFit === 'contain'
        && Math.abs(imageBox.width / imageBox.height - photograph.naturalWidth / photograph.naturalHeight) < .01,
      noOverflow: document.documentElement.scrollWidth <= viewportWidth + 1
    };
  });
}

function expectReadableHero(metrics, phase, scale) {
  for (const property of ['readable', 'contained', 'separate', 'textFits', 'wordStack', 'uncropped', 'noOverflow']) {
    expect(metrics[property], `${phase}: ${property}; ${JSON.stringify(metrics)}`).toBe(true);
  }
  expect(metrics.paragraphFont, phase + ': paragraph remains readable without shrinking enlarged text').toBeGreaterThanOrEqual(15 * scale);
  expect(metrics.headingFont, phase + ': headline keeps its emphasis when text grows').toBeGreaterThanOrEqual(30 * scale);
}

test.describe('headline, introduction and whale photograph', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
      'Check the hero width, text-size and theme matrix once per browser engine.');
  });

  test('the hero uses the middle column on desktop and reflows without clipping', async ({ browser }, testInfo) => {
    test.setTimeout(90000);
    const context = await browser.newContext({ baseURL, isMobile: false, hasTouch: false, reducedMotion: 'reduce', colorScheme: 'light' });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('./');
      await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
      await expect.poll(() => page.locator('.hero-image img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(page.locator('#hero-title > span')).toHaveText(['Curiosity', 'Creativity', 'Purpose']);
      for (const width of [320, 375, 390, 768, 1024, 1044, 1440]) {
        await page.setViewportSize({ width, height: width === 1044 ? 904 : width === 390 ? 844 : 900 });
        for (const scale of [1, 2]) {
          await page.evaluate(value => { document.documentElement.style.fontSize = `${value * 100}%`; }, scale);
          for (const theme of ['light', 'dark']) {
            await page.emulateMedia({ colorScheme: theme });
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
            const phase = `${width}px / ${scale * 100}% text / ${theme}`;
            const metrics = await heroGeometry(page);
            expectReadableHero(metrics, phase, scale);
            if (scale === 1 && width >= 1024) {
              expect(metrics.heading.right, phase + ': headline precedes the introduction column').toBeLessThan(metrics.lede.left);
              expect(metrics.lede.right, phase + ': introduction fills the space before the photograph').toBeLessThan(metrics.image.left);
              expect(Math.min(metrics.heading.bottom, metrics.lede.bottom, metrics.image.bottom),
                phase + ': all three columns share a row').toBeGreaterThan(Math.max(metrics.heading.top, metrics.lede.top, metrics.image.top));
              expect(metrics.identity.bottom, phase + ': identity stays above both text columns').toBeLessThanOrEqual(Math.min(metrics.heading.top, metrics.lede.top) + 1);
            } else if (scale === 1 && width >= 640) {
              expect(metrics.heading.right, phase + ': tablet introduction sits beside the headline').toBeLessThan(metrics.lede.left);
              expect(Math.min(metrics.heading.bottom, metrics.lede.bottom), phase + ': tablet text shares a row')
                .toBeGreaterThan(Math.max(metrics.heading.top, metrics.lede.top));
              expect(metrics.image.top, phase + ': tablet photograph follows both text columns')
                .toBeGreaterThanOrEqual(Math.max(metrics.heading.bottom, metrics.lede.bottom) - 1);
            }
            if (width <= 390) {
              expect(metrics.lede.top, phase + ': phone introduction follows the headline').toBeGreaterThanOrEqual(metrics.heading.bottom - 1);
              expect(metrics.image.top, phase + ': phone photograph follows the introduction').toBeGreaterThanOrEqual(metrics.lede.bottom - 1);
            }
            if (testInfo.project.name === 'Android Chrome 360' && scale === 1 && [390, 1044].includes(width)) {
              const name = `hero-${width}x${page.viewportSize().height}-${theme}.png`;
              const path = testInfo.outputPath(name);
              await page.screenshot({ path, fullPage: false });
              await testInfo.attach(name, { path, contentType: 'image/png' });
            }
          }
        }
      }
      await expect(page.locator('[data-focus-reveal] > section.portfolio-section')).toHaveCount(3);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });

  test('pending fonts leave the three hero columns readable before and after the fonts arrive', async ({ browser }) => {
    test.setTimeout(30000);
    const context = await browser.newContext({ baseURL, viewport: { width: 1044, height: 904 }, isMobile: false, reducedMotion: 'reduce' });
    let releaseFonts;
    const fontGate = new Promise(resolve => { releaseFonts = resolve; });
    try {
      const page = await context.newPage();
      const intercepted = new Set();
      await page.route(/TogetherSans-(Regular|Medium|Bold)\.woff2(?:\?.*)?$/, async route => {
        intercepted.add(route.request().url());
        await fontGate;
        await route.continue();
      });
      await page.goto('./', { waitUntil: 'domcontentloaded' });
      await expect.poll(() => intercepted.size, { message: 'Exercise a real pending font request' }).toBeGreaterThan(0);
      await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loading');
      await expect.poll(() => page.locator('.hero-image img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
      expectReadableHero(await heroGeometry(page), '1044px while webfonts are pending', 1);
      releaseFonts();
      await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
      await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
      expectReadableHero(await heroGeometry(page), '1044px after font readiness', 1);
    } finally {
      releaseFonts();
      await context.close();
    }
  });
});

test('desktop navigation, focus links and project accordions work without script errors', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('Desktop'), 'Desktop navigation is checked in each desktop browser project.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./');
  await expect(page.locator('.menu-toggle')).toBeHidden();
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  await expect(nav).toBeVisible();
  await page.goto('./#about');
  await expect(page).toHaveURL(/#about$/);
  await page.locator('#work-panel > summary').click();
  const softwareSummary = page.locator('#featured-saggart-citywest-panel > summary');
  await softwareSummary.press('Enter');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  await expect(page).toHaveURL(/#about$/);
  await softwareSummary.press('Space');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeHidden();
  // Open the section hierarchy before checking the supplementary publications.
  await page.locator('#approach-panel > summary').click();
  await page.locator('#research-section-panel > summary').click();
  const researchSummary = page.locator('.approach #research-panel > summary');
  await researchSummary.press('Enter');
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator('#research-panel > .accordion-content')).toBeVisible();
  await expect(researchSummary).toBeFocused();
  // Check full keyboard tab order in desktop mode, alongside mobile activation coverage.
  const publications = page.locator('#research-publications');
  await expect(publications.locator('a').first()).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(publications.locator('a').first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(researchSummary).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(publications).toBeHidden();
  await page.locator('#research-section-panel > summary').press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('#people-section-panel > summary')).toBeFocused();
  await expect(page.locator('#people-title')).toHaveText('Experience');
  await expect(page.locator('.background-section')).toBeVisible();
  await page.locator('#people-section-panel > summary').press('Enter');
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section')).toBeVisible();
  for (const link of await page.locator('#people .contribution-grid a').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
  }
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toBeVisible();
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.locator('#people-panel a[href*="linkedin.com"]')).toBeFocused();
  // The graphic now precedes Research and Experience inside Background.
  await expect(page.locator('.background-section .credential-list')).toHaveCount(0);
  for (const name of [
    'PhD in Sociology',
    'Diploma in Full Stack Software Development',
    'Over a decade working in the Community & Voluntary sector',
    'Co-founder of Local Community Group'
  ]) {
    await expect(page.locator('[data-credentials-venn]').getByRole('link', { name, exact: true })).toBeVisible();
  }
  await page.keyboard.press('Tab');
  await expect(page.locator('#approach-panel > .hierarchy-content > [data-section-close]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.back-to-top')).toBeFocused();
  // The inactive choices precede Background in both DOM and keyboard order.
  await page.locator('#approach-panel > summary').focus();
  await page.keyboard.press('Shift+Tab');
  const workingSummary = page.locator('#working-together-panel > summary');
  await expect(workingSummary).toBeFocused();
  await workingSummary.press('Enter');
  await expect(page.locator('#approach-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  await workingSummary.press('Space');
  await expect(page.locator('#working-together .collaboration-options')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('.back-to-top')).toBeFocused();
  await nav.getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page.locator('#featured-saggart-citywest-panel')).not.toHaveAttribute('open', '');
  const first = page.locator('#featured-saggart-citywest-panel > summary');
  const last = page.locator('#featured-allyindex-panel > summary');
  await first.press('Enter');
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  await last.press('Space');
  await expect(page.locator('#featured-allyindex-panel > .work-disclosure-body')).toBeVisible();
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  const mainImage = page.locator('#featured-saggart-citywest-panel .featured-project-image img');
  await expect(mainImage).toHaveCount(1);
  await expect.poll(() => mainImage.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator('.featured-projects')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
