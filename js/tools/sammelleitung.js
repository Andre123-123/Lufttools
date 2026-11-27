// Sammelleitung: Absaugstellen → Sammelrohr (direkt oder gestaffelt)

import { parseNum } from '../core/units.js';
import { direkt, gestaffelt, maxNennweiteFuerV } from '../core/sammel.js';
import { flaeche, aufRaster } from '../core/aequivalenz.js';
import { NENNDURCHMESSER_MM } from '../core/flow.js';
import { nennweitenReihen } from '../data/firmendaten.js';
import { numField, selectField, segmented, resultRow, fmt, fmtFix, esc, laden, speichern, neueId, toast } from '../ui/dom.js';

const KEY = 'lt.sammel';
const NORM = '__norm__';

const neueGruppe = (vorlage) => ({
  id: neueId(), n: '1', form: vorlage?.form ?? 'rund', d: vorlage?.d ?? '120', a: vorlage?.a ?? '200', b: vorlage?.b ?? '100', V: vorlage?.V ?? '',
});
const START = () => ({
  gruppen: [{ ...neueGruppe(), n: '5' }],
  modus: 'direkt', zuschlag: '10', reihe: '', vMin: '20', ziel: 'rund', za: '400', raster: '50',
});

const pos = (x) => Number.isFinite(x) && x > 0;
const mm = (m) => fmtFix(m * 1000, 1).replace(/,0$/, '');
const qText = (g) => (g.form === 'rund' ? `Ø ${g.d || '?'}` : `${g.a || '?'} × ${g.b || '?'}`);

