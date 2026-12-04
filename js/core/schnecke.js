// Schneckenförderer, Fördermenge nach DIN 15262:
// Q = π/4 · (D² − d²) · s · n · φ · kβ   (SI: m, 1/s → m³/s)

/** Neigungsfaktor kβ je Neigungswinkel (Grad). */
export const NEIGUNG = { 0: 1, 5: 0.9, 10: 0.8, 15: 0.7, 20: 0.65 };

/** @returns {{Q:number, v:number}} Q in m³/s, v = axiale Fördergeschwindigkeit in m/s */
export function foerdermenge({ D, d = 0, s, n, phi, kBeta = 1 }) {
  return { Q: (Math.PI / 4) * (D * D - d * d) * s * n * phi * kBeta, v: s * n };
}
