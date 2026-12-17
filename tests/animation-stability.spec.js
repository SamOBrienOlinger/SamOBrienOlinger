const { test, expect } = require('@playwright/test');

// Open Background without opening Experience; the Venn is now directly inside
// Background and should animate on its first appearance.
async function openExperience(page) {
  await page.locator('#approach-panel').evaluate(panel => {
    panel.open = true;
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await expect(page.locator('#approach-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#people-section-panel')).not.toHaveAttribute('open', '');
}

test('the first completed Venn reveal stays fixed when delayed fonts arrive', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check animation stability once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let releaseFonts;
  const fontGate = new Promise(resolve => { releaseFonts = resolve; });
  const intercepted = new Set();
  await page.route(/TogetherSans-(Medium|Bold)\.woff2(?:\?.*)?$/, async route => {
    intercepted.add(route.request().url().match(/TogetherSans-(Medium|Bold)/)[1]);
    await fontGate;
    await route.continue();
  });
  await page.exposeFunction('releaseVennTestFonts', releaseFonts);
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await openExperience(page);
  // A fix may wait for fonts before revealing; the fallback lets it proceed.
  const fallback = setTimeout(releaseFonts, 6000);
  try {
    const figure = page.locator('[data-credentials-venn]');
    await figure.evaluate(diagram => diagram.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const result = await figure.evaluate(async diagram => {
      const frame = () => new Promise(requestAnimationFrame);
      const deadline = performance.now() + 20000;
      let animations = [];
      while (!animations.length) {
        if (performance.now() > deadline) throw new Error('The Venn never started its reveal');
        animations = diagram.getAnimations({ subtree: true });
        await frame();
      }
      // Wait for the actual circles, labels and overlap fades, not guessed CSS durations.
      await Promise.all(animations.map(animation => animation.finished));
      await frame();
      const labels = Array.from(diagram.querySelectorAll('[data-credential-label]'));
      const measure = () => {
        const figureBox = diagram.getBoundingClientRect();
        const relative = rect => [rect.left - figureBox.left, rect.top - figureBox.top, rect.width, rect.height];
        const boxes = { figure: [figureBox.left + scrollX, figureBox.top + scrollY, figureBox.width, figureBox.height] };
        labels.forEach((label, index) => {
          boxes[`label ${index + 1}`] = relative(label.getBoundingClientRect());
          // Text fragments catch changed wrapping/alignment inside an unchanged label box.
          const range = document.createRange();
          range.selectNodeContents(label);
          boxes[`label ${index + 1} text`] = Array.from(range.getClientRects())
            .filter(rect => rect.width > 0 && rect.height > 0).flatMap(relative);
        });
        return boxes;
      };
      const baseline = measure();
      const drift = {};
      let fontsReadyAt;
      document.fonts.ready.then(() => { fontsReadyAt = performance.now(); });
      // Preserve the first settled frame before allowing either delayed response through.
      await window.releaseVennTestFonts();
      let latest;
      do {
        await frame();
        latest = measure();
        for (const [name, before] of Object.entries(baseline)) {
          const after = latest[name];
          if (before.length !== after.length) drift[name] = 'text fragment count changed';
          else {
            const distance = Math.max(...before.map((value, index) => Math.abs(value - after[index])));
            if (distance > 1 && typeof drift[name] !== 'string') {
              drift[name] = Math.max(drift[name] || 0, distance);
            }
          }
        }
        if (performance.now() > deadline) throw new Error('Fonts did not settle during the stability check');
      } while (fontsReadyAt === undefined || performance.now() - fontsReadyAt < 1500);
      return {
        drift, baseline, latest, labelCount: labels.length,
        fontsLoaded: document.fonts.check('500 16px "Together Sans"')
          && document.fonts.check('700 16px "Together Sans"')
      };
    });
    expect([...intercepted].sort(), 'Both label font weights must exercise the delayed response').toEqual(['Bold', 'Medium']);
    expect(result.labelCount).toBe(4);
    expect(result.fontsLoaded).toBe(true);
    expect(result.drift, `Movement after the first completed reveal (CSS pixels): ${JSON.stringify(result)}`).toEqual({});
  } finally {
    clearTimeout(fallback);
    releaseFonts();
  }
});

test('stalled fonts cannot hide the diagram or shift it when they eventually arrive', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the stalled-font fallback once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let releaseFonts;
  const gate = new Promise(resolve => { releaseFonts = resolve; });
  await page.route(/TogetherSans-(Medium|Bold)\.woff2(?:\?.*)?$/, async route => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    // On small screens the native Contact menu is inside the collapsed
    // hamburger; the visible menu trigger is the essential control instead.
    await expect(page.locator('.site-header')).toHaveClass(/nav-ready/);
    const contactControl = await page.locator('.menu-toggle').isVisible()
      ? '.menu-toggle' : '#contact > summary';
    const compact = await page.evaluate(() => matchMedia('(width < 52rem)').matches);
    const description = compact ? '#approach-panel > .hierarchy-content > p'
      : '#approach-panel > summary .approach-summary-copy > p';
    const essentialSelectors = [
      ['.hero-name', 1], ['.hero-role', 1], ['#hero-title > span', 3], ['.hero .lede', 1],
      ['#work-panel > summary #software-title', 1], ['#approach-panel > summary #approach-title', 1],
      ['details[name="portfolio-focus"] > summary > .accordion-icon', 3],
      ...(compact ? [] : [[description, 1]]),
      ['#working-together-panel > summary #working-together-title', 1],
      [contactControl, 1]
    ];
    for (const [selector, count] of essentialSelectors) await expect(page.locator(selector)).toHaveCount(count);
    // The title finishes its own entrance while the font requests are still blocked.
    await expect(page.locator('#hero-title > span.is-revealing')).toHaveCount(0, { timeout: 3000 });
    expect(await page.evaluate(() => document.fonts.status)).toBe('loading');
    const essentialContent = await page.locator(essentialSelectors.map(([selector]) => selector).join(', '))
      .evaluateAll(elements => elements.map(element => {
        let readable = element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0;
        for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
          const style = getComputedStyle(ancestor);
          readable &&= style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) === 1;
        }
        return { text: element.textContent.trim(), readable };
      }));
    expect(essentialContent).toHaveLength(compact ? 13 : 14);
    expect(essentialContent.filter(element => !element.readable),
      'Identity, project choices and contact details must be readable while fonts are stalled').toEqual([]);
    await expect(page.locator('[data-credentials-venn]')).toBeHidden();
    await openExperience(page);
    // Phone descriptions are inside their panels. Verify the copy still
    // renders before the delayed fonts become available.
    await expect(page.locator(description)).toBeVisible();
    await expect(page.locator(description)).toContainText('advocacy, applied social research');
    await expect(page.locator('[data-credentials-venn]')).toBeVisible();
    const figure = page.locator('[data-credentials-venn]');
    await figure.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(() => figure.evaluate(element =>
      Array.from(element.querySelectorAll('[data-credential-label], [data-credential-circle]')).every(node =>
        Number(getComputedStyle(node).opacity) === 1)
    ), { timeout: 16000, message: 'The diagram must become readable even while the font requests are stalled' }).toBe(true);
    // Keep requests stalled until the deliberate fallback actually settles;
    // the original label entrance must then finish with its assigned circle.
    await page.evaluate(() => window.portfolioFontReady);
    await expect(page.locator('html')).toHaveClass(/font-fallback/);
    await figure.evaluate(async element => {
      await Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished));
    });
    const measure = () => figure.evaluate(element => Array.from(element.querySelectorAll('[data-credential-label]')).map(label => {
      const rect = label.getBoundingClientRect();
      return [rect.left + scrollX, rect.top + scrollY, rect.width, rect.height];
    }));
    const baseline = await measure();
    const responses = Promise.all(['Medium', 'Bold'].map(weight => page.waitForResponse(response =>
      response.url().includes(`TogetherSans-${weight}.woff2`))));
    releaseFonts();
    await responses;
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    const after = await measure();
    expect(after).toEqual(baseline);
  } finally {
    releaseFonts();
  }
});

