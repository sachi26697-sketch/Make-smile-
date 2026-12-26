import { expect, test, type Page } from '@playwright/test';

async function expectAuthState(page: Page, mode: 'login' | 'signup') {
  await expect(page.locator('.auth-setup-notice:visible, .auth-form:visible')).toHaveCount(1);
  if (await page.locator('.auth-setup-notice:visible').count()) {
    await expect(page.getByRole('heading', { name: 'Authentication is not configured yet' })).toBeVisible();
    await expect(page.getByText('No account has been created and no demo data has been saved.')).toBeVisible();
  } else {
    await expect(page.locator(`#${mode}-email:visible`)).toBeVisible();
    await expect(page.locator(`#${mode}-password:visible`)).toBeVisible();
  }
}

test('homepage renders visible content and working hero CTAs', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveTitle('MAKE SMILE — Create a smile. Share a memory.');
  await expect(page.locator('main:visible')).toHaveCount(1);
  await expect(page.locator('main:visible > section')).toHaveCount(8);
  await expect(page.locator('.template-card:visible')).toHaveCount(16);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toContainText('Make Every');
  await expect(heading).toContainText('Moment Special.');
  await expect.poll(() => page.locator('.hero-copy:visible').evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
  expect(await page.locator('.hero-copy:visible').evaluate((element) => element.style.opacity)).toBe('');
  await expect.poll(() => page.locator('.hero-visual img:visible').evaluate((image) => image instanceof HTMLImageElement ? image.naturalWidth : 0)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Explore Templates', exact: true }).click();
  await expect(page).toHaveURL('/templates');
  await page.goto('/');
  await page.getByRole('link', { name: 'Try a little joy', exact: true }).click();
  await expect(page).toHaveURL('/templates/birthday-bloom/demo');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Birthday, beautifully said');
  expect(pageErrors).toEqual([]);
});

test('homepage category filters show every occasion and reset', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('.gallery-section .template-card:visible');
  await expect(cards).toHaveCount(13);
  await page.getByRole('button', { name: /Birthday wishes/ }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Birthday, beautifully said');
  await expect(page.locator('.gallery-status:visible')).toContainText('1 experience');
  await page.getByRole('button', { name: /Valentine's Day/ }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('A heartbeat just for you');
  await page.getByRole('button', { name: /Interactive games/ }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Find your matching memory');
  await page.getByRole('button', { name: /All moments/ }).click();
  await expect(cards).toHaveCount(13);
  await expect(page.getByRole('button', { name: /All moments/ })).toHaveAttribute('aria-pressed', 'true');
});

test('pricing preserves plan context and never implies that sign-up grants access', async ({ page }) => {
  await page.goto('/pricing?template=birthday-bloom&plan=7_days');
  await expect(page.locator('main:visible')).toHaveCount(1);
  await expect(page.locator('.price-card:visible')).toHaveCount(3);
  await expect(page.locator('.price-card-featured:visible')).toContainText('7 Days');
  await expect(page.locator('.pricing-page-note:visible')).toContainText('Creating an account does not unlock editing');
  await expect(page.locator('.pricing-page-note:visible')).toContainText('future access requires verified payment');
  const selectedCard = page.locator('.price-card:visible').filter({ hasText: '7 Days' });
  const signUp = selectedCard.getByRole('link', { name: 'Sign up to begin' });
  await expect(signUp).toHaveAttribute('href', '/signup?plan=7_days&template=birthday-bloom');
  await signUp.click();
  await expect(page).toHaveURL('/signup?plan=7_days&template=birthday-bloom');
  await expectAuthState(page, 'signup');
});

test('anonymous dashboard access redirects to a truthful login state', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=\/dashboard$/);
  await expectAuthState(page, 'login');
});

test('an unknown demo route returns a real 404', async ({ page }) => {
  const response = await page.goto('/templates/not-a-template/demo');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'This page isn’t part of the memory.', exact: true })).toBeVisible();
});
