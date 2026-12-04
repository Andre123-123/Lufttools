// Schneckenförderer: Fördermenge (Volumen- und Massenstrom)

import { parseNum } from '../core/units.js';
import { foerdermenge, NEIGUNG } from '../core/schnecke.js';
import { numField, selectField, resultRow, fmt, laden, speichern } from '../ui/dom.js';

const KEY = 'lt.schnecke';

export function render(root) {
  const s = { D: '200', d: '', s: '200', n: '60', phi: '30', neigung: '0', rho: '', ...laden(KEY, {}) };

  function rechne() {
    const D = parseNum(s.D) / 1000, steig = parseNum(s.s) / 1000, n = parseNum(s.n) / 60, phi = parseNum(s.phi) / 100;
    const d = s.d.trim() ? parseNum(s.d) / 1000 : 0;
    const pos = (x) => Number.isFinite(x) && x > 0;
    if (![D, steig, n, phi].every(pos) || !(d >= 0)) return '<p class="muted">Bitte gültige Werte (> 0) eingeben.</p>';
    if (d >= D) return '<p class="muted">Der Wellendurchmesser muss kleiner als der Schneckendurchmesser sein.</p>';
    const { Q, v } = foerdermenge({ D, d, s: steig, n, phi, kBeta: NEIGUNG[s.neigung] });
    const rho = parseNum(s.rho);
    return [
      resultRow('Fördermenge', fmt(Q * 3600), 'm³/h', true),
      resultRow('', fmt(Q * 1000 * 60), 'l/min'),
      ...(pos(rho) ? [resultRow('Massenstrom', fmt(Q * 3600 * rho / 1000), 't/h', true)] : []),
      resultRow('Fördergeschwindigkeit', fmt(v, 3), 'm/s'),
      resultRow('Neigungsfaktor k<sub>β</sub>', fmt(NEIGUNG[s.neigung]), ''),
    ].join('');
  }

  function aktualisiere() {
    root.querySelector('#erg').innerHTML = rechne();
    speichern(KEY, s);
  }

  root.innerHTML = `
    <section class="card">
      <div class="grid2 tight">
        ${numField('D', 'Schnecken-Ø D', s.D, { unit: 'mm' })}
        ${numField('d', 'Wellen-Ø d', s.d, { unit: 'mm', placeholder: 'optional' })}
        ${numField('s', 'Steigung s', s.s, { unit: 'mm' })}
        ${numField('n', 'Drehzahl n', s.n, { unit: '1/min' })}
      </div>
      ${numField('phi', 'Füllgrad φ', s.phi, { unit: '%', hint: 'Richtwerte: 45 % leicht fließend · 30 % mittel · 15 % schwer / abrasiv' })}
      ${selectField('neigung', 'Neigung', s.neigung, Object.keys(NEIGUNG).map((g) => ({ value: g, label: `${g}°` })))}
      ${numField('rho', 'Schüttdichte (optional)', s.rho, { unit: 'kg/m³', hint: 'für den Massenstrom' })}
    </section>
    <section class="card result" id="erg" aria-live="polite"></section>
    <p class="note">Q = π/4 · (D² − d²) · s · n · φ · k<sub>β</sub> (DIN 15262). Füllgrad und Neigungsfaktor sind Richtwerte –
    für das konkrete Schüttgut prüfen.</p>`;

  root.addEventListener('input', (e) => { if (e.target.name) { s[e.target.name] = e.target.value; aktualisiere(); } });
  root.addEventListener('change', (e) => { if (e.target.name) { s[e.target.name] = e.target.value; aktualisiere(); } });
  aktualisiere();
}
