const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

async function expectNoOverflow(page) {
  const metrics = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width);
}

test('mobile navigation and project layouts remain usable', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Creativity with Purpose', level: 1, exact: true })).toBeVisible();
  await expectNoOverflow(page);
  const menu = page.locator('.menu-toggle');
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  const boxes = await page.locator('.menu-toggle, .theme-toggle, #site-nav > a, #contact > summary').evaluateAll(elements => elements
    .filter(element => element.getBoundingClientRect().width > 0)
    .map(element => ({ label: element.textContent.trim() || element.getAttribute('aria-label'), width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height })));
  for (const box of boxes) {
    expect(box.width, box.label + ' width').toBeGreaterThanOrEqual(44);
    expect(box.height, box.label + ' height').toBeGreaterThanOrEqual(44);
  }
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  for (const name of ['Home', 'All projects', 'Background', 'Working together']) {
    await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await expect(page.locator('#contact > summary')).toBeVisible();
  await nav.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#work')).toBeFocused();
  await expect(page.locator('#work-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#software-panel')).toHaveCount(0);
  await expect(page.locator('.featured-project').first()).toBeVisible();
  await expect(page.locator('.featured-projects .featured-disclosure')).toHaveCount(7);
  await expect(page.locator('.featured-projects .featured-disclosure[open]')).toHaveCount(0);
  await page.locator('#featured-saggart-citywest-panel > summary').click();
  await expect(page.locator('#featured-saggart-citywest-panel > .work-disclosure-body')).toBeVisible();
  await expectNoOverflow(page);
  await menu.click();
  await nav.getByRole('link', { name: 'Working together', exact: true }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page).toHaveURL(/#working-together$/);
  await expect(page.locator('#working-together')).toBeFocused();
  await expect(page.locator('#working-together-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  await expectNoOverflow(page);
});

test('the theme control stays inside the mobile menu and Escape returns focus from it', async ({ page }) => {
  await page.goto('./');
  const menu = page.locator('.menu-toggle');
  const theme = page.locator('#site-nav .theme-toggle');
  await expect(page.locator('.theme-toggle')).toHaveCount(1);
  await expect(theme).toHaveCount(1);
  await expect(theme).toBeHidden();
  await expect(menu).toHaveAccessibleName('Menu');
  await menu.click();
  await expect(theme).toBeVisible();
  await theme.focus();
  await expect(theme).toBeFocused();
  await theme.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeFocused();
  await expect(theme).toBeHidden();
});

test('focus cards and contact actions are readable at normal and enlarged text sizes', async ({ page }) => {
  await page.goto('./#about');
  const diagram = page.getByRole('group', { name: 'Areas of focus' });
  await expect(diagram).toBeVisible();
  await expect(diagram.locator('#software-title, #approach-title, #working-together-title')).toHaveText(['Projects', 'Background', 'Working together']);
  await page.locator('#approach-panel > summary').click();
  await expect(diagram.locator('#research-title, #people-title')).toHaveText(['Research', 'Experience']);
  await expect(diagram.locator('#research-section-panel > summary')).toBeVisible();
  await expect(diagram.locator('#people-section-panel > summary')).toBeVisible();
  for (const size of ['100%', '200%']) {
    await page.evaluate(value => document.documentElement.style.fontSize = value, size);
    const labelsFit = await diagram.locator('.focus-overview > summary:visible').evaluateAll(elements => elements.every(element => {
      const rect = element.getBoundingClientRect();
      return rect.width >= 44 && rect.height >= 44 && element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1;
    }));
    expect(labelsFit).toBe(true);
    const menuToggle = page.locator('.menu-toggle');
    if (await menuToggle.isVisible() && await menuToggle.getAttribute('aria-expanded') !== 'true') await menuToggle.click();
    if (!await page.locator('#contact').evaluate(element => element.open)) await page.locator('#contact > summary').click();
    await expect(page.locator('#contact .contact-actions')).toBeVisible();
    await expect(page.locator('#contact .contact-actions a')).toHaveCount(2);
    const contactActions = await page.locator('#contact .contact-actions a').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { label: element.textContent.trim(), width: rect.width, height: rect.height,
        fits: element.scrollWidth <= element.clientWidth + 1
          && rect.left >= 0 && rect.right <= document.documentElement.clientWidth + 1 };
    }));
    for (const action of contactActions) {
      expect(action.width, `${size}: ${JSON.stringify(action)}`).toBeGreaterThanOrEqual(44);
      expect(action.height, `${size}: ${JSON.stringify(action)}`).toBeGreaterThanOrEqual(44);
      expect(action.fits, `${size}: ${JSON.stringify(action)}`).toBe(true);
    }
    await expectNoOverflow(page);
  }
});

