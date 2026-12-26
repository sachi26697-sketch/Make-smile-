import { describe, expect, it } from 'vitest';
import { isInternalAnchor, safeNextPath } from '@/lib/utils/navigation';

describe('safeNextPath', () => {
  it.each([
    '/dashboard',
    '/login?next=%2Fdashboard',
    '/#templates',
    '/templates/birthday-bloom/demo',
  ])('preserves internal path %s', (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    null,
    undefined,
    '',
    'dashboard',
    'https://example.com/phishing',
    '//example.com/phishing',
    '///example.com/phishing',
    '\\example.com\\phishing',
    '/\\example.com\\phishing',
  ])('uses the fallback for unsafe or missing path %s', (path) => {
    expect(safeNextPath(path)).toBe('/dashboard');
    expect(safeNextPath(path, '/login')).toBe('/login');
  });
});

describe('isInternalAnchor', () => {
  it.each(['#templates', '/#templates', '/#pricing'])('accepts %s', (href) => {
    expect(isInternalAnchor(href)).toBe(true);
  });

  it.each(['/templates', 'https://example.com/#templates', '//example.com', ''])('rejects %s', (href) => {
    expect(isInternalAnchor(href)).toBe(false);
  });
});
