import { describe, expect, test } from 'bun:test';
import { effectivePrice, normalizeSize, quantityPrice, validEgyptianPhone, validSize } from '../storeRules';
describe('store rules', () => {
  test('size requires positive price and whole nonnegative inventory', () => {
    expect(validSize('XL', 149.5, 2)).toBe(true);
    expect(validSize('XL', 0, 2)).toBe(false);
    expect(validSize('XL', 150, -1)).toBe(false);
    expect(validSize('XL', 150, 1.5)).toBe(false);
  });
  test('size names ignore surrounding spaces and case', () => expect(normalizeSize(' xl ')).toBe(normalizeSize('XL')));
  test('expired offers return old price', () => expect(effectivePrice({ price: 200, is_offer: true, offer_price: 150, offer_expires_at: '2026-12-12T00:00:00Z' }, Date.parse('2026-12-13T00:00:00Z'))).toBe(200));
  test('three pieces automatically subtract quantity discount', () => expect(quantityPrice(150, 3, 60) * 3).toBe(390));
  test('two pieces preserve fractional unit price', () => expect(quantityPrice(150, 2, 1)).toBe(149.5));
  test('mobile number must be Egyptian mobile', () => { expect(validEgyptianPhone('01012345678')).toBe(true); expect(validEgyptianPhone('01312345678')).toBe(false); });
});
