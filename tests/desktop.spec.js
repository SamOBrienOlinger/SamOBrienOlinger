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
    const actions = box(copy.querySelector('.hero-project-actions'));
    const boxes = [headingBox, ledeBox, actions, imageBox, identityBox];
    const wordBoxes = Array.from(heading.children, box);
    const gap = (a, b) => Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
    return {
      heading: headingBox, lede: ledeBox, image: imageBox, identity: identityBox, actions,
      viewportHeight: innerHeight, viewportWidth,
      paragraphGap: box(lede.lastElementChild).top - box(lede.firstElementChild).bottom,
      readable: [...textElements, photograph].every(readable),
      contained: boxes.every(rect => rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
        && rect.left >= -1 && rect.right <= viewportWidth + 1 && rect.width > 0 && rect.height > 0),
      separate: boxes.every((rect, index) => boxes.slice(index + 1).every(next => gap(rect, next) >= -1)),
      textFits,
      wordsInRow: wordBoxes.length === 3 && wordBoxes.slice(1).every((rect, index) =>
        Math.abs(rect.top - wordBoxes[0].top) < 1 && rect.left > wordBoxes[index].right),
      wordsSeparate: wordBoxes.every((rect, index) => wordBoxes.slice(index + 1).every(next => gap(rect, next) >= -1)),
      wordsStacked: wordBoxes.length === 3 && wordBoxes.slice(1).every((rect, index) =>
        rect.top >= wordBoxes[index].bottom - 1),
      wordsIntact: Array.from(heading.children).every(word => {
        const range = document.createRange();
        range.selectNodeContents(word);
        return range.getClientRects().length === 1;
      }),
      paragraphFont: parseFloat(getComputedStyle(lede).fontSize),
      headingFont: parseFloat(getComputedStyle(heading).fontSize),
      uncropped: photograph.complete && photograph.naturalWidth > 0 && getComputedStyle(photograph).objectFit === 'contain'
        && Math.abs(imageBox.width / imageBox.height - photograph.naturalWidth / photograph.naturalHeight) < .01,
      noOverflow: document.documentElement.scrollWidth <= viewportWidth + 1
    };
  });
}

function expectReadableHero(metrics, phase, scale) {
  for (const property of ['readable', 'contained', 'separate', 'textFits', 'uncropped', 'noOverflow', 'wordsSeparate']) {
    expect(metrics[property], `${phase}: ${property}; ${JSON.stringify(metrics)}`).toBe(true);
  }
  if (scale === 1) expect(metrics.wordsIntact, phase + ': keep each word intact').toBe(true);
  if (metrics.viewportWidth < 512) {
    // At enlarged text sizes the words can wrap to preserve readability.
    if (scale === 1) expect(metrics.wordsInRow, phase + ': one-line phone headline').toBe(true);
    expect(metrics.heading.top - metrics.identity.bottom, phase + ': byline space').toBeGreaterThanOrEqual(9);
    expect(metrics.lede.top - metrics.heading.bottom, phase + ': headline space').toBeGreaterThanOrEqual(9);
    expect(metrics.paragraphGap, phase + ': paragraph space').toBeGreaterThanOrEqual(7);
    expect(metrics.actions.top - metrics.lede.bottom, phase + ': action space').toBeGreaterThanOrEqual(11);
    expect(metrics.image.top - metrics.actions.bottom, phase + ': photo space').toBeGreaterThanOrEqual(11);
  } else {
    expect(metrics.wordsStacked, phase + ': stacked headline on wider layouts').toBe(true);
  }
  expect(metrics.paragraphFont, phase + ': paragraph remains readable without shrinking enlarged text').toBeGreaterThanOrEqual(15 * scale);
  expect(metrics.headingFont, phase + ': headline keeps its emphasis when text grows').toBeGreaterThanOrEqual(30 * scale);
}

