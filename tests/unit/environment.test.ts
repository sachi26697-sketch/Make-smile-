import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const example = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8');
const assignments = example
  .split(/\r?\n/)
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const separator = line.indexOf('=');
    return { name: line.slice(0, separator), value: line.slice(separator + 1) };
  });

describe('environment example', () => {
  it('ships blank values so an unfinished copy cannot enable optional services', () => {
    expect(assignments.length).toBeGreaterThan(0);
    for (const { name, value } of assignments) {
      expect(value, name).toBe('');
    }
  });
});
