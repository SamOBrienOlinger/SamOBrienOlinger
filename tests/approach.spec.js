const { test, expect } = require('@playwright/test');

const primarySections = [
  { section: 'work', panel: 'work-panel', label: 'Projects' },
  { section: 'approach', panel: 'approach-panel', label: 'Background' },
  { section: 'working-together', panel: 'working-together-panel', label: 'Working together' }
];
const primaryPanelSelector = '[data-focus-reveal] > section.portfolio-section > .hierarchy-panel';

async function expectPrimaryOrder(page, activeSection) {
  const expected = primarySections.map(choice => choice.section);
  if (activeSection) await expect(page.locator('#' + activeSection + '-panel')).toHaveAttribute('open', '');
  await expect.poll(() => page.locator('[data-focus-reveal] > section.portfolio-section')
    .evaluateAll(sections => sections.map(section => section.id))).toEqual(expected);
}

async function cardPositions(page) {
  return page.locator(primaryPanelSelector + ' > summary').evaluateAll(cards => cards.map(card => {
    const { left, top, width, height } = card.getBoundingClientRect();
    return [left, top + scrollY, width, height].map(Math.round);
  }));
}

test.describe('stable section choices', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
      'Exercise the full selection matrix once per browser engine.');
  });

  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    test(`all three headings stay in place above the content at ${width}px and enlarged text`, async ({ page }, testInfo) => {
      test.setTimeout(90000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('./');
      await page.evaluate(async () => { await (window.portfolioFontReady || document.fonts.ready); });
      for (const textSize of ['100%', '200%']) {
        await page.evaluate(async size => {
          document.documentElement.style.fontSize = size;
          // Let the hero's ResizeObserver react to the font change before the
          // baseline. The subsequent comparisons cover only accordion actions.
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }, textSize);
        const initial = await cardPositions(page);
        for (const [index, choice] of primarySections.entries()) {
          const phase = `${width}px / ${textSize} / ${choice.label}`;
          const panel = page.locator('#' + choice.panel);
          const summary = panel.locator(':scope > summary');
          await summary.click();
          await expect(panel, phase).toHaveAttribute('open', '');
          await expect(page.locator(primaryPanelSelector + '[open]'), phase).toHaveCount(1);
          await expectPrimaryOrder(page, choice.section);
          await expect(panel.locator(':scope > .hierarchy-content'), phase).toBeVisible();
          expect(await cardPositions(page), phase).toEqual(initial);
          await expect(panel.locator(':scope > summary p, :scope > .hierarchy-content > p')).toBeVisible();
          for (const sibling of primarySections.filter(item => item !== choice)) {
            const inactive = page.locator('#' + sibling.panel);
            await expect(inactive, phase).not.toHaveAttribute('open', '');
            await expect(inactive.locator(':scope > summary h2'), phase).toBeVisible();
            await expect(inactive.locator(':scope > summary p'), phase).toHaveCount(width >= 832 ? 1 : 0);
            await expect(inactive.locator(':scope > summary'), phase).toHaveAccessibleName(new RegExp('^' + sibling.label));
          }
          await expect.poll(() => page.locator('[data-focus-reveal]').evaluate(stack => {
            const panels = Array.from(stack.querySelectorAll(':scope > section.portfolio-section > .hierarchy-panel'));
            const active = panels.find(item => item.open).querySelector(':scope > .hierarchy-content').getBoundingClientRect();
            const alternatives = panels.map(item => item.querySelector(':scope > summary'));
            const boxes = alternatives.map(item => item.getBoundingClientRect());
            const bounds = stack.getBoundingClientRect();
            return {
              above: boxes.every(box => box.bottom <= active.top + 1),
              fullWidth: Math.abs(active.left - bounds.left) <= 1 && Math.abs(active.right - bounds.right) <= 1,
              separate: boxes.every((box, i) => boxes.slice(i + 1).every(other =>
                box.right < other.left || box.left > other.right || box.bottom < other.top || box.top > other.bottom)),
              usable: alternatives.every((item, index) => boxes[index].width >= 44 && boxes[index].height >= 44
                && item.scrollWidth <= item.clientWidth + 1 && item.scrollHeight <= item.clientHeight + 1),
              noOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
            };
          }), { message: phase }).toEqual({ above: true, fullWidth: true, separate: true, usable: true, noOverflow: true });
          if (testInfo.project.name === 'Android Chrome 360' && [320, 1440].includes(width)
            && textSize === '100%' && choice.section === 'work') {
            await page.locator('[data-focus-reveal] > section.portfolio-section').first().scrollIntoViewIfNeeded();
            await page.screenshot({ path: testInfo.outputPath(`stable-sections-${width}.png`) });
          }
          // Both keyboard activations must return focus to the same summary.
          await panel.locator(':scope > .hierarchy-content > [data-section-close]').press(index % 2 ? 'Space' : 'Enter');
          await expect(page.locator(primaryPanelSelector + '[open]'), phase).toHaveCount(0);
          await expectPrimaryOrder(page);
          await expect(summary, phase).toBeFocused();
          expect(await cardPositions(page), phase).toEqual(initial);
        }
      }
    });
  }

  test('keyboard switching follows the visible choice order and retains nested disclosure state', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    const projects = page.locator('#work-panel');
    const projectSummary = projects.locator(':scope > summary');
    await projectSummary.press('Enter');
    await expectPrimaryOrder(page, 'work');
    await expect(projectSummary).toBeFocused();
    const nestedProject = page.locator('#featured-stopped-both-sides-panel');
    await nestedProject.locator(':scope > summary').press('Enter');
    await projects.locator(':scope > .hierarchy-content > [data-section-close]').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#approach-panel > summary')).toBeFocused();
    await page.keyboard.press('Tab');
    const workingSummary = page.locator('#working-together-panel > summary');
    await expect(workingSummary).toBeFocused();
    await workingSummary.press('Space');
    await expectPrimaryOrder(page, 'working-together');
    await expect(workingSummary).toBeFocused();
    await expect(projects).not.toHaveAttribute('open', '');
    await expect(nestedProject).toHaveAttribute('open', '');
    await workingSummary.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#approach-panel > summary')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(projectSummary).toBeFocused();
    await projectSummary.press('Enter');
    await expectPrimaryOrder(page, 'work');
    await expect(nestedProject.locator(':scope > .work-disclosure-body')).toBeVisible();
    await expect(page.locator('#working-together-panel')).not.toHaveAttribute('open', '');
  });

  test('hash navigation selects the required primary panel and preserves independent nested disclosures', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#featured-stopped-both-sides-panel');
    await expectPrimaryOrder(page, 'work');
    await expect(page.locator('#featured-stopped-both-sides-panel')).toHaveAttribute('open', '');
    for (const [hash, section, nested] of [
      ['career-background', 'approach', null],
      ['people', 'approach', 'people-section-panel'],
      ['working-together', 'working-together', null],
      ['research', 'approach', 'research-section-panel'],
      ['work', 'work', 'featured-stopped-both-sides-panel']
    ]) {
      await page.goto('./#' + hash);
      await expectPrimaryOrder(page, section);
      await expect(page.locator(primaryPanelSelector + '[open]')).toHaveCount(1);
      await expect(page.locator('#' + primarySections.find(choice => choice.section === section).panel))
        .toHaveAttribute('open', '');
      if (nested) await expect(page.locator('#' + nested)).toHaveAttribute('open', '');
      if (hash === 'research') await expect(page.locator('#people-section-panel')).toHaveAttribute('open', '');
    }
  });
});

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
  await expect(nav.locator('a[href^="#"]')).toHaveText(['Home', 'All projects', 'Background', 'Working together']);
  await expect(nav.locator('#contact > summary')).toHaveText('Contact');
  expect(await page.locator('[data-focus-reveal] > section.portfolio-section').evaluateAll(sections => sections.map(section => section.id)))
    .toEqual(['work', 'approach', 'working-together']);
  await expect(page.locator('#work-panel > summary #software-title')).toHaveText('Projects');
  await expect(page.locator('#work-panel > summary p, #work-panel > .hierarchy-content > p')).toHaveText('Explore all seven projects, with more detail, case studies and interactive examples. These independent projects are at different stages of development.');
  await expect(page.locator('#approach-panel > summary #approach-title')).toHaveText('Background');
  await expect(page.locator('#approach-panel > summary .approach-subheading, #approach-panel > summary .approach-slogan')).toHaveCount(0);
  await expect(page.locator('#approach-panel > summary .approach-principles')).toHaveCount(0);
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toHaveText('Learn more about how my background in advocacy, applied social research and public policy analysis informs the way I understand briefs, frame questions, communicate evidence and design digital resources.');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toHaveCount(1);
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
  await expect(page.locator('.hero .lede')).toHaveText('Research-informed software for positive social outcomes. I create accessible digital experiences that support community-led and self-directed learning, with a focus on diversity, equality, inclusion and social justice.');
  await expect(page.locator('#research-section-panel > summary p')).toHaveText('My background in advocacy, applied social research and public policy analysis informs how I frame questions, communicate evidence and design digital resources. Knowledge translation means making that evidence understandable and useful. The publications below illustrate the experience I bring to this work.');
  await expect(page.locator('#people-section-panel > summary')).toContainText('community development, social inclusion and advocacy');
  await expect(page.locator('#working-together-panel > summary .focus-label > p, #working-together-panel > .hierarchy-content > p')).toContainText('community organisations, charities, researchers, educators');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toHaveText('Learn more about how my background in advocacy, applied social research and public policy analysis informs the way I understand briefs, frame questions, communicate evidence and design digital resources.');
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toHaveCount(1);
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
  await expect(page.locator('.hero .hero-project-actions > a')).toHaveText(['Explore my work', 'Work with me']);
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

