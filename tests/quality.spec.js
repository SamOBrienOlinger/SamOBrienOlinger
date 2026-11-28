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