test('completed Venn circles stay settled through height changes while an edge remains visible', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Exercise viewport changes once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await openExperience(page);
  await page.evaluate(() => window.portfolioFontReady);
  const figure = page.locator('[data-credentials-venn]');
  await figure.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => figure.evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  await figure.evaluate(async element => {
    await Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished));
  });
  // Keep the completed graphic partly visible, then mimic browser chrome changing height.
  const showEdge = fraction => figure.evaluate((element, fraction) => {
    const rect = element.querySelector('svg').getBoundingClientRect();
    window.scrollBy({ top: rect.top - (innerHeight - rect.height * fraction), behavior: 'instant' });
  }, fraction);
  await showEdge(.3);
  const observe = duration => figure.evaluate(async (element, duration) => {
    const samples = [];
    const started = performance.now();
    do {
      await new Promise(requestAnimationFrame);
      const graphic = element.querySelector('svg').getBoundingClientRect();
      samples.push({
        top: graphic.top, height: graphic.height,
        visible: Math.max(0, Math.min(graphic.bottom, innerHeight) - Math.max(graphic.top, 0)) / graphic.height,
        circles: Array.from(element.querySelectorAll('[data-credential-circle]')).map(circle => {
          const rect = circle.getBoundingClientRect();
          const style = getComputedStyle(circle);
          return {
            opacity: Number(style.opacity), transform: style.transform,
            box: [rect.left - graphic.left, rect.top - graphic.top, rect.width, rect.height]
          };
        })
      });
    } while (performance.now() - started < duration);
    return samples;
  }, duration);
  const baseline = (await observe(100)).at(-1);
  expect(baseline.visible).toBeGreaterThan(.25);
  expect(baseline.visible).toBeLessThan(.4);
  expect(baseline.circles).toHaveLength(4);
  expect(baseline.circles.map(circle => circle.opacity)).toEqual([1, 1, 1, 1]);
  const originalViewport = page.viewportSize();
  // The hero above the diagram also resizes with the viewport. Keep the
  // first frame for the stability checks, then place the edge using the
  // new geometry so we actually cross the 25% visibility threshold.
  const resize = async (height, fraction, duration) => {
    await page.setViewportSize({ ...originalViewport, height });
    const reflow = await observe(0);
    await showEdge(fraction);
    return reflow.concat(await observe(duration));
  };
  const smaller = await resize(Math.round(baseline.top + baseline.height * .1), .1, 250);
  expect(smaller.at(-1).visible, 'The graphic must remain visible below the former reset threshold').toBeGreaterThan(0);
  expect(smaller.at(-1).visible).toBeLessThan(.15);
  const restored = await resize(originalViewport.height, .3, 1200);
  expect(restored.at(-1).visible).toBeGreaterThan(.25);
  for (const sample of [...smaller, ...restored]) {
    expect(sample.visible).toBeGreaterThan(0);
    sample.circles.forEach((circle, index) => {
      const settled = baseline.circles[index];
      expect(circle.opacity, `Circle ${index + 1} faded after completing its reveal`).toBe(settled.opacity);
      expect(circle.transform, `Circle ${index + 1} restarted its movement`).toBe(settled.transform);
      circle.box.forEach((value, coordinate) => {
        expect(Math.abs(value - settled.box[coordinate]), `Circle ${index + 1} moved after completion`).toBeLessThanOrEqual(.75);
      });
    });
  }
});

