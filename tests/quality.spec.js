const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { baseURL } = require('./test-environment.cjs');

const cases = [
  ['Stopped: Both Sides', 'stopped-both-sides.html'],
  ['Saggart & Citywest Together', 'saggart-citywest.html'],
  ['SpoodleSpace', 'spoodlespace.html'],
  ['Journeys to Ireland', 'journeys-to-ireland.html']
];

async function expectAxeClear(page, state) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations, `${state}: ${JSON.stringify(results.violations.map(violation => ({
    id: violation.id, impact: violation.impact,
    nodes: violation.nodes.map(node => ({ target: node.target, summary: node.failureSummary }))
  })), null, 2)}`).toEqual([]);
}

test('section choices, identity and contact are available before expanding projects', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.hero-name')).toHaveText('Sam O’Brien-Olinger');
  await expect(page.locator('.hero-role')).toHaveText('Software developer and social researcher');
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.locator('#work-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#work-panel > summary')).toBeVisible();
  await expect(page.locator('#approach-panel > summary')).toBeVisible();
  await expect(page.locator('#working-together-panel > summary')).toBeVisible();
  await expect(page.locator('#working-together-panel > .hierarchy-content')).toBeHidden();
  await page.locator('#work-panel > summary').click();
  await expect(page.locator('#software-panel')).toHaveCount(0);
  await expect(page.locator('article.featured-project')).toHaveCount(7);
  for (const [title, path] of cases) {
    const article = page.getByRole('article', { name: title, exact: true });
    await expect(article.locator('.work-summary-title')).toHaveText(title);
    await expect(article.locator('.featured-disclosure > summary')).toBeVisible();
    await expect(article.locator('.case-study-link')).toBeHidden();
    await article.locator('.featured-disclosure > summary').click();
    await expect(article.locator('.case-study-link')).toBeVisible();
    await expect(article.locator('.case-study-link')).toHaveAttribute('href', `case-studies/${path}`);
    await expect(article.locator('.project-links a')).toBeVisible();
    await article.locator('.featured-disclosure > summary').click();
  }
  await expect(page.locator('.credential-list > li')).toHaveCount(4);
  await expect(page.locator('.background-section')).toBeHidden();
  await expect(page.locator('#contact .contact-button')).toHaveText('Send me an email');
  await expect(page.locator('#contact .contact-button')).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await expect(page.locator('#contact .social a')).toHaveText('Find me on');
  await expect(page.locator('#contact .social a')).toHaveAccessibleName('Find me on LinkedIn');
  await expect(page.locator('.diagram-caption')).toHaveCount(0);
  await expect(page.locator('.hero .actions')).toHaveCount(0);
  const menu = page.locator('.menu-toggle');
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator('#work')).toBeFocused();
  await expect(page.locator('#software-panel')).toHaveCount(0);
  await page.locator('#approach-panel > summary').click();
  await page.locator('#people-section-panel > summary').click();
  await expect(page.locator('#people-section-panel .credential-list')).toBeVisible();
  const headings = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll(elements =>
    elements.filter(element => element.getClientRects().length)
      .map(element => ({ level: Number(element.tagName[1]), text: element.textContent.trim() })));
  for (let index = 1; index < headings.length; index++) {
    expect(headings[index].level, `Heading level jumps at ${headings[index].text}`)
      .toBeLessThanOrEqual(headings[index - 1].level + 1);
  }
});

