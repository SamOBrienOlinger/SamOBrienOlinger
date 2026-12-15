const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

async function openSample(page, id) {
  const panel = page.locator('#' + id);
  const project = page.locator('.work-disclosure').filter({ has: panel });
  await project.locator(':scope > summary').click();
  await panel.locator('summary').press('Enter');
  await expect(panel).toHaveJSProperty('open', true);
  return panel;
}

test('the first decision, local topics and perspective sample support keyboard reset and close', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#work');
  const journey = await openSample(page, 'journey-demo');
  const choices = journey.locator('[data-feedback]');
  await choices.nth(1).press('Space');
  await expect(journey.getByRole('status')).toContainText('permission');
  await choices.first().press('Enter');
  await expect(journey.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(journey.getByRole('status')).toContainText('official criteria');
  await journey.getByText('Start again').click();
  await expect(choices.first()).toBeFocused();
  await expect(journey.getByRole('status')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(journey.locator('summary')).toBeFocused();
  await expect(journey).toHaveJSProperty('open', false);

  const local = await openSample(page, 'community-demo');
  await expect(local.getByRole('status')).toBeEmpty();
  await local.getByText('Transport', { exact: true }).click();
  await expect(local.getByRole('status')).toContainText('The Luas Red Line');
  await expect(local.locator('[aria-current="true"]')).toHaveText('Transport');
  await expect(local.getByRole('heading')).toHaveText('The Luas Red Line');
  await expect(local.locator('#community-topic-link')).toHaveAttribute('href', /learn\.html#connections$/);
  await local.getByText('Reset topics').click();
  await expect(local.getByText('Place', { exact: true })).toBeFocused();
  await expect(local.getByRole('heading')).toHaveText('Saggart village');
  await local.getByText('Close sample').click();
  await expect(local.locator('summary')).toBeFocused();

  const encounter = await openSample(page, 'perspective-peek');
  await encounter.getByRole('button', { name: 'Garda', exact: true }).press('Enter');
  await page.keyboard.press('Escape');
  await expect(encounter.locator('summary')).toBeFocused();
  await expect(encounter).toHaveJSProperty('open', false);
});

test('the local dog story can be edited and cleared without sending data', async ({ page }) => {
  const external = [];
  await page.route('**/*', route => {
    const request = route.request();
    if (request.method() === 'GET' && request.url().startsWith(baseURL)) return route.continue();
    external.push(request.method() + ' ' + request.url());
    return route.abort();
  });
  await page.goto('./#work');
  const draft = await openSample(page, 'draft-demo');
  const title = draft.getByLabel('Post title', { exact: false });
  await title.fill('Pip’s first swim');
  await draft.getByLabel('Story (optional)').fill('A <b>big</b> splash.');
  await draft.getByText('Preview post', { exact: true }).click();
  await expect(draft.locator('#draft-result')).toBeFocused();
  await expect(draft.locator('#draft-result-content')).toHaveText('A <b>big</b> splash.');
  await draft.getByText('Keep editing').click();
  await expect(title).toHaveValue('Pip’s first swim');
  await draft.getByText('Clear draft').click();
  await expect(title).toBeFocused();
  await expect(title).toHaveValue('');
  await expect(draft.locator('textarea')).toHaveValue('');
  await draft.getByText('Close sample').click();
  await expect(draft.locator('summary')).toBeFocused();
  expect(external).toEqual([]);
});

test('the sky illustration loads on demand and stays still until selected', async ({ page }, testInfo) => {
  const skyRequests = [];
  page.on('request', request => {
    if (request.url().includes('yellowknife-sky.svg')) skyRequests.push(request.url());
  });
  await page.goto('./#work');
  const sky = page.locator('#sky-demo');
  await page.locator('#featured-yellowknife-panel > summary').click();
  expect(skyRequests).toEqual([]);
  const loaded = page.waitForResponse(response => response.url().endsWith('yellowknife-sky.svg'));
  await sky.locator('summary').click();
  expect((await loaded).ok()).toBe(true);
  const scene = sky.getByRole('img');
  const night = sky.getByRole('button', { name: 'Aurora' });
  const day = sky.getByRole('button', { name: 'Daylight', exact: true });
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect(scene).toHaveAccessibleName(/daylight/);
  const opacity = () => scene.evaluate(el => getComputedStyle(el, '::after').opacity);
  expect(await opacity()).toBe('0');
  if (testInfo.project.use.hasTouch) await night.tap();
  else await night.press('Enter');
  await expect.poll(opacity).toBe('1');
  await expect(scene).toHaveAccessibleName(/Northern Lights/);
  const height = (await scene.boundingBox()).height;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sky.getByText('Reset to daylight').click();
  await expect(day).toBeFocused();
  expect(await opacity()).toBe('0');
  expect(await scene.evaluate(el => getComputedStyle(el, '::after').transitionDuration)).toBe('0s');
  expect((await scene.boundingBox()).height).toBeCloseTo(height, 1);
  await page.keyboard.press('Escape');
  await expect(sky.locator('summary')).toBeFocused();
});

test('project links and topic destinations survive without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
  try {
    const page = await context.newPage();
    await page.goto('./');
    await expect(page.locator('#selected-projects a[href^="https:"]')).toHaveCount(3);
    await page.locator('#work-panel > summary').click();
    // Check native disclosure state and link visibility without evaluating
    // JavaScript properties in a scripting-disabled Firefox context.
    const local = page.locator('#community-demo');
    await page.locator('.work-disclosure:has(#community-demo) > summary').click();
    await local.locator('summary').press('Enter');
    await expect(local).toHaveAttribute('open', '');
    const transport = local.getByRole('link', { name: 'Transport', exact: true });
    await expect(transport).toBeVisible();
    await expect(transport).toHaveAttribute('href', /learn\.html#connections$/);
    for (const project of await page.locator('.work-disclosure:has([data-sample])').all()) {
      if (await project.getAttribute('open') === null) await project.locator(':scope > summary').click();
      await expect(project.locator('.project-links a').first()).toBeVisible();
    }
  } finally { await context.close(); }
});

test('expanded samples fit narrow screens with enlarged text and preserve visible focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('./#work');
  await page.evaluate(() => {
    for (const sample of document.querySelectorAll('[data-sample]')) {
      sample.closest('.work-disclosure').open = true;
      sample.open = true;
    }
  });
  await expect(page.locator('.sky-scene')).toBeVisible();
  for (const width of [320, 390, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const scale of [100, 200]) {
      const clipped = await page.evaluate(scale => {
        document.documentElement.style.fontSize = scale + '%';
        const controls = [...document.querySelectorAll('[data-sample] :is(button, input, textarea, a, summary)')];
        return controls.filter(el => {
          const box = el.getBoundingClientRect();
          if (!box.width) return false;
          const sample = el.closest('[data-sample]').getBoundingClientRect();
          return box.height < 44 || box.width < 44 || box.left < sample.left - 1 || box.right > sample.right + 1
            || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.id || el.textContent);
      }, scale);
      expect(clipped, width + 'px at ' + scale + '%').toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    }
  }
  await page.locator('#journey-demo summary').press('Tab');
  const first = page.locator('[data-feedback]').first();
  await expect(first).toBeFocused();
  await expect(first).toHaveCSS('outline-style', 'solid');
});
