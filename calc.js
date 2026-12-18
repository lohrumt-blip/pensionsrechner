// Pensionsrechner – Rechenregeln (Bundesbeamte, BeamtVG/BBesG/BBG des Bundes).
// Reine Rechenfunktionen ohne Oberfläche: app.js ruft rechnePension(daten, werte) auf.
// Alle Beträge in Euro/Monat, alle Datumswerte als "JJJJ-MM-TT".
(function (root) {
"use strict";

// ---------- Standardwerte (alle in der App unter ⚙︎ änderbar)
// Grundgehalt Bund A 3–A 16, Stufe 1–8, gültig ab 1. Mai 2026: geltende Struktur + 3,0 % (04/2025) + 2,8 % (05/2026).
// Wird seit 2025 als Abschlag unter Vorbehalt gezahlt (Kabinettsbeschluss 03.09.2025), Gesetz noch nicht verkündet.
const TAB_GELTEND = {
  A3:  [2866.27, 2925.90, 2985.57, 3033.59, 3081.60, 3129.63, 3177.66, 3225.67],
  A4:  [2921.59, 2992.87, 3064.16, 3120.89, 3177.66, 3234.42, 3291.15, 3343.56],
  A5:  [2941.92, 3030.68, 3101.97, 3171.84, 3241.72, 3313.02, 3382.83, 3451.24],
  A6:  [3000.12, 3103.46, 3208.20, 3288.24, 3371.20, 3451.24, 3539.98, 3617.11],
  A7:  [3138.37, 3230.07, 3350.86, 3474.50, 3595.28, 3717.53, 3809.21, 3900.87],
  A8:  [3307.17, 3417.78, 3573.45, 3730.64, 3887.77, 3996.91, 4107.50, 4216.64],
  A9:  [3551.63, 3660.77, 3832.50, 4007.09, 4178.78, 4295.50, 4416.92, 4535.33],
  A10: [3785.90, 3935.78, 4152.63, 4370.42, 4592.27, 4746.67, 4901.02, 5055.47],
  A11: [4295.50, 4524.81, 4752.65, 4981.98, 5139.35, 5296.74, 5454.13, 5611.55],
  A12: [4589.29, 4860.59, 5133.38, 5404.66, 5593.53, 5779.40, 5966.76, 6157.12],
  A13: [5343.23, 5598.03, 5851.33, 6106.15, 6281.51, 6458.41, 6633.75, 6806.11],
  A14: [5488.61, 5816.86, 6146.62, 6474.87, 6701.18, 6929.06, 7155.35, 7383.21],
  A15: [6659.23, 6956.02, 7182.35, 7408.70, 7635.02, 7859.85, 8084.70, 8308.00],
  A16: [7323.25, 7668.02, 7928.80, 8189.62, 8448.92, 8711.24, 8972.03, 9229.88]
};
// Referentenentwurf Bundesalimentationsgesetz (BMI, 14.04.2026): Stufe 1 entfällt, Familienzuschlag Stufe 1 ist eingebaut.
// Nur Entwurf – zum Vergleich. Stufe 1 = Stufe 2.
const TAB_ENTWURF = {
  A3:  [3107.26, 3107.26, 3191.16, 3277.32, 3365.81, 3456.69, 3550.02, 3645.87],
  A4:  [3175.62, 3175.62, 3261.36, 3349.42, 3439.85, 3532.73, 3628.11, 3726.07],
  A5:  [3245.48, 3245.48, 3333.11, 3423.10, 3515.52, 3610.44, 3707.92, 3808.03],
  A6:  [3407.75, 3407.75, 3499.76, 3594.25, 3691.29, 3790.95, 3893.31, 3998.43],
  A7:  [3578.14, 3578.14, 3674.75, 3773.97, 3875.87, 3980.52, 4087.99, 4198.37],
  A8:  [3757.05, 3757.05, 3858.49, 3962.67, 4069.66, 4179.54, 4292.39, 4408.28],
  A9:  [4132.76, 4132.76, 4244.34, 4358.94, 4476.63, 4597.50, 4721.63, 4849.11],
  A10: [4546.04, 4546.04, 4668.78, 4794.84, 4924.30, 5057.26, 5193.81, 5334.04],
  A11: [5000.64, 5000.64, 5135.66, 5274.32, 5416.73, 5562.98, 5713.18, 5867.44],
  A12: [5500.70, 5500.70, 5649.22, 5801.75, 5958.40, 6119.28, 6284.50, 6454.18],
  A13: [6105.78, 6105.78, 6270.64, 6439.95, 6613.83, 6792.40, 6975.79, 7164.14],
  A14: [6777.42, 6777.42, 6960.41, 7148.34, 7341.35, 7539.57, 7743.14, 7952.20],
  A15: [7522.94, 7522.94, 7726.06, 7934.66, 8148.90, 8368.92, 8594.88, 8826.94],
  A16: [8350.46, 8350.46, 8575.92, 8807.47, 9045.27, 9289.49, 9540.31, 9797.90]
};
const GRUPPEN = Object.keys(TAB_GELTEND);

const WERTE = {
  tabelle: "Geltend (Abschlag ab 05/2026)",
  fz1: 181.36,            // Familienzuschlag Stufe 1 (§ 40 Abs. 1 BBesG), ab 05/2026
  fzKind12: 154.99,       // Familienzuschlag je 1. und 2. Kind
  fzKind3: 482.89,        // Familienzuschlag ab 3. Kind
  faktor: 0.9901,         // § 5 Abs. 1 Satz 2 BeamtVG
  steigerung: 1.79375,    // § 14 Abs. 1 BeamtVG, % je Jahr
  hoechstsatz: 71.75,     // § 14 Abs. 1 BeamtVG
  abschlagJahr: 3.6,      // § 14 Abs. 3 BeamtVG, % je Jahr
  abschlagMaxAntrag: 14.4,// § 14 Abs. 3 Satz 2 (Antrag ab 63, § 52 Abs. 3 BBG)
  abschlagMax: 10.8,      // § 14 Abs. 3 Satz 2 (Schwerbehinderung, Dienstunfähigkeit)
  mindestProz: 35,        // § 14 Abs. 4 Satz 1
  mindestA4Proz: 65,      // § 14 Abs. 4 Satz 2 (Endstufe A 4)
  mindestErh: 30.68,      // § 14 Abs. 4 Satz 3
  mindestJahre: 5,        // § 14 Abs. 4 Satz 4 / § 4 Abs. 1 (Wartezeit)
  regelalter: 67,         // § 51 Abs. 1 BBG (Übergang für Jahrgänge bis 1963 automatisch)
  besondereAlter: 0,      // besondere Altersgrenze (z. B. 62 Bundespolizei, § 5 BPolBG) – 0 = keine
  antragsalter: 63,       // § 52 Abs. 3 BBG
  sbAlter: 62,            // § 52 Abs. 1 BBG (Schwerbehinderung, Übergang automatisch)
  refAlterSbDu: 65,       // § 14 Abs. 3 Satz 1 Nr. 1 und 3 BeamtVG
  frei45Alter: 65, frei45Jahre: 45, // § 14 Abs. 3 Satz 5 (kein Abschlag Antrag)
  frei40Alter: 63, frei40Jahre: 40, // § 14 Abs. 3 Satz 6 (kein Abschlag Dienstunfähigkeit)
  zurechnungBis: 60,      // § 13 Abs. 1 BeamtVG: zwei Drittel bis 60
  zurechnungAnteil: 2 / 3,
  pz1: 95, pz2: 228,
  mz1: 350, mz2: 700, mz3: 225, mz4: 136, mz5: 76, // Zulage maritimer Bereich Nr. 9a, Anlage IX BBesG
  pruefMd: 110, pruefGd: 160, fiu1: 200, fiu2: 210, fiu3: 220, // Nr. 13 (nicht ruhegehaltfähig, nur Info)
  duzSf: 6.68, duzSa: 1.57, duzNacht: 3.15, // § 4 EZulV (nicht ruhegehaltfähig, nur Info)      // Polizeizulage Vorbem. Nr. 9, Anlage IX BBesG (nach 1 bzw. 2 Jahren)
  pzJahre: 10,            // Vorbem. Nr. 3a Abs. 1: mind. zehn Jahre zulageberechtigend
  pzJahreDu: 2,           // Vorbem. Nr. 3a Abs. 1 Satz 2 / Abs. 2 (Dienstunfall, Polizeidienstuntauglichkeit)
  azA9: 392.01,           // Amtszulage A 9 (mittlerer Dienst), Anlage IX, 370,22 € x 1,03 x 1,028
  azA13: 398.37,          // Amtszulage A 13 (gehobener Dienst), Anlage IX, 376,24 € x 1,03 x 1,028
  amtsJahre: 2,           // § 5 Abs. 3 BeamtVG: Bezüge des letzten Amtes erst nach zwei Jahren
  hochschuleMax: 855,     // § 12 Abs. 1 BeamtVG: Hochschulzeit höchstens 855 Tage
  ausbildungMax: 1095,    // § 12 Abs. 1 BeamtVG: Ausbildungszeiten zusammen höchstens 1 095 Tage
  witwe: 55,
  rbaBasisJahr: 2023, rbaBasis: 82.5, rbaSchritt: 0.5, // Besteuerungsanteil Rente § 22 Nr. 1 EStG (Wachstumschancengesetz)
  wkRente: 102,           // Werbungskosten-Pauschbetrag sonstige Einkünfte (§ 9a Nr. 3 EStG)
  hgAlter: 17,            // § 55 Abs. 2: Höchstgrenze rechnet Dienstzeit ab dem 17. Lebensjahr
  rentenwert: 42.52,      // aktueller Rentenwert ab 1. 7. 2026 (§ 68 SGB VI)
  kezEP: 0.0833,          // Entgeltpunkte je Monat Kindererziehung (§ 70 Abs. 2 SGB VI, § 50a BeamtVG)              // § 20 BeamtVG: Witwengeld 55 %
  jub25: 350, jub40: 500, jub50: 600, // § 2 Abs. 2 DJubV (unverändert seit 2014, geprüft 12/2026)
  lzkMax: 1400, lzkZollJahr: 196, // § 7a Abs. 5–7 AZV: Langzeitkonto bis 1 400 Std., Zoll-Bereiche bis 196 Std. je Jahr
  lzkWoche: 3, lzkMehrarbeit: 40, lzkBlockMon: 3, // § 7a Abs. 4/5 AZV: +3 Std./Woche, 40 Std. Mehrarbeit je Jahr; § 7b: höchstens 3 Monate am Stück
  blockFreiMax: 1,        // § 9 Abs. 1 AZV: Freistellung am Ende der Teilzeit bis 1 Jahr zusammengefasst (Abs. 2: Blockmodell bis Ruhestand)
  jubUrlaub: 1,           // § 19 Abs. 1 Nr. 3 SUrlV: ein Arbeitstag Sonderurlaub zum 25-, 40-, 50-jährigen Jubiläum
  pkvZuschlag: 10,        // § 149 VAG: gesetzlicher Zuschlag 10 % bis zum 60. Lebensjahr, entfällt danach
  pkvSteigerung: 3,       // Mittelwert Beitragssteigerung PKV pro Jahr (Annahme; PKV-Verband 2017–2027: 5,1 %)
  dynamik: 0,             // angenommene Besoldungserhöhung pro Jahr bis zum Ruhestand (%)
  steuer: 15,             // nur Modus „Pauschal“: Steuern in % vom Brutto
  pkv: 0,                 // Kranken-/Pflegeversicherung (€/Monat) im Ruhestand
  // Einkommensteuer-Tarif § 32a EStG 2026 (wird auch für spätere Jahre genutzt, bis neue Werte kommen)
  estJahr: 2026, gfb: 12348, z2: 17799, a2: 914.51, b2: 1400, z3: 69878, a3: 173.10, b3: 2397, c3: 1034.87,
  s4: 0.42, d4: 11135.63, z4: 277825, s5: 0.45, d5: 19470.38,
  soliSatz: 5.5, soliFrei: 20350, soliMild: 11.9, // § 3, § 4 SolZG 1995, Freigrenze 2026 (Zusammenveranlagung doppelt)
  wkVers: 102, saPausch: 36, // § 9a Satz 1 Nr. 1 b, § 10c EStG
  wkAN: 1230,
  // Private Vorsorge (Beispielrechnungen): Altersvorsorgedepot ab 2027 (Altersvorsorgereformgesetz), gesetzliche Rente 2026, Basisrente § 10 Abs. 3 EStG
  avdStartJahr: 2027, avdSatz1: 50, avdGrenze1: 360, avdSatz2: 25, avdGrenze2: 1800, avdKindMax: 300, avdEinsteiger: 200, avdKosten: 1,
  rvSatz: 18.6, rvMinBeitrag: 112.16, rvMaxBeitrag: 1571.70, rvRentenwert: 42.52, rvDurchschnitt: 51944, ruerupMax: 30826,
  sparerPB: 1000, abgeltung: 26.375, teilfreistellung: 30, vorsRendite: 5, vorsEntnahmeJahre: 20,             // § 9a Satz 1 Nr. 1 a EStG: Arbeitnehmer-Pauschbetrag (für den Netto-Vergleich aktiv)
  vfbBasisJahr: 2023, vfbProz: 14.0, vfbMax: 1050, vfbZus: 315, vfbSchrittProz: 0.4, vfbSchrittMax: 30, vfbSchrittZus: 9, // § 19 Abs. 2 EStG
  kistSatz8: 8, kistSatz9: 9,
  // Hinterbliebene §§ 20, 24 BeamtVG
  waiseHalb: 12, waiseVoll: 20, sterbegeld: 2, // § 18 BeamtVG: Sterbegeld = zweifache Monatsbezüge
  waiseAlter: 18, waiseAusbAlter: 27, // § 61 Abs. 1 Nr. 3, Abs. 2 BeamtVG
  witweMinProz: 60,       // § 20 Abs. 1: mindestens 60 % des Mindestruhegehalts
  witweDiff: 20, witweKuerzung: 5, witweKuerzungMax: 50, witweEheJahre: 5, // § 20 Abs. 2 Altersunterschied
  witweMindestEhe: 1,     // § 19 Abs. 1 Nr. 1: Ehe mindestens ein Jahr (sonst Versorgungsehe vermutet)
  abfindung: 24,          // § 21: Witwenabfindung bei Wiederheirat = 24 Monatsbeträge
  // Beihilfe § 46 BBhV (Bemessungssätze in %)
  bhAktiv: 50, bhAktivKinder: 70, bhRuhe: 70, bhKind: 80, bhPartner: 70, bhPartnerGrenze: 20000, // § 6 Abs. 2 BBhV Einkünftegrenze Ehepartner
  // Unfallruhegehalt §§ 36, 37 BeamtVG
  unfallWitwe: 60, unfallWaise: 30, // § 39 BeamtVG: Unfall-Hinterbliebenenversorgung
  unfallPlus: 20, unfallMin: 66.67, unfallMax: 75, unfallA4Proz: 75, unfallZurFaktor: 0.5, unfallQual: 80,
  // Hinzuverdienst § 53 BeamtVG
  hzvA4Faktor: 1.5, hzvMindest: 20, geringGrenze: 603, hzvGeringFaktor: 14 / 12,
  // Hinausschieben § 53 BBG, Zuschlag § 7a BBesG
  hinausMaxJahre: 3, hinausZuschlag: 10, hinausAntragMon: 6, hinausZuschlagBes: 5,
  nebenZeitAnteil: 20, nebenVerguetung: 40, wochenStd: 41, ruheAnzeigeJ: 5, ruheAnzeigeJRegel: 3, minijobAnzeigeMon: 2, // §§ 99, 105 BBG, § 3 AZV
  // Fristen (Empfehlungen, keine gesetzlichen Fristen außer Hinausschieben)
  fristAuskunftAlter: 55, fristAntragMon: 6, fristRenteMon: 3, fristPkvMon: 3,
  // Annahme Kaufkraft (keine Rechtsgröße)
  inflation: 2
};

// ---------- Datum
const D = s => { if (!s) return null; const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
const DAY = 86400000;
const iso = t => new Date(t).toISOString().slice(0, 10);
const ymd = t => { const d = new Date(t); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
function addYears(t, y) { const [Y, M, Dd] = ymd(t); let r = Date.UTC(Y + y, M - 1, Dd); if (new Date(r).getUTCMonth() !== M - 1) r = Date.UTC(Y + y, M, 0); return r; }
function addMonths(t, m) { const [Y, M, Dd] = ymd(t); const last = new Date(Date.UTC(Y, M - 1 + m + 1, 0)).getUTCDate(); return Date.UTC(Y, M - 1 + m, Math.min(Dd, last)); }
const firstOfNextMonth = t => { const [Y, M] = ymd(t); return Date.UTC(Y, M, 1); };
const endOfMonth = t => { const [Y, M] = ymd(t); return Date.UTC(Y, M, 0); };
// Ein Lebensjahr ist am Tag vor dem Geburtstag vollendet; der Ruhestand beginnt mit Ablauf dieses Monats.
function vollendet(geb, jahre, monate) { return addMonths(addYears(geb, jahre), monate || 0) - DAY; }
function ruhestandNach(geb, jahre, monate) { return firstOfNextMonth(vollendet(geb, jahre, monate)); }
// Volle Jahre + Resttage (Kalender), wie bei der Dienstzeitberechnung üblich
function jahreTage(von, bisInkl) {
  if (von == null || bisInkl == null || bisInkl < von) return {j: 0, t: 0, tage: 0};
  const bisEx = bisInkl + DAY;
  let j = 0; while (addYears(von, j + 1) <= bisEx) j++;
  const t = Math.round((bisEx - addYears(von, j)) / DAY);
  return {j, t, tage: j * 365 + t};
}
function alterAm(geb, t) { const [gy, gm, gd] = ymd(geb), [y, m, d] = ymd(t); return y - gy - ((m < gm || (m === gm && d < gd)) ? 1 : 0); }
const r2 = x => Math.round((x + 1e-9) * 100) / 100;
const num = v => { if (typeof v === "number") return v; const s = String(v == null ? "" : v).trim().replace(/\s/g, ""); if (!s) return NaN; return parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".").replace("−", "-")); };

// ---------- Altersgrenzen § 51, § 52 BBG
function regelGrenze(geb, w) {
  if (num(w.besondereAlter) > 0) return {jahre: num(w.besondereAlter), monate: 0};
  const gy = ymd(geb)[0];
  const basis = num(w.regelalter) || 67;
  if (basis !== 67) return {jahre: basis, monate: 0};
  if (gy < 1947) return {jahre: 65, monate: 0};
  if (gy >= 1964) return {jahre: 67, monate: 0};
  const plus = gy <= 1958 ? gy - 1946 : 12 + (gy - 1958) * 2;
  return {jahre: 65 + Math.floor(plus / 12), monate: plus % 12};
}
function sbGrenze(geb, w) {
  const gy = ymd(geb)[0], gm = ymd(geb)[1];
  const basis = num(w.sbAlter) || 62;
  if (basis !== 62 || gy >= 1964) return {jahre: basis, monate: 0};
  if (gy < 1952) return {jahre: 60, monate: 0};
  const plus = gy === 1952 ? Math.min(gm, 6) : gy <= 1958 ? 6 + (gy - 1952) : 12 + (gy - 1958) * 2;
  return {jahre: 60 + Math.floor(plus / 12), monate: plus % 12};
}

// ---------- Erfahrungsstufen § 27 Abs. 3 BBesG: 2, 3, 3, 3, 4, 4, 4 Jahre
const STUFENDAUER = [2, 3, 3, 3, 4, 4, 4];
function stufeAm(stufe, seit, t) {
  let s = Math.max(1, Math.min(8, stufe | 0)), ab = seit; const wechsel = [];
  if (ab == null) return {stufe: s, wechsel};
  while (s < 8) {
    const next = firstOfMonthOf(addYears(ab, STUFENDAUER[s - 1]));
    if (next > t) break;
    s++; ab = next; wechsel.push({stufe: s, ab: next});
  }
  return {stufe: s, wechsel};
}
function firstOfMonthOf(t) { const [Y, M] = ymd(t); return Date.UTC(Y, M - 1, 1); }
function stufenPlan(stufe, seit) { return stufeAm(stufe, seit, Date.UTC(2200, 0, 1)).wechsel; }

function grundgehalt(w, gruppe, stufe) {
  const tab = w.tabellen && w.tabellen[w.tabelle] || TAB_GELTEND;
  const row = tab[gruppe]; if (!row) return 0;
  return num(row[Math.max(1, Math.min(8, stufe)) - 1]) || 0;
}
const istEntwurf = w => /entwurf/i.test(String(w.tabelle));

// ---------- Teilzeit / Beurlaubung: Abzug in Tagen (§ 6 Abs. 1 Satz 3 BeamtVG)
function teilzeitAbzug(perioden, von, bis) {
  let abzug = 0; const rows = [];
  (perioden || []).forEach(p => {
    const a = Math.max(D(p.von) ?? von, von), b = Math.min(D(p.bis) ?? bis, bis);
    const pr = num(p.proz); if (b < a || isNaN(pr)) return;
    const tage = jahreTage(a, b).tage, anteil = Math.max(0, Math.min(100, pr)) / 100;
    const ab = tage * (1 - anteil); abzug += ab; rows.push({von: iso(a), bis: iso(b), proz: pr, tage, abzug: ab});
  });
  return {abzug, rows};
}

// ---------- Hauptberechnung für einen Ruhestandsbeginn
// art: "regel" | "antrag" | "sb" | "du" | "datum"
function rechnePension(e, wIn, art, wunschDatum) {
  const w = Object.assign({}, WERTE, wIn || {});
  const geb = D(e.geburt), eintritt = D(e.eintritt);
  const out = {ok: false, hinweise: [], fehler: []};
  if (geb == null) { out.fehler.push("Geburtsdatum fehlt"); return out; }
  if (eintritt == null) { out.fehler.push("Beginn des Beamtenverhältnisses fehlt"); return out; }
  if (!e.gruppe || !grundgehalt(w, e.gruppe, 1)) { out.fehler.push("Besoldungsgruppe fehlt"); return out; }

  const rg = regelGrenze(geb, w), sg = sbGrenze(geb, w);
  const tRegel = ruhestandNach(geb, rg.jahre, rg.monate);
  const tAntrag = ruhestandNach(geb, num(w.antragsalter) || 63, 0);
  const tSb = ruhestandNach(geb, sg.jahre, sg.monate);
  const tRef65 = ruhestandNach(geb, num(w.refAlterSbDu) || 65, 0);
  out.grenzen = {regel: iso(tRegel), regelTxt: rg.jahre + (rg.monate ? " J. " + rg.monate + " Mon." : " Jahre"), antrag: iso(tAntrag), sb: iso(tSb), sbTxt: sg.jahre + (sg.monate ? " J. " + sg.monate + " Mon." : " Jahre"), ref65: iso(tRef65)};

  let beginn;
  if (art === "regel") beginn = tRegel;
  else if (art === "antrag") beginn = Math.min(tAntrag, tRegel);
  else if (art === "sb") beginn = Math.min(tSb, tRegel);
  else if (art === "hinaus") { const maxT = addYears(tRegel, num(w.hinausMaxJahre) || 3); beginn = Math.min(Math.max(D(wunschDatum) ?? addYears(tRegel, 1), tRegel), maxT); }
  else beginn = D(wunschDatum) ?? tRegel;
  if (art === "datum" && beginn > tRegel) { beginn = tRegel; out.hinweise.push("Wunschtermin liegt nach der Altersgrenze – gerechnet mit der Altersgrenze."); }
  if (art === "datum" && beginn < tAntrag && !e.sb) out.hinweise.push("Vor dem " + (num(w.antragsalter) || 63) + ". Lebensjahr ist ein Ruhestand auf Antrag nur mit Schwerbehinderung möglich, sonst nur bei Dienstunfähigkeit.");
  if (art === "datum" && e.sb && beginn < tSb) out.hinweise.push("Auch mit Schwerbehinderung ist der Antrag erst ab " + out.grenzen.sbTxt + " möglich (§ 52 Abs. 1 BBG).");
  const ende = beginn - DAY; // letzter Diensttag
  out.beginn = iso(beginn); out.letzterTag = iso(ende); out.alter = alterAm(geb, ende);
  out.art = art;
  const unfall = art === "du" && !!e.duDienst, qual = unfall && !!e.duQual;
  out.unfall = unfall ? {qual} : null;

  // Erfahrungsstufe und Amt (§ 5 Abs. 3 BeamtVG)
  const st = stufeAm(num(e.stufe) || 1, D(e.stufeSeit), ende);
  out.stufe = st.stufe;
  let gruppe = e.gruppe, amtszulage = e.amtszulage || "keine";
  const amtSeit = D(e.amtSeit);
  if (amtSeit != null && e.gruppeVorher && addYears(amtSeit, num(w.amtsJahre) || 2) > beginn) {
    out.hinweise.push("Im letzten Amt weniger als " + (num(w.amtsJahre) || 2) + " Jahre: ruhegehaltfähig sind die Bezüge aus " + e.gruppeVorher + " (§ 5 Abs. 3 BeamtVG).");
    gruppe = e.gruppeVorher; amtszulage = e.amtszulageVorher || "keine";
  }
  out.gruppe = gruppe;

  // Besoldungsdynamik bis zum Ruhestand
  const heute = D(e.heute) ?? Date.now();
  const jahreBis = Math.max(0, (beginn - heute) / (365.25 * DAY));
  const dyn = Math.pow(1 + (num(w.dynamik) || 0) / 100, jahreBis);
  out.dynFaktor = dyn;

  // Ruhegehaltfähige Dienstbezüge (§ 5 Abs. 1 BeamtVG)
  const pos = [];
  const gg = grundgehalt(w, gruppe, st.stufe) * dyn;
  pos.push({n: "Grundgehalt " + gruppe + " Stufe " + st.stufe, b: gg});
  if (e.fz1 && !istEntwurf(w)) pos.push({n: "Familienzuschlag Stufe 1", b: num(w.fz1) * dyn});
  if (e.fz1 && istEntwurf(w)) out.hinweise.push("Im Entwurf ist der Familienzuschlag Stufe 1 schon im Grundgehalt enthalten.");
  let az = 0;
  if (amtszulage === "A9") az = num(w.azA9); else if (amtszulage === "A13") az = num(w.azA13); else if (amtszulage === "eigene") az = num(e.amtszulageBetrag);
  if (az > 0) pos.push({n: "Amtszulage (ruhegehaltfähig, § 42 Abs. 2 BBesG)", b: az * dyn});

  // Polizeizulage Vorbem. Nr. 9 + Nr. 3a
  out.pz = null;
  if (e.pz) {
    const pzVon = D(e.pzVon), pzBis = Math.min(D(e.pzBis) ?? ende, ende);
    const jt = pzVon != null && pzBis >= pzVon ? jahreTage(pzVon, pzBis) : {j: 0, t: 0, tage: 0};
    const jahre = (jt.tage) / 365 + (num(e.pzVorher) || 0);
    const grenze = e.duDienst && art === "du" ? num(w.pzJahreDu) : num(w.pzJahre);
    const dienstJahre = jahreTage(eintritt, pzBis).tage / 365;
    const betrag = num(e.pzBetrag) > 0 ? num(e.pzBetrag) : (dienstJahre >= 2 ? num(w.pz2) : num(w.pz1));
    const rgf = jahre >= grenze - 1e-9;
    let rgfAb = null;
    if (pzVon != null) { const rest = Math.max(0, grenze - (num(e.pzVorher) || 0)); rgfAb = iso(addYears(pzVon, Math.floor(rest)) + Math.round((rest % 1) * 365) * DAY); }
    out.pz = {jahre, grenze, rgf, betrag, rgfAb};
    if (rgf) pos.push({n: "Polizeizulage Vorbem. Nr. 9 (" + nf1(jahre) + " J. bezogen)", b: betrag});
    else out.hinweise.push("Polizeizulage: erst " + nf1(jahre) + " von " + grenze + " Jahren – noch nicht ruhegehaltfähig (Vorbem. Nr. 3a BBesO).");
  }
  // Maritime Zulage Nr. 9a (gleiche Regel Nr. 3a)
  if (e.mz && num(e.mzBetrag) > 0) {
    const j = num(e.mzJahre) || 0;
    if (j >= num(w.pzJahre) - 1e-9) pos.push({n: "Zulage maritimer Bereich Nr. 9a (" + nf1(j) + " J.)", b: num(e.mzBetrag)});
    else out.hinweise.push("Maritime Zulage: erst " + nf1(j) + " von " + w.pzJahre + " Jahren – noch nicht ruhegehaltfähig.");
  }
  (e.zulagen || []).forEach(z => { if (num(z.betrag) > 0) pos.push({n: (z.name || "Weitere ruhegehaltfähige Zulage"), b: num(z.betrag)}); });

  const summe = pos.reduce((a, p) => a + p.b, 0);
  const faktor = num(w.faktor) || 1;
  const rgfDb = r2(summe * faktor);
  out.posten = pos.map(p => ({n: p.n, b: r2(p.b)}));
  out.summe = r2(summe); out.faktor = faktor; out.rgfDb = rgfDb;

  // Ruhegehaltfähige Dienstzeit
  const dz = jahreTage(eintritt, ende);
  const tz = teilzeitAbzug(e.teilzeit, eintritt, ende);
  // Zeiten vor dem Beamtenverhältnis beim jetzigen Dienstherrn (§§ 6, 8–10, 12 BeamtVG)
  // Vordienstzeiten werden voll dazugerechnet; Überschneidungen werden nur als Hinweis gemeldet (Thomas' Wunsch, v2.9)
  const vorListe = [], belegt = [[eintritt, ende]];
  let pflichtTage = 0;
  (e.vorZeiten || []).forEach(z => {
    const a = D(z.von), b0 = D(z.bis); if (a == null || b0 == null || b0 < a) return;
    const roh = jahreTage(a, b0).tage;
    const ueb = belegt.reduce((x, [p, q]) => { const s0 = Math.max(p, a), s1 = Math.min(q, b0); return s1 >= s0 ? x + jahreTage(s0, s1).tage : x; }, 0);
    if (ueb > 0.5) out.hinweise.push(z.n.replace(/ \(.*\)| – .*/, "") + ": " + Math.round(ueb) + " Tage überschneiden sich mit der Beamtenzeit oder einer anderen Zeit. Sie werden trotzdem voll gezählt – bitte die Daten prüfen.");
    belegt.push([a, b0]);
    let tage = roh * (z.anteil == null ? 1 : z.anteil);
    if (z.max) tage = Math.min(tage, z.max);
    if (z.zaehlt === false) { vorListe.push({n: z.n, von: z.von, bis: z.bis, tage: 0, roh, nicht: true}); if (z.ausb) pflichtTage += roh; return; }
    vorListe.push({n: z.n, von: z.von, bis: z.bis, tage, ausb: !!z.ausb, ueber: Math.round(ueb)});
  });
  const hs = Math.min(num(e.hochschuleTage) || 0, num(w.hochschuleMax) || 855);
  // Ausbildungszeiten nach § 12 zusammen höchstens 1 095 Tage
  const ausbMax = num(w.ausbildungMax) || 1095;
  const ausb = vorListe.filter(v => v.ausb).reduce((x, v) => x + v.tage, 0);
  if (ausb + hs > ausbMax) { const k = ausbMax - hs; const f = ausb ? Math.max(0, k) / ausb : 0; vorListe.filter(v => v.ausb).forEach(v => { v.tage *= f; }); }
  const vor = (num(e.vorJahre) || 0) * 365 + (num(e.vorTage) || 0) + vorListe.reduce((x, v) => x + v.tage, 0);
  let zur = 0;
  if (art === "du") {
    const bis60 = endOfMonth(vollendet(geb, num(w.zurechnungBis) || 60));
    if (bis60 >= beginn) zur = jahreTage(beginn, bis60).tage * (num(w.zurechnungAnteil) || 0);
    if (unfall) zur *= num(w.unfallZurFaktor); // § 36 Abs. 2: nur die Hälfte der Zurechnungszeit
  }
  const tage = dz.tage - tz.abzug + vor + hs + zur;
  const jahre = r2(tage / 365);
  if (geb != null && tage / 365 > jahreTage(vollendet(geb, 17) + DAY, ende).tage / 365 + 0.01 + zur / 365) out.hinweise.push("Mehr Dienstjahre als Lebensjahre seit dem 17. Geburtstag – bitte Vordienstzeiten und Weitere anerkannte Zeiten prüfen.");
  out.dienst = {kalJ: dz.j, kalT: dz.t, kalTage: dz.tage, tzAbzug: r2(tz.abzug), tzRows: tz.rows, vorTage: vor, vorListe, vorPausch: (num(e.vorJahre) || 0) * 365 + (num(e.vorTage) || 0), hsTage: hs, zurTage: r2(zur), jahre};

  // Ruhegehaltssatz § 14 Abs. 1
  const satzRoh = r2(jahre * num(w.steigerung));
  let satz = Math.min(satzRoh, num(w.hoechstsatz));
  out.satzNormal = satz;
  // Unfallruhegehalt § 36 Abs. 3: +20 Prozentpunkte, mindestens 66,67 %, höchstens 75 %; § 37: 80 % aus der Endstufe der übernächsten Besoldungsgruppe
  let basisDb = rgfDb;
  if (unfall) {
    satz = Math.min(num(w.unfallMax), Math.max(num(w.unfallMin), r2(satz + num(w.unfallPlus))));
    if (qual) {
      const gi = GRUPPEN.indexOf(gruppe);
      let g2 = GRUPPEN[Math.min(GRUPPEN.length - 1, gi + 2)];
      const mg = e.duQualMin; // mD mindestens A 9, gD mindestens A 12 (§ 37 Abs. 1 Satz 2)
      if (mg && GRUPPEN.indexOf(mg) > GRUPPEN.indexOf(g2)) g2 = mg;
      basisDb = r2((grundgehalt(w, g2, 8) + (e.fz1 && !istEntwurf(w) ? num(w.fz1) : 0)) * dyn * faktor);
      satz = num(w.unfallQual);
      out.unfall.gruppe = g2; out.unfall.db = basisDb;
      out.hinweise.push("Erhöhtes Unfallruhegehalt § 37 BeamtVG: " + nf1(satz) + " % aus der Endstufe " + g2 + " (Näherung: Grundgehalt und Familienzuschlag Stufe 1). Voraussetzung: besondere Lebensgefahr oder rechtswidriger Angriff und Minderung der Erwerbsfähigkeit um mindestens 50 %.");
    }
  }
  out.satzRoh = satzRoh; out.satz = satz;
  out.jahreFuerMax = num(w.hoechstsatz) / num(w.steigerung);
  const ruhegehalt = r2(basisDb * satz / 100);
  out.ruhegehalt = ruhegehalt;

  // Versorgungsabschlag § 14 Abs. 3
  let ref = null, max = 0, frei = false, grund = "";
  // Jahre für 45/40-Jahres-Ausnahme: Kalenderzeit Beamtenverhältnis (Teilzeit voll) + Vordienst + Kindererziehung/Pflege
  const z45 = zeiten45(e, w, eintritt, ende);
  out.z45 = z45;
  const anrJahre = z45.jahre;
  out.anrJahre = r2(anrJahre);
  if (beginn < tRegel) {
    if (art === "du") {
      ref = tRef65; max = num(w.abschlagMax); grund = "Dienstunfähigkeit";
      if (e.duDienst) { frei = true; grund += " durch Dienstunfall (kein Abschlag)"; }
      else if (out.alter >= num(w.frei40Alter) && anrJahre >= num(w.frei40Jahre)) { frei = true; grund += " ab " + w.frei40Alter + " mit " + w.frei40Jahre + " Jahren (kein Abschlag)"; }
    } else if (e.sb && beginn >= tSb) {
      ref = Math.min(tRef65, tRegel); max = num(w.abschlagMax); grund = "Schwerbehinderung (§ 52 Abs. 1 BBG)";
    } else {
      ref = tRegel; max = num(w.abschlagMaxAntrag); grund = "Antrag ab " + (num(w.antragsalter) || 63) + " (§ 52 Abs. 3 BBG)";
      if (out.alter >= num(w.frei45Alter) && anrJahre >= num(w.frei45Jahre)) { frei = true; grund += ", ab " + w.frei45Alter + " mit " + w.frei45Jahre + " Jahren (kein Abschlag)"; }
    }
  }
  let monate = 0, abschlag = 0;
  if (ref != null && beginn < ref && !frei) {
    const [y1, m1] = ymd(beginn), [y2, m2] = ymd(ref);
    monate = (y2 - y1) * 12 + (m2 - m1);
    abschlag = Math.min(max, r2(monate * num(w.abschlagJahr) / 12));
  }
  out.abschlag = {proz: abschlag, monate, max, grund, frei, betrag: r2(ruhegehalt * abschlag / 100)};
  const nachAbschlag = r2(ruhegehalt - out.abschlag.betrag);

  // Mindestversorgung § 14 Abs. 4
  const a4 = r2((grundgehalt(w, "A4", 8) + (e.fz1 && !istEntwurf(w) ? num(w.fz1) : 0)) * dyn * faktor);
  const m1 = r2(rgfDb * num(w.mindestProz) / 100);
  const m2 = r2(a4 * num(w.mindestA4Proz) / 100);
  let mindest = r2(Math.max(m1, m2 + num(w.mindestErh))); // Erhöhungsbetrag nur zur amtsunabhängigen Mindestversorgung (§ 14 Abs. 4 Satz 3)
  if (unfall) mindest = Math.max(mindest, r2(a4 * num(w.unfallA4Proz) / 100 + num(w.mindestErh))); // § 36 Abs. 3 Satz 3
  const mindestGilt = jahre >= num(w.mindestJahre) || art === "du" && e.duDienst;
  out.mindest = {amtsabh: m1, amtsunabh: m2, a4, erh: num(w.mindestErh), betrag: mindest, gilt: mindestGilt, greift: false};
  let brutto = nachAbschlag;
  if (mindestGilt && mindest > nachAbschlag) { brutto = mindest; out.mindest.greift = true; }
  if (jahre < num(w.mindestJahre) && art !== "du") out.hinweise.push("Weniger als " + w.mindestJahre + " Jahre Dienstzeit: kein Anspruch auf Ruhegehalt (Wartezeit § 4 BeamtVG), sondern Nachversicherung in der Rentenversicherung.");

  // Familienzuschlag für Kinder wird zusätzlich gezahlt (§ 50 Abs. 1 BeamtVG)
  // Familienzuschlag Kinder: nur Kinder, für die bei Ruhestandsbeginn noch Kindergeld zusteht
  let fzK = 0; out.kinder = [];
  if (Array.isArray(e.kinderListe) && e.kinderListe.length) {
    let rang = 0;
    e.kinderListe.filter(c => D(c.geb) != null).sort((a, b) => D(a.geb) - D(b.geb)).forEach((c, i) => {
      const bis = D(c.bis) ?? endOfMonth(addYears(D(c.geb), 18) - DAY);
      const aktiv = bis >= beginn;
      if (aktiv) { rang++; fzK += rang <= 2 ? num(w.fzKind12) : num(w.fzKind3); }
      // Kindererziehungszuschlag § 50a: 36 Monate (vor 1992: 30) ab Folgemonat der Geburt, soweit im Beamtenverhältnis
      let kez = 0, kezMon = 0;
      if (c.kez) {
        const mon = D(c.geb) > Date.UTC(1991, 11, 31) ? 36 : 30;
        const ab = firstOfNextMonth(D(c.geb)), bStart = D(e.beamtStart) ?? eintritt;
        for (let m = 0; m < mon; m++) { const t = addMonths(ab, m); if (t >= firstOfMonthOf(bStart) && t < beginn) kezMon++; }
        kez = kezMon * num(w.kezEP) * num(w.rentenwert);
      }
      out.kinder.push({nr: i + 1, geb: c.geb, bis: iso(bis), aktiv, kezMon, kez: r2(kez)});
    });
    fzK = r2(fzK * dyn);
  } else {
    const k = Math.max(0, num(e.kinder) || 0);
    fzK = r2((Math.min(k, 2) * num(w.fzKind12) + Math.max(0, k - 2) * num(w.fzKind3)) * dyn);
  }
  out.fzKinder = fzK;
  let kezAuto = r2(out.kinder.reduce((x, c) => x + c.kez, 0));
  // § 50a Abs. 6: Ruhegehalt + Zuschlag höchstens Höchstruhegehalt aus der Endstufe
  if (kezAuto > 0) {
    const cap = r2((rgfDb + (grundgehalt(w, gruppe, 8) - grundgehalt(w, gruppe, st.stufe)) * dyn * faktor) * num(w.hoechstsatz) / 100);
    const frei = Math.max(0, cap - ruhegehalt);
    if (kezAuto > frei) { out.hinweise.push("Kindererziehungszuschlag gekappt: Ruhegehalt und Zuschlag dürfen zusammen höchstens " + fmt(cap) + " € sein (§ 50a Abs. 6 BeamtVG)."); kezAuto = r2(frei); }
  }
  out.kezAuto = kezAuto;
  out.zuschlaege = num(e.kez) > 0 ? r2(num(e.kez)) : kezAuto; // Versorgungsauskunft ersetzt die Schätzung
  // Versorgungsausgleich (§ 57 BeamtVG): Kürzungsbetrag laut Familiengericht/Versorgungsstelle
  out.va = Math.min(brutto, Math.max(0, num(e.vaKuerzung) || 0));
  out.brutto = r2(brutto - out.va + fzK + out.zuschlaege);
  out.bruttoOhneKinder = brutto;
  if (out.va) out.hinweise.push("Versorgungsausgleich: Ruhegehalt um " + fmt(out.va) + " € gekürzt (§ 57 BeamtVG). Der Kürzungsbetrag steigt mit jeder Versorgungsanpassung mit.");
  out.pkv = num(w.pkv) || 0;
  out.st = steuerRechnen(out.brutto, ymd(beginn)[0], e, w);
  out.steuer = out.st.monat;
  out.netto = r2(out.brutto - out.steuer - out.pkv);

  // Gesetzliche Rente und Ruhensregelung § 55 BeamtVG
  out.rente = null;
  if (e.rente && num(e.renteBetrag) > 0) {
    const rente = num(e.renteBetrag), frei = Math.min(rente, Math.max(0, num(e.renteFrei) || 0));
    const rAb = D(e.renteAb) ?? tRegel;
    // Höchstgrenze: Endstufe, Dienstzeit vom vollendeten 17. Lebensjahr bis zum Versorgungsfall (+ Zurechnungszeit), Abschlag sinngemäß
    const ab17 = vollendet(geb, num(w.hgAlter) || 17) + DAY;
    const hgJahre = r2((jahreTage(ab17, ende).tage + zur) / 365);
    const hgSatz = Math.min(num(w.hoechstsatz), r2(hgJahre * num(w.steigerung)));
    const hgDb = r2((rgfDb + (grundgehalt(w, gruppe, 8) - grundgehalt(w, gruppe, st.stufe)) * dyn * faktor));
    const hgRg = r2(hgDb * hgSatz / 100);
    const hg = r2(hgRg * (1 - out.abschlag.proz / 100) + fzK);
    const anr = r2(rente - frei);
    const versorgung = out.brutto;
    let zahlbar = r2(Math.min(versorgung, Math.max(0, hg - anr)));
    // § 14 Abs. 5: Mindestversorgung trifft mit Rente zusammen – über dem erdienten Ruhegehalt ruht bis zum Unterschied
    // erdient/Mindestversorgung (ohne Erhöhungsbetrag); Summe nicht unter Mindestversorgung, mindestens das erdiente Ruhegehalt
    if (out.mindest.greift) {
      const erdient = r2(nachAbschlag - out.va + fzK + out.zuschlaege);
      if (zahlbar > erdient) {
        let z = zahlbar - Math.min(zahlbar - erdient, Math.max(0, out.mindest.betrag - num(w.mindestErh) - nachAbschlag));
        z = Math.max(z, out.mindest.betrag + fzK - anr, erdient);
        if (z < zahlbar - 0.005) { out.hinweise.push("Mindestversorgung und Rente: Die Pension ruht zusätzlich nach § 14 Abs. 5 BeamtVG – zusammen mit der Rente bleibt mindestens die Mindestversorgung."); zahlbar = r2(Math.min(zahlbar, z)); }
      }
    }
    const ruhen = r2(versorgung - zahlbar);
    const rJahr = ymd(rAb)[0];
    const rba = Math.min(100, Math.max(0, num(w.rbaBasis) + (rJahr - num(w.rbaBasisJahr)) * num(w.rbaSchritt)));
    const renteStpfl = Math.max(0, rente * 12 * rba / 100 - num(w.wkRente));
    const e2 = Object.assign({}, e, {sonstEink: (num(e.sonstEink) || 0) + renteStpfl});
    const st2 = steuerRechnen(zahlbar, ymd(beginn)[0], e2, w);
    // Versorgungsfreibetrag bleibt am ungekürzten Versorgungsbezug festgeschrieben – Näherung: vom gezahlten Betrag
    const gesamt = r2(zahlbar + rente);
    out.rente = {betrag: rente, frei, anr, ab: iso(rAb), hgJahre, hgSatz, hgDb, hgRg, hg, versorgung, zahlbar, ruhen, rba, renteStpfl: r2(renteStpfl), st: st2,
      gesamt, steuer: st2.monat, netto: r2(gesamt - st2.monat - out.pkv), abRuhestand: rAb <= beginn};
  }
  out.witwe = r2(brutto * num(w.witwe) / 100);
  // Hinterbliebene: Witwengeld § 20 (55 %), Waisengeld § 24 (12 % / 20 %) vom Ruhegehalt; Familienzuschlag Kinder läuft weiter
  out.hinterbl = {basis: brutto, witwe: out.witwe, halb: r2(brutto * num(w.waiseHalb) / 100), voll: r2(brutto * num(w.waiseVoll) / 100), fzK};
  // Hinzuverdienst § 53 BeamtVG: Höchstgrenzen
  {
    const hgDb = r2((rgfDb + (grundgehalt(w, gruppe, 8) - grundgehalt(w, gruppe, st.stufe)) * dyn * faktor));
    const base = Math.max(hgDb, r2(a4 * num(w.hzvA4Faktor)));
    const nr3 = (art === "du" && !unfall) || (art === "sb" || (art === "datum" && e.sb && beginn >= tSb && beginn < tAntrag));
    const hg1 = r2(base + fzK);
    const hg3 = r2(base * num(w.hoechstsatz) / 100 + fzK + num(w.geringGrenze) * num(w.hzvGeringFaktor));
    out.hzv = {hgDb, base, hg1, hg3, nr3, hg: nr3 && beginn < tRegel ? hg3 : hg1, regel: iso(tRegel), vorRegel: beginn < tRegel};
  }
  if (art === "hinaus") {
    out.hinaus = {monate: (ymd(beginn)[0] - ymd(tRegel)[0]) * 12 + ymd(beginn)[1] - ymd(tRegel)[1], gg: r2(grundgehalt(w, gruppe, st.stufe) * dyn)};
    out.hinaus.zuschlag = r2(out.hinaus.gg * num(w.hinausZuschlag) / 100);
    // § 7a Abs. 1 BBesG: Zuschlag erst ab dem Monat nach Erreichen des Höchstsatzes
    const jMax = num(w.hoechstsatz) / num(w.steigerung), jH = out.dienst.jahre;
    let zAb = null;
    if (jH >= jMax - 1e-9) {
      const h = ende - Math.round((jH - jMax) * 365) * DAY;
      const [hy, hm] = ymd(h), nach = Date.UTC(hy, hm, 1);
      zAb = h < tRegel ? tRegel : nach;
      if (zAb >= beginn) zAb = null;
    }
    out.hinaus.zuschlagAb = zAb != null ? iso(zAb) : "";
    out.hinaus.zuschlagMonate = zAb != null ? (ymd(beginn)[0] - ymd(zAb)[0]) * 12 + ymd(beginn)[1] - ymd(zAb)[1] : 0;
    out.hinaus.letzteBef = iso(addYears(beginn, -(num(w.amtsJahre) || 2)));
  }
  out.ok = true;
  return out;
}
// ---------- Steuern auf das Ruhegehalt (Einkommensteuer, Soli, Kirchensteuer)
function tarif(x, w) {
  x = Math.floor(Math.max(0, x)); let t;
  if (x <= w.gfb) t = 0;
  else if (x <= w.z2) { const y = (x - w.gfb) / 10000; t = (w.a2 * y + w.b2) * y; }
  else if (x <= w.z3) { const z = (x - w.z2) / 10000; t = (w.a3 * z + w.b3) * z + w.c3; }
  else if (x <= w.z4) t = w.s4 * x - w.d4;
  else t = w.s5 * x - w.d5;
  return Math.floor(t);
}
function versorgungsfreibetrag(jahr, w) {
  const n = Math.max(0, jahr - num(w.vfbBasisJahr));
  return {proz: Math.max(0, r2(num(w.vfbProz) - n * num(w.vfbSchrittProz))), max: Math.max(0, num(w.vfbMax) - n * num(w.vfbSchrittMax)), zus: Math.max(0, num(w.vfbZus) - n * num(w.vfbSchrittZus))};
}
const KIST8 = ["Baden-Württemberg", "Bayern"];
function steuerRechnen(bruttoMonat, jahr, e, wIn) {
  const w = {}; Object.keys(wIn).forEach(k => w[k] = typeof WERTE[k] === "number" ? num(wIn[k]) : wIn[k]);
  const o = {modus: e.stModus || "Genau", jahr};
  if (o.modus === "Pauschal") { o.monat = r2(bruttoMonat * (w.steuer || 0) / 100); o.est = o.monat; o.soli = 0; o.kist = 0; return o; }
  const jahrB = bruttoMonat * 12;
  const v = versorgungsfreibetrag(jahr, w);
  const vfb = e.aktiv ? 0 : Math.min(v.max, Math.ceil(jahrB * v.proz / 100)), zus = e.aktiv ? 0 : Math.min(v.zus, Math.max(0, jahrB - vfb));
  const wk = e.aktiv ? w.wkAN : w.wkVers;
  const kv = (num(e.pkv) || 0) * 12 * (isNaN(num(e.pkvAbz)) ? 0.8 : num(e.pkvAbz) / 100);
  const zve = Math.max(0, jahrB - vfb - zus - wk - w.saPausch - kv + (num(e.sonstEink) || 0));
  const zus2 = e.splitting ? Math.max(0, num(e.partnerZve) || 0) : 0;
  let est;
  if (e.splitting) { const ges = 2 * tarif((zve + zus2) / 2, w); est = zve + zus2 > 0 ? ges * zve / (zve + zus2) : 0; o.estGesamt = ges; }
  else est = tarif(zve, w);
  const frei = w.soliFrei * (e.splitting ? 2 : 1), estF = e.splitting ? o.estGesamt : est;
  let soli = 0; if (estF > frei) soli = Math.min(estF * w.soliSatz / 100, (estF - frei) * w.soliMild / 100);
  if (e.splitting && estF > 0) soli = soli * est / estF;
  const satz = KIST8.includes(e.land) ? w.kistSatz8 : w.kistSatz9;
  const kist = e.kirche ? est * satz / 100 : 0;
  Object.assign(o, {jahrB: r2(jahrB), vfbProz: e.aktiv ? 0 : v.proz, vfb, zus, wk, sa: w.saPausch, kv: r2(kv), zve: Math.floor(zve), est: r2(est / 12), soli: r2(soli / 12), kist: r2(kist / 12), kistSatz: e.kirche ? satz : 0,
    estJahr: r2(est), monat: r2((est + soli + kist) / 12), quote: jahrB ? (est + soli + kist) / jahrB * 100 : 0});
  return o;
}
const nf1 = x => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",");

// ---------- Zeitstrahl: Jubiläen, Stufen, Polizeizulage, Altersgrenzen
// § 14 Abs. 3 Satz 5/6 BeamtVG: berücksichtigungsfähige Zeiten für 45/40 Jahre, tagesgenau, Überschneidungen nur einmal
// zählen: ruhegehaltfähige Dienstzeit §§ 6, 8–10 (Teilzeit anteilig), § 6a, Pflichtbeitragszeiten § 14a Abs. 2 (nicht Arbeitslosigkeit),
// Pflege § 50d, Kindererziehung bis zum 10. Lebensjahr (dem Beamten zugeordnet)
function zeiten45(e, wIn, eintritt, ende) {
  const w = Object.assign({}, WERTE, wIn || {}), L = [];
  if (eintritt != null && ende != null && ende >= eintritt) L.push({n: "Beamtenzeit beim Bund", a: eintritt, b: ende, g: 1, k: "dienst", tz: true});
  (e.vorZeiten || []).forEach(z => { const a = D(z.von), b = D(z.bis); if (a == null || b == null || b < a) return;
    L.push({n: z.ausb ? "Berufsausbildung (Pflichtbeiträge Rente)" : z.n, a, b: Math.min(b, ende), g: z.ausb ? 1 : (z.anteil == null ? 1 : z.anteil), k: z.ausb ? "rv" : "dienst"}); });
  (e.z45 || []).forEach(z => { const a = D(z.von), b = D(z.bis); if (a == null || b == null || b < a || z.art === "alo") return;
    L.push({n: Z45ART[z.art] || "Weitere Zeit", a, b: Math.min(b, ende), g: 1, k: z.art || "rv"}); });
  if (e.kez45 !== false) (e.kinderListe || []).filter(c => c.kez && D(c.geb) != null).forEach((c, i) => { const g = D(c.geb);
    L.push({n: "Kindererziehung Kind " + (i + 1) + " bis zum 10. Lebensjahr", a: g, b: Math.min(vollendet(g, 10), ende), g: 1, k: "kind"}); });
  const tzP = (e.teilzeit || []).map(p => ({a: D(p.von), b: D(p.bis), f: Math.max(0, Math.min(100, num(p.proz))) / 100})).filter(p => p.a != null && p.b != null && !isNaN(p.f));
  const gueltig = L.filter(x => x.b >= x.a);
  let tage = 0; const luecken = [];
  if (gueltig.length) {
    // Abschnitte zwischen allen Grenzen: innerhalb eines Abschnitts ist das Gewicht konstant
    const pts = new Set();
    gueltig.forEach(x => { pts.add(x.a); pts.add(x.b + DAY); });
    tzP.forEach(p => { pts.add(p.a); pts.add(p.b + DAY); });
    const P2 = [...pts].sort((x, y) => x - y), endEx = ende + DAY;
    for (let i = 0; i < P2.length - 1; i++) {
      const p0 = P2[i], p1 = Math.min(P2[i + 1], endEx); if (p0 >= endEx) break; if (p1 <= p0) continue;
      let g = 0;
      for (const x of gueltig) if (p0 >= x.a && p0 <= x.b) { let gx = x.g; if (x.tz) for (const p of tzP) if (p0 >= p.a && p0 <= p.b) gx = Math.min(gx, p.f); if (gx > g) g = gx; }
      const len = Math.round((p1 - p0) / DAY);
      tage += g * len;
      if (g === 0 && len >= 31) luecken.push({von: iso(p0), bis: iso(p1 - DAY), tage: len});
    }
  }
  const pausch = (num(e.kindJahre) || 0) + (num(e.rvJahre) || 0);
  const jahre = r2(tage / 365.25 + pausch);
  return {jahre, tage: Math.round(tage), pausch, liste: gueltig.map(x => ({n: x.n, von: iso(x.a), bis: iso(x.b), k: x.k, anteil: x.g})), luecken};
}
const Z45ART = {rv: "Pflichtbeiträge Rentenversicherung (Arbeit, Ausbildung)", kind: "Kindererziehung bis zum 10. Lebensjahr", pflege: "Pflege eines Angehörigen (§ 50d)", wehr: "Wehr- oder Zivildienst", dienst: "Weitere ruhegehaltfähige Dienstzeit", alo: "Arbeitslosigkeit (zählt nicht)"};
// Hinterbliebene §§ 17–25, 61 BeamtVG: Beträge und Dauer, Todesfall am Tag tod (ISO)
function hinterbliebene(r, e, wIn, tod, kids) {
  const w = Object.assign({}, WERTE, wIn || {});
  const T = D(tod) ?? D(r.beginn), geb = D(e.geburt), pg = D(e.partnerGeb), ehe = D(e.eheSeit);
  const rg = r.bruttoOhneKinder, o = {tod: iso(T), hinweise: []};
  o.sterbemonatEnde = iso(endOfMonth(T));
  o.sterbegeld = r2((r.brutto) * num(w.sterbegeld));
  o.ab = iso(firstOfNextMonth(T));
  const minW = r2((r.mindest.amtsunabh + num(w.mindestErh)) * num(w.witweMinProz) / 100);
  let witwe = r2(rg * num(w.witwe) / 100), kuerz = 0;
  if (pg != null && geb != null) {
    const diff = (pg - geb) / (365.25 * DAY);
    if (diff > num(w.witweDiff) && !e.kindAusEhe) {
      kuerz = Math.min(num(w.witweKuerzungMax), Math.ceil(diff - num(w.witweDiff) - 1e-9) * num(w.witweKuerzung));
      if (ehe != null) { const ej = (T - ehe) / (365.25 * DAY); if (ej > num(w.witweEheJahre)) kuerz = Math.max(0, kuerz - Math.ceil(ej - num(w.witweEheJahre) - 1e-9) * num(w.witweKuerzung)); }
      if (kuerz) o.hinweise.push("Partner mehr als " + w.witweDiff + " Jahre jünger und kein gemeinsames Kind: Witwengeld um " + kuerz + " % gekürzt (§ 20 Abs. 2).");
    }
  }
  witwe = r2(witwe * (1 - kuerz / 100));
  o.mindest = witwe < minW; witwe = Math.max(witwe, minW);
  o.witwe = witwe; o.kuerz = kuerz; o.minW = minW;
  o.abfindung = r2(witwe * num(w.abfindung));
  o.anspruch = true;
  if (ehe != null && (T - ehe) < num(w.witweMindestEhe) * 365.25 * DAY) o.hinweise.push("Ehe kürzer als " + w.witweMindestEhe + " Jahr: kein Witwengeld, außer es war keine Versorgungsehe (z. B. plötzlicher Tod, Unfall) – § 19 Abs. 1 Nr. 1.");
  if (ehe != null && ehe >= D(r.beginn) && geb != null && ehe >= ruhestandNach(geb, regelGrenze(geb, w).jahre, regelGrenze(geb, w).monate)) { o.anspruch = false; o.hinweise.push("Ehe erst nach Ruhestand und Altersgrenze geschlossen: kein Witwengeld, nur ein Unterhaltsbeitrag ist möglich (§§ 19 Abs. 1 Nr. 2, 22)."); }
  o.halb = r2(rg * num(w.waiseHalb) / 100); o.voll = r2(rg * num(w.waiseVoll) / 100);
  o.kinder = (kids || []).filter(k => D(k.geb) != null).sort((a, b) => D(a.geb) - D(b.geb)).map((k, i) => {
    const g = D(k.geb), bis18 = endOfMonth(vollendet(g, num(w.waiseAlter))), bis27 = endOfMonth(vollendet(g, num(w.waiseAusbAlter)) - DAY);
    return {nr: i + 1, geb: k.geb, bis18: iso(bis18), bis27: iso(bis27), aktiv: bis27 >= T, jetzt18: bis18 >= T};
  });
  return o;
}
// § 53 BeamtVG: Ruhensbetrag bei Erwerbseinkommen (Monat)
function hinzuverdienst(r, eink, hg, w) {
  const mind = w && !isNaN(num(w.hzvMindest)) ? num(w.hzvMindest) : 20;
  const v = r.brutto, grenze = hg != null ? hg : r.hzv.hg;
  const ueber = Math.max(0, v + eink - grenze);
  const ruhen = r2(Math.min(ueber, v * (1 - mind / 100)));
  return {grenze, ruhen, zahlbar: r2(v - ruhen), frei: r2(Math.max(0, grenze - v))};
}
function zeitstrahl(e, wIn) {
  const w = Object.assign({}, WERTE, wIn || {});
  const geb = D(e.geburt), ein = D(e.eintritt), list = [];
  if (ein != null) {
    list.push({t: ein, n: "Beginn Beamtenverhältnis", k: "start"});
    const jubStart = D(e.jubStart) ?? ein;
    [[25, w.jub25], [40, w.jub40], [50, w.jub50]].forEach(([j, b]) => list.push({t: addYears(jubStart, j), n: j + "-jähriges Dienstjubiläum", z: "Jubiläumszuwendung " + fmt(num(b)) + " € (§ 2 DJubV) und " + (num(w.jubUrlaub) === 1 ? "1 Tag" : fmt(num(w.jubUrlaub)) + " Tage") + " Sonderurlaub (§ 19 SUrlV)", k: "jub"}));
    const satzMax = num(w.hoechstsatz) / num(w.steigerung);
    if (e.hoechstAb !== undefined) { if (e.hoechstAb) list.push({t: D(e.hoechstAb), n: "Höchstsatz " + String(w.hoechstsatz).replace(".", ",") + " % erreicht", z: nf1(satzMax) + " ruhegehaltfähige Jahre inkl. Vordienstzeiten, Teilzeit anteilig", k: "satz"}); }
    else list.push({t: ein + Math.round(satzMax * 365) * DAY, n: "Höchstsatz " + String(w.hoechstsatz).replace(".", ",") + " % erreicht", z: "bei Vollzeit ohne Lücken, ohne Vordienstzeiten (" + nf1(satzMax) + " Jahre)", k: "satz"});
  }
  stufenPlan(num(e.stufe) || 1, D(e.stufeSeit)).forEach(s => list.push({t: s.ab, n: "Erfahrungsstufe " + s.stufe, z: e.gruppe ? e.gruppe + ": " + fmt(grundgehalt(w, e.gruppe, s.stufe)) + " €" : "", k: "stufe"}));
  (e.kinderListe || []).filter(c => D(c.geb) != null).forEach((c, i) => {
    const bis = D(c.bis) ?? endOfMonth(addYears(D(c.geb), 18) - DAY);
    list.push({t: bis + DAY, n: "Familienzuschlag für Kind " + (i + 1) + " endet", z: "Kindergeld bis " + iso(bis).split("-").reverse().join("."), k: "kind"});
  });
  if (e.pz && D(e.pzVon) != null) {
    const rest = Math.max(0, num(w.pzJahre) - (num(e.pzVorher) || 0));
    list.push({t: addYears(D(e.pzVon), Math.floor(rest)) + Math.round((rest % 1) * 365) * DAY, n: "Polizeizulage wird ruhegehaltfähig", z: w.pzJahre + " Jahre zulageberechtigende Verwendung (Vorbem. Nr. 3a)", k: "pz"});
  }
  if (geb != null) {
    const rg = regelGrenze(geb, w), sg = sbGrenze(geb, w);
    list.push({t: ruhestandNach(geb, num(w.antragsalter) || 63, 0), n: "Ruhestand auf Antrag möglich", z: "ab " + w.antragsalter + ", mit Abschlag (§ 52 Abs. 3 BBG)", k: "alter"});
    if (e.sb) list.push({t: ruhestandNach(geb, sg.jahre, sg.monate), n: "Antrag mit Schwerbehinderung möglich", z: "§ 52 Abs. 1 BBG", k: "alter"});
    list.push({t: ruhestandNach(geb, rg.jahre, rg.monate), n: "Altersgrenze: Ruhestand", z: rg.jahre + (rg.monate ? " J. " + rg.monate + " Mon." : " Jahre") + " (§ 51 BBG)", k: "ende"});
  }
  return list.sort((a, b) => a.t - b.t).map(x => Object.assign(x, {d: iso(x.t)}));
}
const fmt = x => (Math.round(x * 100) / 100).toLocaleString("de-DE", {minimumFractionDigits: 2, maximumFractionDigits: 2});

const API = {grundgehalt, zeiten45, Z45ART, hinterbliebene, hinzuverdienst, addYears, addMonths, tarif, versorgungsfreibetrag, steuerRechnen, TAB_GELTEND, TAB_ENTWURF, GRUPPEN, WERTE, rechnePension, zeitstrahl, regelGrenze, sbGrenze, stufeAm, jahreTage, ruhestandNach, num, D, iso};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.Pension = API;
})(this);
