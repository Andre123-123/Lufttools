import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foerdermenge } from '../js/core/schnecke.js';

test('Schnecke Ø200, s=200, 60 1/min, φ=0,3, horizontal → 6,79 m³/h', () => {
  const { Q, v } = foerdermenge({ D: 0.2, s: 0.2, n: 1, phi: 0.3 });
  assert.ok(Math.abs(Q * 3600 - 6.786) < 1e-3, Q * 3600);
  assert.equal(v, 0.2);
  // Welle und Neigung reduzieren
  assert.ok(Math.abs(foerdermenge({ D: 0.2, d: 0.06, s: 0.2, n: 1, phi: 0.3, kBeta: 0.8 }).Q * 3600 - 6.786 * 0.91 * 0.8) < 1e-3);
});
