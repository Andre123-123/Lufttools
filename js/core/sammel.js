// Sammelleitung: mehrere Absaugstellen münden in ein Sammelrohr.
// Auslegung über die Flächensumme (+ Zuschlag), wahlweise direkt oder gestaffelt
// (Querschnitt wächst nach jeder Absaugstelle). Alle Größen in SI (m, m², m³/s).

import { flaeche } from './aequivalenz.js';

/** Kleinste Nennweite ≥ d (Toleranz gegen Rundungsrauschen), sonst null. */
export function naechsteNennweite(d, reihe) {
  return [...reihe].sort((x, y) => x - y).find((n) => n >= d * (1 - 1e-9)) ?? null;
}

/** Größte Nennweite, bei der V̇ noch mindestens vMin erreicht, sonst null. */
export function maxNennweiteFuerV(V, vMin, reihe) {
  const dMax = Math.sqrt((4 * V) / (Math.PI * vMin));
  return [...reihe].sort((x, y) => y - x).find((n) => n <= dMax * (1 + 1e-9)) ?? null;
}

const kreisflaeche = (d) => (Math.PI * d * d) / 4;
const durchmesser = (A) => Math.sqrt((4 * A) / Math.PI);

/**
 * Auslegung für eine gegebene Summenfläche.
 * @returns {{A, Aerf, derf, dn, An, v}} v nur, wenn V angegeben
 */
export function auslegen(A, zuschlag, reihe, V = null) {
  const Aerf = A * (1 + zuschlag);
  const derf = durchmesser(Aerf);
  const dn = naechsteNennweite(derf, reihe);
  const An = dn ? kreisflaeche(dn) : NaN;
  return { A, Aerf, derf, dn, An, v: V !== null && dn ? V / An : null };
}

/**
 * Löst Gruppen (Anzahl × Querschnitt) in einzelne Stellen auf.
 * @param {Array<{n:number, q:object, V:number|null}>} gruppen V je Einzelstelle oder null
 */
export function einzelstellen(gruppen) {
  const out = [];
  gruppen.forEach((g, gi) => {
    for (let i = 0; i < g.n; i++) out.push({ gruppe: gi, nr: i + 1, q: g.q, A: flaeche(g.q), V: g.V });
  });
  return out;
}

/** Direkte Sammlung: alle Stellen in ein Rohr. */
export function direkt(gruppen, zuschlag, reihe) {
  const stellen = einzelstellen(gruppen);
  const A = stellen.reduce((s, x) => s + x.A, 0);
  const mitV = stellen.length > 0 && stellen.every((x) => x.V > 0);
  const V = mitV ? stellen.reduce((s, x) => s + x.V, 0) : null;
  return { anzahl: stellen.length, V, ...auslegen(A, zuschlag, reihe, V) };
}

/** Gestaffelte Sammelleitung: ein Abschnitt nach jeder Absaugstelle. */
export function gestaffelt(gruppen, zuschlag, reihe) {
  const stellen = einzelstellen(gruppen);
  const mitV = stellen.length > 0 && stellen.every((x) => x.V > 0);
  let A = 0, V = 0;
  return stellen.map((s, i) => {
    A += s.A;
    V += s.V ?? 0;
    return { abschnitt: i + 1, stelle: s, V: mitV ? V : null, ...auslegen(A, zuschlag, reihe, mitV ? V : null) };
  });
}
