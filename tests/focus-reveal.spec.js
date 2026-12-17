const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

const stackSelector = '[data-focus-reveal]';
const sectionSelector = ':scope > section.portfolio-section';
const panelSelector = `${stackSelector} > section.portfolio-section > .hierarchy-panel`;
const panelIds = ['work-panel', 'approach-panel', 'working-together-panel'];

test.beforeEach(({}, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Exercise the complete layout matrix once per browser engine.');
});

async function expectClearCards(page, phase) {
  const layout = await page.locator(panelSelector).evaluateAll(cards => {
    const boxes = cards.map(card => card.getBoundingClientRect());
    return {
      count: cards.length,
      gaps: boxes.flatMap((box, index) => boxes.slice(index + 1).map(next =>
        Math.max(next.left - box.right, box.left - next.right, next.top - box.bottom, box.top - next.bottom))),
      readable: cards.every(card => getComputedStyle(card).opacity === '1'
        && getComputedStyle(card).visibility === 'visible'),
      animations: cards.reduce((count, card) => count + card.getAnimations().length, 0),
      positiveArea: boxes.every(box => box.width > 0 && box.height > 0),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(layout.count, phase).toBe(3);
  expect(layout.positiveArea, phase).toBe(true);
  expect(Math.min(...layout.gaps), `${phase}: cards cover one another: ${JSON.stringify(layout)}`).toBeGreaterThan(0);
  expect(layout.readable, `${phase}: a card is hidden`).toBe(true);
  expect(layout.animations, `${phase}: the fallback should be static`).toBe(0);
  expect(layout.overflow, `${phase}: horizontal page overflow`).toBeLessThanOrEqual(1);
}

async function checkStaticMatrix(page) {
  await page.goto('./#about');
  if (await page.evaluate(() => Boolean(window.portfolioFontReady))) {
    await page.evaluate(() => window.portfolioFontReady);
  } else {
    // Keep no-script geometry checks independent of an in-page promise that
    // Firefox cannot settle while scripting is disabled.
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
  }
  await expect(page.locator('#software-title, #approach-title, #working-together-title'))
    .toHaveText(['Projects', 'Background', 'Working together']);
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toHaveCount(1);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const size of ['100%', '200%']) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
      const phase = `${width}px / ${size} text`;
      await expectClearCards(page, `${phase}, closed`);
      // Each selection replaces the active primary panel; nested disclosures
      // remain independent within Background.
      for (const id of panelIds) {
        await page.locator(`#${id} > summary .accordion-icon`).click();
        await expect(page.locator(`#${id}`)).toHaveAttribute('open', '');
        await expect(page.locator(panelSelector + '[open]')).toHaveCount(1);
        await expectClearCards(page, `${phase}, opened ${id}`);
        if (id === 'approach-panel') {
          for (const nested of ['research-section-panel', 'people-section-panel']) {
            await page.locator('#' + nested + ' > summary').click();
            await expect(page.locator('#' + nested + ' > .hierarchy-content')).toBeVisible();
            await expectClearCards(page, phase + ', nested ' + nested);
          }
          for (const nested of ['people-section-panel', 'research-section-panel']) {
            await page.locator('#' + nested + ' > summary').press('Enter');
            await expect(page.locator('#' + nested + ' > .hierarchy-content')).toBeHidden();
          }
        }
        await page.locator(`#${id} > summary`).press('Enter');
        await expect(page.locator(`#${id}`)).not.toHaveAttribute('open', '');
        await expect(page.locator(panelSelector + '[open]')).toHaveCount(0);
        await expectClearCards(page, `${phase}, closed ${id}`);
      }
    }
  }
}

test('reduced-motion cards stay separate when closed, expanded and enlarged at every layout width', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await checkStaticMatrix(page);
});

test('without JavaScript all cards remain readable, separate and natively expandable', async ({ browser }) => {
  test.setTimeout(60000);
  const context = await browser.newContext({
    baseURL: baseURL, viewport: { width: 320, height: 900 },
    javaScriptEnabled: false, reducedMotion: 'no-preference'
  });
  try {
    await checkStaticMatrix(await context.newPage());
  } finally {
    await context.close();
  }
});

