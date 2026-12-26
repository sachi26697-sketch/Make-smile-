import { describe, expect, it } from 'vitest';
import { homepageContent } from '@/lib/content/homepage';

describe('public content', () => {
  it('keeps the three preview prices and durations explicit', () => {
    expect(homepageContent.pricing.plans.map(({ id, price, duration }) => ({ id, price, duration }))).toEqual([
      { id: '1_day', price: '₹299', duration: '24 hours' },
      { id: '7_days', price: '₹499', duration: '168 hours' },
      { id: '1_month', price: '₹999', duration: '30 days' },
    ]);
    expect(homepageContent.pricing.note).toContain('does not grant access');
  });

  it('uses the registered birthday demo as the hero secondary CTA', () => {
    expect(homepageContent.hero.secondaryCta.href).toBe('/templates/birthday-bloom/demo');
    expect(homepageContent.hero.primaryCta.href).toBe('/templates');
  });
});