test('the settled Venn never replays on return, restored history or motion changes', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check one-time reveal behaviour once per browser engine.');
  test.setTimeout(45000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ ...page.viewportSize(), height: 300 });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await openExperience(page);
  await page.evaluate(() => window.portfolioFontReady);
  const figure = page.locator('[data-credentials-venn]');
  await figure.evaluate(element => {
    element.vennAnimationStarts = 0;
    element.addEventListener('animationstart', () => { element.vennAnimationStarts++; });
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  await expect.poll(() => figure.evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  await figure.evaluate(async element => {
    await Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished));
  });
  const observe = duration => figure.evaluate(async (element, duration) => {
    const samples = [], started = performance.now();
    do {
      await new Promise(requestAnimationFrame);
      const graphic = element.querySelector('svg').getBoundingClientRect();
      samples.push({
        starts: element.vennAnimationStarts,
        opacity: Array.from(element.querySelectorAll('[data-credential-circle], [data-credential-label], [data-overlap-circles]'))
          .map(node => Number(getComputedStyle(node).opacity)),
        circles: Array.from(element.querySelectorAll('[data-credential-circle]')).map(circle => {
          const rect = circle.getBoundingClientRect();
          return [rect.left - graphic.left, rect.top - graphic.top, rect.width, rect.height];
        })
      });
    } while (performance.now() - started < duration);
    return samples;
  }, duration);
  const baseline = (await observe(50)).at(-1);
  expect(baseline.starts, 'The first visit must exercise real entrance animations').toBeGreaterThan(0);
  expect(baseline.opacity.every(opacity => opacity === 1)).toBe(true);
  const samples = [];
  const record = async (stage, duration) => {
    for (const sample of await observe(duration)) samples.push({ stage, ...sample });
  };
  // Scroll out of the short viewport while keeping Background open. Selecting
  // Projects would close it and test a different interaction.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(figure).not.toBeInViewport();
  await record('fully outside viewport', 150);
  await figure.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(figure).toBeInViewport({ ratio: .25 });
  await record('returned to viewport', 1200);
  // Exercise the real restoration handler without depending on CI bfcache eligibility.
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await record('persisted pageshow', 1200);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await record('reduced motion', 150);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await record('motion re-enabled', 1200);
  for (const sample of samples) {
    expect(sample.starts, `${sample.stage}: a completed animation restarted`).toBe(baseline.starts);
    expect(sample.opacity, `${sample.stage}: settled circles, labels or overlaps faded`).toEqual(baseline.opacity);
    sample.circles.forEach((circle, index) => circle.forEach((value, coordinate) => {
      expect(Math.abs(value - baseline.circles[index][coordinate]),
        `${sample.stage}: circle ${index + 1} moved after completion`).toBeLessThanOrEqual(.75);
    }));
  }
});

