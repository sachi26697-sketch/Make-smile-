import { expect, test } from '@playwright/test';

const routes = [
  '/',
  '/pricing',
  '/login',
  '/signup',
  '/templates',
  '/templates/valentines-heartbeat',
  '/templates/birthday-bloom/demo',
  '/templates/proposal-letter/demo',
  '/templates/valentines-heartbeat/demo',
  '/templates/marriage-promise/demo',
  '/templates/anniversary-letter/demo',
  '/templates/forgiveness-note/demo',
  '/templates/love-letter-pages/demo',
  '/templates/friendship-note/demo',
  '/templates/festival-lights/demo',
  '/templates/congratulations-confetti/demo',
  '/templates/celebration-invite/demo',
  '/templates/memory-game/demo',
  '/templates/surprise-ribbons/demo',
];
const widths = [320, 360, 390, 768, 1024, 1440, 1920];

for (const route of routes) {
  test(`${route} has one main landmark and no horizontal overflow`, async ({ page }) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      if (width === widths[0]) {
        const response = await page.goto(route);
        expect(response?.status()).toBe(200);
        await expect(page.locator('main:visible')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      }
      await page.evaluate(() => new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }));
      const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
      expect(dimensions.scrollWidth, `${route} has horizontal overflow at ${width}px: ${dimensions.scrollWidth} > ${dimensions.clientWidth}`).toBeLessThanOrEqual(dimensions.clientWidth);
    }
  });
}

test('reduced motion keeps content visible and disables decorative animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  // Next.js can briefly retain a hidden streamed copy of the page. Only
  // visible elements represent the content whose motion must be disabled.
  const revealStyles = await page.locator('.reveal:visible').evaluateAll((elements) => elements.map((element) => {
    const style = getComputedStyle(element);
    return { opacity: style.opacity, transform: style.transform, animationName: style.animationName };
  }));
  expect(revealStyles.length).toBeGreaterThan(0);
  for (const style of revealStyles) {
    expect(style.opacity).toBe('1');
    expect(style.transform).toBe('none');
    expect(style.animationName).toBe('none');
  }
  await expect(page.locator('.hero-image-enter:visible')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');

  await page.goto('/templates/birthday-bloom/demo');
  const birthdayDemo = page.locator('[data-demo-mode="readonly"]:visible');
  await page.getByRole('button', { name: 'Make a wish', exact: true }).click();
  await expect(birthdayDemo.locator('.demo-confetti')).toHaveCSS('display', 'none');
  await expect(birthdayDemo.locator('#birthday-wish')).toHaveCSS('opacity', '1');
  await expect(birthdayDemo.locator('#birthday-wish')).toHaveCSS('transform', 'none');
  await expect(birthdayDemo.locator('#birthday-wish')).toHaveCSS('animation-name', 'none');

  await page.goto('/templates/valentines-heartbeat/demo');
  const heartbeatDemo = page.locator('[data-demo-mode="readonly"]:visible');
  await page.getByRole('button', { name: 'Tap the heart', exact: true }).click();
  await expect(heartbeatDemo.locator('.heartbeat-line path')).toHaveCSS('animation-name', 'none');
  await expect(heartbeatDemo.locator('.valentine-heart')).toHaveCSS('animation-name', 'none');
  await expect(heartbeatDemo.locator('#valentines-note')).toBeVisible();
});
