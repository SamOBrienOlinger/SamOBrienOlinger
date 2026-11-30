const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { baseURL } = require('./test-environment.cjs');

const cases = [
  ['Stopped: Both Sides', 'stopped-both-sides.html'],
  ['Saggart & Citywest Together', 'saggart-citywest.html'],
  ['SpoodleSpace', 'spoodlespace.html']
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

test('selected work, identity and contact are available without expanding a panel', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.hero-name')).toHaveText('Sam O’Brien-Olinger');
  await expect(page.locator('.hero-role')).toHaveText('Software developer and social researcher');
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('article.featured-project')).toHaveCount(3);
  for (const [title, path] of cases) {
    const article = page.getByRole('article', { name: title, exact: true });
    await expect(article.getByRole('heading', { level: 3 })).toHaveText(title);
    await expect(article.locator('.case-study-link')).toBeVisible();
    await expect(article.locator('.case-study-link')).toHaveAttribute('href', `case-studies/${path}`);
    await expect(article.getByRole('link', { name: 'View code', exact: true })).toHaveAttribute('href', /^https:\/\/github\.com\//);
  }
  await expect(page.locator('.credential-list > li')).toHaveCount(4);
  await expect(page.locator('#contact-email')).toHaveText('samobrienolinger@gmail.com');
  await expect(page.locator('#contact-email')).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await page.getByRole('link', { name: 'Explore selected work', exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator('#work')).toBeFocused();
  await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
  const headings = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll(elements =>
    elements.filter(element => element.getClientRects().length)
      .map(element => ({ level: Number(element.tagName[1]), text: element.textContent.trim() })));
  for (let index = 1; index < headings.length; index++) {
    expect(headings[index].level, `Heading level jumps at ${headings[index].text}`)
      .toBeLessThanOrEqual(headings[index - 1].level + 1);
  }
});

test('the flagship project leads a readable, uncropped project layout at narrow and wide widths', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check the selected-work composition once per browser engine.');
  test.setTimeout(45000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const projects = page.locator('article.featured-project');
  await expect(projects.locator('h3')).toHaveText(cases.map(([title]) => title));
  for (const image of await projects.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
  }
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const size of ['100%', '200%']) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
      const phase = `${width}px / ${size} text`;
      const layout = await projects.evaluateAll(elements => {
        const rect = element => {
          const box = element.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height };
        };
        return elements.map(article => {
          const image = article.querySelector('img');
          const box = rect(article);
          const link = article.querySelector('.case-study-link');
          return { box, image: rect(image), naturalRatio: image.naturalWidth / image.naturalHeight,
            copy: rect(article.querySelector('.featured-project-copy')),
            title: article.querySelector('h3').textContent.trim(), link: rect(link),
            clippedContent: Array.from(article.querySelectorAll('h3, p, dl, a')).flatMap(element => {
              const item = rect(element);
              const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
              const textBoxes = [];
              while (walker.nextNode()) {
                if (!walker.currentNode.textContent.trim()) continue;
                const range = document.createRange();
                range.selectNodeContents(walker.currentNode);
                textBoxes.push(...Array.from(range.getClientRects(), fragment => ({ left: fragment.left, right: fragment.right })));
              }
              // Inline anchors have no client box in Firefox. Measure actual
              // text fragments so wrapped links get the same containment check.
              const outside = textBoxes.filter(fragment => fragment.left < item.left - 1 || fragment.right > item.right + 1
                || fragment.left < box.left - 1 || fragment.right > box.right + 1);
              return item.left >= box.left - 1 && item.right <= box.right + 1 && !outside.length ? []
                : [{ tag: element.tagName, text: element.textContent.trim(), box: item, outside }];
            }) };
        });
      });
      const [lead, second, third] = layout;
      expect(lead.box.bottom, `${phase}: the flagship must precede the other selected work`)
        .toBeLessThanOrEqual(Math.min(second.box.top, third.box.top) + 1);
      if (width >= 704) {
        expect(lead.box.width, `${phase}: the flagship must have a wider frame than each supporting project`)
          .toBeGreaterThan(Math.max(second.box.width, third.box.width));
        expect(second.box.right, `${phase}: the supporting projects must sit beside each other without overlap`)
          .toBeLessThanOrEqual(third.box.left + 1);
        expect(Math.abs(second.box.top - third.box.top), `${phase}: the supporting projects must start on the same row`)
          .toBeLessThanOrEqual(1);
      } else {
        expect(second.box.bottom, `${phase}: supporting projects must stack in reading order`)
          .toBeLessThanOrEqual(third.box.top + 1);
      }
      if (width >= 1024) {
        expect(lead.image.right, `${phase}: the flagship preview must leave room for its introduction`)
          .toBeLessThanOrEqual(lead.copy.left + 1);
        expect(lead.image.width, `${phase}: the flagship preview is the larger part of its composition`)
          .toBeGreaterThan(lead.copy.width);
      } else {
        expect(lead.image.bottom, `${phase}: the flagship preview must precede its introduction on narrower screens`)
          .toBeLessThanOrEqual(lead.copy.top + 1);
      }
      for (const project of layout) {
        expect(project.box.left, `${phase}: ${project.title} left edge`).toBeGreaterThanOrEqual(-1);
        expect(project.box.right, `${phase}: ${project.title} right edge`).toBeLessThanOrEqual(width + 1);
        expect(project.clippedContent, `${phase}: ${project.title} text and links must stay inside their project`).toEqual([]);
        expect(project.link.height, `${phase}: ${project.title} case-study target`).toBeGreaterThanOrEqual(44);
        expect(Math.abs(project.image.width / project.image.height - project.naturalRatio),
          `${phase}: ${project.title} screenshot must preserve its proportions`).toBeLessThan(.02);
      }
      const whale = await page.locator('.hero-image img').evaluate(image => {
        const box = image.getBoundingClientRect();
        return { renderedRatio: box.width / box.height, naturalRatio: image.naturalWidth / image.naturalHeight };
      });
      expect(Math.abs(whale.renderedRatio - whale.naturalRatio), `${phase}: the whale composition must stay complete`)
        .toBeLessThan(.02);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
        `${phase}: selected work must not overflow the document`).toBe(true);
      await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
    }
  }
});