test('dropdowns expand gradually while native state and reduced motion remain intact', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.dropdownMotionCalls = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      if (this.matches('.dropdown-opening, .dropdown-closing')) {
        window.dropdownMotionCalls.push({
          target: this.id || this.parentElement.id,
          duration: options.duration,
          start: Number.parseFloat(frames[0].height),
          end: Number.parseFloat(frames[1].height)
        });
      }
      return animation;
    };
  });
  await page.goto('./');
  await page.evaluate(() => window.portfolioFontReady);
  const calls = () => page.evaluate(() => window.dropdownMotionCalls);
  const checkExpansion = async (target, body, duration, previousHeight) => {
    await expect.poll(async () => (await calls()).filter(call => call.target === target).length)
      .toBeGreaterThan(0);
    const call = (await calls()).filter(entry => entry.target === target).at(-1);
    expect(call.duration).toBe(duration);
    if (previousHeight) expect(Math.abs(call.start - previousHeight)).toBeLessThanOrEqual(1);
    else expect(call.start).toBeLessThan(call.end);
    await expect(body).not.toHaveClass(/dropdown-opening/);
    await expect(body).toBeVisible();
    expect(await body.evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThan(1);
  };

  const menu = page.locator('.menu-toggle');
  const mobile = await menu.isVisible();
  if (mobile) {
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await checkExpansion('site-nav', page.locator('#site-nav'), 440);
  }
  const contact = page.locator('#contact');
  await contact.locator(':scope > summary').click();
  await expect(contact).toHaveAttribute('open', '');
  await checkExpansion('contact', contact.locator(':scope > .contact-dropdown'), 440);
  await contact.locator(':scope > summary').press('Escape');
  await expect(contact).not.toHaveAttribute('open', '');
  await expect(contact.locator(':scope > .contact-dropdown')).toBeHidden();
  if (mobile) {
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }

  const work = page.locator('#work-panel');
  // Sample before the first paint, independent of how quickly CI drives the next action.
  await work.evaluate(panel => {
    panel.querySelector('summary').addEventListener('click', () => {
      window.firstPanelFrame = new Promise(resolve => requestAnimationFrame(() => {
        const body = panel.querySelector(':scope > .hierarchy-content');
        resolve({
          first: !panel.parentElement.previousElementSibling,
          animating: body.classList.contains('dropdown-opening'),
          partial: body.getBoundingClientRect().height < body.scrollHeight
        });
      }));
    }, { once: true });
  });
  await work.locator(':scope > summary').click();
  await expect(work).toHaveAttribute('open', '');
  expect(await page.evaluate(() => window.firstPanelFrame)).toEqual({
    first: true, animating: true, partial: true
  });
  await checkExpansion('work-panel', work.locator(':scope > .hierarchy-content'), 660);
  const project = page.locator('#featured-stopped-both-sides-panel');
  await project.locator(':scope > summary').click();
  await expect(project).toHaveAttribute('open', '');
  await checkExpansion('featured-stopped-both-sides-panel', project.locator(':scope > .work-disclosure-body'), 520);

  for (const id of ['approach-panel', 'working-together-panel']) {
    const panel = page.locator('#' + id);
    const summary = panel.locator(':scope > summary');
    const previousHeight = await page.evaluate(() =>
      document.querySelector('[name="portfolio-focus"][open] > .hierarchy-content')?.getBoundingClientRect().height);
    await summary.press('Enter');
    await checkExpansion(id, panel.locator(':scope > .hierarchy-content'), 660, previousHeight);
    await expect(page.locator('[name="portfolio-focus"][open]')).toHaveCount(1);
    await summary.press('Space');
    await expect(panel).not.toHaveAttribute('open', '');
    const collapse = (await calls()).filter(call => call.target === id).at(-1);
    expect(collapse.duration).toBe(340);
    expect(collapse.start).toBeGreaterThan(collapse.end);
    await expect(page.locator('.dropdown-closing')).toHaveCount(0);
    await expect(summary).toBeFocused();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const count = (await calls()).length;
  await work.locator(':scope > summary').click();
  await project.locator(':scope > summary').click();
  await project.locator(':scope > summary').click();
  await expect(project).toHaveAttribute('open', '');
  await expect(project.locator(':scope > .work-disclosure-body')).toBeVisible();
  await expect(page.locator('.dropdown-opening')).toHaveCount(0);
  expect((await calls()).length).toBe(count);

  // Fragment navigation exposes content immediately, rather than scrolling to
  // a moving target during an opening animation.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./?motion-regression=1#approach');
  await expect(page.locator('#approach-panel')).toHaveAttribute('open', '');
  await expect(page.locator('.background-section')).toBeVisible();
  expect(await calls()).toEqual([]);
});

