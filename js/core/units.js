// Einheiten-Umrechnung. Alle Faktoren beziehen sich auf die SI-Basiseinheit
// der jeweiligen Kategorie (Wert_SI = Wert * Faktor).

export const UNITS = {
  volumenstrom: { 'm³/h': 1 / 3600, 'm³/s': 1, 'm³/min': 1 / 60, 'l/s': 1e-3, cfm: 0.3048 ** 3 / 60 },
  geschwindigkeit: { 'm/s': 1, 'm/min': 1 / 60, 'km/h': 1 / 3.6, 'ft/min': 0.3048 / 60 },
  laenge: { mm: 1e-3, cm: 1e-2, m: 1, Zoll: 0.0254, 'Fuß': 0.3048 },
  flaeche: { 'mm²': 1e-6, 'cm²': 1e-4, 'm²': 1, 'Zoll²': 0.0254 ** 2, 'Fuß²': 0.3048 ** 2 },
  volumen: { 'cm³': 1e-6, 'l': 1e-3, 'm³': 1, 'Fuß³': 0.3048 ** 3, 'gal (US)': 3.785411784e-3 },
  druck: { Pa: 1, kPa: 1e3, mbar: 100, hPa: 100, bar: 1e5, mmWS: 9.80665, inH2O: 249.08891, psi: 6894.757293 },
};

export function toBase(kategorie, wert, einheit) {
  const f = UNITS[kategorie]?.[einheit];
  if (f === undefined) throw new Error(`Unbekannte Einheit ${einheit} (${kategorie})`);
  return wert * f;
}

export function fromBase(kategorie, wert, einheit) {
  const f = UNITS[kategorie]?.[einheit];
  if (f === undefined) throw new Error(`Unbekannte Einheit ${einheit} (${kategorie})`);
  return wert / f;
}

/**
 * Liest eine Zahl in deutscher oder englischer Schreibweise.
 * "1.234,5" -> 1234.5, "0,15" -> 0.15, "1e-3" -> 0.001, "" -> NaN
 * Brüche (z. B. für Zoll): "3/4" -> 0.75, "1 1/2" bzw. "1-1/2" -> 1.5
 */
export function parseNum(input) {
  if (typeof input === 'number') return input;
  if (input === null || input === undefined) return NaN;
  const bruch = String(input).trim().match(/^(?:(\d+)[\s-]+)?(\d+)\/(\d+)$/);
  if (bruch) return bruch[3] === '0' ? NaN : Number(bruch[1] ?? 0) + Number(bruch[2]) / Number(bruch[3]);
  let s = String(input).trim().replace(/\s/g, '').replace(/[’']/g, '');
  if (s === '') return NaN;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
    s = s.replace(',', '.');
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  return Number(s);
}