test('every project keeps one main image and a live link without mobile overflow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  const projects = ["stopped-both-sides","saggart-citywest","spoodlespace","journeys-to-ireland","allyindex","beaver","yellowknife"];
  await expect(page.locator('#work .project-gallery')).toHaveCount(0);
  for (const [index, project] of projects.entries()) {
    const card = page.locator(`[aria-labelledby="featured-${project}"]`);
    await card.locator('.featured-disclosure > summary').click();
    await expect(card.locator('.work-disclosure-body')).toBeVisible();
    const mainImage = card.locator('.featured-project-image img');
    await expect(mainImage).toHaveCount(1);
    await mainImage.scrollIntoViewIfNeeded();
    await expect.poll(() => mainImage.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
    const response = await page.request.get(await mainImage.getAttribute('src'));
    expect(response.ok(), `${project}: main image`).toBe(true);
    expect(response.headers()['content-type']).toMatch(/^image\//);
    const liveLink = card.locator('.project-links a.text-link');
    await expect(liveLink).toHaveCount(1);
    await expect(liveLink).toHaveAttribute('href', /^https:\/\//);
    const box = await liveLink.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
    await expectNoOverflow(page);
    await card.locator('.featured-disclosure > summary').click();
  }
  const allyIndex = page.locator('#featured-allyindex-panel');
  await expect(allyIndex.locator('a.featured-project-image')).toHaveAttribute('href', 'https://allyindex.socialfabricsoftware.com/');
  await expect(allyIndex.locator('.project-links a.text-link')).toHaveAttribute('href', 'https://allyindex.socialfabricsoftware.com/');
  const repositoryLinks = page.locator('.featured-project .project-links a[href*="github.com/"]');
  await expect(repositoryLinks).toHaveText(['View team code']);
  await expect(repositoryLinks).toHaveAttribute('href', 'https://github.com/declan444/24-7-hackathon-team9');
});

test('theme and menu work when preference storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('Storage blocked'); };
    Storage.prototype.setItem = () => { throw new Error('Storage blocked'); };
  });
  await page.goto('./');
  const root = page.locator('html');
  const initialTheme = await root.getAttribute('data-theme');
  const menu = page.locator('.menu-toggle');
  await menu.click();
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  await expect(root).toHaveAttribute('data-theme', initialTheme === 'dark' ? 'light' : 'dark');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
});

