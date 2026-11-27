import { test } from 'node:test';
import assert from 'node:assert/strict';

import { naechsteNennweite, maxNennweiteFuerV, direkt, gestaffelt, einzelstellen } from '../js/core/sammel.js';

const nahe = (ist, soll, relTol = 1e-9) => assert.ok(Math.abs(ist - soll) <= Math.abs(soll) * relTol, `ist=${ist} soll=${soll}`);
const R = [0.08, 0.1, 0.12, 0.14, 0.16, 0.18, 0.2, 0.225, 0.25, 0.28, 0.3, 0.315, 0.355, 0.4];
const rund = (d) => ({ form: 'rund', d });

test('Nächste Nennweite', () => {
  assert.equal(naechsteNennweite(0.268, R), 0.28);
  assert.equal(naechsteNennweite(0.28, R), 0.28);
  assert.equal(naechsteNennweite(0.28000000001, R), 0.28);
  assert.equal(naechsteNennweite(0.5, R), null);
  assert.equal(naechsteNennweite(0.13, [0.16, 0.12, 0.14]), 0.14); // unsortierte Reihe
});

test('Direkt: 5 × Ø120 ohne Zuschlag → rechnerisch Ø268,3 → Ø280', () => {
  const e = direkt([{ n: 5, q: rund(0.12), V: null }], 0, R);
  nahe(e.A, 5 * Math.PI * 0.0036);
  nahe(e.derf, 0.12 * Math.sqrt(5));
  assert.equal(e.dn, 0.28);
  assert.equal(e.V, null);
  assert.equal(e.v, null);
});

test('Direkt: Zuschlag und Volumenstrom', () => {
  const V1 = 800 / 3600;
  const e = direkt([{ n: 5, q: rund(0.12), V: V1 }], 0.1, R);
  nahe(e.Aerf, e.A * 1.1);
  nahe(e.derf, 0.12 * Math.sqrt(5.5));
  assert.equal(e.dn, 0.3);
  nahe(e.V, 5 * V1);
  nahe(e.v, (5 * V1) / (Math.PI * 0.0225));
});

test('Direkt: gemischte Querschnitte', () => {
  const e = direkt([{ n: 2, q: rund(0.1), V: null }, { n: 1, q: { form: 'rechteck', a: 0.2, b: 0.1 }, V: null }], 0, R);
  nahe(e.A, 2 * Math.PI * 0.0025 + 0.02);
});

test('Gestaffelt: Fläche wächst, letzter Abschnitt = direkt', () => {
  const g = [{ n: 3, q: rund(0.12), V: 0.2 }, { n: 2, q: rund(0.16), V: 0.3 }];
  const s = gestaffelt(g, 0.05, R);
  assert.equal(s.length, 5);
  assert.equal(s[0].dn, 0.14); // Ø120 · √1,05 = 123 → 140
  for (let i = 1; i < s.length; i++) assert.ok(s[i].A > s[i - 1].A);
  const d = direkt(g, 0.05, R);
  nahe(s.at(-1).A, d.A);
  assert.equal(s.at(-1).dn, d.dn);
  nahe(s.at(-1).V, 3 * 0.2 + 2 * 0.3);
});

test('Ohne vollständige Volumenströme keine Geschwindigkeit', () => {
  const s = gestaffelt([{ n: 1, q: rund(0.12), V: 0.1 }, { n: 1, q: rund(0.12), V: null }], 0, R);
  assert.ok(s.every((x) => x.V === null && x.v === null));
});

test('Maximale Nennweite für Mindestgeschwindigkeit', () => {
  // V = 1 m³/s, vMin = 20 m/s → dMax = √(4/(20π)) = 0,2523 m → 0,25
  assert.equal(maxNennweiteFuerV(1, 20, R), 0.25);
  assert.equal(maxNennweiteFuerV(0.001, 20, R), null);
});

test('Einzelstellen', () => {
  assert.equal(einzelstellen([{ n: 2, q: rund(0.1), V: null }, { n: 0, q: rund(0.1), V: null }]).length, 2);
});
