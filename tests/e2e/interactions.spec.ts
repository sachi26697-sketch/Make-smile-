import { expect, test, type Page } from '@playwright/test';

function visibleDemo(page: Page) {
  // Streamed Next.js content can temporarily include a hidden copy of the page.
  return page.locator('[data-demo-mode="readonly"]:visible');
}

const disclosureCases = [
  { slug: 'birthday-bloom', openLabel: 'Make a wish', panelId: 'birthday-wish' },
  { slug: 'proposal-letter', openLabel: 'Open our letter', panelId: 'proposal-letter' },
  { slug: 'celebration-invite', openLabel: 'Peek inside', panelId: 'invitation-details' },
];

for (const { slug, openLabel, panelId } of disclosureCases) {
  test(`${slug} disclosure opens and closes accessibly`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    const response = await page.goto(`/templates/${slug}/demo`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main:visible')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const demo = visibleDemo(page);
    const trigger = demo.locator(`button[aria-controls="${panelId}"]`);
    await expect(trigger).toContainText(openLabel);
    await trigger.click();
    await expect(demo.locator(`#${panelId}`)).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await trigger.click();
    await expect(demo.locator(`#${panelId}`)).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(pageErrors).toEqual([]);
  });
}

test('festival diya toggles its pressed state and wish', async ({ page }) => {
  await page.goto('/templates/festival-lights/demo');
  const demo = visibleDemo(page);
  const trigger = demo.locator('button[aria-controls="festival-wish"]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-pressed', 'true');
  await expect(trigger).toContainText('Blow out the diya');
  await expect(demo.locator('#festival-wish')).toBeVisible();
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-pressed', 'false');
  await expect(demo.locator('#festival-wish')).toHaveCount(0);
});

test('Valentine heartbeat reveals a note and can rest', async ({ page }) => {
  await page.goto('/templates/valentines-heartbeat/demo');
  const demo = visibleDemo(page);
  const trigger = demo.locator('button[aria-controls="valentines-note"]');
  await expect(trigger).toContainText('Tap the heart');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-pressed', 'true');
  await expect(demo.locator('#valentines-note')).toBeVisible();
  await expect(demo.locator('.heartbeat-line.is-active')).toHaveCount(1);
  await page.getByRole('button', { name: 'Let the heart rest', exact: true }).click();
  await expect(demo.locator('#valentines-note')).toHaveCount(0);
});