test('each selected case study loads its image and returns to selected work', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [title, path] of cases) {
    await page.goto('./');
    await page.getByRole('article', { name: title, exact: true }).locator('.case-study-link').click();
    await expect(page).toHaveURL(new RegExp(`/case-studies/${path.replace('.', '\\.')}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/case-studies/${path.replace('.', '\\.')}$`));
    const image = page.locator('.case-study-image img');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
    await expect(image).toHaveAttribute('srcset', /640w.+960w.+1200w/);
    await expect(page.locator('#problem, #contribution, #decisions, #implementation, #evidence, #next-steps')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), title).toBe(true);
    await page.getByRole('link', { name: 'Back to selected work', exact: true }).click();
    await expect(page).toHaveURL(/\/index\.html#work$/);
    await expect(page.locator('article.featured-project')).toHaveCount(3);
    await expect(page.locator('#software-panel')).not.toHaveAttribute('open', '');
  }
  expect(errors).toEqual([]);
});

for (const outcome of ['success', 'denied']) {
  test(`copy email provides an accessible ${outcome === 'success' ? 'success message' : 'manual fallback'}`, async ({ page }) => {
    await page.addInitScript(result => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async text => {
          if (result === 'denied') throw new DOMException('Denied for test', 'NotAllowedError');
          window.copiedEmailForTest = text;
        } }
      });
    }, outcome);
    await page.goto('./#contact');
    const button = page.getByRole('button', { name: 'Copy email address', exact: true });
    await button.press('Enter');
    await expect(page.locator('#copy-email-status')).toHaveAttribute('role', 'status');
    await expect(page.locator('#copy-email-status')).toHaveText(outcome === 'success'
      ? 'Email address copied.' : 'Select and copy the email address above.');
    await expect(page.locator('#contact-email')).toBeVisible();
    if (outcome === 'success') {
      expect(await page.evaluate(() => window.copiedEmailForTest)).toBe('samobrienolinger@gmail.com');
    }
  });
}

test('the homepage and its expanded controls pass automated accessibility checks in both themes', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await expectAxeClear(page, 'Light homepage');
  for (const id of ['software-panel', 'research-panel', 'people-panel']) {
    await page.locator(`#${id} > summary`).click();
  }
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
  await expectAxeClear(page, 'Dark homepage with all panels expanded');
  if (await menu.isVisible()) {
    await menu.click();
    await expectAxeClear(page, 'Open mobile navigation');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }
  await page.locator('[data-certificate-open]').press('Enter');
  await expect(page.getByRole('dialog', { name: 'PhD in Sociology', exact: true })).toBeVisible();
  await expectAxeClear(page, 'Open certificate dialog');
});

test('case-study pages pass automated accessibility checks', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [title, path] of [...cases, ['Journeys to Ireland', 'journeys-to-ireland.html']]) {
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
    for (const [title] of cases) {
      await expect(page.getByRole('article', { name: title, exact: true }).locator('.case-study-link')).toBeVisible();
    }
    await expect(page.locator('.credential-list')).toBeVisible();
    await expect(page.locator('#contact-email')).toBeVisible();
    await expect(page.locator('#copy-email')).toBeHidden();
    await page.getByRole('article', { name: cases[0][0], exact: true }).locator('.case-study-link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(cases[0][0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  } finally {
    await context.close();
  }
});