export function render(root) {
  const s = { ...START(), ...laden(KEY, {}) };
  if (!Array.isArray(s.gruppen)) s.gruppen = START().gruppen;

  function reihen() {
    const r = nennweitenReihen();
    const liste = Object.entries(r).map(([name, werte]) => ({ value: name, label: `${name} (${werte.length} Werte)`, werte }));
    liste.push({ value: NORM, label: 'Normreihe DIN EN 1506', werte: NENNDURCHMESSER_MM });
    return liste;
  }
  function aktiveReihe() {
    const liste = reihen();
    return liste.find((x) => x.value === s.reihe) ?? liste[0];
  }

  // ---- Eingaben → SI ----

  function gruppenSI() {
    const out = [];
    for (const g of s.gruppen) {
      const n = parseNum(g.n);
      const q = g.form === 'rund'
        ? { form: 'rund', d: parseNum(g.d) / 1000 }
        : { form: 'rechteck', a: parseNum(g.a) / 1000, b: parseNum(g.b) / 1000 };
      const masse = Object.values(q).filter((x) => typeof x === 'number');
      if (!(Number.isInteger(n) && n >= 1) || !masse.every(pos)) return null;
      const V = parseNum(g.V);
      out.push({ n, q, V: pos(V) ? V / 3600 : null });
    }
    return out.length ? out : null;
  }

  // ---- Ansicht ----

  function gruppenHtml() {
    return s.gruppen.map((g, i) => `
      <div class="grp" data-idx="${i}">
        <div class="grp-head">
          <b>Absaugstelle ${i + 1}</b>
          <div class="grp-tools">
            <button type="button" class="icon-btn" data-akt="hoch" data-idx="${i}" aria-label="Nach oben"${i === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" class="icon-btn" data-akt="runter" data-idx="${i}" aria-label="Nach unten"${i === s.gruppen.length - 1 ? ' disabled' : ''}>↓</button>
            <button type="button" class="icon-btn" data-akt="loeschen" data-idx="${i}" aria-label="Löschen"${s.gruppen.length === 1 ? ' disabled' : ''}>🗑</button>
          </div>
        </div>
        <div class="seg seg-small" role="radiogroup">
          ${['rund', 'rechteck'].map((f) => `<button type="button" class="${g.form === f ? 'active' : ''}" data-form="${f}" data-idx="${i}">${f === 'rund' ? 'Rund' : 'Eckig'}</button>`).join('')}
        </div>
        <div class="grp-grid ${g.form}">
          ${numField(`g.${i}.n`, 'Anzahl', g.n, { unit: 'Stk.' })}
          ${g.form === 'rund'
            ? numField(`g.${i}.d`, 'Durchmesser', g.d, { unit: 'mm' })
            : numField(`g.${i}.a`, 'Breite a', g.a, { unit: 'mm' }) + numField(`g.${i}.b`, 'Höhe b', g.b, { unit: 'mm' })}
          ${numField(`g.${i}.V`, 'V̇ je Stelle', g.V, { unit: 'm³/h', placeholder: 'optional' })}
        </div>
      </div>`).join('');
  }

  function auslegungHtml() {
    const r = aktiveReihe();
    const f = [];
    f.push(segmented('modus', s.modus, [{ value: 'direkt', label: 'Direkte Sammlung' }, { value: 'staffel', label: 'Gestaffelt' }], 'Sammelleitung'));
    f.push(`<p class="note">${s.modus === 'direkt'
      ? 'Alle Absaugstellen münden in ein gemeinsames Sammelrohr.'
      : 'Das Sammelrohr wächst nach jeder Absaugstelle. Die Reihenfolge der Liste entspricht der Reihenfolge entlang der Leitung.'}</p>`);
    f.push('<div class="grid2 tight">');
    f.push(numField('zuschlag', 'Flächenzuschlag', s.zuschlag, { unit: '%' }));
    f.push(numField('vMin', 'Mindestgeschw.', s.vMin, { unit: 'm/s' }));
    f.push('</div>');
    if (s.modus === 'direkt') {
      f.push(segmented('ziel', s.ziel, [{ value: 'rund', label: 'Rundes Sammelrohr' }, { value: 'rechteck', label: 'Eckiger Kanal' }]));
    }
    if (s.modus === 'staffel' || s.ziel === 'rund') {
      f.push(selectField('reihe', 'Nennweiten-Reihe', r.value, reihen().map(({ value, label }) => ({ value, label }))));
      if (r.value === NORM) f.push('<p class="note">Eigene Nennweiten lassen sich unter <a href="#/firmendaten">Firmendaten → Nennweiten</a> hinterlegen.</p>');
    } else {
      f.push(`<div class="grid2 tight">${numField('za', 'Breite a', s.za, { unit: 'mm' })}${numField('raster', 'Höhe aufrunden auf', s.raster, { unit: 'mm' })}</div>`);
    }
    return f.join('');
  }

  const vZeile = (label, v, vMin) => resultRow(
    label,
    `${v < vMin ? '<span class="warn">⚠ </span>' : ''}${fmt(v, 3)}`,
    'm/s',
  );

  function ergebnisDirekt(g, zuschlag, reihe, vMin) {
    const e = direkt(g, zuschlag, reihe);
    const r = [];
    if (s.ziel === 'rechteck') {
      const a = parseNum(s.za) / 1000, raster = parseNum(s.raster) / 1000;
      if (!pos(a)) return '<p class="muted">Bitte eine Breite a eingeben.</p>';
      const bRech = e.Aerf / a;
      const b = pos(raster) ? aufRaster(bRech, raster) : bRech;
      r.push(resultRow('Sammelkanal', `${mm(a)} × ${mm(b)}`, 'mm', true));
      r.push(resultRow('Höhe rechnerisch', mm(bRech), 'mm'));
      r.push(resultRow('Fläche Sammelkanal', fmt(a * b, 4), 'm²'));
      r.push(resultRow('Verhältnis zur Summe', `${fmtFix((a * b / e.A) * 100, 0)}`, '%'));
      r.push(...gemeinsam(e));
      if (e.V) r.push(vZeile('Geschw. Sammelkanal', e.V / (a * b), vMin));
      r.push(...stutzen(g, vMin));
      if (e.V && e.V / (a * b) < vMin) r.push(`<p class="note warn">⚠ Geschwindigkeit im Sammelkanal unter ${fmt(vMin)} m/s – Ablagerungsgefahr. Querschnitt verkleinern.</p>`);
      return r.join('');
    }
    if (!e.dn) {
      r.push(resultRow('Sammelrohr rechnerisch', `Ø ${mm(e.derf)}`, 'mm', true));
      r.push(`<p class="note warn">Größer als die größte Nennweite der Reihe (Ø ${mm(Math.max(...reihe))}).</p>`);
      r.push(...gemeinsam(e));
      return r.join('');
    }
    r.push(resultRow('Sammelrohr', `Ø ${mm(e.dn)}`, 'mm', true));
    r.push(resultRow('Ø rechnerisch', mm(e.derf), 'mm'));
    r.push(resultRow('Fläche Sammelrohr', fmt(e.An, 4), 'm²'));
    r.push(resultRow('Verhältnis zur Summe', `${fmtFix((e.An / e.A) * 100, 0)}`, '%'));
    r.push(...gemeinsam(e));
    if (e.V) {
      r.push(vZeile('Geschw. Sammelrohr', e.v, vMin));
      r.push(...stutzen(g, vMin));
      if (e.v < vMin) {
        const dMax = maxNennweiteFuerV(e.V, vMin, reihe);
        r.push(`<p class="note warn">⚠ Geschwindigkeit im Sammelrohr unter ${fmt(vMin)} m/s – Ablagerungsgefahr.
          ${dMax ? `Für ≥ ${fmt(vMin)} m/s höchstens Ø ${mm(dMax)} (${fmt(e.V / (Math.PI * dMax * dMax / 4), 3)} m/s).` : 'Keine Nennweite der Reihe erreicht die Mindestgeschwindigkeit.'}</p>`);
      }
    } else {
      r.push('<p class="note">Volumenstrom je Stelle eintragen, um die Geschwindigkeiten zu prüfen.</p>');
    }
    return r.join('');
  }

  function gemeinsam(e) {
    return [
      '<div class="result-sep"></div>',
      resultRow('Absaugstellen', fmt(e.anzahl), 'Stk.'),
      resultRow('Summe Stutzenflächen', fmt(e.A, 4), 'm²'),
      resultRow(`Erforderlich (+${fmt(parseNum(s.zuschlag) || 0)} %)`, fmt(e.Aerf, 4), 'm²'),
      ...(e.V ? [resultRow('Gesamtvolumenstrom', fmt(e.V * 3600), 'm³/h')] : []),
    ];
  }

  function stutzen(g, vMin) {
    if (!g.every((x) => x.V)) return [];
    return [
      '<h3 class="result-head">Geschwindigkeit in den Absaugstellen</h3>',
      ...g.map((x, i) => vZeile(`${i + 1}: ${qText(s.gruppen[i])}`, x.V / flaeche(x.q), vMin)),
    ];
  }

  function ergebnisStaffel(g, zuschlag, reihe, vMin) {
    const rows = gestaffelt(g, zuschlag, reihe);
    const ende = rows.at(-1);
    const mitV = ende.V !== null;
    const r = [];
    r.push(resultRow('Sammelrohr am Ende', ende.dn ? `Ø ${mm(ende.dn)}` : `Ø ${mm(ende.derf)}`, ende.dn ? 'mm' : 'mm (rechn.)', true));
    const stufen = new Set(rows.map((x) => x.dn)).size;
    r.push(resultRow('Abschnitte / Durchmesserstufen', `${rows.length} / ${stufen}`, ''));
    r.push(...gemeinsam({ anzahl: rows.length, A: ende.A, Aerf: ende.Aerf, V: ende.V }));
    let vorher = null;
    const zeilen = rows.map((x) => {
      const neu = x.dn !== vorher;
      vorher = x.dn;
      const st = x.stelle;
      const warn = mitV && x.v !== null && x.v < vMin;
      return `<tr class="${neu ? 'step' : ''}">
        <td>${x.abschnitt}</td><td>${esc(qText(s.gruppen[st.gruppe]))}</td>
        <td>${fmt(x.A * 1e4, 4)}</td><td>${mm(x.derf)}</td>
        <td><b>${x.dn ? mm(x.dn) : '–'}</b></td>
        ${mitV ? `<td class="${warn ? 'warn' : ''}">${x.v !== null ? `${warn ? '⚠ ' : ''}${fmt(x.v, 3)}` : '–'}</td>` : ''}</tr>`;
    }).join('');
    r.push(`<h3 class="result-head">Staffelung</h3>
      <div class="table-wrap"><table class="tbl staffel">
        <thead><tr><th>nach</th><th>Stelle</th><th>Σ A [cm²]</th><th>Ø rech.</th><th>Ø Nenn</th>${mitV ? '<th>v [m/s]</th>' : ''}</tr></thead>
        <tbody>${zeilen}</tbody></table></div>
      <p class="note">Hervorgehoben: Abschnitte, ab denen der Durchmesser wechselt.
      ${mitV ? '' : 'Volumenstrom je Stelle eintragen, um die Geschwindigkeiten zu prüfen.'}</p>`);
    if (rows.some((x) => !x.dn)) r.push(`<p class="note warn">Einzelne Abschnitte sind größer als die größte Nennweite der Reihe.</p>`);
    if (mitV && rows.some((x) => x.v !== null && x.v < vMin)) {
      r.push(`<p class="note warn">⚠ In markierten Abschnitten liegt die Geschwindigkeit unter ${fmt(vMin)} m/s – Ablagerungsgefahr.</p>`);
    }
    return r.join('');
  }

  function rechne() {
    const g = gruppenSI();
    if (!g) return '<p class="muted">Bitte bei allen Absaugstellen eine ganze Anzahl ≥ 1 und gültige Maße eingeben.</p>';
    const zuschlag = (parseNum(s.zuschlag) || 0) / 100;
    const vMin = parseNum(s.vMin) || 0;
    const reihe = aktiveReihe().werte.map((x) => x / 1000);
    return s.modus === 'direkt' ? ergebnisDirekt(g, zuschlag, reihe, vMin) : ergebnisStaffel(g, zuschlag, reihe, vMin);
  }

  function aktualisiere() {
    root.querySelector('#erg').innerHTML = rechne();
    speichern(KEY, s);
  }

  function zeichne() {
    root.innerHTML = `
      <section class="card">
        <h2 class="card-title">Absaugstellen</h2>
        <div id="gruppen">${gruppenHtml()}</div>
        <button type="button" class="btn add-grp" data-akt="neu">+ Absaugstelle hinzufügen</button>
      </section>
      <section class="card">${auslegungHtml()}</section>
      <section class="card result" id="erg" aria-live="polite"></section>
      <p class="note">Auslegung über die Flächensumme: Querschnitt Sammelrohr ≥ Σ Stutzenflächen × (1 + Zuschlag).
      Die Mindestgeschwindigkeit dient als Transportgeschwindigkeit gegen Ablagerungen.</p>`;
    aktualisiere();
  }

  root.addEventListener('input', (e) => {
    const n = e.target.name;
    if (!n || e.target.tagName === 'SELECT') return;
    if (n.startsWith('g.')) {
      const [, i, feld] = n.split('.');
      s.gruppen[Number(i)][feld] = e.target.value;
    } else s[n] = e.target.value;
    aktualisiere();
  });
  root.addEventListener('change', (e) => {
    if (e.target.tagName !== 'SELECT') return;
    s[e.target.name] = e.target.value;
    aktualisiere();
  });
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-form]');
    if (f) { s.gruppen[Number(f.dataset.idx)].form = f.dataset.form; zeichne(); return; }
    const seg = e.target.closest('[data-set]');
    if (seg) { s[seg.dataset.set] = seg.dataset.value; zeichne(); return; }
    const b = e.target.closest('[data-akt]');
    if (!b) return;
    const i = Number(b.dataset.idx);
    const G = s.gruppen;
    if (b.dataset.akt === 'neu') {
      G.push(neueGruppe(G.at(-1)));
      zeichne();
      root.querySelector(`[name="g.${G.length - 1}.n"]`)?.focus();
    }
    if (b.dataset.akt === 'hoch') { [G[i - 1], G[i]] = [G[i], G[i - 1]]; zeichne(); }
    if (b.dataset.akt === 'runter') { [G[i + 1], G[i]] = [G[i], G[i + 1]]; zeichne(); }
    if (b.dataset.akt === 'loeschen' && G.length > 1) {
      const [weg] = G.splice(i, 1);
      zeichne();
      toast(`Absaugstelle ${i + 1} gelöscht`, { aktion: 'Rückgängig', beiAktion: () => { G.splice(i, 0, weg); zeichne(); }, dauer: 5000 });
    }
  });

  zeichne();
}