test('featured project accordions stay readable and uncropped at narrow and wide widths', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the expanded work layout once per browser engine.');
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.locator('#work-panel > summary').click();
  await page.evaluate(() => document.fonts.ready);
  const projects = page.locator('article.featured-project');
  await expect(projects.locator('.work-summary-title')).toHaveText([...cases.map(([title]) => title), 'AllyIndex', 'Beaver v Otter', 'Know Yellowknife']);
  for (const panel of await projects.locator('.featured-disclosure').all()) {
    await panel.locator(':scope > summary').click();
  }
  for (const image of await projects.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
  }
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const size of ['100%', '200%']) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
      const phase = width + 'px / ' + size + ' text';
      const layout = await projects.evaluateAll(elements => {
        const rect = element => {
          const box = element.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height };
        };
        return elements.map(article => {
          const image = article.querySelector('.featured-project-image img');
          const box = rect(article);
          const link = article.querySelector('.case-study-link, .project-links .text-link');
          return { box, image: rect(image), naturalRatio: image.naturalWidth / image.naturalHeight,
            copy: rect(article.querySelector('.featured-project-copy')),
            title: article.querySelector('.work-summary-title').textContent.trim(), link: rect(link),
            trigger: rect(article.querySelector('.featured-disclosure > summary')),
            clippedContent: Array.from(article.querySelectorAll('h3, p, dl, a, .work-summary-title, .project-category'))
              .filter(element => element.getClientRects().length).flatMap(element => {
                const item = rect(element);
                const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
                const textBoxes = [];
                while (walker.nextNode()) {
                  if (!walker.currentNode.textContent.trim()) continue;
                  const range = document.createRange();
                  range.selectNodeContents(walker.currentNode);
                  textBoxes.push(...Array.from(range.getClientRects(), fragment => ({ left: fragment.left, right: fragment.right })));
                }
                const outside = textBoxes.filter(fragment => fragment.left < item.left - 1 || fragment.right > item.right + 1
                  || fragment.left < box.left - 1 || fragment.right > box.right + 1);
                return item.left >= box.left - 1 && item.right <= box.right + 1 && !outside.length ? []
                  : [{ tag: element.tagName, text: element.textContent.trim(), box: item, outside }];
              }) };
        });
      });
      for (let i = 0; i < layout.length; i++) {
        const project = layout[i];
        if (i > 0) expect(layout[i - 1].box.bottom, phase + ': preserve vertical order').toBeLessThanOrEqual(project.box.top + 1);
        expect(project.box.left, phase + ': ' + project.title + ' left edge').toBeGreaterThanOrEqual(-1);
        expect(project.box.right, phase + ': ' + project.title + ' right edge').toBeLessThanOrEqual(width + 1);
        expect(project.clippedContent, phase + ': ' + project.title + ' text and links remain contained').toEqual([]);
        expect(project.link.height, phase + ': case-study link target').toBeGreaterThanOrEqual(44);
        expect(project.trigger.height, phase + ': accordion target').toBeGreaterThanOrEqual(44);
        expect(Math.abs(project.image.width / project.image.height - project.naturalRatio), phase + ': screenshot proportions').toBeLessThan(.02);
        if (width >= 1024) expect(project.image.right, phase + ': preview beside copy').toBeLessThanOrEqual(project.copy.left + 1);
        else expect(project.image.bottom, phase + ': preview above copy').toBeLessThanOrEqual(project.copy.top + 1);
      }
      const whale = await page.locator('.hero-image img').evaluate(image => {
        const box = image.getBoundingClientRect();
        return { renderedRatio: box.width / box.height, naturalRatio: image.naturalWidth / image.naturalHeight };
      });
      expect(Math.abs(whale.renderedRatio - whale.naturalRatio), phase + ': full whale image').toBeLessThan(.02);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), phase).toBe(true);
      await expect(page.locator('#software-panel')).toHaveCount(0);
    }
  }
});

