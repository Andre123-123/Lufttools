// Äquivalente Querschnitte: rund ↔ eckig, eckig ↔ eckig

import { parseNum, toBase } from '../core/units.js';
import { KRITERIEN, aequivalent, kennwert, flaeche, aufRaster } from '../core/aequivalenz.js';
import { nachbarNenndurchmesser } from '../core/flow.js';
import { numField, unitSelect, segmented, resultRow, fmt, fmtFix, esc, laden, speichern } from '../ui/dom.js';

const KEY = 'lt.aequivalent';
const START = {
  krit: 'druck', von: 'rund', d: '250', a: '300', b: '200',
  zu: 'rechteck', vorgabe: 'seite', za: '300', r: '2', raster: '50', V: '', VUnit: 'm³/h',
};
const HINWEIS = {
  flaeche: 'Gleiche Fläche → gleiche Geschwindigkeit. Für Anschlüsse, Gitter, Klappen.',
  druck: 'Gleicher Druckverlust bei gleichem Volumenstrom (Huebscher). Üblich für die Umrechnung von Kanälen.',
  hydraulisch: 'Gleicher hydraulischer Durchmesser → gleiche Reibung bei gleicher Geschwindigkeit.',
};

const mm = (x) => fmtFix(x, 1).replace(/,0$/, '');
const masse = (q) => (q.form === 'rund' ? `Ø ${mm(q.d)}` : `${mm(q.a)} × ${mm(q.b)}`);