for (const width of [320, 768, 1440]) {
  for (const textSize of ['100%', '200%']) {
    test(`cards stay visible and never overlap during scrolling at ${width}px with ${textSize} text`, async ({ page }) => {
      test.setTimeout(45000);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.setViewportSize({ width, height: 480 });
      await page.goto('./');
      await page.evaluate(async size => {
        document.documentElement.style.fontSize = size;
        await (window.portfolioFontReady || document.fonts.ready);
      }, textSize);
      const stack = page.locator(stackSelector);
      const result = await stack.evaluate(async element => {
        const sections = Array.from(element.querySelectorAll(':scope > section.portfolio-section'));
        const cards = sections.map(section => section.querySelector(':scope > .hierarchy-panel'));
        const frame = () => new Promise(requestAnimationFrame);
        const layout = () => sections.flatMap(section => {
          const box = section.getBoundingClientRect();
          return [box.top + scrollY, box.height];
        });
        const originalLayout = layout(), animated = new Set();
        const result = { minGap: Infinity, minOpacity: 1, layoutDrift: 0, settledDrift: 0, frames: 0, movingFrames: 0 };
        let stopped = false, frameId;
        const sample = () => {
          const boxes = cards.map(card => card.getBoundingClientRect());
          result.minGap = Math.min(result.minGap, ...boxes.flatMap((box, index) => boxes.slice(index + 1).map(next =>
            Math.max(next.left - box.right, box.left - next.right, next.top - box.bottom, box.top - next.bottom))));
          result.minOpacity = Math.min(result.minOpacity, ...cards.map(card => Number(getComputedStyle(card).opacity)));
          result.layoutDrift = Math.max(result.layoutDrift, ...layout().map((value, index) => Math.abs(value - originalLayout[index])));
          cards.forEach((card, index) => { if (card.getAnimations().length) animated.add(index); });
          if (cards.some(card => card.getAnimations().some(animation => animation.playState === 'running'))) result.movingFrames++;
          result.frames++;
          if (!stopped) frameId = requestAnimationFrame(sample);
        };
        sample();
        try {
          for (let index = 0; index < cards.length; index++) {
            sections[index].scrollIntoView({ block: 'center', behavior: 'instant' });
            // An entrance is optional. Sample the actual movement without
            // requiring content to start off-screen or become transparent.
            await frame();
            await frame();
            await Promise.all(cards[index].getAnimations().map(animation => animation.finished));
          }
          const settled = cards.flatMap(card => {
            const box = card.getBoundingClientRect();
            return [box.top + scrollY, box.width, box.height];
          });
          const until = performance.now() + 1200;
          while (performance.now() < until) {
            await frame();
            const current = cards.flatMap(card => {
              const box = card.getBoundingClientRect();
              return [box.top + scrollY, box.width, box.height];
            });
            result.settledDrift = Math.max(result.settledDrift, ...current.map((value, index) => Math.abs(value - settled[index])));
          }
        } finally {
          stopped = true;
          cancelAnimationFrame(frameId);
        }
        return { ...result, animatedCards: animated.size,
          finalOpacity: cards.map(card => Number(getComputedStyle(card).opacity)) };
      });
      const diagnostics = JSON.stringify(result);
      expect(result.finalOpacity, 'Every completed card must remain readable').toEqual([1, 1, 1]);
      expect(result.frames, 'Observe the layout across real animation frames').toBeGreaterThan(1);
      expect(result.minOpacity, 'Essential content must remain visible during any entrance').toBe(1);
      expect(result.minGap, `Cards touched or overlapped during an entrance: ${diagnostics}`).toBeGreaterThan(0);
      expect(result.layoutDrift, `An entrance changed the reserved layout: ${diagnostics}`).toBeLessThanOrEqual(1);
      expect(result.settledDrift, `Cards moved after their entrances finished: ${diagnostics}`).toBeLessThanOrEqual(1);
    });
  }
}

test('completed cards and Venn stay fixed when scrolling away and returning', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: page.viewportSize().width, height: 480 });
  await page.goto('./');
  await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
  const stack = page.locator(stackSelector), diagram = page.locator('[data-credentials-venn]');
  for (const section of await stack.locator(sectionSelector).all()) {
    await section.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const card = section.locator(':scope > .hierarchy-panel');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await card.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished)); });
  }
  // The diagram is directly within Background, independently of Experience.
  await page.locator('#approach-panel').evaluate(panel => { panel.open = true; });
  await expect(page.locator('#approach-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#people-section-panel')).not.toHaveAttribute('open', '');
  await diagram.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await diagram.evaluate(async element => { await Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)); });
  const result = await page.evaluate(async () => {
    const stack = document.querySelector('[data-focus-reveal]');
    const cards = Array.from(stack.querySelectorAll(':scope > section.portfolio-section > .hierarchy-panel'));
    const diagram = document.querySelector('[data-credentials-venn]');
    const geometry = () => [document.documentElement.scrollHeight, ...[...cards, diagram].flatMap(element => {
      const box = element.getBoundingClientRect();
      return [box.top + scrollY, box.left + scrollX, box.width, box.height];
    })];
    const baseline = geometry();
    const report = { drift: 0, minGap: Infinity, restarted: 0, faded: false, samples: 0 };
    const onStart = () => { report.restarted++; };
    stack.addEventListener('animationstart', onStart);
    diagram.addEventListener('animationstart', onStart);
    try {
      for (const destination of [null, stack, diagram]) {
        if (destination) destination.scrollIntoView({ block: 'center', behavior: 'instant' });
        else window.scrollTo({ top: 0, behavior: 'instant' });
        const until = performance.now() + 1500;
        while (performance.now() < until) {
          await new Promise(requestAnimationFrame);
          report.drift = Math.max(report.drift, ...geometry().map((value, index) => Math.abs(value - baseline[index])));
          const boxes = cards.map(card => card.getBoundingClientRect());
          report.minGap = Math.min(report.minGap, ...boxes.flatMap((box, index) => boxes.slice(index + 1).map(next =>
            Math.max(next.left - box.right, box.left - next.right, next.top - box.bottom, box.top - next.bottom))));
          const visibleContent = [...cards, ...diagram.querySelectorAll('[data-credential-circle], [data-credential-label], [data-overlap-circles]')];
          report.faded ||= visibleContent.some(element => Number(getComputedStyle(element).opacity) !== 1);
          report.samples++;
        }
      }
    } finally {
      stack.removeEventListener('animationstart', onStart);
      diagram.removeEventListener('animationstart', onStart);
    }
    return report;
  });
  expect(result.samples).toBeGreaterThan(1);
  expect(result.minGap).toBeGreaterThan(0);
  expect(result.restarted, 'Returning must not restart a completed entrance').toBe(0);
  expect(result.faded, 'Settled cards and diagram must remain visible').toBe(false);
  expect(result.drift, `Completed card/Venn geometry changed: ${JSON.stringify(result)}`).toBeLessThanOrEqual(1);
});
