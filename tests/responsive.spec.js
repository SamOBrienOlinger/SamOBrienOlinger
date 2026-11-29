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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frontend development for learning, play and exploration.');
  await expectNoOverflow(page);
  const menu = page.locator('.menu-toggle');
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  const boxes = await page.locator('.menu-toggle, .theme-toggle, #site-nav a').evaluateAll(elements => elements
    .filter(element => element.getBoundingClientRect().width > 0)
    .map(element => ({ label: element.textContent.trim() || element.getAttribute('aria-label'), width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height })));
  for (const box of boxes) {
    expect(box.width, box.label + ' width').toBeGreaterThanOrEqual(44);
    expect(box.height, box.label + ' height').toBeGreaterThanOrEqual(44);
  }
  const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
  for (const name of ['Work', 'Experiments', 'About', 'Contact']) {
    await expect(nav.getByRole('link', { name, exact: name !== 'Contact' })).toBeVisible();
  }
  await nav.getByRole('link', { name: 'Work', exact: true }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#work')).toBeFocused();
  await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('.featured-project').first()).toBeVisible();
  await page.locator('#software-panel > summary').click();
  await expect.poll(() => page.locator('.project[data-project][aria-hidden="false"]').evaluateAll(cards => cards.length === 1 && cards.every(card => {
    const rect = card.getBoundingClientRect();
    return rect.left >= -0.5 && rect.right <= window.innerWidth + 0.5;
  }))).toBe(true);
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
  await expect(diagram.locator('#software-panel > summary')).toContainText('Browse all seven projects');
  await expect(diagram.locator('#research-panel > summary')).toContainText('Policy and collaborative research');
  await expect(diagram.locator('#people-panel > summary')).toContainText('How I approach the work');
  await expect(diagram.locator('#software-title, #research-title, #people-title')).toHaveText(['Interfaces with a purpose.', 'Research', 'People']);
  for (const size of ['100%', '200%']) {
    await page.evaluate(value => document.documentElement.style.fontSize = value, size);
    const labelsFit = await diagram.locator('.focus-overview > summary').evaluateAll(elements => elements.every(element => {
      const rect = element.getBoundingClientRect();
      return rect.width >= 44 && rect.height >= 44 && element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1;
    }));
    expect(labelsFit).toBe(true);
    const contactActions = await page.locator('.contact-actions a, .contact-actions button:not([hidden])').evaluateAll(elements => elements.map(element => {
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
  await page.locator('#software-panel > summary').click();
  const projects = ['sct', 'spoodle', 'beaver', 'new-life', 'both-sides', 'yellowknife', 'allyindex'];
  await expect(page.locator('#work .project-gallery')).toHaveCount(0);
  for (const [index, project] of projects.entries()) {
    const card = page.locator(`[data-project="${project}"]`);
    await expect(card).toHaveAttribute('aria-hidden', 'false');
    await expect(card.locator('img')).toHaveCount(1);
    const mainImage = card.locator('.project-media img');
    await mainImage.scrollIntoViewIfNeeded();
    await expect.poll(() => mainImage.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
    const response = await page.request.get(await mainImage.getAttribute('src'));
    expect(response.ok(), `${project}: main image`).toBe(true);
    expect(response.headers()['content-type']).toMatch(/^image\//);
    const liveLink = card.locator('.project-links a.text-link');
    await expect(liveLink).toHaveCount(1);
    await expect(card.locator('.project-links a.source-link')).toHaveAttribute('href', /^https:\/\/github\.com\//);
    await expect(liveLink).toHaveAttribute('href', /^https:\/\//);
    const box = await liveLink.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
    await expectNoOverflow(page);
    if (index < projects.length - 1) await page.getByRole('button', { name: 'Next project', exact: true }).click();
  }
  await expect(page.locator('[data-project="allyindex"] .project-links a.text-link')).toHaveAttribute('href', 'https://declan444.github.io/24-7-hackathon-team9/index.html');
  const featuredSources = page.locator('.featured-project .project-links a.source-link');
  await expect(featuredSources).toHaveCount(3);
  expect(await featuredSources.evaluateAll(links => links.map(link => link.href))).toEqual([
    'https://github.com/SamOBrienOlinger/stopped-both-sides',
    'https://github.com/SamOBrienOlinger/saggart-and-citywest-together',
    'https://github.com/SamOBrienOlinger/spoodle-space-pp5'
  ]);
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
  await expect(page.locator('#software-panel > .accordion-content')).toBeHidden();
  await page.locator('#software-panel > summary').click();
  await expect(page.locator('#work-track')).toBeVisible();
  await expect(page.locator('#software-panel [data-project]')).toHaveCount(7);
  await expect(page.locator('[data-project="sct"] .project-links a.text-link')).toBeVisible();
  await expect(page.locator('[data-project="sct"] .project-links a.source-link')).toBeVisible();
  await expect(page.locator('.publication-cover')).toHaveCount(7);
  await expect(page.locator('#research-publications')).toBeHidden();
  await page.locator('#research-panel > summary').click();
  await expect(page.locator('#research-publications')).toBeVisible();
  await expect(page.locator('#people-panel > .accordion-content')).toBeHidden();
  await page.locator('#people-panel > summary').click();
  await expect(page.locator('#people-panel > .accordion-content')).toBeVisible();
  await expect(page.locator('#people-panel .approach-principles')).toBeVisible();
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
  await page.locator('#software-panel > summary').click();
  for (const width of [320, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoOverflow(page);
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const heroCopy = box('#hero-title');
      const encounter = box('#sample-encounter');
      const projectImage = box('[data-project="sct"] .project-media');
      const projectCopy = box('[data-project="sct"] .project-content');
      return {
        heroSideBySide: heroCopy.right < encounter.left && heroCopy.top < encounter.bottom,
        heroStacked: heroCopy.bottom <= encounter.top + 1,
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
      expect(layout.heroSideBySide, `${width}px: the live encounter sits beside the introduction`).toBe(true);
      expect(layout.projectSideBySide, `${width}px: keep the project preview beside its description`).toBe(true);
    } else {
      await expect(page.locator('.menu-toggle')).toBeVisible();
      expect(layout.heroSideBySide).toBe(false);
      expect(layout.heroStacked, `${width}px: the live encounter follows the introduction`).toBe(true);
      expect(layout.projectSideBySide).toBe(false);
    }
    expect(layout.featuredContained, `${width}px: selected projects remain within the page`).toBe(true);
  }
});

test('the hero states its frontend focus and retains its personal signature in both themes', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the rendered colours once per browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('./');
  await expect(page.locator('.hero .lede')).toHaveText('I make complex ideas explorable through thoughtful interfaces, interactive stories and a little curiosity.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frontend development for learning, play and exploration.');
  await expect(page.locator('.brand-name > span')).toHaveText(['Sam', 'Tim', 'Solutions']);
  await expect(page.locator('.hero-signature p > span')).toHaveText(['Curiosity.', 'Creativity.', 'Purpose.']);
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    const words = await page.locator('#hero-title, .hero-signature p > span').evaluateAll(elements => elements.map(word => ({
      colour: getComputedStyle(word).color,
      opacity: Number(getComputedStyle(word).opacity),
      visible: getComputedStyle(word).visibility === 'visible' && word.getBoundingClientRect().height > 0
    })));
    expect(words).toHaveLength(4);
    expect(words.every(word => word.opacity === 1 && word.visible), `${scheme}: the introduction and signature stay readable`).toBe(true);
    // The complete light/dark axe journeys check contrast against the actual
    // backgrounds, without freezing this design to a previous RGB palette.
  }
});
