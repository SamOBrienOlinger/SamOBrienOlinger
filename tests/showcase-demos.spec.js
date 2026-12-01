const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('./creative-preview.html');
  await expect(page.locator('#sample-encounter')).toHaveAttribute('data-enhanced', 'true');
});

test('encounter reveals an explanation explicitly and retains a decision across both perspectives', async ({ page }) => {
  const sample = page.locator('#sample-encounter');
  await sample.locator('[data-encounter-role="public"]').click();
  await expect(sample).toHaveAttribute('data-encounter-stage', 'decide');
  await sample.locator('[data-encounter-choice="1"]').click();
  await expect(sample.locator('#encounter-feedback')).toBeVisible();
  await expect(sample.locator('#encounter-explanation')).toBeHidden();
  await sample.locator('#encounter-explain').click();
  await expect(sample.locator('#encounter-explanation')).toBeVisible();
  await expect(sample.locator('#encounter-explanation-title')).toBeFocused();
  await sample.locator('#encounter-compare').click();
  await expect(sample).toHaveAttribute('data-encounter-stage', 'compare');
  await expect(sample.locator('[data-encounter-role="garda"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sample.locator('#encounter-memory')).toContainText('Ask why you are being stopped');
  await expect(sample.locator('#encounter-question')).toContainText('As the Garda');
  await sample.locator('[data-encounter-choice="0"]').click();
  await sample.locator('#encounter-explain').click();
  await expect(sample.locator('#encounter-lesson')).toContainText('General enquiries do not create a detention power');
  await sample.locator('#encounter-return').click();
  await expect(sample.locator('[data-encounter-choice="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sample.locator('#encounter-explanation')).toBeVisible();
  await sample.locator('#encounter-reset').click();
  await expect(sample).toHaveAttribute('data-encounter-stage', 'choose');
  await expect(sample.locator('#encounter-turn')).toBeHidden();
  await expect(sample.locator('[data-encounter-role="public"]')).toBeFocused();
  await sample.locator('[data-encounter-role="garda"]').click();
  await expect(sample.locator('#encounter-explanation')).toBeHidden();
  await expect(sample.locator('[aria-pressed="true"][data-encounter-choice]')).toHaveCount(0);
});

test('every source-derived response gives its own feedback and remains keyboard operable', async ({ page }) => {
  const sample = page.locator('#sample-encounter');
  for (const [role, count] of [['public', 3], ['garda', 2]]) {
    await sample.locator(`[data-encounter-role="${role}"]`).focus();
    await page.keyboard.press('Enter');
    for (let index = 0; index < count; index += 1) {
      const choice = sample.locator(`[data-encounter-choice="${index}"]`);
      await choice.focus();
      await page.keyboard.press('Space');
      await expect(sample.locator(`[data-encounter-choice="${index}"]`)).toBeFocused();
      await expect(sample.locator(`[data-encounter-choice="${index}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(sample.locator('#encounter-feedback-text')).not.toBeEmpty();
      await expect(sample.locator('#encounter-announcement')).toContainText('Response selected.');
      await sample.locator('#encounter-explain').click();
      await expect(sample.locator('#encounter-lesson')).not.toBeEmpty();
    }
  }
});

test('community topic explorer updates content and retains accurate live destinations', async ({ page }) => {
  const demo = page.locator('#community-demo');
  await demo.locator('[data-community-topic="connections"]').click();
  await expect(demo.locator('#community-topic-title')).toHaveText('The Luas Red Line');
  await expect(demo.locator('#community-topic-link')).toHaveAttribute('href', /learn\.html#connections$/);
  await expect(demo.locator('[data-community-topic="connections"]')).toHaveAttribute('aria-current', 'true');
  await demo.locator('[data-community-topic="community"]').click();
  await expect(demo.locator('#community-topic-title')).toContainText('Schoolhouse');
  await expect(demo.locator('#community-topic-copy')).toContainText('rentable spaces');
  await demo.locator('#community-reset').click();
  await expect(demo.locator('#community-topic-title')).toHaveText('Saggart village');
  await expect(demo.locator('[data-community-topic="place"]')).toBeFocused();
});

test('local composer previews text safely, preserves editing and clears every draft field', async ({ page }) => {
  const demo = page.locator('#draft-demo');
  const title = demo.locator('#draft-title');
  await title.fill('An afternoon with Benji');
  await demo.locator('#draft-content').fill('<img src=x onerror=alert(1)>\nA walk by the river.');
  await demo.locator('#draft-preview').click();
  await expect(demo.locator('#draft-result')).toBeFocused();
  await expect(demo.locator('#draft-result-title')).toHaveText('An afternoon with Benji');
  await expect(demo.locator('#draft-result-content')).toContainText('<img src=x onerror=alert(1)>');
  await expect(demo.locator('#draft-result img')).toHaveCount(0);
  await expect(demo.locator('#draft-announcement')).toContainText('Nothing has been published');
  await demo.locator('#draft-edit').click();
  await expect(title).toBeFocused();
  await expect(title).toHaveValue('An afternoon with Benji');
  await demo.locator('#draft-reset').click();
  await expect(title).toHaveValue('');
  await expect(demo.locator('#draft-content')).toHaveValue('');
  await expect(demo.locator('#draft-result')).toBeHidden();
  await expect(demo.locator('#draft-result-title')).toBeEmpty();
});

test('composer rejects a whitespace-only title before showing a preview', async ({ page }) => {
  const demo = page.locator('#draft-demo');
  await demo.locator('#draft-title').fill('   ');
  await demo.locator('#draft-preview').click();
  await expect(demo.locator('#draft-result')).toBeHidden();
  await expect(demo.locator('#draft-title')).toBeFocused();
  expect(await demo.locator('#draft-title').evaluate(element => element.validity.valid)).toBe(false);
});

test('without JavaScript the source-derived scene, topic destinations and project links remain available', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto(new URL('./creative-preview.html', baseURL).href);
    await expect(page.locator('#sample-encounter .encounter-scene')).toContainText('Alex is walking home');
    await expect(page.locator('[data-encounter-role="public"]')).toBeDisabled();
    await expect(page.locator('#sample-encounter noscript')).toBeVisible();
    await expect(page.locator('#community-demo [data-community-topic="community"]')).toHaveAttribute('href', /learn\.html#community$/);
    await expect(page.locator('#draft-title')).toBeDisabled();
    await expect(page.locator('#draft-demo noscript')).toBeVisible();
  } finally {
    await context.close();
  }
});