test('navigation remains available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
  const page = await context.newPage();
  await page.goto(baseURL);
  await expect(page.getByRole('navigation', { name: 'Primary', exact: true })).toBeVisible();
  await expect(page.locator('.menu-toggle')).toBeHidden();
  await expect(page.locator('#work-panel > .hierarchy-content')).toBeHidden();
  await page.locator('#work-panel > summary').click();
  await expect(page.locator('.featured-projects')).toBeVisible();
  await expect(page.locator('.featured-projects .featured-disclosure')).toHaveCount(7);
  await page.locator('#featured-saggart-citywest-panel > summary').click();
  await expect(page.locator('#featured-saggart-citywest-panel .project-links a.text-link')).toBeVisible();
  await expect(page.locator('.publication-cover')).toHaveCount(8);
  await expect(page.locator('#approach-panel > .hierarchy-content')).toBeHidden();
  await expect(page.locator('.background-section')).toBeHidden();
  await page.locator('#approach-panel > summary').click();
  await expect(page.locator('#work-panel')).not.toHaveAttribute('open', '');
  await page.locator('#research-section-panel > summary').click();
  await expect(page.locator('#research-publications')).toBeHidden();
  await page.locator('#research-panel > summary').click();
  await expect(page.locator('#research-publications')).toBeVisible();
  await expect(page.locator('.background-section')).toBeVisible();
  await page.locator('#people-section-panel > summary').click();
  await expect(page.locator('#people-panel > a')).toBeVisible();
  await expect(page.locator('#people-title')).toHaveText('Experience');
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section')).toBeVisible();
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section .credential-list')).toHaveCount(0);
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section [data-credentials-venn]')).toBeVisible();
  await expect(page.locator('#working-together .collaboration-options')).toBeHidden();
  await page.locator('#working-together-panel > summary').click();
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  await expect(page.locator('#working-together .collaboration-options li')).toHaveCount(4);
  await expect(page.locator('#approach-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toBeVisible();
  // Native exclusivity hides the other panel without losing its nested state.
  await page.locator('#approach-panel > summary').click();
  await expect(page.locator('#working-together-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toBeVisible();
  await expect(page.locator('#research-publications .publication').first()).toBeVisible();
  await expect(page.locator('.publication').last()).toBeVisible();
  await expectNoOverflow(page);
  await context.close();
});

test('layout reflows from a small phone to desktop', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the desktop layout once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  await page.locator('#featured-saggart-citywest-panel > summary').click();
  for (const width of [320, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoOverflow(page);
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const lede = box('.hero .lede');
      const heroImage = box('.hero-image');
      const projectImage = box('#featured-saggart-citywest-panel .featured-project-image');
      const projectCopy = box('#featured-saggart-citywest-panel .featured-project-copy');
      return {
        heroBelowText: heroImage.top >= lede.bottom - 1,
        heroBesideText: heroImage.left > lede.right && heroImage.top < lede.bottom,
        projectSideBySide: projectImage.right < projectCopy.left && projectCopy.top < projectImage.bottom,
        featuredContained: Array.from(document.querySelectorAll('.featured-project')).every(card => {
          const rect = card.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= document.documentElement.clientWidth + 1;
        })
      };
    });
    if (width >= 1024) {
      await expect(page.locator('.menu-toggle')).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Primary', exact: true })).toBeVisible();
      expect(layout.projectSideBySide, `${width}px: keep the project preview beside its description`).toBe(true);
    } else {
      await expect(page.locator('.menu-toggle')).toBeVisible();
      expect(layout.projectSideBySide).toBe(false);
    }
    expect(width >= 1120 ? layout.heroBesideText : layout.heroBelowText, `${width}px: responsive introduction`).toBe(true);
    expect(layout.featuredContained, `${width}px: selected projects remain within the page`).toBe(true);
  }
});

test('the hero retains its identity and three readable colour steps in both themes', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the rendered colours once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('./');
  await expect(page.locator('.hero .lede')).toHaveText('Research-informed software for positive social outcomes. I create accessible digital experiences that support community-led and self-directed learning, with a focus on diversity, equality, inclusion and social justice.');
  await expect(page.locator('.site-header .brand--wordmark')).toHaveAccessibleName(/Social Fabric Software/);
  await expect(page.locator('.brand-wordmark-light')).toBeVisible();
  await expect(page.locator('#hero-title > span')).toHaveText(['Creativity', 'with', 'Purpose']);
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    const words = await page.locator('#hero-title > span').evaluateAll(elements => elements.map(word => ({
      colour: getComputedStyle(word).color,
      opacity: Number(getComputedStyle(word).opacity),
      visible: getComputedStyle(word).visibility === 'visible' && word.getBoundingClientRect().height > 0
    })));
    expect(new Set(words.map(word => word.colour)).size, `${scheme}: keep three distinct colour steps`).toBe(3);
    expect(words.every(word => word.opacity === 1 && word.visible), `${scheme}: all three words must remain readable`).toBe(true);
    // The complete light/dark axe journeys check contrast against the actual
    // backgrounds, without freezing this design to a previous RGB palette.
  }
});


test('closed overview cards reflow cleanly across phone, tablet, laptop and wide monitors', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the enhanced overview grid once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  for (const width of [320, 360, 375, 430, 600, 768, 832, 900, 1024, 1248, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoOverflow(page);
    const layout = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#about .approach > section')].map(element => {
        const rect = element.getBoundingClientRect();
        const summary = element.querySelector(':scope > details > summary');
        return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
          scrollsSideways: summary.scrollWidth > summary.clientWidth + 1 };
      });
      const photo = document.querySelector('.hero-image img').getBoundingClientRect();
      const heading = document.querySelector('#hero-title').getBoundingClientRect();
      return { cards, heading: { right: heading.right, top: heading.top, bottom: heading.bottom },
        photo: { left: photo.left, top: photo.top, width: photo.width, height: photo.height },
        minHeight: document.body.getBoundingClientRect().height };
    });
    expect(layout.cards.every(card => !card.scrollsSideways), width + ': overview text fits its card').toBe(true);
    expect(layout.cards.length).toBe(3);
    if (width >= 1248) {
      expect(Math.abs(layout.cards[0].top - layout.cards[2].top), width + ': balanced three-card row').toBeLessThan(3);
    } else if (width >= 832) {
      expect(Math.abs(layout.cards[0].top - layout.cards[1].top), width + ': first two cards share a row').toBeLessThan(3);
      expect(layout.cards[2].top, width + ': third card begins on next row').toBeGreaterThanOrEqual(layout.cards[0].bottom - 2);
    } else {
      expect(layout.cards[1].top, width + ': first cards stack').toBeGreaterThanOrEqual(layout.cards[0].bottom - 2);
      expect(layout.cards[2].top, width + ': last cards stack').toBeGreaterThanOrEqual(layout.cards[1].bottom - 2);
    }
    if (width >= 1120) expect(layout.photo.left, width + ': image beside headline').toBeGreaterThan(layout.heading.right);
    else expect(layout.photo.top, width + ': image comes below headline').toBeGreaterThanOrEqual(layout.heading.bottom - 1);
    expect(layout.minHeight, width + ': page fills tall viewports').toBeGreaterThanOrEqual(898);
  }
});

