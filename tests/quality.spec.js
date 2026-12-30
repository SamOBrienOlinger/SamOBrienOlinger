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

async function openContactMenu(page) {
  const menuToggle = page.locator('.menu-toggle');
  if (await menuToggle.isVisible() && await menuToggle.getAttribute('aria-expanded') !== 'true') {
    await menuToggle.click();
  }
  const disclosure = page.locator('#site-nav > #contact.nav-contact-menu');
  if (!await disclosure.evaluate(element => element.open)) {
    await disclosure.locator(':scope > summary').click();
  }
  await expect(disclosure.locator('.contact-actions')).toBeVisible();
  return disclosure;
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
    const projectLinks = article.locator('.project-links a');
    await expect(projectLinks).toHaveCount(path === 'spoodlespace.html' ? 2 : 1);
    for (const link of await projectLinks.all()) await expect(link).toBeVisible();
    if (path === 'spoodlespace.html') {
      await expect(projectLinks.first()).toHaveAttribute('href', 'https://spoodlespace.socialfabricsoftware.com/');
      await expect(projectLinks.last()).toHaveAttribute('href', 'https://samobrienolinger.github.io/spoodle-space-pp5/');
    }
    await article.locator('.featured-disclosure > summary').click();
  }
  await expect(page.locator('.credential-list')).toHaveCount(0);
  await expect(page.locator('.background-section')).toBeHidden();
  await openContactMenu(page);
  await expect(page.locator('#contact .contact-button')).toBeVisible();
  await expect(page.locator('#contact .contact-button')).toHaveText('Send me an email');
  await expect(page.locator('#contact .contact-button')).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await expect(page.locator('#contact .social a')).toHaveText('Find me on');
  await expect(page.locator('#contact .social a')).toHaveAccessibleName('Find me on LinkedIn');
  await page.locator('#contact > summary').click();
  await expect(page.locator('#contact .contact-actions')).toBeHidden();
  await expect(page.locator('.diagram-caption')).toHaveCount(0);
  await expect(page.locator('.hero .hero-project-actions > a')).toHaveText(['Explore my work', 'Work with me']);
  const menu = page.locator('.menu-toggle');
  if (await menu.isVisible() && await menu.getAttribute('aria-expanded') !== 'true') await menu.click();
  await page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator('#work')).toBeFocused();
  await expect(page.locator('#software-panel')).toHaveCount(0);
  await page.locator('#approach-panel > summary').click();
  await page.locator('#people-section-panel > summary').click();
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section [data-credentials-venn]')).toBeVisible();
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
    await expect(page.locator('#evidence')).toHaveCount(1);
    await expect(page.locator('.case-study-toc a[href="#evidence"]')).toHaveCount(1);
    await expect(page.locator('#evidence a[href*="/actions/runs/48966685924/attempts/2"]')).toHaveCount(1);
    await expect(page.locator('.case-study-nav > a')).toHaveText(['Home', 'All projects', 'Background', 'Working together', 'Contact']);
    expect(await page.locator('.case-study-nav > a').evaluateAll(links => links.map(link => link.getAttribute('href'))))
      .toEqual(['../index.html#top', '../index.html#work', '../index.html#approach', '../index.html#working-together', '../index.html#contact']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), title).toBe(true);
    await page.getByRole('link', { name: 'Back to selected work', exact: true }).click();
    await expect(page).toHaveURL(/\/index\.html#work$/);
    await expect(page.locator('article.featured-project')).toHaveCount(7);
    await expect(page.locator('#software-panel')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('the restored contact links have their original labels, destinations and keyboard order', async ({ page }) => {
  await page.goto('./');
  await openContactMenu(page);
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

test('the compact footer QR code enlarges and closes without leaving the page', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('.site-footer');
  const trigger = footer.getByRole('button', { name: 'Enlarge QR code for Social Fabric Software' });
  const image = trigger.locator('img');
  await expect(image).toHaveCSS('width', '74px');
  await expect(image).toHaveCSS('height', '74px');
  await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  const enlarged = footer.locator('#portfolio-qr');
  await expect(enlarged).toBeHidden();
  await trigger.click();
  await expect(enlarged).toBeInViewport({ ratio: 1 });
  await expect(enlarged.locator('img')).toHaveAttribute('src', await image.getAttribute('src'));
  expect((await enlarged.locator('img').boundingBox()).width).toBeGreaterThan(74);
  await enlarged.getByRole('button', { name: 'Close' }).click();
  await expect(enlarged).toBeHidden();
  await trigger.press('Enter');
  await expect(enlarged).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(enlarged).toBeHidden();
});

test('the homepage and its expanded controls pass automated accessibility checks in both themes', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await expectAxeClear(page, 'Light homepage');
  await page.locator('#work-panel > summary').click();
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
  await expectAxeClear(page, 'Dark homepage with Projects and its nested disclosures expanded');
  await page.locator('#approach-panel > summary').click();
  for (const id of ['research-section-panel', 'people-section-panel', 'research-panel']) {
    await page.locator(`#${id} > summary`).click();
  }
  await expectAxeClear(page, 'Dark homepage with Background and its nested disclosures expanded');
  await page.locator('#working-together-panel > summary').click();
  await expectAxeClear(page, 'Dark homepage with Working together expanded');
  if (await menu.isVisible()) {
    await menu.click();
    await expectAxeClear(page, 'Open mobile navigation');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }
  await page.locator('#approach-panel > summary').click();
  await page.getByRole('link', { name: 'PhD in Sociology', exact: true }).press('Enter');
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
    await expect(page.locator('[data-credentials-venn]')).toBeHidden();
    await page.locator('#approach-panel > summary').click();
    await expect(page.locator('#people-title')).toHaveText('Experience');
    await expect(page.locator('[data-credentials-venn]')).toBeVisible();
    await page.locator('#people-section-panel > summary').click();
    await expect(page.locator('#approach-panel > .hierarchy-content > .background-section [data-credentials-venn]')).toBeVisible();
    await expect(page.locator('#working-together .collaboration-options')).toBeHidden();
    await page.locator('#working-together-panel > summary').click();
    await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
    await page.locator('#contact > summary').click();
    await expect(page.locator('#contact .contact-button')).toBeVisible();
    await expect(page.locator('#contact .social a')).toBeVisible();
    await expect(page.locator('#contact #copy-email')).toHaveCount(0);
    await page.locator('#work-panel > summary').click();
    await page.getByRole('article', { name: cases[0][0], exact: true }).locator('.case-study-link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(cases[0][0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  } finally {
    await context.close();
  }
});


test('supplied LinkedIn wordmarks load and all profile links fit at ordinary and enlarged text sizes', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 1366]) {
    for (const textScale of [1, 2]) {
      await page.setViewportSize({ width, height: 900 });
      // Use a new document at every size: a same-fragment navigation may
      // retain the previous text scaling and an already-open Contact menu.
      await page.goto(`./?linkedin-layout=${width}-${textScale}#people`);
      await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
      await page.evaluate(value => { document.documentElement.style.fontSize = `${value * 100}%`; }, textScale);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await expect(page.locator('#people-section-panel')).toHaveAttribute('open', '');
      const background = page.locator('.background-copy > .contact-actions');
      const email = background.getByRole('link', { name: 'Send me an email', exact: true });
      await expect(email).toBeVisible();
      await expect(email).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
      const findMe = { name: 'Find me on LinkedIn', exact: true };
      const headerLink = page.locator('#contact').getByRole('link', findMe);
      const links = [
        page.getByRole('link', { name: 'Learn more on LinkedIn', exact: true }),
        background.getByRole('link', findMe),
        headerLink
      ];
      for (const link of links) {
        // Check the header last because moving focus away dismisses the menu.
        if (link === headerLink) {
          const disclosure = await openContactMenu(page);
          await expect(disclosure, `${width}px / ${textScale * 100}% text: Contact opens`).toHaveAttribute('open', '');
        }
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

test('the desktop overview stays readable and scrollable while open panels and enlarged text can grow', async ({ browser }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the desktop readability and reflow once per browser engine.');
  test.setTimeout(90000);
  const context = await browser.newContext({
    baseURL, viewport: { width: 1280, height: 720 },
    isMobile: false, hasTouch: false, reducedMotion: 'reduce'
  });
  const primary = '[data-focus-reveal] > section.portfolio-section > .hierarchy-panel';
  const essential = '.site-header, .hero-name, .hero-role, #hero-title, .hero .lede, .hero-image, '
    + primary + ' > summary, #contact > summary, .site-footer';
  try {
    const page = await context.newPage();
    const expectClosedFit = async phase => {
      await page.evaluate(() => {
        scrollTo({ top: 0, behavior: 'instant' });
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await expect(page.locator(primary + '[open]')).toHaveCount(0);
      const layout = await page.evaluate(({ primary, essential }) => {
        const boxes = Array.from(document.querySelectorAll(primary), card => card.getBoundingClientRect());
        const content = Array.from(document.querySelectorAll(essential), element => {
          const box = element.getBoundingClientRect(), style = getComputedStyle(element);
          return {
            label: element.textContent.trim().slice(0, 60) || element.tagName,
            readable: box.width > 0 && box.height > 0 && style.visibility === 'visible' && Number(style.opacity) === 1,
            inside: box.left >= -1 && box.right <= innerWidth + 1
              && box.top + scrollY >= -1
              && box.bottom + scrollY <= document.documentElement.scrollHeight + 1,
            unclipped: (!['hidden', 'clip'].includes(style.overflowX) || element.scrollWidth <= element.clientWidth + 1)
              && (!['hidden', 'clip'].includes(style.overflowY) || element.scrollHeight <= element.clientHeight + 1)
          };
        });
        return {
          height: document.documentElement.scrollHeight, viewportHeight: innerHeight,
          noOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          row: boxes.length === 3 && boxes.every(box => Math.abs(box.top - boxes[0].top) <= 1)
            && boxes.slice(1).every((box, index) => box.left > boxes[index].right),
          footerFollowsCards: document.querySelector('.site-footer').getBoundingClientRect().top
            >= Math.max(...boxes.map(box => box.bottom)) - 1,
          content
        };
      }, { primary, essential });
      expect(layout.height, phase + ': a tall page must remain scrollable instead of crushing content into one viewport')
        .toBeGreaterThanOrEqual(layout.viewportHeight - 1);
      expect(layout.noOverflow, phase + ': no horizontal overflow').toBe(true);
      expect(layout.row, phase + ': three separate closed primary cards').toBe(true);
      expect(layout.footerFollowsCards, phase + ': footer must follow the overview content').toBe(true);
      expect(layout.content, phase + ': identity, choices, artwork and header Contact remain').toHaveLength(11);
      for (const item of layout.content) {
        expect(item, phase + ': ' + JSON.stringify(item)).toMatchObject({ readable: true, inside: true, unclipped: true });
      }
    };
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1366, height: 900 }]) {
      await page.setViewportSize(viewport);
      await page.goto('./');
      await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
      await expect.poll(() => page.locator('.hero-image img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
      const phase = viewport.width + 'x' + viewport.height;
      await expectClosedFit(phase);
      const normalBodySize = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
      for (const id of ['work-panel', 'approach-panel', 'working-together-panel']) {
        const panel = page.locator('#' + id), summary = panel.locator(':scope > summary');
        const closedHeight = await panel.evaluate(element => element.getBoundingClientRect().height);
        await summary.click();
        await expect(panel).toHaveAttribute('open', '');
        await expect(panel.locator(':scope > .hierarchy-content')).toBeVisible();
        if (id === 'approach-panel') {
          // A nested open disclosure must not prevent the primary overview returning after its parent closes.
          await page.locator('#people-section-panel > summary').click();
          await expect(page.locator('[data-credentials-venn]')).toBeVisible();
        }
        const expanded = await page.locator('[data-focus-reveal]').evaluate((stack, primary) => {
          const bounds = stack.getBoundingClientRect();
          const cards = Array.from(stack.querySelectorAll(primary));
          const active = cards.find(card => card.open).querySelector(':scope > .hierarchy-content').getBoundingClientRect();
          const inactive = cards.filter(card => !card.open).map(card => card.getBoundingClientRect());
          return {
            fullWidth: Math.abs(active.left - bounds.left) <= 1 && Math.abs(active.right - bounds.right) <= 1,
            inactiveAbove: inactive.every(box => box.bottom < active.top),
            separated: Math.max(inactive[1].left - inactive[0].right, inactive[0].left - inactive[1].right,
              inactive[1].top - inactive[0].bottom, inactive[0].top - inactive[1].bottom) > 0,
            noOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
          };
        }, primary);
        expect(expanded, phase + ': opening ' + id + ' places the full-width selection below the fixed choices')
          .toEqual({ fullWidth: true, inactiveAbove: true, separated: true, noOverflow: true });
        expect(await panel.evaluate(element => element.getBoundingClientRect().height), phase + ': card stays the same size')
          .toBeCloseTo(closedHeight, 0);
        await expect.poll(() => page.evaluate(() => {
          const content = document.querySelector('[name="portfolio-focus"][open] > .hierarchy-content');
          return document.querySelector('.site-footer').getBoundingClientRect().top - content.getBoundingClientRect().bottom;
        })).toBeGreaterThanOrEqual(-1);
        await page.locator('.back-to-top').scrollIntoViewIfNeeded();
        await expect(page.locator('.back-to-top')).toBeInViewport({ ratio: 1 });
        await summary.press('Enter');
        await expect(panel).not.toHaveAttribute('open', '');
        await expectClosedFit(phase + ': closed ' + id);
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const enlarged = await page.evaluate(() => ({
        bodySize: parseFloat(getComputedStyle(document.body).fontSize),
        noOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        scrollAllowed: [document.documentElement, document.body].every(element =>
          !['hidden', 'clip'].includes(getComputedStyle(element).overflowY))
      }));
      expect(enlarged.bodySize, phase + ': body text enlarges rather than shrinking to fit').toBeGreaterThanOrEqual(normalBodySize * 1.95);
      expect(enlarged.noOverflow, phase + ': enlarged text reflows without horizontal overflow').toBe(true);
      expect(enlarged.scrollAllowed, phase + ': enlarged content may scroll vertically').toBe(true);
      // Enlarged text may exceed the viewport; it must stay readable and all controls must remain reachable.
      for (const control of await page.locator(primary + ' > summary, .back-to-top').all()) {
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeVisible();
        await expect(control).toBeInViewport();
        const fits = await control.evaluate(element => {
          const box = element.getBoundingClientRect();
          return box.width >= 44 && box.height >= 44
            && element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1;
        });
        expect(fits, phase + ': an enlarged control is clipped or too small').toBe(true);
      }
    }
  } finally {
    await context.close();
  }
});


test('closed desktop overview keeps Contact in the header without a page-bottom strip', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Firefox', 'Check the desktop compact treatment in one browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1758, height: 832 }]) {
    await page.setViewportSize(viewport);
    await page.goto('./');
    await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
    const details = await page.evaluate(() => {
      const contact = document.querySelector('#site-nav > #contact.nav-contact-menu');
      const footer = document.querySelector('.site-footer');
      return {
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight,
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        contactInHeader: Boolean(contact && contact.closest('.site-header')),
        noBottomContactStrip: !document.querySelector('main > .contact-section'),
        contactActionCount: contact?.querySelectorAll('.contact-actions a').length,
        footerBottom: footer.getBoundingClientRect().bottom,
        photoBottom: document.querySelector('.hero-image img').getBoundingClientRect().bottom
      };
    });
    const phase = viewport.width + '×' + viewport.height;
    expect(details.overflowX, phase + ': no horizontal overflow').toBe(false);
    expect(details.contactInHeader, phase + ': Contact belongs in the navigation').toBe(true);
    expect(details.noBottomContactStrip, phase + ': the redundant Contact band was removed').toBe(true);
    expect(details.contactActionCount, phase + ': retain both original links').toBe(2);
    // The full stacked hero, not the unrelated footer and overview cards, now
    // has priority in the first viewport. All later content remains reachable.
    await expect.poll(() => page.locator('.hero-image img').evaluate(image => image.getBoundingClientRect().bottom),
      { message: phase + ': entire uncropped hero photograph fits in the initial viewport' })
      .toBeLessThanOrEqual(viewport.height + 2);
    expect(details.scrollHeight, phase + ': remaining page can scroll').toBeGreaterThanOrEqual(viewport.height - 1);
  }
});

test('desktop hero height follows its content and keeps a controlled gap before overview cards', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'Desktop Firefox', 'Check the desktop hero geometry in one browser engine.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1758, height: 832 },
    { width: 1920, height: 1080 }
  ]) {
    await page.setViewportSize(viewport);
    const metrics = await page.evaluate(() => {
      const by = selector => document.querySelector(selector);
      const hero = by('.portfolio-home .hero');
      const layout = by('.portfolio-home .hero-layout');
      const image = by('.portfolio-home .hero-image');
      const overview = by('.portfolio-home .about-section');
      const cards = [...document.querySelectorAll('.portfolio-home #about .approach > section > .hierarchy-panel')];
      const rect = element => element.getBoundingClientRect();
      const style = getComputedStyle(hero);
      return {
        heroHeight: rect(hero).height,
        layoutHeight: rect(layout).height,
        heroGrow: Number(style.flexGrow),
        heroPadding: parseFloat(style.paddingTop) + parseFloat(style.paddingBottom),
        heroToCards: rect(overview).top - rect(layout).bottom,
        photoToCards: rect(overview).top - rect(image).bottom,
        imageWidth: rect(image).width,
        row: cards.length === 3 && cards.every(card => Math.abs(rect(card).top - rect(cards[0]).top) <= 2),
        noHorizontalOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
      };
    });
    const label = `${viewport.width}×${viewport.height}`;
    expect(metrics.noHorizontalOverflow, label + ': page must not overflow horizontally').toBe(true);
    expect(metrics.row, label + ': closed overview cards remain in a row').toBe(true);
    if (viewport.width >= 1248) {
      expect(metrics.heroGrow, label + ': hero must not stretch to fill spare height').toBe(0);
      expect(metrics.heroHeight, label + ': hero height should track its content')
        .toBeLessThanOrEqual(metrics.layoutHeight + metrics.heroPadding + 2);
      expect(metrics.heroToCards, label + ': gap between hero and overview cards should be controlled')
        .toBeLessThanOrEqual(28);
      expect(metrics.photoToCards, label + ': artwork should finish near the cards').toBeLessThanOrEqual(30);
    }
    if (viewport.width === 1758) {
      expect(metrics.imageWidth, label + ': keep the whale photograph prominent').toBeGreaterThan(440);
    }
  }
});


