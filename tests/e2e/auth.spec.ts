import { expect, test } from '@playwright/test';

test('anonymous session endpoint is private and no-store', async ({ page }) => {
  const response = await page.request.get('/api/auth/session');
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toContain('no-store');
  const body = await response.json() as { configured: boolean; user: unknown };
  expect(body.user).toBeNull();
  expect(typeof body.configured).toBe('boolean');
});

test('auth confirmation redirects preserve the public request origin', async ({ page }) => {
  await page.goto('/login');
  const response = await page.request.get('/auth/confirm', { maxRedirects: 0 });
  expect(response.status()).toBe(303);
  expect(response.headers().location).toBe(`${new URL(page.url()).origin}/login?error=confirmation`);
});

test('auth mutations reject cross-origin requests and invalid input', async ({ page }) => {
  await page.goto('/login');
  const origin = new URL(page.url()).origin;
  const crossOrigin = await page.request.post('/api/auth/login', {
    headers: { Origin: 'https://attacker.example' },
    data: { email: 'person@example.com', password: 'long-enough-password' },
  });
  expect(crossOrigin.status()).toBe(403);
  const invalid = await page.request.post('/api/auth/login', {
    headers: { Origin: origin },
    data: { email: 'not-an-email', password: 'short' },
  });
  expect(invalid.status()).toBe(400);
});

test('recovery and reset routes have truthful anonymous states', async ({ page }) => {
  const session = await (await page.request.get('/api/auth/session')).json() as { configured: boolean };
  await page.goto('/forgot-password');
  await expect(page.locator('.auth-setup-notice:visible, .auth-form:visible')).toHaveCount(1);
  if (!session.configured) {
    await expect(page.getByRole('heading', { name: 'Authentication is not configured yet' })).toBeVisible();
  } else {
    await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
    await expect(page.locator('#recovery-email:visible')).toBeVisible();
    const response = await page.request.post('/api/auth/reset-password', {
      headers: { Origin: new URL(page.url()).origin },
      data: { password: 'new-password-123', confirmPassword: 'new-password-123' },
    });
    expect(response.status()).toBe(401);
  }
});
