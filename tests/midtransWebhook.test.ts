import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  classifyTransaction,
  isExpectedAmount,
  isValidSignature,
} from '../app/lib/midtransWebhook.ts';

const SERVER_KEY = 'Mid-server-TESTKEYTESTKEYTESTKEY';

function sign(orderId: string, statusCode: string, grossAmount: string, key = SERVER_KEY): string {
  return crypto.createHash('sha512').update(orderId + statusCode + grossAmount + key).digest('hex');
}

function notification(overrides: Record<string, unknown> = {}) {
  const order_id = 'ECOURSE-3-ebook-praktis-bisnis-yoso-l-abc123';
  const status_code = '200';
  const gross_amount = '5000.00';
  return {
    order_id,
    status_code,
    gross_amount,
    signature_key: sign(order_id, status_code, gross_amount),
    transaction_status: 'settlement',
    ...overrides,
  };
}

describe('isValidSignature', () => {
  it('accepts a notification signed with our server key', () => {
    assert.equal(isValidSignature(notification(), SERVER_KEY), true);
  });

  it('rejects a signature produced with a different server key', () => {
    const order_id = 'ECOURSE-x-abc123';
    const payload = {
      order_id,
      status_code: '200',
      gross_amount: '5000.00',
      signature_key: sign(order_id, '200', '5000.00', 'Mid-server-SOMEONEELSESKEY'),
    };
    assert.equal(isValidSignature(payload, SERVER_KEY), false);
  });

  // Each of these is a field an attacker would want to change while replaying a
  // real, correctly-signed notification: a different order, a different amount,
  // or a different result code.
  for (const field of ['order_id', 'status_code', 'gross_amount'] as const) {
    it(`rejects a payload whose ${field} was tampered with after signing`, () => {
      const payload = notification();
      const tampered = { ...payload, [field]: `${payload[field]}9` };
      assert.equal(isValidSignature(tampered, SERVER_KEY), false);
    });
  }

  it('rejects a truncated signature instead of throwing', () => {
    const payload = notification();
    const tampered = { ...payload, signature_key: payload.signature_key.slice(0, 64) };
    assert.equal(isValidSignature(tampered, SERVER_KEY), false);
  });

  it('rejects a non-hex signature instead of throwing', () => {
    const tampered = { ...notification(), signature_key: 'z'.repeat(128) };
    assert.equal(isValidSignature(tampered, SERVER_KEY), false);
  });

  it('rejects an empty signature', () => {
    assert.equal(isValidSignature({ ...notification(), signature_key: '' }, SERVER_KEY), false);
  });

  // A JSON body is attacker-controlled, so any field can arrive missing or as
  // the wrong type. None of that may reach the hash as a coerced string.
  for (const field of ['order_id', 'status_code', 'gross_amount', 'signature_key'] as const) {
    it(`rejects a payload with ${field} missing`, () => {
      const payload: Record<string, unknown> = { ...notification() };
      delete payload[field];
      assert.equal(isValidSignature(payload, SERVER_KEY), false);
    });

    it(`rejects a payload where ${field} is not a string`, () => {
      assert.equal(isValidSignature({ ...notification(), [field]: 12345 }, SERVER_KEY), false);
    });
  }

  it('rejects an empty payload', () => {
    assert.equal(isValidSignature({}, SERVER_KEY), false);
  });
});

describe('classifyTransaction', () => {
  it('treats settlement as paid', () => {
    assert.equal(classifyTransaction('settlement', ''), 'paid');
  });

  it('treats an accepted capture as paid', () => {
    assert.equal(classifyTransaction('capture', 'accept'), 'paid');
  });

  it('treats a denied capture as failed', () => {
    assert.equal(classifyTransaction('capture', 'deny'), 'failed');
  });

  // The money may still be reversed while fraud review is open, so a challenge
  // must not release the material — nor mark the order dead.
  it('leaves a challenged capture pending', () => {
    assert.equal(classifyTransaction('capture', 'challenge'), 'pending');
  });

  it('leaves a capture with an unknown fraud status pending', () => {
    assert.equal(classifyTransaction('capture', ''), 'pending');
  });

  for (const status of ['deny', 'cancel', 'expire']) {
    it(`treats ${status} as failed`, () => {
      assert.equal(classifyTransaction(status, ''), 'failed');
    });
  }

  it('leaves pending as pending', () => {
    assert.equal(classifyTransaction('pending', ''), 'pending');
  });

  // Anything Midtrans adds later must not accidentally read as paid.
  it('treats an unrecognised status as pending', () => {
    assert.equal(classifyTransaction('some_future_status', 'accept'), 'pending');
  });
});

describe('isExpectedAmount', () => {
  // Midtrans formats rupiah with two decimal places; our row stores a plain
  // integer. Same money, different text — this must not read as a mismatch.
  it('accepts the decimal string form of the charged amount', () => {
    assert.equal(isExpectedAmount('5000.00', 5000), true);
  });

  it('accepts the amount with no decimal part', () => {
    assert.equal(isExpectedAmount('5000', 5000), true);
  });

  // The case this gate exists for: a correctly signed notification whose
  // amount is not what this order charges must not release the material.
  it('rejects an amount lower than the order', () => {
    assert.equal(isExpectedAmount('1000.00', 5000), false);
  });

  it('rejects an amount higher than the order', () => {
    assert.equal(isExpectedAmount('500000.00', 5000), false);
  });

  // Fail closed on anything that is not a number we can trust.
  it('rejects a non-string amount', () => {
    assert.equal(isExpectedAmount(5000, 5000), false);
    assert.equal(isExpectedAmount(undefined, 5000), false);
    assert.equal(isExpectedAmount(null, 5000), false);
  });

  it('rejects an unparseable amount', () => {
    assert.equal(isExpectedAmount('gratis', 5000), false);
  });

  // Number('') is 0, so an empty string would sail through a naive parse and
  // match a zero-rupiah order.
  it('rejects an empty amount', () => {
    assert.equal(isExpectedAmount('', 0), false);
  });
});