test('selected projects and collaboration are discoverable before expanding the catalogue', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.locator('#work-panel')).not.toHaveAttribute('open', '');
  const selected = page.locator('#selected-projects');
  await expect(selected.getByRole('heading', { level: 2 })).toHaveText('Selected projects');
  await expect(selected.getByRole('heading', { level: 2 })).toHaveCSS('text-align', 'center');
  await expect(selected.locator(':scope > p')).toHaveCount(0);
  await expect(page.locator('.hero .lede > p')).toHaveCount(2);
  const cards = selected.locator('.selected-project-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.locator('h3')).toHaveText(['Stopped: Both Sides', 'Journeys to Ireland', 'Saggart & Citywest Together']);
  const targets = [
    ['stopped-both-sides', 'stopped-both-sides'],
    ['journeystoireland', 'journeys-to-ireland'],
    ['saggart-citywest-together', 'saggart-citywest']
  ];
  for (let index = 0; index < targets.length; index++) {
    const card = cards.nth(index);
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    const name = await card.locator('h3').innerText();
    const actions = card.locator('.selected-project-actions > a');
    await expect(actions).toHaveCount(2);
    await expect(actions.first()).toHaveAccessibleName('Explore project – ' + name);
    await expect(actions.last()).toHaveAccessibleName('Case study – ' + name);
    await expect(actions.first()).toHaveAttribute('href', 'https://' + targets[index][0] + '.socialfabricsoftware.com/');
    await expect(actions.last()).toHaveAttribute('href', 'case-studies/' + targets[index][1] + '.html');
    await expect.poll(() => card.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(actions.first()).toBeVisible();
    await expect(actions.last()).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  await page.getByRole('link', { name: 'Explore my work', exact: true }).click();
  await expect(page).toHaveURL(/#selected-projects$/);
  await expect(page.locator('#work-panel')).not.toHaveAttribute('open', '');
  await selected.getByRole('link', { name: 'Browse all seven projects', exact: true }).click();
  await expect(page.locator('#work-panel')).toHaveAttribute('open', '');
  await expect(page.locator('article.featured-project')).toHaveCount(7);
  await page.getByRole('link', { name: 'Work with me', exact: true }).click();
  await expect(page).toHaveURL(/#working-together$/);
  await expect(page.locator('#working-together-panel')).toHaveAttribute('open', '');
  await expect(page.getByRole('link', { name: 'Discuss a project', exact: true })).toHaveAttribute('href', 'mailto:sam@socialfabricsoftware.com');
  await expect(page.getByRole('link', { name: 'Discuss a project', exact: true })).toBeVisible();
});
