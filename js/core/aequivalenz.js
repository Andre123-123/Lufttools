// Äquivalente Querschnitte: rund ↔ rechteckig ↔ rechteckig.
// Jedes Kriterium ordnet einem Querschnitt einen "Kenndurchmesser" D zu;
// zwei Querschnitte sind äquivalent, wenn ihr Kenndurchmesser gleich ist.
//
//   flaeche     D = √(4A/π)                         gleiche Fläche → gleiche Geschwindigkeit
//   druck       D = 1,30·(ab)^0,625 / (a+b)^0,25    Huebscher: gleicher Druckverlust bei gleichem V̇
//   hydraulisch D = 2ab/(a+b)                       gleiche Reibung bei gleicher Geschwindigkeit
//
// Längen in einer beliebigen, aber einheitlichen Einheit.

export const KRITERIEN = {
  flaeche: { name: 'Gleiche Fläche', kurz: 'Fläche' },
  druck: { name: 'Gleicher Druckverlust', kurz: 'Druckverlust' },
  hydraulisch: { name: 'Gleicher hydraulischer Ø', kurz: 'Hydraul. Ø' },
};

/** Kenndurchmesser eines Rechtecks a × b. */
export function kenndurchmesser(kriterium, a, b) {
  if (kriterium === 'flaeche') return Math.sqrt((4 * a * b) / Math.PI);
  if (kriterium === 'druck') return (1.3 * (a * b) ** 0.625) / (a + b) ** 0.25;
  if (kriterium === 'hydraulisch') return (2 * a * b) / (a + b);
  throw new Error(`Unbekanntes Kriterium ${kriterium}`);
}

/** Kenndurchmesser eines beliebigen Querschnitts {form:'rund',d} | {form:'rechteck',a,b}. */
export function kennwert(kriterium, q) {
  return q.form === 'rund' ? q.d : kenndurchmesser(kriterium, q.a, q.b);
}

/**
 * Rechteck mit Kenndurchmesser D und Seitenverhältnis r = b/a.
 * Alle drei Kriterien sind homogen vom Grad 1 in a: D(a, r·a) = a · D(1, r).
 */
export function rechteckAusVerhaeltnis(kriterium, D, r) {
  const a = D / kenndurchmesser(kriterium, 1, r);
  return { a, b: r * a };
}

/**
 * Rechteck mit Kenndurchmesser D und vorgegebener Seite a: gesucht b.
 * Liefert null, wenn es keine Lösung gibt (Seite a zu klein).
 */
export function rechteckAusSeite(kriterium, D, a) {
  if (kriterium === 'flaeche') return { a, b: (Math.PI * D * D) / 4 / a };
  if (kriterium === 'hydraulisch') {
    // D = 2ab/(a+b) → b = D·a / (2a − D); nur für a > D/2
    if (2 * a <= D) return null;
    return { a, b: (D * a) / (2 * a - D) };
  }
  // Huebscher: D(a,b) wächst streng monoton in b; Grenzwert für b → ∞ ist ∞
  // (≈ 1,3·a^0,625·b^0,375). Nullstelle per Intervallhalbierung im Logarithmus.
  let lo = 1e-9 * D, hi = D;
  while (kenndurchmesser(kriterium, a, hi) < D) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = Math.sqrt(lo * hi);
    if (kenndurchmesser(kriterium, a, mid) < D) lo = mid; else hi = mid;
    if (hi / lo - 1 < 1e-13) break;
  }
  return { a, b: Math.sqrt(lo * hi) };
}

/**
 * Äquivalenter Querschnitt.
 * @param {string} kriterium flaeche | druck | hydraulisch
 * @param {object} quelle {form:'rund',d} | {form:'rechteck',a,b}
 * @param {object} ziel {form:'rund'} | {form:'rechteck', vorgabe:'seite', a} | {form:'rechteck', vorgabe:'verhaeltnis', r}
 * @returns {{form:'rund',d}|{form:'rechteck',a,b}|null}
 */
export function aequivalent(kriterium, quelle, ziel) {
  const D = kennwert(kriterium, quelle);
  if (ziel.form === 'rund') return { form: 'rund', d: D };
  const rech = ziel.vorgabe === 'seite' ? rechteckAusSeite(kriterium, D, ziel.a) : rechteckAusVerhaeltnis(kriterium, D, ziel.r);
  return rech ? { form: 'rechteck', ...rech } : null;
}

export function flaeche(q) {
  return q.form === 'rund' ? (Math.PI * q.d * q.d) / 4 : q.a * q.b;
}

/** Aufrunden auf ein Raster (z. B. 50 mm). */
export const aufRaster = (x, raster) => Math.ceil(x / raster - 1e-9) * raster;
