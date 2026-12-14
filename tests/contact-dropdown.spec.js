const { test, expect } = require('@playwright/test');
const { baseURL } = require('./test-environment.cjs');

async function ensureNavVisible(page) {
  const menuToggle = page.locator('.menu-toggle');
  if (await menuToggle.isVisible() && await menuToggle.getAttribute('aria-expanded') !== 'true') {
    await menuToggle.click();
  }
}

test('Contact in header opens the original email and LinkedIn links, then closes with Escape', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await ensureNavVisible(page);
  const contact = page.locator('#site-nav > #contact.nav-contact-menu');
  const summary = contact.locator(':scope > summary');
  const email = contact.locator('.contact-button');
  const linkedin = contact.locator('.social a');
  await expect(page.locator('main > .contact-section')).toHaveCount(0);
  await expect(contact).not.toHaveAttribute('open', '');
  await summary.click();
  await expect(contact).toHaveAttribute('open', '');
  await expect(email).toBeVisible();
  await expect(email).toHaveAttribute('href', 'mailto:samobrienolinger@gmail.com');
  await expect(linkedin).toBeVisible();
  await expect(linkedin).toHaveAttribute('href', 'https://www.linkedin.com/in/sam-o-brien-olinger-b658283a/');
  await email.focus();
  await email.press('Escape');
  await expect(contact).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();
  await summary.press('Enter');
  await expect(contact).toHaveAttribute('open', '');
  await summary.press('Space');
  await expect(contact).not.toHaveAttribute('open', '');
});

test('Contact dropdown dismisses on outside click and retains a stable page URL', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await ensureNavVisible(page);
  const contact = page.locator('#contact');
  await contact.locator(':scope > summary').click();
  await expect(contact).toHaveAttribute('open', '');
  await page.locator('.hero-name').click();
  await expect(contact).not.toHaveAttribute('open', '');
  await expect(page).not.toHaveURL(/#contact$/);
  await ensureNavVisible(page);
  await contact.locator(':scope > summary').click();
  await expect(contact).toHaveAttribute('open', '');
  await page.getByRole('navigation', { name: 'Primary', exact: true })
    .getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(contact).not.toHaveAttribute('open', '');
});

test('Contact deep links open the navbar disclosure on small screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('./#contact');
  const contact = page.locator('#contact');
  await expect(contact).toHaveAttribute('open', '');
  const mobileToggle = page.locator('.menu-toggle');
  if (await mobileToggle.isVisible()) {
    await expect(mobileToggle).toHaveAttribute('aria-expanded', 'true');
  }
  await expect(contact.locator('.contact-actions a')).toHaveCount(2);
  await expect(contact.locator('.contact-button')).toBeVisible();
});

test('Contact actions remain usable as a native disclosure when JavaScript is disabled', async ({ browser }) => {
  const context = await browser.newContext({
    baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 700 }
  });
  try {
    const page = await context.newPage();
    await page.goto('./');
    const contact = page.locator('#contact');
    const toggle = contact.locator(':scope > summary');
    await expect(toggle).toBeVisible();
    await expect(contact.locator('.contact-actions')).toBeHidden();
    await toggle.click();
    await expect(contact.locator('.contact-actions')).toBeVisible();
    await expect(contact.locator('.contact-actions a')).toHaveCount(2);
    await toggle.press('Enter');
    await expect(contact.locator('.contact-actions')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  } finally { await context.close(); }
});
