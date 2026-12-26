import { expect, test, type Page } from '@playwright/test';

function marketplace(page: Page) {
  // The accessible region excludes hidden streamed copies during hydration.
  return page.getByRole('region', { name: 'Find your next little moment.' });
}

const slugs = [
  'birthday-bloom', 'proposal-letter', 'valentines-heartbeat', 'marriage-promise',
  'anniversary-letter', 'forgiveness-note', 'love-letter-pages', 'friendship-note',
  'festival-lights', 'congratulations-confetti', 'celebration-invite', 'memory-game', 'surprise-ribbons',
];

test('marketplace search, category filters, empty state, and reset work together', async ({ page }) => {
  await page.goto('/templates');
  const results = marketplace(page);
  const cards = results.locator('.marketplace-grid .template-card');
  await expect(cards).toHaveCount(6);
  await page.getByRole('searchbox', { name: 'Search templates' }).fill('game');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Find your matching memory');
  await page.getByRole('searchbox', { name: 'Search templates' }).fill('no such feeling');
  await expect(results.locator('.marketplace-empty')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(cards).toHaveCount(6);
  await page.getByRole('button', { name: /Valentine's Day/ }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('A heartbeat just for you');
  await page.getByRole('button', { name: /All moments/ }).click();
  await expect(cards).toHaveCount(6);
});

test('featured, recently added, popular, and name sorting change the gallery', async ({ page }) => {
  await page.goto('/templates');
  const firstCard = marketplace(page).locator('.marketplace-grid .template-card').first();
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('recent');
  await expect(firstCard).toHaveAttribute('data-template-slug', 'surprise-ribbons');
  await page.getByRole('button', { name: 'Popular picks', exact: true }).click();
  await expect(firstCard).toHaveAttribute('data-template-slug', 'proposal-letter');
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('name');
  await expect(firstCard).toHaveAttribute('data-template-slug', 'forgiveness-note');
  await page.getByRole('button', { name: 'Featured', exact: true }).click();
  await expect(firstCard).toHaveAttribute('data-template-slug', 'proposal-letter');
});

test('pagination loads bounded pages and supports direct page selection', async ({ page }) => {
  await page.goto('/templates');
  const results = marketplace(page);
  const status = results.locator('.marketplace-status');
  const cards = results.locator('.marketplace-grid .template-card');
  await expect(status).toContainText('page 1 of 3');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(status).toContainText('page 2 of 3');
  await expect(cards).toHaveCount(6);
  await page.getByRole('button', { name: 'Page 3', exact: true }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('data-template-slug', 'forgiveness-note');
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(status).toContainText('page 2 of 3');
});

test('URL filters initialize the marketplace without a login', async ({ page }) => {
  const response = await page.goto('/templates?q=game&category=games&sort=popular');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('searchbox', { name: 'Search templates' })).toHaveValue('game');
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('popular');
  const cards = marketplace(page).locator('.marketplace-grid .template-card');
  await expect(cards).toHaveCount(1);
  await expect(cards).toHaveAttribute('data-template-slug', 'memory-game');
});

test('template details link to a complete demo and back to the marketplace', async ({ page }) => {
  await page.goto('/templates/valentines-heartbeat');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A heartbeat just for you');
  await expect(page.locator('.template-field-list li:visible')).toHaveCount(3);
  await page.getByRole('link', { name: 'Try the demo', exact: true }).click();
  await expect(page).toHaveURL('/templates/valentines-heartbeat/demo');
  await expect(page.locator('[data-demo-mode="readonly"]:visible')).toHaveCount(1);
  await page.getByRole('link', { name: 'Back to the marketplace', exact: true }).click();
  await expect(page).toHaveURL('/templates');
});

test('all 13 demos are anonymous, read-only, and have no editing form', async ({ page }) => {
  for (const slug of slugs) {
    const response = await page.goto(`/templates/${slug}/demo`);
    expect(response?.status(), slug).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('[data-demo-mode="readonly"]:visible')).toHaveCount(1);
    await expect(page.locator('[data-demo-mode="readonly"]:visible input, [data-demo-mode="readonly"]:visible textarea, [data-demo-mode="readonly"]:visible select')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Return to marketplace', exact: true })).toBeVisible();
  }
});

test('unknown template details and demos return real 404 responses', async ({ page }) => {
  expect((await page.goto('/templates/not-a-template'))?.status()).toBe(404);
  expect((await page.goto('/templates/not-a-template/demo'))?.status()).toBe(404);
});