/** Maßstäbliche Skizze beider Querschnitte. */
function skizze(q1, q2) {
  const breite = (q) => (q.form === 'rund' ? q.d : q.a);
  const hoehe = (q) => (q.form === 'rund' ? q.d : q.b);
  const H = 86, platz = 120;
  const s = Math.min(H / Math.max(hoehe(q1), hoehe(q2)), platz / Math.max(breite(q1), breite(q2)));
  const form = (q, cx, cls) => {
    const w = breite(q) * s, h = hoehe(q) * s, y = 6 + (H - h) / 2;
    return q.form === 'rund'
      ? `<circle class="${cls}" cx="${cx}" cy="${6 + H / 2}" r="${w / 2}"/>`
      : `<rect class="${cls}" x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
  };
  return `<svg class="aeq-sketch" viewBox="0 0 300 120" aria-hidden="true">
    ${form(q1, 75, 'src')}${form(q2, 225, 'dst')}
    <path class="arrow" d="M140 49 h20 m-6 -6 l6 6 l-6 6"/>
    <text x="75" y="114">Ausgang</text><text x="225" y="114">Äquivalent</text></svg>`;
}

export function render(root) {
  const s = { ...START, ...laden(KEY, {}) };
  if (!KRITERIEN[s.krit]) s.krit = 'druck';

  function formular() {
    const f = [];
    f.push(segmented('krit', s.krit, Object.entries(KRITERIEN).map(([k, v]) => ({ value: k, label: v.kurz })), 'Äquivalent bei'));
    f.push(`<p class="note">${esc(HINWEIS[s.krit])}</p>`);

    f.push('<h3 class="form-head">Ausgangsquerschnitt</h3>');
    f.push(segmented('von', s.von, [{ value: 'rund', label: 'Rund' }, { value: 'rechteck', label: 'Eckig' }]));
    if (s.von === 'rund') f.push(numField('d', 'Durchmesser d', s.d, { unit: 'mm' }));
    else f.push(`<div class="grid2 tight">${numField('a', 'Breite a', s.a, { unit: 'mm' })}${numField('b', 'Höhe b', s.b, { unit: 'mm' })}</div>`);

    f.push('<h3 class="form-head">Gesuchter Querschnitt</h3>');
    f.push(segmented('zu', s.zu, [{ value: 'rund', label: 'Rund' }, { value: 'rechteck', label: 'Eckig' }]));
    if (s.zu === 'rechteck') {
      f.push(segmented('vorgabe', s.vorgabe, [
        { value: 'seite', label: 'Breite vorgeben' },
        { value: 'verhaeltnis', label: 'Seitenverhältnis' },
        { value: 'quadrat', label: 'Quadratisch' },
      ]));
      if (s.vorgabe === 'seite') f.push(numField('za', 'Breite a', s.za, { unit: 'mm', hint: 'Höhe b wird berechnet' }));
      if (s.vorgabe === 'verhaeltnis') f.push(numField('r', 'Seitenverhältnis a : b', s.r, { unit: ': 1', hint: 'z. B. 2 für doppelt so breit wie hoch' }));
      f.push(numField('raster', 'Aufrunden auf Raster', s.raster, { unit: 'mm', hint: 'leer = nicht runden' }));
    }
    f.push(numField('V', 'Volumenstrom (optional)', s.V, { unitHtml: unitSelect('VUnit', 'volumenstrom', s.VUnit), hint: 'zeigt die Geschwindigkeiten an' }));
    return f.join('');
  }

  function quelle() {
    const pos = (x) => Number.isFinite(x) && x > 0;
    if (s.von === 'rund') { const d = parseNum(s.d); return pos(d) ? { form: 'rund', d } : null; }
    const a = parseNum(s.a), b = parseNum(s.b);
    return pos(a) && pos(b) ? { form: 'rechteck', a, b } : null;
  }

  function ziel() {
    if (s.zu === 'rund') return { form: 'rund' };
    if (s.vorgabe === 'quadrat') return { form: 'rechteck', vorgabe: 'verhaeltnis', r: 1 };
    if (s.vorgabe === 'seite') { const a = parseNum(s.za); return a > 0 ? { form: 'rechteck', vorgabe: 'seite', a } : null; }
    // a : b = r → b = a / r, also b/a = 1/r
    const r = parseNum(s.r); return r > 0 ? { form: 'rechteck', vorgabe: 'verhaeltnis', r: 1 / r } : null;
  }

  function rechne() {
    const q = quelle(), z = ziel();
    if (!q || !z) return '<p class="muted">Bitte gültige Maße (> 0) eingeben.</p>';
    const erg = aequivalent(s.krit, q, z);
    if (!erg) {
      return `<p class="muted">Keine Lösung: Für gleichen hydraulischen Durchmesser muss die Breite a größer als
        ${mm(kennwert('hydraulisch', q) / 2)} mm sein.</p>`;
    }
    const V = toBase('volumenstrom', parseNum(s.V), s.VUnit);
    const mitV = Number.isFinite(V) && V > 0;
    const v = (qq) => V / (flaeche(qq) * 1e-6);
    const r = [];

    r.push(skizze(q, erg));
    r.push(resultRow(`${esc(KRITERIEN[s.krit].name)}`, masse(erg), 'mm', true));
    if (erg.form === 'rechteck') r.push(resultRow('Seitenverhältnis a : b', fmt(erg.a / erg.b, 3), ': 1'));
    r.push(resultRow('Fläche', fmt(flaeche(erg) / 1e6, 4), 'm²'));
    r.push(resultRow('Fläche Ausgang', fmt(flaeche(q) / 1e6, 4), 'm²'));
    if (mitV) {
      r.push(resultRow('Geschwindigkeit Ausgang', fmt(v(q), 3), 'm/s'));
      r.push(resultRow('Geschwindigkeit äquivalent', fmt(v(erg), 3), 'm/s'));
    }

    // Praxisgerechte Maße
    if (erg.form === 'rund') {
      const { kleiner, groesser } = nachbarNenndurchmesser(erg.d);
      const zeilen = [groesser, kleiner !== groesser ? kleiner : null].filter(Boolean);
      if (zeilen.length) {
        r.push('<h3 class="result-head">Nenndurchmesser</h3>');
        for (const dn of zeilen) {
          const qn = { form: 'rund', d: dn };
          const abw = (kennwert(s.krit, qn) / kennwert(s.krit, q) - 1) * 100;
          r.push(resultRow(`Ø ${dn}`, `${abw >= 0 ? '+' : ''}${fmtFix(abw, 1)}`, '% Ø', false)
            + (mitV ? resultRow('', fmt(v(qn), 3), 'm/s') : ''));
        }
      }
    } else {
      const raster = parseNum(s.raster);
      if (raster > 0) {
        const qr = s.vorgabe === 'seite'
          ? { form: 'rechteck', a: erg.a, b: aufRaster(erg.b, raster) }
          : { form: 'rechteck', a: aufRaster(erg.a, raster), b: aufRaster(erg.b, raster) };
        const abw = (kennwert(s.krit, qr) / kennwert(s.krit, q) - 1) * 100;
        r.push(`<h3 class="result-head">Aufgerundet auf ${mm(raster)} mm</h3>`);
        r.push(resultRow('Gewählt', masse(qr), 'mm'));
        r.push(resultRow('Abweichung Kenndurchmesser', `${abw >= 0 ? '+' : ''}${fmtFix(abw, 1)}`, '%'));
        if (mitV) r.push(resultRow('Geschwindigkeit', fmt(v(qr), 3), 'm/s'));
      }
    }

    // Vergleich aller Kriterien
    const zeilen = Object.entries(KRITERIEN).map(([k, def]) => {
      const e = aequivalent(k, q, z);
      if (!e) return `<tr><td>${esc(def.kurz)}</td><td colspan="2">keine Lösung</td></tr>`;
      const dA = (flaeche(e) / flaeche(q) - 1) * 100;
      return `<tr${k === s.krit ? ' class="active"' : ''} data-krit="${k}"><td>${esc(def.kurz)}</td><td>${masse(e)}</td>
        <td>${dA >= 0 ? '+' : ''}${fmtFix(dA, 1)} %</td></tr>`;
    }).join('');
    r.push(`<h3 class="result-head">Vergleich der Kriterien</h3>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Kriterium</th><th>Maße [mm]</th><th>Δ Fläche</th></tr></thead>
        <tbody>${zeilen}</tbody></table></div>
      <p class="note">Δ Fläche gegenüber dem Ausgangsquerschnitt. Mehr Fläche bedeutet geringere Geschwindigkeit.</p>`);
    return r.join('');
  }

  function aktualisiere() {
    root.querySelector('#erg').innerHTML = rechne();
    speichern(KEY, s);
  }

  function zeichne() {
    root.innerHTML = `
      <section class="card">${formular()}</section>
      <section class="card result" id="erg" aria-live="polite"></section>
      <p class="note">d<sub>gl</sub> nach Huebscher: 1,30 · (a·b)<sup>0,625</sup> / (a+b)<sup>0,25</sup>.
      Hydraulischer Durchmesser: 2ab / (a+b).</p>`;
    aktualisiere();
  }

  root.addEventListener('input', (e) => {
    const n = e.target.name;
    if (!n || e.target.tagName === 'SELECT') return;
    s[n] = e.target.value;
    aktualisiere();
  });
  root.addEventListener('change', (e) => {
    if (e.target.tagName !== 'SELECT') return;
    s[e.target.name] = e.target.value;
    aktualisiere();
  });
  root.addEventListener('click', (e) => {
    const zeile = e.target.closest('tr[data-krit]');
    if (zeile) { s.krit = zeile.dataset.krit; zeichne(); return; }
    const b = e.target.closest('[data-set]');
    if (b) { s[b.dataset.set] = b.dataset.value; zeichne(); }
  });

  zeichne();
}
