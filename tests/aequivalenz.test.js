import { test } from 'node:test';
import assert from 'node:assert/strict';

import { kenndurchmesser, aequivalent, flaeche, rechteckAusSeite, aufRaster, KRITERIEN } from '../js/core/aequivalenz.js';

const nahe = (ist, soll, relTol = 1e-9, msg = '') =>
  assert.ok(Math.abs(ist - soll) <= Math.abs(soll) * relTol, `${msg} ist=${ist} soll=${soll}`);

test('Eckig → rund: Tabellenwert Huebscher 300×200 ≈ 266 mm', () => {
  nahe(aequivalent('druck', { form: 'rechteck', a: 300, b: 200 }, { form: 'rund' }).d, 266.4, 1e-3);
  nahe(aequivalent('druck', { form: 'rechteck', a: 400, b: 400 }, { form: 'rund' }).d, 437.3, 1e-3);
});

test('Eckig → rund: gleiche Fläche und hydraulisch', () => {
  const q = { form: 'rechteck', a: 300, b: 200 };
  nahe(flaeche(aequivalent('flaeche', q, { form: 'rund' })), 60000);
  nahe(aequivalent('hydraulisch', q, { form: 'rund' }).d, 240);
});

test('Rund → eckig mit vorgegebener Seite trifft den Kenndurchmesser', () => {
  for (const k of Object.keys(KRITERIEN)) {
    const r = aequivalent(k, { form: 'rund', d: 315 }, { form: 'rechteck', vorgabe: 'seite', a: 400 });
    nahe(kenndurchmesser(k, r.a, r.b), 315, 1e-10, k);
    assert.equal(r.a, 400);
  }
});

test('Rund → eckig mit Seitenverhältnis', () => {
  for (const k of Object.keys(KRITERIEN)) {
    const r = aequivalent(k, { form: 'rund', d: 250 }, { form: 'rechteck', vorgabe: 'verhaeltnis', r: 2 });
    nahe(r.b / r.a, 2, 1e-12, k);
    nahe(kenndurchmesser(k, r.a, r.b), 250, 1e-10, k);
  }
  // Quadrat gleicher Fläche: a = √(π/4)·d
  const q = aequivalent('flaeche', { form: 'rund', d: 200 }, { form: 'rechteck', vorgabe: 'verhaeltnis', r: 1 });
  nahe(q.a, Math.sqrt(Math.PI / 4) * 200);
});

test('Eckig → eckig: Rundreise ergibt Ausgangsmaß', () => {
  for (const k of Object.keys(KRITERIEN)) {
    const ziel = aequivalent(k, { form: 'rechteck', a: 600, b: 300 }, { form: 'rechteck', vorgabe: 'seite', a: 500 });
    const zurueck = aequivalent(k, ziel, { form: 'rechteck', vorgabe: 'seite', a: 600 });
    nahe(zurueck.b, 300, 1e-9, k);
  }
});

test('Hydraulisch: zu kleine Seite hat keine Lösung', () => {
  assert.equal(rechteckAusSeite('hydraulisch', 300, 150), null);
  assert.ok(rechteckAusSeite('hydraulisch', 300, 151));
});

test('Huebscher: sehr schmale und sehr breite Kanäle konvergieren', () => {
  for (const a of [20, 50, 2000, 10000]) {
    const r = rechteckAusSeite('druck', 400, a);
    nahe(kenndurchmesser('druck', r.a, r.b), 400, 1e-10, `a=${a}`);
  }
});

test('Raster', () => {
  assert.equal(aufRaster(201, 50), 250);
  assert.equal(aufRaster(250, 50), 250);
  assert.equal(aufRaster(249.9999999999, 50), 250);
});
