// Einheitenumrechner: ein Wert → alle Einheiten der gewählten Größe

import { UNITS, parseNum, toBase, fromBase } from '../core/units.js';
import { numField, selectField, unitSelect, resultRow, fmt, laden, speichern } from '../ui/dom.js';

const KEY = 'lt.einheiten';
const GROESSEN = {
  laenge: 'Länge', flaeche: 'Fläche', volumen: 'Volumen', volumenstrom: 'Volumenstrom',
  geschwindigkeit: 'Geschwindigkeit', druck: 'Druck',
};

export function render(root) {
  const s = { kat: 'laenge', wert: '1', von: 'Zoll', ...laden(KEY, {}) };

  function aktualisiere() {
    const x = parseNum(s.wert);
    root.querySelector('#erg').innerHTML = Number.isFinite(x)
      ? Object.keys(UNITS[s.kat]).map((u) => resultRow(u, fmt(fromBase(s.kat, toBase(s.kat, x, s.von), u), 6), '')).join('')
      : '<p class="muted">Bitte einen Wert eingeben.</p>';
    speichern(KEY, s);
  }

  function zeichne() {
    if (!(s.von in UNITS[s.kat])) s.von = Object.keys(UNITS[s.kat])[0];
    root.innerHTML = `
      <section class="card">
        ${selectField('kat', 'Größe', s.kat, Object.entries(GROESSEN).map(([value, label]) => ({ value, label })))}
        ${numField('wert', 'Wert', s.wert, { unitHtml: unitSelect('von', s.kat, s.von), hint: 'Brüche möglich, z. B. 3/4 oder 1 1/2' })}
      </section>
      <section class="card result" id="erg" aria-live="polite"></section>
      <p class="note">1 Zoll = 25,4 mm. Achtung: Bei Gewinderohren (z. B. R ½″) ist die Zollangabe eine Nennweite,
      nicht der tatsächliche Durchmesser.</p>`;
    aktualisiere();
  }

  root.addEventListener('input', (e) => {
    if (e.target.name === 'wert') { s.wert = e.target.value; aktualisiere(); }
  });
  root.addEventListener('change', (e) => {
    if (e.target.tagName !== 'SELECT') return;
    s[e.target.name] = e.target.value;
    zeichne();
  });

  zeichne();
}
