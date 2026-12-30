const { test, expect } = require('@playwright/test');

test('Research and Experience accordions support pointer and keyboard activation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.locator('#approach-panel > summary').click();
  await page.locator('#research-section-panel > summary').click();
  const outerSummary = page.locator('.approach #research-panel > summary');
  const publishedWork = page.locator('#research-publications');
  await expect(publishedWork).toBeHidden();
  await expect(outerSummary).toContainText('Policy and collaborative research');
  await outerSummary.click();
  await expect(publishedWork).toBeVisible();
  await expect(publishedWork.getByRole('heading', { name: 'Selected contributions', exact: true })).toBeVisible();
  await expect(publishedWork.locator('.publication').last()).toBeVisible();
  await outerSummary.click();
  await expect(publishedWork).toBeHidden();
  await page.locator('.menu-toggle').click();
  await page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link', { name: 'Background', exact: true }).click();
  await expect(page).toHaveURL(/#approach$/);
  await expect(page.locator('#approach')).toBeFocused();
  await expect(page.locator('#approach-panel')).toHaveAttribute('open', '');
  await expect(page.locator('#research-section-panel')).toHaveAttribute('open', '');
  await expect(publishedWork).toBeHidden();
  await outerSummary.press('Enter');
  await expect(publishedWork).toBeVisible();
  await outerSummary.press('Space');
  await expect(publishedWork).toBeHidden();
  const peopleSummary = page.locator('#people-section-panel > summary');
  const peopleContent = page.locator('#people-section-panel > .hierarchy-content');
  const background = page.locator('#approach-panel > .hierarchy-content > .background-section');
  await expect(peopleSummary.locator('#people-title')).toHaveText('Experience');
  await expect(peopleContent).toBeHidden();
  await expect(background).toBeVisible();
  await peopleSummary.click();
  await expect(peopleContent).toBeVisible();
  await expect(background).toBeVisible();
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toBeVisible();
  await expect(page.locator('#people-panel > a')).toBeVisible();
  await peopleSummary.press('Enter');
  await expect(peopleContent).toBeHidden();
  await expect(background).toBeVisible();
  await peopleSummary.press('Space');
  await expect(peopleContent).toBeVisible();
  await expect(background).toBeVisible();
});

test('expanded Research and Experience content fits phones, dark mode and enlarged text', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('./#people');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#people-panel > a')).toBeVisible();
  await page.locator('#research-section-panel > summary').click();
  await page.locator('#research-panel > summary').click();
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toBeVisible();
  const episode = page.locator('#research-publications .publication').first();
  await expect(episode).toBeVisible();
  await expect(episode).toHaveAttribute('href', 'https://tortoiseshack.ie/25-policing-and-racism-in-ireland/');
  await expect(episode.locator('strong')).toHaveText('Policing and Racism in Ireland');
  await expect(episode.locator('.publication-relevance')).toHaveText(
    'Policed in Ireland, the podcast that seeks to capture the experiences people have with the police, and put those voices front and centre. Hosted by Dr Vicky Conway'
  );
  const cover = episode.locator('.publication-cover');
  await cover.scrollIntoViewIfNeeded();
  await expect(cover).toHaveAttribute('src', 'assets/images/policed-episode-25.webp');
  await expect.poll(() => cover.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('#approach-panel > summary .approach-summary-copy > p, #approach-panel > .hierarchy-content > p')).toHaveCount(1);
  await expect(page.locator('#research .publication')).toHaveCount(9);
  await expect(page.locator('#research .publication-cover')).toHaveCount(8);
  for (const size of ['100%', '200%']) {
    await page.evaluate(value => document.documentElement.style.fontSize = value, size);
    const summaries = await page.locator('.accordion > summary:visible').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, fits: element.scrollWidth <= element.clientWidth + 1 };
    }));
    for (const summary of summaries) {
      expect(summary.width).toBeGreaterThanOrEqual(44);
      expect(summary.height).toBeGreaterThanOrEqual(44);
      expect(summary.fits).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const layout = await page.evaluate(() => {
      const card = document.querySelector('#research-panel').getBoundingClientRect();
      const content = document.querySelector('#research-panel > .accordion-content').getBoundingClientRect();
      const people = document.querySelector('#people').getBoundingClientRect();
      return { contained: content.left >= card.left && content.right <= card.right, peopleBelow: people.top >= content.bottom };
    });
    expect(layout).toEqual({ contained: true, peopleBelow: true });
    await expect(page.locator('.publication').last()).toBeVisible();
  }
});


test('Projects retains nested disclosures and fits enlarged text', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('./');
  const summary = page.locator('#work-panel > summary');
  const content = page.locator('#work-panel > .hierarchy-content');
  const projects = content.locator('.featured-projects');
  const project = page.locator('#featured-spoodlespace-panel');
  await expect(content).toBeHidden();
  await summary.click();
  await expect(content).toBeVisible();
  await expect(page).not.toHaveURL(/#/);
  await expect(projects.locator('.featured-disclosure')).toHaveCount(7);
  await project.locator(':scope > summary').click();
  await expect(project.locator(':scope > .work-disclosure-body')).toBeVisible();
  await summary.press('Enter');
  await expect(content).toBeHidden();
  await summary.press('Space');
  await expect(content).toBeVisible();
  await expect(project).toHaveAttribute('open', '');
  const workLink = page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link', { name: 'All projects', exact: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    await summary.click();
    await expect(content).toBeHidden();
    if (await page.locator('.menu-toggle').isVisible()) await page.locator('.menu-toggle').click();
    await workLink.click();
    await expect(page).toHaveURL(/#work$/);
    await expect(page.locator('#work')).toBeFocused();
    await expect(content).toBeVisible();
    await expect(project.locator(':scope > .work-disclosure-body')).toBeVisible();
  }
  for (const size of ['100%', '200%']) {
    await page.evaluate(value => document.documentElement.style.fontSize = value, size);
    await expect.poll(() => project.evaluate(element => {
      const card = element.getBoundingClientRect();
      const media = element.querySelector('.featured-project-image').getBoundingClientRect();
      const panel = element.closest('#work-panel').getBoundingClientRect();
      return card.left >= panel.left - 1 && card.right <= panel.right + 1 && media.width > 100
        && element.scrollWidth <= element.clientWidth + 1
        && document.documentElement.scrollWidth <= document.documentElement.clientWidth;
    })).toBe(true);
    for (const trigger of await projects.locator('.work-disclosure > summary').all()) {
      const box = await trigger.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const beaver = page.locator('#featured-beaver-panel');
    await beaver.locator(':scope > summary').click();
    await expect(beaver.locator(':scope > .work-disclosure-body')).toBeVisible();
    await expect(project.locator(':scope > .work-disclosure-body')).toBeVisible();
    await beaver.locator(':scope > summary').click();
  }
});
