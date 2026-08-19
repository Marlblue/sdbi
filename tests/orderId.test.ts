import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ORDER_ID_MAX_LENGTH, ORDER_ID_PREFIX, buildOrderId } from '../app/lib/orderId.ts';

describe('buildOrderId', () => {
  // Midtrans rejects order_id over 50 chars with a 400 that surfaces to the
  // buyer as a dead checkout button — the bug fixed in 5567cfe.
  it('never exceeds the Midtrans limit, even for an absurdly long slug', () => {
    const id = buildOrderId('a'.repeat(500));
    assert.ok(
      id.length <= ORDER_ID_MAX_LENGTH,
      `expected <= ${ORDER_ID_MAX_LENGTH} chars, got ${id.length}: ${id}`
    );
  });

  it('stays within the limit for every real slug shape we ship', () => {
    const slugs = [
      '3-ebook-praktis-bisnis-yoso-lukito',
      'tiktok-content-creator-mastery',
      'a',
      '',
    ];
    for (const slug of slugs) {
      const id = buildOrderId(slug);
      assert.ok(id.length <= ORDER_ID_MAX_LENGTH, `${slug} -> ${id.length} chars`);
    }
  });

  it('keeps the prefix so orders stay identifiable in the Midtrans dashboard', () => {
    assert.ok(buildOrderId('3-ebook-praktis-bisnis-yoso-lukito').startsWith(ORDER_ID_PREFIX));
  });

  it('keeps as much of the slug as fits', () => {
    const id = buildOrderId('3-ebook-praktis-bisnis-yoso-lukito');
    assert.ok(id.includes('3-ebook'), `slug not represented in ${id}`);
  });

  // The timestamp separates ids across milliseconds, so freezing it isolates
  // the part that actually has to carry uniqueness. Written this way because
  // the unfrozen version passed locally and failed in CI: with the old four
  // random characters, 500 ids in one millisecond collided ~7% of the time.
  it('produces a distinct id per call within a single millisecond', () => {
    const now = Date.now;
    Date.now = () => 1_755_000_000_000;
    try {
      const ids = new Set(Array.from({ length: 5000 }, () => buildOrderId('same-slug')));
      assert.equal(ids.size, 5000);
    } finally {
      Date.now = now;
    }
  });

  it('emits only characters Midtrans allows in an order_id', () => {
    for (const slug of ['3-ebook-praktis-bisnis-yoso-lukito', 'a'.repeat(80)]) {
      assert.match(buildOrderId(slug), /^[A-Za-z0-9_.-]+$/);
    }
  });
});
