import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { effectivePrice, normalizeSize, quantityPrice, validEgyptianPhone, validSize } from '../storeRules';
describe('store rules', () => {
  test('size requires positive price and whole nonnegative inventory', () => {
    assert.equal(validSize('XL', 149.5, 2), true);
    assert.equal(validSize('XL', 0, 2), false);
    assert.equal(validSize('XL', 150, -1), false);
    assert.equal(validSize('XL', 150, 1.5), false);
  });
  test('size names ignore surrounding spaces and case', () => assert.equal(normalizeSize(' xl '), normalizeSize('XL')));
  test('expired offers return old price', () => assert.equal(effectivePrice({ price: 200, is_offer: true, offer_price: 150, offer_expires_at: '2026-12-12T00:00:00Z' }, Date.parse('2026-12-13T00:00:00Z')), 200));
  test('three pieces automatically subtract quantity discount', () => assert.equal(quantityPrice(150, 3, 60) * 3, 390));
  test('two pieces preserve fractional unit price', () => assert.equal(quantityPrice(150, 2, 1), 149.5));
  test('mobile number must be Egyptian mobile', () => { assert.equal(validEgyptianPhone('01012345678'), true); assert.equal(validEgyptianPhone('01312345678'), false); });
});
