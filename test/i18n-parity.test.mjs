import { describe, expect, it } from 'vitest';
import { missingKeys, checkLocales } from '../scripts/check-i18n.mjs';

describe('locale parity', () => {
  it('lists missing keys in sorted order', () => {
    expect(missingKeys({ z: 1, a: 2, b: 3 }, { b: 1 })).toEqual(['a', 'z']);
  });

  it('keeps both current locale pairs in sync', async () => {
    expect(await checkLocales()).toEqual([]);
  });
});