test('the headline and photograph enter once, stay visible on return and respect reduced motion', async ({ page }) => {
  await page.addInitScript(() => {
    window.heroEntrances = [];
    document.addEventListener('animationstart', event => {
      if (event.target.closest('.hero')) window.heroEntrances.push(event.target.textContent.trim() || event.target.tagName);
    });
  });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.goto('./');
    const expected = reducedMotion === 'reduce' ? [] : ['Creativity', 'IMG', 'Purpose', 'with'];
    const entrances = () => page.evaluate(() => [...window.heroEntrances].sort());
    await expect.poll(entrances).toEqual(expected);
    await expect(page.locator('.hero .is-revealing')).toHaveCount(0);
    await page.evaluate(async () => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.scrollTo({ top: 0, behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    expect(await entrances()).toEqual(expected);
    const hero = page.locator('.hero');
    expect(await hero.evaluate(el => el.getAnimations({ subtree: true }).map(animation => animation.animationName))).toEqual([]);
    for (const element of await hero.locator('#hero-title > span, .hero-image img, .actions a').all()) {
      await expect(element).toHaveCSS('opacity', '1');
      await expect(element).toHaveCSS('animation-name', 'none');
      await expect(element).toHaveCSS('transform', 'none');
    }
  }
});

test('Contact dropdown fits phones, tablets, and wide desktops without a footer strip', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Exercise visual sizing once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  for (const viewport of [
    { width: 320, height: 700 }, { width: 375, height: 812 },
    { width: 768, height: 900 }, { width: 1024, height: 900 },
    { width: 1280, height: 720 }, { width: 1758, height: 832 },
    { width: 1920, height: 1080 }, { width: 2560, height: 1440 }
  ]) {
    await page.setViewportSize(viewport);
    const mobileToggle = page.locator('.menu-toggle');
    if (await mobileToggle.isVisible() && await mobileToggle.getAttribute('aria-expanded') !== 'true') {
      await mobileToggle.click();
    }
    const contact = page.locator('#contact');
    if (!await contact.evaluate(element => element.open)) await contact.locator(':scope > summary').click();
    await expect(contact.locator('.contact-actions')).toBeVisible();
    const metrics = await contact.evaluate(section => {
      const strip = section.querySelector('.contact-dropdown').getBoundingClientRect();
      const actions = section.querySelector('.contact-actions');
      const frame = actions.getBoundingClientRect();
      const buttons = Array.from(actions.querySelectorAll('a'), link => {
        const rect = link.getBoundingClientRect();
        return {
          width: rect.width, height: rect.height,
          fits: rect.left >= frame.left - 1 && rect.right <= frame.right + 1,
          contentFits: link.scrollWidth <= link.clientWidth + 1
        };
      });
      return {
        popoverHeight: strip.height, frameWidth: frame.width,
        columns: getComputedStyle(actions).gridTemplateColumns.split(' ').length,
        noBottomContactStrip: !document.querySelector('main > .contact-section'),
        noHorizontalOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        buttons
      };
    });
    const label = `${viewport.width}×${viewport.height}`;
    expect(metrics.noBottomContactStrip, label + ': no redundant page-bottom Contact band').toBe(true);
    expect(metrics.noHorizontalOverflow, label + ': page must not scroll sideways').toBe(true);
    expect(metrics.frameWidth, label + ': dropdown stays proportional').toBeLessThanOrEqual(450);
    expect(metrics.buttons).toHaveLength(2);
    expect(metrics.popoverHeight, label + ': dropdown fits without huge empty space').toBeLessThanOrEqual(250);
    for (const button of metrics.buttons) {
      expect(button, label + ': contact links remain contained').toMatchObject({
        fits: true, contentFits: true
      });
      expect(button.height, label + ': minimum touch height').toBeGreaterThanOrEqual(44);
      expect(button.width, label + ': minimum touch width').toBeGreaterThanOrEqual(44);
    }
    await contact.locator(':scope > summary').click();
    await expect(contact).not.toHaveAttribute('open', '');
  }
});