test('marriage proposal moves through its three story acts', async ({ page }) => {
  await page.goto('/templates/marriage-promise/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Begin the moment', exact: true }).click();
  await expect(demo.locator('#marriage-story')).toContainText('Will you be my forever?');
  await page.getByRole('button', { name: 'See the promise', exact: true }).click();
  await expect(demo.locator('#marriage-story')).toContainText('I will choose you');
  await expect(demo.locator('#marriage-story')).toContainText('Yes—let’s make a life');
  await page.getByRole('button', { name: 'Start again', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Begin the moment', exact: true })).toBeVisible();
});

test('anniversary album pages through memories and restarts', async ({ page }) => {
  await page.goto('/templates/anniversary-letter/demo');
  const demo = visibleDemo(page);
  await expect(demo.locator('.album-page-number')).toHaveText('Memory 1 of 3');
  await page.getByRole('button', { name: 'Next memory', exact: true }).click();
  await expect(demo.locator('.album-page-number')).toHaveText('Memory 2 of 3');
  await page.getByRole('button', { name: 'Next memory', exact: true }).click();
  await expect(demo.locator('.album-page-number')).toHaveText('Memory 3 of 3');
  await expect(page.getByRole('button', { name: 'Copy our memory', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Read again', exact: true }).click();
  await expect(demo.locator('.album-page-number')).toHaveText('Memory 1 of 3');
});

test('apology opens guided reflection steps', async ({ page }) => {
  await page.goto('/templates/forgiveness-note/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Open the apology', exact: true }).click();
  await expect(demo.locator('#forgiveness-note')).toBeVisible();
  await page.getByRole('button', { name: /Own your part/ }).click();
  await expect(demo.locator('#forgiveness-step-1')).toBeVisible();
  await expect(demo.locator('#forgiveness-step-1')).toContainText('listen without interrupting');
  await page.getByRole('button', { name: /Choose what comes next/ }).click();
  await expect(demo.locator('#forgiveness-step-2')).toBeVisible();
  await page.getByRole('button', { name: 'Close the apology', exact: true }).click();
  await expect(demo.locator('#forgiveness-note')).toHaveCount(0);
});

test('love letter turns pages and offers the complete letter', async ({ page }) => {
  await page.goto('/templates/love-letter-pages/demo');
  const demo = visibleDemo(page);
  await expect(demo.locator('.love-letter-page-number')).toHaveText('Page 1 of 3');
  await page.getByRole('button', { name: 'Next page', exact: true }).click();
  await expect(demo.locator('.love-letter-page-number')).toHaveText('Page 2 of 3');
  await page.getByRole('button', { name: 'Next page', exact: true }).click();
  await expect(demo.locator('.love-letter-page-number')).toHaveText('Page 3 of 3');
  await expect(page.getByRole('button', { name: 'Copy this letter', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Read again', exact: true }).click();
  await expect(demo.locator('.love-letter-page-number')).toHaveText('Page 1 of 3');
});

test('friendship shuffle cycles through all three notes', async ({ page }) => {
  await page.goto('/templates/friendship-note/demo');
  const demo = visibleDemo(page);
  const joy = demo.locator('.friendship-joy');
  await expect(joy).toContainText('ordinary days brighter');
  await page.getByRole('button', { name: 'Shuffle the joy', exact: true }).click();
  await expect(joy).toContainText('notice the little things');
  await page.getByRole('button', { name: 'Shuffle the joy', exact: true }).click();
  await expect(joy).toContainText('my person, my laughter');
  await page.getByRole('button', { name: 'Shuffle the joy', exact: true }).click();
  await expect(joy).toContainText('ordinary days brighter');
});

test('congratulations launches a replayable confetti celebration', async ({ page }) => {
  await page.goto('/templates/congratulations-confetti/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Launch the confetti', exact: true }).click();
  await expect(demo.locator('#congratulations-message')).toBeVisible();
  await expect(demo.locator('#congratulations-message .demo-confetti')).toHaveCount(1);
  await page.getByRole('button', { name: 'Celebrate again', exact: true }).click();
  await expect(demo.locator('#congratulations-message')).toBeVisible();
});

test('surprise ribbons reveal different fictional choices', async ({ page }) => {
  await page.goto('/templates/surprise-ribbons/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Golden ribbon', exact: true }).click();
  await expect(demo.locator('#surprise-reveal')).toContainText('tiny adventure');
  await page.getByRole('button', { name: 'Rose ribbon', exact: true }).click();
  await expect(demo.locator('#surprise-reveal')).toContainText('pocketful of happy memories');
  await expect(page.getByRole('button', { name: 'Rose ribbon', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('memory game handles mismatches, matches, winning, and reset locally', async ({ page }) => {
  await page.goto('/templates/memory-game/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Card 1, face down', exact: true }).click();
  await page.getByRole('button', { name: 'Card 2, face down', exact: true }).click();
  await expect(demo.locator('.game-status')).toContainText('Moves 1');
  await expect(page.getByRole('button', { name: 'Card 1, face down', exact: true })).toBeVisible({ timeout: 5000 });

  await page.getByRole('button', { name: 'Reset game', exact: true }).click();
  const pairs = [[0, 7], [1, 6], [2, 5], [3, 4]];
  for (const [index, pairIndex] of pairs.entries()) {
    const [first, second] = pairIndex;
    await page.getByRole('button', { name: `Card ${first! + 1}, face down`, exact: true }).click();
    await page.getByRole('button', { name: `Card ${second! + 1}, face down`, exact: true }).click();
    await expect(demo.locator('.memory-card.is-matched')).toHaveCount((index + 1) * 2);
  }
  await expect(demo.locator('#memory-win')).toBeVisible();
  await expect(demo.locator('.game-status')).toContainText('Pairs 4/4');
  await page.getByRole('button', { name: 'Reset game', exact: true }).click();
  await expect(demo.locator('.memory-card.is-matched')).toHaveCount(0);
  await expect(demo.locator('.game-status')).toContainText('Pairs 0/4');
});

test('clipboard success copies the complete invitation and announces it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/templates/celebration-invite/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Peek inside', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invitation', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  await expect(demo.locator('.copy-memory [aria-live="polite"]')).toHaveText('Memory copied to clipboard.');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(
    'You are invited: An evening of good food & great company. Saturday, 7:00 PM · The Garden Room · Come hungry, leave happy.',
  );
});

test('clipboard fallback gives a visible manual-copy instruction', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  });
  await page.goto('/templates/celebration-invite/demo');
  const demo = visibleDemo(page);
  await page.getByRole('button', { name: 'Peek inside', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invitation', exact: true }).click();
  await expect(demo.locator('.copy-error')).toBeVisible();
  await expect(demo.locator('.copy-error')).toContainText('Select the message to copy it.');
  await expect(demo.locator('.copy-memory [aria-live="polite"]')).toHaveText('Clipboard is unavailable. Select the text to copy it.');
});

test('FAQ accordion keeps one answer open and can close it', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('button', { name: 'Can I try a template without an account?', exact: true });
  const second = page.getByRole('button', { name: 'What can I make personal?', exact: true });
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#faq-answer-0:visible')).toHaveCount(0);
  await expect(page.locator('#faq-answer-1:visible')).toBeVisible();
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#faq-answer-1:visible')).toHaveCount(0);
});

test('mobile menu supports Escape and closes after navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const openButton = page.getByRole('button', { name: 'Open navigation menu', exact: true });
  await openButton.click();
  const mobileNavigation = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(mobileNavigation).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-navigation:visible')).toHaveCount(0);
  await openButton.click();
  await mobileNavigation.getByRole('link', { name: 'Pricing', exact: true }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.locator('#mobile-navigation:visible')).toHaveCount(0);
});
