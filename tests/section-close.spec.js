const { test, expect } = require('@playwright/test');

const sections = [
  ['work-panel', 'Projects'],
  ['approach-panel', 'Background'],
  ['working-together-panel', 'Working together']
];

test('each main section offers a bottom close button that collapses and restores focus', async ({ page }, testInfo) => {
  test.skip(!['Android Chrome 360', 'iOS WebKit 375', 'Desktop Firefox'].includes(testInfo.project.name),
    'Check one mobile and one desktop browser per engine.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  for (const [id, label] of sections) {
    const panel = page.locator('#' + id);
    const summary = panel.locator(':scope > summary');
    const button = panel.locator(':scope > .hierarchy-content > [data-section-close]');
    await expect(button).toHaveCount(1);
    await expect(button).toBeHidden();
    await summary.click();
    await expect(panel).toHaveAttribute('open', '');
    await expect(button).toBeVisible();
    await expect(button).toHaveText('Close ' + label);
    await expect(button.locator('.accordion-icon')).toHaveAttribute('aria-hidden', 'true');
    const box = await button.boundingBox();
    expect(box.height, label + ': close target height').toBeGreaterThanOrEqual(44);
    expect(box.width, label + ': close target width').toBeGreaterThanOrEqual(44);
    await button.click();
    await expect(panel).not.toHaveAttribute('open', '');
    await expect(button).toBeHidden();
    await expect(summary, label + ': focus returns to the persistent summary').toBeFocused();
    await expect(summary, label + ': return to section start').toBeInViewport();
  }
});

test('bottom close buttons work with keyboard and never interfere with nested disclosures', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const projects = page.locator('#work-panel');
  await projects.locator(':scope > summary').click();
  const firstProject = page.locator('#featured-stopped-both-sides-panel');
  await firstProject.locator(':scope > summary').click();
  await expect(firstProject).toHaveAttribute('open', '');
  const projectsClose = projects.locator(':scope > .hierarchy-content > [data-section-close]');
  await projectsClose.focus();
  await projectsClose.press('Enter');
  await expect(projects).not.toHaveAttribute('open', '');
  await expect(projects.locator(':scope > summary')).toBeFocused();
  await projects.locator(':scope > summary').press('Enter');
  await expect(firstProject).toHaveAttribute('open', '');
  await expect(firstProject.locator(':scope > .work-disclosure-body')).toBeVisible();
  await projectsClose.focus();
  await projectsClose.press('Space');
  await expect(projects).not.toHaveAttribute('open', '');
  await expect(projects.locator(':scope > summary')).toBeFocused();
});

test('close controls remain reachable without horizontal overflow across screen sizes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  for (const width of [320, 375, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [id] of sections) {
      const panel = page.locator('#' + id);
      await panel.locator(':scope > summary').click();
      const close = panel.locator(':scope > .hierarchy-content > [data-section-close]');
      await close.scrollIntoViewIfNeeded();
      const metrics = await close.evaluate(button => {
        const rect = button.getBoundingClientRect();
        return {
          withinViewport: rect.left >= -1 && rect.right <= document.documentElement.clientWidth + 1,
          noOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          height: rect.height,
          contentFits: button.scrollWidth <= button.clientWidth + 1
        };
      });
      expect(metrics, width + 'px, ' + id).toMatchObject({
        withinViewport: true, noOverflow: true, contentFits: true
      });
      expect(metrics.height).toBeGreaterThanOrEqual(44);
      await close.click();
    }
  }
});

test('native section summaries still close panels without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  try {
    const page = await context.newPage();
    await page.goto('./');
    for (const [id] of sections) {
      const panel = page.locator('#' + id);
      const summary = panel.locator(':scope > summary');
      const close = panel.locator(':scope > .hierarchy-content > [data-section-close]');
      await summary.click();
      await expect(panel).toHaveAttribute('open', '');
      await expect(close).toBeHidden();
      await summary.press('Enter');
      await expect(panel).not.toHaveAttribute('open', '');
    }
  } finally { await context.close(); }
});