test('main panel motion reverses on repeat activation and keeps closing content out of the tab order', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./#work');
  const summary = page.locator('#work-panel > summary');
  const body = page.locator('#work-panel > .hierarchy-content');
  // Pause the collapse so a slow runner can exercise the exact midpoint.
  await body.evaluate(element => {
    const animate = element.animate.bind(element);
    element.animate = (frames, options) => {
      const animation = animate(frames, options);
      animation.pause();
      animation.currentTime = options.duration / 2;
      delete element.animate;
      return animation;
    };
  });
  await summary.press('Enter');
  await expect(body).toHaveClass(/dropdown-closing/);
  await expect(body).toHaveJSProperty('inert', true);
  await page.keyboard.press('Tab');
  expect(await body.evaluate(element => element.contains(document.activeElement))).toBe(false);
  await summary.press('Enter');
  await expect(body).not.toHaveClass(/dropdown-(opening|closing)/);
  await expect(body).toHaveJSProperty('inert', false);
  await expect(body).toBeVisible();
  expect(await page.locator('[data-focus-reveal]').evaluate(stack => stack.style.minHeight)).toBe('');
});

test('all three main headings stay still throughout opening, switching and closing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.evaluate(async () => {
    await window.portfolioFontReady;
    const headings = [...document.querySelectorAll('details[name="portfolio-focus"] > summary')];
    const measure = () => headings.flatMap(heading => {
      const box = heading.getBoundingClientRect();
      return [box.left, box.top + scrollY, box.width, box.height];
    });
    const baseline = measure();
    window.cardDrift = 0;
    function sample() {
      const delta = measure().map((n, i) => Math.abs(n - baseline[i]));
      window.cardDrift = Math.max(window.cardDrift, ...delta);
      window.cardFrame = requestAnimationFrame(sample);
    }
    sample();
  });
  for (const id of ['work', 'approach', 'working-together', 'working-together']) {
    await page.locator('#' + id + '-panel > summary').click();
    await expect(page.locator('.dropdown-opening, .dropdown-closing')).toHaveCount(0);
  }
  expect(await page.evaluate(() => {
    cancelAnimationFrame(window.cardFrame);
    return window.cardDrift;
  })).toBeLessThanOrEqual(1);
  await expect(page.locator('details[name="portfolio-focus"][open]')).toHaveCount(0);
});