test.describe('headline, introduction and whale photograph', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
      'Check the hero width, text-size and theme matrix once per browser engine.');
  });

  test('the complete photograph sits beside the introduction only when both fit', async ({ browser }, testInfo) => {
    test.setTimeout(90000);
    const context = await browser.newContext({ baseURL, isMobile: false, hasTouch: false, reducedMotion: 'reduce', colorScheme: 'light' });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('./');
      await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
      await expect.poll(() => page.locator('.hero-image img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(page.locator('#hero-title > span')).toHaveText(['Creativity', 'with', 'Purpose']);
      for (const [width, height] of [[320, 568], [375, 639], [375, 667], [393, 670], [390, 844], [430, 932], [568, 320], [812, 375],
        [768, 900], [1024, 768], [1044, 904], [1120, 768], [1280, 650], [1366, 768], [1440, 900], [1758, 832]]) {
        await page.setViewportSize({ width, height });
        for (const scale of [1, 2]) {
          await page.evaluate(value => { document.documentElement.style.fontSize = `${value * 100}%`; }, scale);
          for (const theme of ['light', 'dark']) {
            await page.emulateMedia({ colorScheme: theme });
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
            const phase = `${width}×${height}px / ${scale * 100}% text / ${theme}`;
            const metrics = await heroGeometry(page);
            expectReadableHero(metrics, phase, scale);
            expect(metrics.heading.top, phase + ': headline follows identity').toBeGreaterThanOrEqual(metrics.identity.bottom - 1);
            if (scale === 1 && width >= 568 && height <= 576) {
              expect(metrics.lede.left, phase + ': landscape introduction beside headline').toBeGreaterThan(metrics.heading.right);
              expect(metrics.actions.left, phase + ': landscape actions beside headline').toBeGreaterThan(metrics.heading.right);
            } else {
              expect(metrics.lede.top, phase + ': introduction follows the headline').toBeGreaterThanOrEqual(metrics.heading.bottom - 1);
            }
            expect(metrics.actions.top, phase).toBeGreaterThanOrEqual(metrics.lede.bottom - 1);
            if (scale === 1 && width >= 1120 && height >= 736) {
              expect(metrics.image.left, phase).toBeGreaterThan(metrics.actions.right);
              expect(metrics.image.top, phase).toBeLessThan(metrics.heading.bottom);
              expect(metrics.actions.bottom, phase).toBeLessThanOrEqual(height);
            } else {
              expect(metrics.image.top, phase + ': stacked photo follows both actions').toBeGreaterThanOrEqual(metrics.actions.bottom - 1);
            }
            if (scale === 1) {
              await expect.poll(async () => (await heroGeometry(page)).image.bottom,
                { message: phase + ': photograph fits within the initial viewport' }).toBeLessThanOrEqual(height + 1);
            }
            const capture = (testInfo.project.name === 'Android Chrome 360' && [390, 1044].includes(width))
              || (testInfo.project.name === 'iOS WebKit 375' && [375, 568, 812].includes(width))
              || (testInfo.project.name === 'Desktop Firefox' && width === 320);
            if (capture && scale === 1) {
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

  test('scrolling and height-only toolbar changes keep the phone photograph in place', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    const measure = () => page.locator('.hero-image img').evaluate(async image => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = image.getBoundingClientRect();
      return {
        width: rect.width, height: rect.height, left: rect.left, top: rect.top + scrollY,
        projects: document.querySelector('#selected-projects').getBoundingClientRect().top + scrollY
      };
    });
    for (const width of [320, 375, 393, 430]) {
      await page.setViewportSize({ width, height: 700 });
      await page.evaluate(() => scrollTo(0, 0));
      const before = await measure();
      expect(before.width).toBeGreaterThanOrEqual(width * .8);
      for (const [height, scroll] of [[760, 150], [667, 260], [568, 180], [700, 0]]) {
        await page.evaluate(top => scrollTo(0, top), scroll);
        await page.setViewportSize({ width, height });
        const after = await measure();
        if (scroll) expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
        for (const key of Object.keys(before)) {
          expect(Math.abs(after[key] - before[key]), `${width}×${height} ${key}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('pending fonts leave the stacked hero readable before and after the fonts arrive', async ({ browser }) => {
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
  // Working together always follows the end of Background in the tab order.
  const workingSummary = page.locator('#working-together-panel > summary');
  await expect(workingSummary).toBeFocused();
  await workingSummary.press('Enter');
  await expect(page.locator('#approach-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  await workingSummary.press('Space');
  await expect(page.locator('#working-together .collaboration-options')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('.footer-qr')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.back-to-top')).toBeFocused();
  await nav.getByRole('link', { name: 'All projects', exact: true }).click();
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
