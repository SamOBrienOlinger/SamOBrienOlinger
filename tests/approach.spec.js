const { test, expect } = require('@playwright/test');

test('Background toggle immediately reveals the Venn overview without opening Experience', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const panel = page.locator('#approach-panel');
  const icon = panel.locator(':scope > summary > .accordion-icon');
  const overview = panel.locator(':scope > .hierarchy-content > .background-section');
  await expect(overview).toBeHidden();
  await icon.click();
  await expect(panel).toHaveAttribute('open', '');
  await expect(overview).toBeVisible();
  await expect(overview.locator('[data-credentials-venn]')).toBeVisible();
  await expect(page.locator('#research-section-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#people-section-panel')).not.toHaveAttribute('open', '');
  await icon.click();
  await expect(overview).toBeHidden();
  await panel.locator(':scope > summary').press('Enter');
  await expect(overview).toBeVisible();
  await panel.locator(':scope > summary').press('Space');
  await expect(overview).toBeHidden();
  await page.goto('./#career-background');
  await expect(panel).toHaveAttribute('open', '');
  await expect(overview).toBeVisible();
  await expect(page.locator('#people-section-panel')).not.toHaveAttribute('open', '');
});

test('Background icon reveals the Venn without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  try {
    const page = await context.newPage();
    await page.goto('./');
    const icon = page.locator('#approach-panel > summary > .accordion-icon');
    const diagram = page.locator('#approach-panel > .hierarchy-content > .background-section [data-credentials-venn]');
    await expect(diagram).toBeHidden();
    await icon.click();
    await expect(diagram).toBeVisible();
    await expect(page.locator('#people-section-panel')).not.toHaveAttribute('open', '');
  } finally { await context.close(); }
});


test('Projects, Background and Working together are collapsed primary panels with Research and Experience nested', async ({ page }) => {
  await page.goto('./');
  const nav = page.locator('#site-nav');
  await expect(nav.locator('a[href^="#"]')).toHaveText(['Home', 'Projects', 'Background', 'Working together']);
  await expect(nav.locator('#contact > summary')).toHaveText('Contact');
  expect(await page.locator('[data-focus-reveal] > section.portfolio-section').evaluateAll(sections => sections.map(section => section.id)))
    .toEqual(['work', 'approach', 'working-together']);
  await expect(page.locator('#work-panel > summary #software-title')).toHaveText('Projects');
  await expect(page.locator('#work-panel > summary p')).toHaveText('Explore these sample prototypes that are still under development. They combine interactive learning with local community development; social inclusion; anti-racism; raising awareness about Civil and Human Rights; ...and doggies');
  await expect(page.locator('#approach-panel > summary #approach-title')).toHaveText('Background');
  await expect(page.locator('#approach-panel > summary .approach-subheading, #approach-panel > summary .approach-slogan')).toHaveCount(0);
  await expect(page.locator('#approach-panel > summary .approach-principles')).toHaveCount(0);
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toHaveText('Learn more about how my background in advocacy, applied social research and public policy analysis informs the way I understand briefs, frame questions, communicate evidence and design digital resources.');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toBeVisible();
  await expect(page.locator('#work-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#approach-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#work-panel > .hierarchy-content')).toBeHidden();
  await expect(page.locator('#approach-panel > .hierarchy-content')).toBeHidden();
  await expect(page.locator('#working-together-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#working-together-panel > summary #working-together-title')).toHaveText('Working together');
  await expect(page.locator('#working-together-panel > .hierarchy-content')).toBeHidden();
  const approach = page.locator('#approach-panel');
  const sections = approach.locator(':scope > .hierarchy-content > section');
  await expect(sections).toHaveCount(3);
  await expect(sections.first()).toHaveClass(/background-section/);
  await expect(sections.nth(1)).toHaveAttribute('id', 'research');
  await expect(sections.last()).toHaveAttribute('id', 'people');
  await expect(page.locator('#people-title')).toHaveText('Experience');
  const background = page.locator('.background-section');
  await expect(background).toHaveCount(1);
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section')).toHaveCount(1);
  await expect(background).toBeHidden();
  await expect(background.locator('h3#background-title')).toHaveText('Background');
  await expect(background.locator('.credential-list')).toHaveCount(0);
  await expect(background.locator('[data-credentials-venn]')).toHaveCount(1);
  await approach.locator(':scope > summary').click();
  await expect(page.locator('#research-section-panel > summary #research-title')).toBeVisible();
  await expect(page.locator('#people-section-panel > summary #people-title')).toBeVisible();
  await expect(background).toBeVisible();
  for (const id of ['research-section-panel', 'people-section-panel']) {
    await expect(page.locator('#' + id)).not.toHaveAttribute('open', '');
    await expect(page.locator('#' + id + ' > .hierarchy-content')).toBeHidden();
    await page.locator('#' + id + ' > summary').click();
    await expect(page.locator('#' + id + ' > .hierarchy-content')).toBeVisible();
  }
  await expect(background).toBeVisible();
  await page.locator('#people-section-panel > summary').click();
  await expect(background).toBeVisible();
  await page.locator('#people-section-panel > summary').click();
  await expect(background).toBeVisible();
  await approach.locator(':scope > summary').click();
  await expect(sections.first()).toBeHidden();
  await expect(background).toBeHidden();
  await approach.locator(':scope > summary').click();
  await expect(page.locator('#research-section-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#people-section-panel')).toHaveAttribute('open', '');
  await expect(background).toBeVisible();
});