test('each selected case study loads its image and returns to selected work', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [title, path] of cases) {
    await page.goto('./');
    await page.locator('#work-panel > summary').click();
    const article = page.getByRole('article', { name: title, exact: true });
    await article.locator('.featured-disclosure > summary').click();
    await article.locator('.case-study-link').click();
    await expect(page).toHaveURL(new RegExp(`/case-studies/${path.replace('.', '\\.')}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/case-studies/${path.replace('.', '\\.')}$`));
    const image = page.locator('.case-study-image img');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
    if (path === 'journeys-to-ireland.html') {
      await expect(image).toHaveAttribute('src', '../assets/images/projects/hero-new-life-20261104.webp');
      await expect(image).toHaveAttribute('width', '1400');
      await expect(image).toHaveAttribute('height', '788');
    } else if (path === 'saggart-citywest.html') {
      await expect(image).toHaveAttribute('srcset', '../assets/images/case-studies/saggart-citywest-640.webp 640w, ../assets/images/case-studies/saggart-citywest.webp 839w');
      await expect(image).toHaveAttribute('width', '839');
      await expect(image).toHaveAttribute('height', '910');
    } else {
      await expect(image).toHaveAttribute('srcset', /640w.+960w.+1200w/);
    }
    await expect(page.locator('#problem, #contribution, #decisions, #implementation, #next-steps')).toHaveCount(5);
    if (path === 'stopped-both-sides.html') {
      await expect(page.locator('#evidence, a[href="#evidence"]')).toHaveCount(0);
    } else {
      await expect(page.locator('#evidence')).toHaveCount(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), title).toBe(true);
    await page.getByRole('link', { name: 'Back to selected work', exact: true }).click();
    await expect(page).toHaveURL(/\/index\.html#work$/);
    await expect(page.locator('article.featured-project')).toHaveCount(7);
    await expect(page.locator('#software-panel')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('the restored contact links have their original labels, destinations and keyboard order', async ({ page }) => {
  await page.goto('./#contact');
  const controls = page.locator('#contact .contact-actions');
  const email = controls.getByRole('link', { name: 'Send me an email', exact: true });
  const linkedIn = controls.getByRole('link', { name: 'Find me on LinkedIn', exact: true });
  await expect(controls.locator('a')).toHaveCount(2);
  await expect(email).toBeVisible();
  await expect(email).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await expect(linkedIn).toBeVisible();
  await expect(linkedIn).toHaveAttribute('href', 'https://www.linkedin.com/in/sam-o-brien-olinger-b658283a/');
  await expect(email.locator('svg')).toHaveAttribute('aria-hidden', 'true');
  await expect(linkedIn.locator('img.social-icon--linkedin')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#contact #copy-email, #contact #copy-email-status, #contact .contact-profiles')).toHaveCount(0);
  await expect(page.locator('#contact a[href*="github.com"]')).toHaveCount(0);
  await email.focus();
  await expect(email).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(linkedIn).toBeFocused();
});

test('the homepage and its expanded controls pass automated accessibility checks in both themes', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await expectAxeClear(page, 'Light homepage');
  for (const id of ['work-panel', 'approach-panel', 'research-section-panel', 'people-section-panel', 'research-panel', 'working-together-panel']) {
    await page.locator(`#${id} > summary`).click();
  }
  for (const trigger of await page.locator('#work .work-disclosure > summary').all()) await trigger.click();
  // Use the visitor's theme control for this audited UI journey. Live system
  // preference changes have independent coverage in theme-preferences.spec.js.
  const menu = page.locator('.menu-toggle');
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  if (await menu.isVisible()) {
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const journeys = page.locator('#featured-journeys-to-ireland-panel');
  await journeys.getByRole('link', { name: 'Read the case study', exact: true }).focus();
  await page.keyboard.press('Tab');
  const liveLink = journeys.getByRole('link', { name: 'Explore the learning resource', exact: true });
  await expect(liveLink).toBeFocused();
  expect(await liveLink.evaluate(link => link.getBoundingClientRect().top
    >= document.querySelector('.site-header').getBoundingClientRect().bottom)).toBe(true);
  await liveLink.click({ trial: true });
  // Audit the expanded page from its top, independent of Playwright's autoscroll when opening disclosures.
  await page.locator('.site-header .brand').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expectAxeClear(page, 'Dark homepage with all panels expanded');
  if (await menu.isVisible()) {
    await menu.click();
    await expectAxeClear(page, 'Open mobile navigation');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }
  await page.getByRole('link', { name: 'View degree certificate', exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'PhD in Sociology', exact: true })).toBeVisible();
  await expectAxeClear(page, 'Open certificate dialog');
});

test('case-study pages pass automated accessibility checks', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [title, path] of cases) {
    await page.goto(`./case-studies/${path}`);
    await page.evaluate(() => document.fonts.ready);
    await expectAxeClear(page, title);
  }
});

test('essential projects, credentials and email survive disabled JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  try {
    const page = await context.newPage();
    await page.goto('./');
    await page.locator('#work-panel > summary').click();
    for (const [title] of cases) {
      const article = page.getByRole('article', { name: title, exact: true });
      await article.locator('.featured-disclosure > summary').click();
      await expect(article.locator('.case-study-link')).toBeVisible();
    }
    await expect(page.locator('.credential-list')).toBeHidden();
    await page.locator('#approach-panel > summary').click();
    await expect(page.locator('#people-title')).toHaveText('Experience');
    await expect(page.locator('.credential-list')).toBeHidden();
    await page.locator('#people-section-panel > summary').click();
    await expect(page.locator('#people-section-panel .credential-list')).toBeVisible();
    await expect(page.locator('#working-together .collaboration-options')).toBeHidden();
    await page.locator('#working-together-panel > summary').click();
    await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
    await expect(page.locator('#contact .contact-button')).toBeVisible();
    await expect(page.locator('#contact .social a')).toBeVisible();
    await expect(page.locator('#contact #copy-email')).toHaveCount(0);
    await page.getByRole('article', { name: cases[0][0], exact: true }).locator('.case-study-link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(cases[0][0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  } finally {
    await context.close();
  }
});


test('supplied LinkedIn wordmarks load and both profile links fit at ordinary and enlarged text sizes', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 1366]) {
    for (const textScale of [1, 2]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('./#people');
      await page.evaluate(() => document.fonts.ready);
      if (textScale === 2) await page.addStyleTag({ content: 'html { font-size: 200%; }' });
      const links = [
        page.getByRole('link', { name: 'Learn more on LinkedIn', exact: true }),
        page.getByRole('link', { name: 'Find me on LinkedIn', exact: true })
      ];
      for (const link of links) {
        await expect(link).toHaveAttribute('href', 'https://www.linkedin.com/in/sam-o-brien-olinger-b658283a/');
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeVisible();
        const logo = link.locator('img.social-icon--linkedin');
        await expect(logo).toHaveAttribute('src', 'assets/profile/ui/linkedin-user-logo.svg');
        await expect(logo).toHaveAttribute('alt', '');
        await expect(logo).toHaveAttribute('aria-hidden', 'true');
        await expect.poll(() => logo.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
        const geometry = await link.evaluate(element => {
          const box = element.getBoundingClientRect();
          const image = element.querySelector('img');
          const logo = image.getBoundingClientRect();
          const viewport = document.documentElement.clientWidth;
          return {
            linkInside: box.width > 0 && box.left >= -1 && box.right <= viewport + 1,
            logoInside: logo.width > 0 && logo.left >= box.left - 1 && logo.right <= box.right + 1,
            noPageOverflow: document.documentElement.scrollWidth <= viewport + 1
          };
        });
        expect(geometry, `LinkedIn link at ${width}px / ${textScale * 100}% text`).toEqual({
          linkInside: true, logoInside: true, noPageOverflow: true
        });
      }
    }
  }
});

