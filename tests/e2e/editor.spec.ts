import { expect, test } from '@playwright/test';

const requestOrigin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000').origin;

const templates = [
  'birthday-bloom', 'proposal-letter', 'valentines-heartbeat', 'marriage-promise',
  'anniversary-letter', 'forgiveness-note', 'love-letter-pages', 'friendship-note',
  'festival-lights', 'congratulations-confetti', 'celebration-invite', 'memory-game', 'surprise-ribbons',
];

test('locked studio is a private three-panel preview with a pricing CTA', async ({ page }) => {
  await page.goto('/studio?template=birthday-bloom');
  await expect(page.locator('.editor-studio:visible')).toBeVisible();
  await expect(page.locator('.editor-left-panel:visible')).toBeVisible();
  await expect(page.locator('.editor-center-panel:visible')).toBeVisible();
  await expect(page.locator('.editor-right-panel:visible')).toBeVisible();
  await expect(page.locator('.editor-lock-banner:visible')).toContainText('private locked preview');
  await expect(page.getByRole('link', { name: 'Unlock editing' })).toHaveAttribute('href', '/pricing?template=birthday-bloom');
  await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  await expect(page.locator('[data-editor-preview]')).toBeVisible();
});

test('every initial template has a locked editor canvas and responsive device controls', async ({ page }) => {
  for (const slug of templates) {
    await page.goto(`/studio?template=${slug}`);
    await expect(page.locator('[data-editor-preview]:visible')).toBeVisible();
    await expect(page.locator('.studio-section:visible').first()).toBeVisible();
    await page.getByRole('button', { name: 'Mobile', exact: true }).click();
    await expect(page.locator('.editor-device-mobile:visible')).toBeVisible();
  }
});

test('project APIs require Auth and mutations require a same-origin request', async ({ request }) => {
  const list = await request.get('/api/projects');
  expect(list.status()).toBe(401);
  const create = await request.post('/api/projects', {
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json' },
    data: { templateSlug: 'birthday-bloom', title: 'Private draft' },
  });
  expect([401, 403]).toContain(create.status());
  const spoofed = await request.post('/api/projects', {
    headers: { Origin: 'https://attacker.invalid', 'Content-Type': 'application/json' },
    data: { templateSlug: 'birthday-bloom', title: 'Private draft' },
  });
  expect(spoofed.status()).toBe(403);
});