test('Navigation opens section panels and deep links reveal their ancestors', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const toggle = page.locator('.menu-toggle');
  if (await toggle.isVisible()) await toggle.click();
  const mainNav = page.getByRole('navigation', { name: 'Primary' });
  await mainNav.getByRole('link', { name: 'Background', exact: true }).click();
  await expect(page).toHaveURL(/#approach$/);
  await expect(page.locator('#approach')).toBeFocused();
  await expect(page.locator('#approach-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#site-nav a[href="#approach"]')).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('#research-section-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#people-section-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#approach-panel > .hierarchy-content > .background-section')).toBeVisible();
  for (const [id, panel] of [['research','research-section-panel'],['people','people-section-panel']]) {
    await page.goto('./#' + id);
    await expect(page.locator('#approach-panel')).toHaveAttribute('open', '');
    await expect(page.locator('#' + panel)).toHaveAttribute('open', '');
    await expect(page.locator('#' + id + ' > details > summary')).toBeVisible();
  }
  await expect(page.locator('#people .contribution-grid a[href="#research"], #people .contribution-grid a[href="case-studies/stopped-both-sides.html"]')).toHaveCount(0);
  await page.goto('./#research');
  await expect(page).toHaveURL(/#research$/);
  await expect(page.locator('#research-section-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#research-panel')).not.toHaveAttribute('open', '');
  await expect(page.locator('#people .approach-summary-copy')).toHaveCount(0);
  await page.goto('./#working-together');
  await expect(page.locator('#working-together-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#working-together .collaboration-options')).toBeVisible();
  await expect(page.locator('#site-nav a[href="#working-together"]')).toHaveAttribute('aria-current', 'location');
});

test('professional language is specific about evidence, audiences and intended outcomes', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.hero .lede')).toHaveText('I build online resources informed by social research to deliver digital experiences that empower people and strengthen communities.');
  await expect(page.locator('#research-section-panel > summary p')).toHaveText('My background in advocacy, applied social research and public policy analysis informs how I frame questions, communicate evidence and design digital resources. Knowledge translation means making that evidence understandable and useful. The publications below illustrate the experience I bring to this work.');
  await expect(page.locator('#people-section-panel > summary')).toContainText('community development, social inclusion and advocacy');
  await expect(page.locator('#working-together-panel > summary .focus-label > p')).toContainText('community organisations, charities, researchers, educators');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toHaveText('Learn more about how my background in advocacy, applied social research and public policy analysis informs the way I understand briefs, frame questions, communicate evidence and design digital resources.');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p')).toBeVisible();
  await expect(page.locator('#people .approach-summary-copy')).toHaveCount(0);
  await page.locator('#approach-panel > summary').click();
  await page.locator('#people-section-panel > summary').click();
  const profileLink = page.locator('#people-panel > a');
  await expect(profileLink).toBeVisible();
  await expect(profileLink).toHaveText('Learn more on');
  await expect(profileLink).toHaveAccessibleName('Learn more on LinkedIn');
  await expect(profileLink).toHaveAttribute('href', 'https://www.linkedin.com/in/sam-o-brien-olinger-b658283a/');
  await expect(profileLink.locator('img.social-icon--linkedin')).toHaveCount(1);
  await expect(profileLink.locator('img.social-icon--linkedin')).toHaveAttribute('aria-hidden', 'true');
  await expect(profileLink.locator('img.social-icon--linkedin')).toHaveAttribute('alt', '');
});


test('Working together retains collaboration options with native disclosure controls and the migration case study remains usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.locator('#contact .contact-copy > .eyebrow')).toHaveCount(0);
  await expect(page.locator('#contact')).toHaveAttribute('aria-label', 'Contact');
  await expect(page.locator('#contact > summary')).toHaveText('Contact');
  await expect(page.locator('#contact .collaboration-options')).toHaveCount(0);
  await expect(page.locator('.collaboration-options')).toHaveCount(1);
  const options = page.locator('#working-together-panel > .hierarchy-content > .collaboration-options');
  const summary = page.locator('#working-together-panel > summary');
  await expect(options).toBeHidden();
  await summary.click();
  await expect(options).toBeVisible();
  await expect(options).toHaveAccessibleName('Collaboration options');
  await expect(options.locator('#collaboration-title')).toHaveCount(0);
  await expect(options.getByRole('heading', { name: 'Ways we could work together' })).toHaveCount(0);
  await expect(options.locator('li')).toHaveCount(4);
  await expect(options.locator('li > strong')).toHaveText([
    'Accessible digital resources', 'Learning and communication',
    'Research into practice', 'Community-informed project development'
  ]);
  await expect(options).toContainText('Research into practice');
  await expect(options.locator('.collaboration-note')).toHaveCount(0);
  await summary.press('Enter');
  await expect(options).toBeHidden();
  await summary.press('Space');
  await expect(options).toBeVisible();
  await expect(page.locator('.hero .actions')).toHaveCount(0);
  await expect(page.locator('#site-nav a[href="#contact"]')).toHaveCount(0);
  await expect(page.locator('#site-nav #contact > summary')).toHaveCount(1);
  await page.locator('#work-panel > summary').click();
  const journeys = page.locator('.featured-projects > article[aria-labelledby="featured-journeys-to-ireland"]');
  await expect(journeys).toHaveCount(1);
  await journeys.locator('.featured-disclosure > summary').click();
  await expect(journeys.locator('.featured-project-image img')).toBeVisible();
  await expect(journeys.locator('.project-facts')).toContainText('React');
  await journeys.locator('.case-study-link').click();
  await expect(page).toHaveURL(/\/case-studies\/journeys-to-ireland\.html$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Journeys to Ireland');
  await expect(page.locator('#evidence')).toContainText('does not establish');
  await expect(page.locator('#next-steps')).toContainText('pilot');
  const image = page.locator('.case-study-image img');
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  await expect(page.locator('main')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.getByRole('link', { name: 'Back to selected work', exact: true }).click();
  await expect(page).toHaveURL(/\/index\.html#work$/);
});

