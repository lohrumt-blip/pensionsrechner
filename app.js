// Pensionsrechner – Bedienung, Speicherung, Aktualisierung der Werte, PDF. Die Rechenregeln stehen in calc.js.
{
const P = window.Pension;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad2 = n => (n < 10 ? "0" : "") + n;
const LS = "pension.app.v1";
const APP_VERSION = "Version 2.46";
const WERTE_STAND = "2026-12-18"; // Stand der eingebauten Werte
const UPDATE_URL = "https://raw.githubusercontent.com/lohrumt-blip/pensionsrechner/main/werte.json";
const TABN = {geltend: "Geltend (Abschlag ab 05/2026)", entwurf: "Entwurf BAlimG (nur Vergleich)"};
const num = P.num;
const de = (x, d = 2) => (isNaN(x) || x == null) ? "–" : (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString("de-DE", {minimumFractionDigits: d, maximumFractionDigits: d});
const eur = x => de(x) + " €";
const dat = s => { if (!s) return ""; const [y, m, d] = String(s).split("-"); return d + "." + m + "." + y; };
const todayIso = () => { const n = new Date(); return n.getFullYear() + "-" + pad2(n.getMonth() + 1) + "-" + pad2(n.getDate()); };

// ---------- Zustand
let state = {daten: {teilzeit: []}, werte: {}, tab: {geltend: {}, entwurf: {}}, basis: null, auswahl: {art: "regel", wunsch: "", duDienst: "Nein", duQual: "Nein"}, szen: [], offen: {}, update: {auto: "Ja", url: "", last: 0}, t: 0};
try { const raw = localStorage.getItem(LS); if (raw) state = Object.assign(state, JSON.parse(raw)); } catch (e) {}
// Eine früher geholte Werte-Datei, die älter ist als die eingebauten Werte, darf neuere Werte nicht überdecken
if (state.basis && !(state.basis.stand >= WERTE_STAND)) state.basis = null;
// Alte Anschrift (ein Feld) in die neuen Felder Straße/PLZ/Ort übernehmen
if (state.daten && state.daten.anschrift && !state.daten.strasse) { const m = String(state.daten.anschrift).match(/^(.*?),?\s*(\d{5})\s+(.+)$/); if (m) { state.daten.strasse = m[1].trim(); state.daten.plz = m[2]; if (!state.daten.ort) state.daten.ort = m[3].trim(); } else state.daten.strasse = state.daten.anschrift; delete state.daten.anschrift; }
["daten", "werte", "tab", "auswahl", "update"].forEach(k => { if (!state[k]) state[k] = {}; });
if (!state.tab.geltend) state.tab.geltend = {}; if (!state.tab.entwurf) state.tab.entwurf = {};
if (!Array.isArray(state.daten.teilzeit)) state.daten.teilzeit = [];

// Wirksame Werte: eingebaut ← aktualisierte Datei ← eigene Änderungen
function baseWerte() { return Object.assign({}, P.WERTE, state.basis && state.basis.werte || {}); }
function baseTab(k) {
  const src = k === "geltend" ? P.TAB_GELTEND : P.TAB_ENTWURF, up = state.basis && state.basis.tabellen && state.basis.tabellen[k] || {};
  const o = {}; P.GRUPPEN.forEach(g => o[g] = (up[g] || src[g]).slice()); return o;
}
function tab(k) {
  const o = baseTab(k), own = state.tab[k] || {};
  Object.keys(own).forEach(key => { const [g, i] = key.split("|"); if (o[g] && own[key] !== "" && !isNaN(num(own[key]))) o[g][+i] = num(own[key]); });
  return o;
}
function W() {
  const w = baseWerte();
  Object.keys(state.werte).forEach(k => { const v = state.werte[k]; if (v !== "" && v != null) w[k] = typeof P.WERTE[k] === "number" ? num(v) : v; });
  w.tabellen = {[TABN.geltend]: tab("geltend"), [TABN.entwurf]: tab("entwurf")};
  if (!w.tabellen[w.tabelle]) w.tabelle = TABN.geltend;
  const d = state.daten;
  if (d.steuer !== undefined && d.steuer !== "") w.steuer = num(d.steuer);
  if (d.pkv !== undefined && d.pkv !== "") w.pkv = num(d.pkv);
  else { const p = pkvSchaetzung(w); if (p) w.pkv = p.ruhe; }
  return w;
}
// PKV im Ruhestand aus dem heutigen Beitrag: Restkosten-Anteil (100 − Beihilfe) heute → im Ruhestand, gesetzlicher Zuschlag entfällt ab 60
function pkvSchaetzung(w) {
  const d = state.daten, heute = num(d.pkvHeute); if (!(heute > 0)) return null;
  const nK = kinderHeute(), bhA = nK >= 2 ? num(w.bhAktivKinder) : num(w.bhAktiv), bhR = num(w.bhRuhe);
  const alt = d.geburt ? (P.D(todayIso()) - P.D(d.geburt)) / (365.25 * 86400000) : 40;
  const ohneZ = alt < 60 && d.pkvZ !== "Nein" ? 1 / (1 + num(w.pkvZuschlag) / 100) : 1;
  const faktor = (100 - bhR) / Math.max(1, 100 - bhA) * ohneZ;
  return {heute, bhA, bhR, nK, ohneZ, faktor, ruhe: Math.round(heute * faktor * 100) / 100};
}
function daten() {
  const d = state.daten, yes = v => v === "Ja";
  const zul = [1, 2].map(i => ({on: d["z" + i + "on"] ? yes(d["z" + i + "on"]) : num(d["z" + i + "b"]) > 0, name: d["z" + i + "n"], betrag: d["z" + i + "b"]})).filter(z => z.on && num(z.betrag) > 0);
  const azOn = d.azOn ? yes(d.azOn) : (d.amtszulage && d.amtszulage !== "keine");
  return {geburt: d.geburt, eintritt: d.eintritt, jubStart: d.jubStart || jubBeginn(d), gruppe: d.gruppe, stufe: num(d.stufe) || 1, stufeSeit: d.stufeSeit,
    amtszulage: azOn ? "eigene" : "keine", amtszulageBetrag: zulBetrag("az"), amtSeit: d.amtSeit, gruppeVorher: d.gruppeVorher, amtszulageVorher: d.amtszulageVorher || "keine",
    fz1: yes(d.fz1), kinder: 0, kinderListe: d.kidsOn === "Nein" ? [] : (d.kids || []).filter(c => c.on !== "Nein").map(c => ({geb: c.geb, bis: c.bis, kez: c.kez === "Ja"})), beamtStart: [d.eintritt, d.landVon].filter(Boolean).sort()[0], sb: yes(d.sb), pz: yes(d.pz), pzVon: d.pzVon, pzBis: d.pzBis, pzVorher: num(d.pzVorher) || 0, pzBetrag: d.pzBetrag,
    mz: yes(d.mz), mzBetrag: zulBetrag("mz"), mzJahre: d.mzJahre, zulagen: zul, vorJahre: d.vorJahre, vorTage: d.vorTage, hochschuleTage: d.hochschuleTage, kindJahre: d.kindJahre, rvJahre: d.rvJahre, z45: d.z45 || [], kez45: d.kez45 !== "Nein",
    vorZeiten: [
      {n: "Berufsausbildung" + (yes(d.lehreVorg) ? " (für die Laufbahn vorgeschrieben, § 12)" : " – zählt nicht"), von: d.lehreVon, bis: d.lehreBis, zaehlt: yes(d.lehreVorg), ausb: true},
      {n: d.bwArt === "Soldat auf Zeit / Berufssoldat" ? "Bundeswehr, Soldat auf Zeit/Berufssoldat (§ 8)" : "Bundeswehr, Wehr-/Zivildienst (§ 9)", von: d.bwVon, bis: d.bwBis},
      {n: "Beamter bei anderem Dienstherrn (§ 6)", von: d.landVon, bis: d.landBis, anteil: num(d.landProz) > 0 ? Math.min(100, num(d.landProz)) / 100 : 1},
      {n: "Arbeitnehmer im öffentlichen Dienst (§ 10)", von: d.adVon, bis: d.adBis, anteil: num(d.adProz) > 0 ? Math.min(100, num(d.adProz)) / 100 : 1}],
    rente: yes(d.renteOn), renteBetrag: d.renteBetrag, renteFrei: d.renteFrei, renteAb: d.renteAb,
    kez: d.kez, teilzeit: d.teilzeit, stModus: d.stModus || "Genau", land: d.land || "Nordrhein-Westfalen", kirche: yes(d.kirche), splitting: d.splitting === "Zusammen (Splitting)",
    partnerZve: d.partnerZve, sonstEink: d.sonstEink, pkv: d.pkv !== undefined && d.pkv !== "" ? d.pkv : ((pkvSchaetzung(W()) || {}).ruhe || ""), pkvAbz: d.pkvAbz, duDienst: state.auswahl.duDienst === "Ja", duQual: state.auswahl.duQual === "Ja", duQualMin: laufbahn() === "gehobener Dienst" ? "A12" : "A9", vaKuerzung: d.vaKuerzung, heute: todayIso()};
}
// Hinterlegter Betrag einer Zulage (aus den Werten) und wirksamer Betrag (eigener Wert, sonst hinterlegt)
const AZTYP = [["A9", "A 9 + Amtszulage (mittlerer Dienst)"], ["A13", "A 13 + Amtszulage (gehobener Dienst)"], ["eigene", "andere Amtszulage"]];
const MZART = [["1", "Abs. 1 Nr. 1"], ["2", "Abs. 1 Nr. 2"], ["3", "Abs. 1 Nr. 3"], ["4", "Abs. 3 Nr. 1"], ["5", "Abs. 3 Nr. 2 und 3"]];
function zulDefault(k) {
  const w = W(), d = state.daten;
  if (k === "pz") return num(w.pz2);
  if (k === "az") { const t = d.amtszulage && d.amtszulage !== "keine" ? d.amtszulage : LB[laufbahn()].az; return t === "A9" ? num(w.azA9) : t === "A13" ? num(w.azA13) : NaN; }
  if (k === "mz") return num(w["mz" + (d.mzArt || "3")]);
  return NaN;
}
const ZKEY = {pz: "pzBetrag", az: "amtszulageBetrag", mz: "mzBetrag"};
function zulBetrag(k) { const v = num(state.daten[ZKEY[k]]); return !isNaN(v) && v > 0 ? v : zulDefault(k); }
const LB = {"mittlerer Dienst": {gr: ["A6", "A7", "A8", "A9"], end: "A9", az: "A9"}, "gehobener Dienst": {gr: ["A9", "A10", "A11", "A12", "A13"], end: "A13", az: "A13"}};
const laufbahn = () => LB[state.daten.laufbahn] ? state.daten.laufbahn : "mittlerer Dienst";
function datenEff() {
  const e = daten();
  if (state.auswahl.max) {
    const lb = LB[laufbahn()], w = W();
    Object.assign(e, {gruppe: lb.end, stufe: 8, stufeSeit: "", amtszulage: "eigene", amtszulageBetrag: lb.az === "A9" ? num(w.azA9) : num(w.azA13), amtSeit: "", gruppeVorher: ""});
    if (!e.pz) Object.assign(e, {pz: true, pzVon: "", pzVorher: num(w.pzJahre), pzBetrag: ""});
  }
  return e;
}
function rechne(art, wunsch) { return P.rechnePension(datenEff(), W(), art, wunsch); }
function aktuell() { const a = state.auswahl; return rechne(a.art || "regel", a.wunsch); }

// ---------- Speichern (Gerät + Claude-Konto, falls vorhanden)
let db = null, uid = null, syncNote = "Gespeichert auf diesem Gerät.";
let timer = null;
function persist() {
  state.t = Date.now();
  try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
  if (db && uid) { clearTimeout(timer); timer = setTimeout(push, 900); }
}
async function push() {
  try { await db.collection("data/users/" + uid).doc("pension").set({v: JSON.stringify(state), t: state.t}); setSync("Gespeichert in deinem Claude-Konto und auf diesem Gerät."); }
  catch (e) { setSync("Nur auf diesem Gerät gespeichert (Konto gerade nicht erreichbar)."); }
}
function setSync(t) { syncNote = t; const s = $("syncSet"); if (s) s.textContent = t; }
async function connectDb() {
  if (!window.claude || !window.claude.use) return;
  try {
    const user = await window.claude.use("user"); uid = user ? await user.id() : null;
    db = uid ? await window.claude.use("db") : null; if (!db) return;
    const snap = await db.collection("data/users/" + uid).get();
    const hit = (snap.docs || []).find(x => x.id === "pension"), b = hit ? hit.data() : null;
    if (b && b.v && (b.t || 0) > (state.t || 0)) { state = Object.assign(state, JSON.parse(b.v)); try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {} render(); }
    else if (state.t) push();
    setSync("Gespeichert in deinem Claude-Konto und auf diesem Gerät.");
  } catch (e) { db = null; }
}

// ---------- Hauptansicht
const ARTEN = [["regel", "Altersgrenze", "ohne Abschlag"], ["antrag", "Antrag ab 63", "mit Abschlag"], ["sb", "Schwer­behindert", "ab 62"], ["datum", "Wunsch­termin", "Datum wählen"], ["du", "Dienst­unfähig", "auch Dienstunfall"], ["hinaus", "Länger arbeiten", "bis 3 Jahre"]];
function arbeitstage(vonIso, bisIso) {
  const a = P.D(vonIso), b = P.D(bisIso); if (a == null || b == null || b < a) return 0;
  const hol = new Set();
  for (let y = new Date(a).getUTCFullYear(); y <= new Date(b).getUTCFullYear(); y++) {
    const f = y % 19, g = Math.floor(y / 100), h = (g - Math.floor(g / 4) - Math.floor((8 * g + 13) / 25) + 19 * f + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - f) / 11)), j = (y + Math.floor(y / 4) + i + 2 - g + Math.floor(g / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44), d = l + 28 - 31 * Math.floor(m / 4);
    const ost = Date.UTC(y, m - 1, d), DY = 86400000;
    [Date.UTC(y, 0, 1), ost - 2 * DY, ost + DY, Date.UTC(y, 4, 1), ost + 39 * DY, ost + 50 * DY, Date.UTC(y, 9, 3), Date.UTC(y, 11, 25), Date.UTC(y, 11, 26)].forEach(t => hol.add(t));
  }
  let n = 0;
  for (let t = a; t <= b; t += 86400000) { const wd = new Date(t).getUTCDay(); if (wd !== 0 && wd !== 6 && !hol.has(t)) n++; }
  return n;
}
function diffJMT(aIso, bIso) {
  const a = P.D(aIso), b = P.D(bIso); if (b < a) return {j: 0, m: 0, t: 0};
  const A = new Date(a), B = new Date(b);
  let j = B.getUTCFullYear() - A.getUTCFullYear(), m = B.getUTCMonth() - A.getUTCMonth(), t = B.getUTCDate() - A.getUTCDate();
  if (t < 0) { m--; t += new Date(Date.UTC(B.getUTCFullYear(), B.getUTCMonth(), 0)).getUTCDate(); }
  if (m < 0) { j--; m += 12; }
  return {j, m, t};
}
// Datum, ab dem 71,75 % erreicht sind (inkl. Vordienstzeiten, Teilzeit anteilig, ohne Zurechnungszeit); "" = nicht erreicht
function hoechstAb(r) {
  const w = W(), jMax = num(w.hoechstsatz) / num(w.steigerung), j = r.dienst.jahre - (r.dienst.zurTage || 0) / 365;
  if (j < jMax - 1e-9) return "";
  return P.iso(P.D(r.letzterTag) - Math.round((j - jMax) * 365) * 86400000);
}
// Kurze Erklärungen zu Kennzahlen und Meilensteinen
function kText(k) {
  const w = W(), H = de(w.hoechstsatz), S = String(w.steigerung).replace(".", ","), jM = de(num(w.hoechstsatz) / num(w.steigerung), 0);
  return ({
    satz: "Ruhegehaltssatz: Diesen Prozentsatz deiner ruhegehaltfähigen Bezüge bekommst du als Pension – " + S + " % je Dienstjahr, höchstens " + H + " %.",
    jahre: "Ruhegehaltfähige Dienstjahre bis zum Ruhestand: Beamtenzeit plus Vordienstzeiten wie Bundeswehr. Ab " + jM + " Jahren ist der Höchstsatz erreicht, mehr Jahre erhöhen die Pension nicht.",
    abs: "Versorgungsabschlag: " + de(num(w.abschlagJahr) / 12, 1) + " % je Monat, den du vor der Altersgrenze gehst (höchstens " + de(w.abschlagMaxAntrag, 1) + " %). Er gilt lebenslang. 0 % = keine Kürzung.",
    heute: num(w.dynamik) ? "Kaufkraft: So viel ist deine Pension wert, gemessen an heutigen Preisen – gerechnet mit " + de(isNaN(num(state.daten.infl)) ? num(w.inflation) : num(state.daten.infl), 1) + " % Inflation pro Jahr. Ändern kannst du das im Bereich „Kaufkraft“." : "Die App rechnet mit den heutigen Besoldungstabellen. Der Betrag entspricht deshalb der Kaufkraft von heute – wenn Besoldung und Pension bis dahin so steigen wie die Preise. Steigen sie langsamer, ist die Pension weniger wert: Im Bereich „Kaufkraft“ kannst du das durchspielen.",
    hoechst: "Ab diesem Datum hast du " + jM + " ruhegehaltfähige Jahre und damit die maximalen " + H + " %. Länger arbeiten erhöht die Pension danach nicht mehr. Die 40 Jahre bestimmen also die Höhe – nicht verwechseln mit den 45 Jahren, die über den Zeitpunkt entscheiden.",
    z45m: "Die 45 Jahre bestimmen den Zeitpunkt: Hast du mit " + w.frei45Alter + " mindestens " + w.frei45Jahre + " Jahre (Dienstzeit, Bundeswehr, Rentenpflichtbeiträge, Kindererziehung bis 10), darfst du ohne Abschlag gehen statt erst an der Altersgrenze. Die 40 Jahre beim Höchstsatz bestimmen dagegen die Höhe.",
    pz: "Die Polizeizulage zählt für die Pension erst, wenn du sie mindestens 10 Jahre bekommen hast. Ab diesem Datum erhöht sie dein Ruhegehalt.",
    stufe: "Erfahrungsstufe 8 ist die Endstufe deiner Besoldungsgruppe. Die Pension richtet sich nach der Stufe, die du am Ende hast.",
    warte: "Einen Anspruch auf Pension gibt es erst nach " + (w.mindestJahre || 5) + " Jahren Dienstzeit (Wartezeit, § 4 BeamtVG).",
    ohneAbs: "Zu diesem Termin gehst du ohne Versorgungsabschlag – die Pension wird nicht gekürzt.",
    jub: "Dienstjubiläum: " + de(w.jub25, 0) + " € nach 25, " + de(w.jub40, 0) + " € nach 40, " + de(w.jub50, 0) + " € nach 50 Jahren und je 1 Tag Sonderurlaub. Bundeswehr und frühere Zeiten im öffentlichen Dienst zählen mit."
  })[k] || "";
}
document.querySelector("main.wrap").addEventListener("click", e => {
  const b = e.target.closest("[data-ki]"); if (!b) return; e.preventDefault(); e.stopPropagation();
  const box = b.closest("section,details").querySelector(".kinfo"); if (!box) return;
  if (!box.hidden && box.dataset.k === b.dataset.ki) { box.hidden = true; return; }
  box.dataset.k = b.dataset.ki; box.textContent = kText(b.dataset.ki); box.hidden = false;
});
// Dienstzeit einzeln aufgeschlüsselt (App und PDF gleich)
// Jubiläum (DJubV § 3): Bundeswehr, Beamtenzeit bei anderem Dienstherrn, Arbeitnehmer im öD und weitere anerkannte Zeiten
// werden zur Bundeszeit addiert – der fiktive Beginn liegt um diese Tage vor dem Diensteintritt
function jubBeginn(d) {
  if (!d.eintritt) return d.eintritt;
  const T = (a, b) => a && b && b >= a ? Math.round((P.D(b) - P.D(a)) / 86400000) + 1 : 0;
  const tage = T(d.bwVon, d.bwBis) + T(d.landVon, d.landBis) + T(d.adVon, d.adBis) + (num(d.vorJahre) || 0) * 365 + (num(d.vorTage) || 0);
  return P.iso(P.D(d.eintritt) - tage * 86400000);
}
function zeitRows(r, d, w) {
  const dz = r.dienst, J = t => de(t / 365, 2) + " J.", rows = [];
  rows.push({l: "Beamtenverhältnis Bund " + dat(d.eintritt) + " – " + dat(r.letzterTag), v: de(dz.kalTage, 0) + " T. = " + J(dz.kalTage)});
  dz.tzRows.forEach(t => rows.push({l: "− Teilzeit/Beurlaubung " + dat(t.von) + " – " + dat(t.bis) + " (" + de(t.proz, 0) + " %)", v: "−" + de(t.abzug, 0) + " T. = −" + J(t.abzug)}));
  dz.vorListe.forEach(v => rows.push({l: (v.nicht ? "" : "+ ") + v.n + (v.von ? " " + dat(v.von) + " – " + dat(v.bis) : ""), v: v.nicht ? "0 T." : "+" + de(v.tage, 0) + " T. = +" + J(v.tage)}));
  if (dz.vorPausch) rows.push({l: "+ Weitere anerkannte Zeiten", v: "+" + de(dz.vorPausch, 0) + " T. = +" + J(dz.vorPausch)});
  if (dz.hsTage) rows.push({l: "+ Hochschulzeit (höchstens " + w.hochschuleMax + " Tage)", v: "+" + de(dz.hsTage, 0) + " T. = +" + J(dz.hsTage)});
  if (dz.zurTage) rows.push({l: "+ Zurechnungszeit (⅔ bis 60, § 13 BeamtVG)", v: "+" + de(dz.zurTage, 0) + " T. = +" + J(dz.zurTage)});
  const sum = dz.kalTage - dz.tzAbzug + dz.vorTage + dz.hsTage + dz.zurTage;
  rows.push({l: "= Summe " + de(sum, 0) + " Tage : 365", v: de(dz.jahre) + " Jahre", b: true});
  return rows;
}
function renderTop(r) {
  const d = state.daten, w = W(), heute = todayIso();
  // Countdown
  const rest = Math.max(0, Math.round((P.D(r.letzterTag) - P.D(heute)) / 86400000));
  const jmt = diffJMT(heute, r.beginn);
  $("cTage").textContent = rest.toLocaleString("de-DE");
  const artN = (ARTEN.find(a => a[0] === state.auswahl.art) || ARTEN[0])[1].replace(/\u00ad/g, "");
  $("cRuh").innerHTML = `Ruhestand ab <b>${dat(r.beginn)}</b> <small>· ${esc(artN)}${r.abschlag.proz > 0 ? ", " + de(r.abschlag.proz, 1) + " % Abschlag" : ", ohne Abschlag"}</small>`;
  $("cDatum").textContent = "Letzter Diensttag " + dat(r.letzterTag);
  $("cJ").textContent = jmt.j; $("cM").textContent = jmt.m; $("cT").textContent = jmt.t;
  const ges = P.D(r.letzterTag) - P.D(d.eintritt), ver = P.D(heute) - P.D(d.eintritt);
  const prz = ges > 0 ? Math.max(0, Math.min(100, ver / ges * 100)) : 0;
  $("cProg").style.width = prz.toFixed(1) + "%";
  const at = arbeitstage(heute, r.letzterTag);
  $("cChips").textContent = de(prz, 0) + " % geschafft · ca. " + at.toLocaleString("de-DE") + " Arbeitstage · " + Math.floor(rest / 7).toLocaleString("de-DE") + " Wochen";
  // Ergebnis
  $("eBrutto").textContent = eur(r.brutto);
  $("eNetto").textContent = "netto " + eur(r.netto) + (r.st.modus === "Pauschal" ? " (pauschal geschätzt)" : " nach Steuern" + (r.pkv ? " und PKV" : ""));
  { const d0 = state.daten, w0 = W(), inf = isNaN(num(d0.infl)) ? num(w0.inflation) : num(d0.infl), anp = isNaN(num(d0.infAnp)) ? (num(w0.dynamik) || 2) : num(d0.infAnp), y0 = jahreBis(r.beginn);
    const real = r.brutto / (r.dynFaktor || 1) * Math.pow(1 + anp / 100, y0) / Math.pow(1 + inf / 100, y0);
    $("eHeute").innerHTML = y0 > 0.5 ? (num(w0.dynamik) ? `in heutigem Geld ca. ${eur(real)}` : `= Kaufkraft von heute`) + `<button class="ib sm" data-ki="heute" aria-label="Erklärung">i</button>` : ""; }
  $("kInfo").hidden = true;
  $("eSatz").textContent = de(r.satz) + " %"; $("eJahre").textContent = de(r.dienst.jahre); $("eAbs").textContent = de(r.abschlag.proz, 1) + " %";
  const chips = [`<span>${esc(r.gruppe)} St. ${r.stufe} · mit ${r.alter} J.</span>`, state.auswahl.max ? `<span class="ok">Höchstmöglich</span>` : ""];
  if (r.mindest.greift) chips.push(`<span class="warn">Mindestversorgung</span>`);
  if (r.unfall) chips.push(`<span class="warn">${r.unfall.qual ? "Erhöhtes Unfallruhegehalt § 37" : "Unfallruhegehalt § 36"}</span>`);
  if (r.va) chips.push(`<span class="warn">Versorgungsausgleich −${de(r.va, 0)} €</span>`);
  if (r.hinaus) chips.push(`<span class="ok">${r.hinaus.monate} Monate länger · Zuschlag ${de(r.hinaus.zuschlag, 0)} €</span>`);
  if (r.rente) chips.push(`<span class="warn">mit Rente: ${de(r.rente.gesamt, 0)} € brutto · ${de(r.rente.netto, 0)} € netto</span>`);
  $("eChips").innerHTML = chips.join("");
  $("hinw").innerHTML = r.hinweise.map(h => `<p class="note warn">${esc(h)}</p>`).join("");
  $("hinwD").hidden = !r.hinweise.length; $("hinwSum").textContent = "⚠ " + r.hinweise.length + (r.hinweise.length === 1 ? " Hinweis zu deiner Berechnung" : " Hinweise zu deiner Berechnung");
}
function render() {
  const d = state.daten, w = W();
  $("mSub").textContent = d.name ? d.name : "Pensionsrechner Bund";
  $("maxBox").innerHTML = `<label class="sw" style="margin:10px 0 0"><input type="checkbox" class="zchk" id="maxChk"${state.auswahl.max ? " checked" : ""}><span><b>Höchstmöglich rechnen</b><small>${laufbahn() === "gehobener Dienst" ? "A 13 + Amtszulage" : "A 9 + Amtszulage"}, Erfahrungsstufe 8 (Endstufe), Polizeizulage ruhegehaltfähig – ${esc(laufbahn())}</small></span></label>`;
  $("artCh").innerHTML = ARTEN.map(([k, l, s]) => `<button class="ch${state.auswahl.art === k ? " on" : ""}" data-art="${k}">${l}<small>${s}</small><span class="chi" data-artinfo="${k}" role="button" aria-label="Erklärung">i</span></button>`).join("");
  const showW = ["datum", "du", "hinaus"].includes(state.auswahl.art);
  $("wunschBox").hidden = !showW; $("duBox").hidden = state.auswahl.art !== "du"; $("duQualBox").hidden = state.auswahl.art !== "du" || state.auswahl.duDienst !== "Ja";
  $("wunschInfo").textContent = state.auswahl.art === "hinaus" ? "Ruhestand nach der Altersgrenze, höchstens 3 Jahre später (§ 53 BBG, Antrag spätestens 6 Monate vorher)" : "Beginn des Ruhestands, meist der 1. eines Monats";
  $("wunsch").value = state.auswahl.wunsch || ""; $("duDienst").value = state.auswahl.duDienst || "Nein"; $("duQual").value = state.auswahl.duQual || "Nein";
  $("stand").textContent = "Werte-Stand " + dat(state.basis && state.basis.stand || WERTE_STAND) + " · Tabelle: " + w.tabelle + " · " + APP_VERSION + " · Schätzung ohne Gewähr. Verbindlich ist die Versorgungsauskunft deiner Versorgungsdienststelle.";
  const r = aktuell();
  $("start").hidden = r.ok;
  { let sb = $("sagStart"); if ((state.a11y || {}).vorlesen === "Ja" && sagbar()) { if (!sb) { sb = document.createElement("button"); sb.id = "sagStart"; sb.className = "btn small sagBtn"; sb.dataset.sag = "start"; sb.textContent = "🔊 Vorlesen"; $("countK").firstElementChild.appendChild(sb); } } else if (sb) sb.remove(); }
  if (!r.ok) {
    ["cTage", "cJ", "cM", "cT", "eBrutto", "eSatz", "eJahre", "eAbs"].forEach(id => $(id).textContent = "–");
    $("cDatum").textContent = "Es fehlt: " + r.fehler.join(", "); $("eNetto").textContent = ""; $("eHeute").innerHTML = ""; $("erinn").innerHTML = ""; renderPlausi(); $("cChips").innerHTML = ""; $("eChips").innerHTML = "";
    ["vgl", "tNetto", "tGegen", "dBez", "dZeit", "dBer", "tl", "hinw", "verlauf", "tHinterbl", "tBh", "tTz", "tHinaus", "tHzv", "tInf", "tVors", "tFristen", "tVst"].forEach(id => $(id).innerHTML = "");
    renderSzen(); $("meilen").innerHTML = ""; $("meilenSum").textContent = ""; $("hinwD").hidden = true; $("alterSl").innerHTML = ""; applyView();
    return;
  }
  const heute = todayIso();
  renderTop(r);
  renderMeilen(r);
  // Vergleich
  const gebT = P.D(d.geburt), rg = P.regelGrenze(gebT, w), sg = P.sbGrenze(gebT, w);
  const tRegel = P.ruhestandNach(gebT, rg.jahre, rg.monate);
  const minA = daten().sb ? sg.jahre : num(w.antragsalter) || 63;
  let h = "";
  for (let a = minA; a <= rg.jahre + (rg.monate ? 1 : 0); a++) {
    let t = P.ruhestandNach(gebT, a, 0); if (a === minA && daten().sb && sg.monate) t = P.ruhestandNach(gebT, sg.jahre, sg.monate);
    if (t > tRegel) t = tRegel;
    const istRegel = t >= tRegel, x = istRegel ? rechne("regel") : rechne("datum", P.iso(t));
    const cur = x.beginn === r.beginn;
    h += `<button class="mrow${cur ? " cur" : ""}" data-vgl="${istRegel ? "regel" : x.beginn}"><span>${istRegel ? rg.jahre + (rg.monate ? "/" + rg.monate : "") : a}</span><span>${dat(x.beginn).slice(3)}</span><span>${de(x.satz)} %</span><span>${x.abschlag.proz ? "−" + de(x.abschlag.proz, 1) + " %" : "0"}</span><span>${de(x.brutto, 0)} €</span><span>${de(x.netto, 0)} €</span></button>`;
    if (istRegel) break;
  }
  $("vgl").innerHTML = h;
  // Bezüge
  $("dBez").innerHTML = r.posten.map(p => `<div class="zrow"><span>${esc(p.n)}</span><b>${eur(p.b)}</b></div>`).join("") +
    `<div class="zrow"><span>Summe</span><b>${eur(r.summe)}</b></div><div class="zrow"><span>× Faktor ${String(r.faktor).replace(".", ",")}<small>§ 5 Abs. 1 Satz 2 BeamtVG</small></span><b></b></div>` +
    `<div class="zrow sum"><span>Ruhegehaltfähige Dienstbezüge</span><b>${eur(r.rgfDb)}</b></div>` +
    (r.dynFaktor > 1.0001 ? `<p class="note">Mit angenommener Besoldungserhöhung von ${de(w.dynamik, 1)} % pro Jahr bis zum Ruhestand (Faktor ${de(r.dynFaktor, 3)}).</p>` : `<p class="note">Werte von heute, ohne künftige Besoldungserhöhungen.</p>`);
  // Dienstzeit
  const dz = r.dienst;
  let z = zeitRows(r, d, w).map(x => `<div class="zrow${x.b ? " sum" : ""}"><span>${esc(x.l)}</span><b>${esc(x.v)}</b></div>`).join("");
  $("dZeit").innerHTML = z;
  // Berechnung
  let b = `<div class="zrow"><span>Ruhegehaltssatz ${de(dz.jahre)} × ${String(w.steigerung).replace(".", ",")} %<small>höchstens ${de(w.hoechstsatz)} % (§ 14 Abs. 1 BeamtVG)</small></span><b>${de(r.satz)} %</b></div>`;
  if (r.unfall) b += `<div class="zrow"><span>Unfallruhegehalt<small>${r.unfall.qual ? "§ 37: " + de(r.satz) + " % aus Endstufe " + r.unfall.gruppe + " = " + eur(r.unfall.db) + " ruhegehaltfähig" : "§ 36: Satz " + de(r.satzNormal) + " % + " + de(w.unfallPlus, 0) + " Punkte, mindestens " + de(w.unfallMin) + " %, höchstens " + de(w.unfallMax) + " %; Zurechnungszeit nur zur Hälfte"}</small></span><b>${de(r.satz)} %</b></div>`;
  b += `<div class="zrow"><span>Ruhegehalt ${eur(r.unfall && r.unfall.qual ? r.unfall.db : r.rgfDb)} × ${de(r.satz)} %</span><b>${eur(r.ruhegehalt)}</b></div>`;
  if (r.abschlag.grund) b += `<div class="zrow"><span>− Versorgungsabschlag ${de(r.abschlag.proz, 2)} %<small>${esc(r.abschlag.grund)}${r.abschlag.monate ? " · " + r.abschlag.monate + " Monate × " + de(num(W().abschlagJahr) / 12, 1) + " % · höchstens " + de(r.abschlag.max, 1) + " %" : ""}</small></span><b>−${eur(r.abschlag.betrag)}</b></div>`;
  b += `<div class="zrow"><span>Mindestversorgung<small>${de(w.mindestProz, 0)} % = ${eur(r.mindest.amtsabh)} oder ${de(w.mindestA4Proz, 0)} % aus A 4 Endstufe = ${eur(r.mindest.amtsunabh)} + ${eur(r.mindest.erh)} Erhöhungsbetrag (§ 14 Abs. 4)${r.mindest.gilt ? "" : " · gilt erst ab 5 Jahren"}</small></span><b>${eur(r.mindest.betrag)}</b></div>`;
  b += `<div class="zrow sum"><span>Ruhegehalt${r.mindest.greift ? " (Mindestversorgung)" : ""}</span><b>${eur(r.bruttoOhneKinder)}</b></div>`;
  if (r.va) b += `<div class="zrow"><span>− Versorgungsausgleich<small>Kürzung nach § 57 BeamtVG (eigener Wert)</small></span><b>−${eur(r.va)}</b></div>`;
  if (r.fzKinder) b += `<div class="zrow"><span>+ Familienzuschlag Kinder<small>wird zusätzlich gezahlt (§ 50 Abs. 1 BeamtVG)</small></span><b>+${eur(r.fzKinder)}</b></div>`;
  if (r.zuschlaege) b += `<div class="zrow"><span>+ Kindererziehungszuschlag<small>${num(state.daten.kez) > 0 ? "aus deiner Versorgungsauskunft" : "§ 50a BeamtVG, " + r.kinder.filter(c => c.kezMon).map(c => "Kind " + c.nr + ": " + c.kezMon + " Mon.").join(", ") + " × " + de(num(w.kezEP), 4) + " × " + de(num(w.rentenwert)) + " €"}</small></span><b>+${eur(r.zuschlaege)}</b></div>`;
  if (r.kinder && r.kinder.length) b += `<div class="zrow"><span>Familienzuschlag Kinder beim Ruhestand<small>${r.kinder.map(c => "Kind " + c.nr + (c.aktiv ? " ja" : " nein (Kindergeld bis " + dat(c.bis) + ")")).join(" · ")}</small></span><b>${eur(r.fzKinder)}</b></div>`;
  b += `<div class="zrow sum"><span>Brutto</span><b>${eur(r.brutto)}</b></div>`;
  const st = r.st;
  if (st.modus === "Pauschal") b += `<div class="zrow"><span>− Steuern (pauschal ${de(w.steuer, 1)} %)</span><b>−${eur(r.steuer)}</b></div>`;
  else {
    b += `<div class="zrow"><span>− Lohn-/Einkommensteuer<small>Tarif § 32a EStG ${w.estJahr}${daten().splitting ? ", Splitting (dein Anteil)" : ""}</small></span><b>−${eur(st.est)}</b></div>`;
    b += `<div class="zrow"><span>− Solidaritätszuschlag<small>${st.soli ? de(W().soliSatz, 1) + " %, Milderungszone beachtet" : "unter der Freigrenze"}</small></span><b>${st.soli ? "−" + eur(st.soli) : eur(0)}</b></div>`;
    b += `<div class="zrow"><span>− Kirchensteuer<small>${st.kistSatz ? st.kistSatz + " % (" + esc(daten().land) + ")" : "nicht kirchensteuerpflichtig"}</small></span><b>${st.kist ? "−" + eur(st.kist) : eur(0)}</b></div>`;
  }
  if (r.pkv) b += `<div class="zrow"><span>− Private Kranken- und Pflegeversicherung</span><b>−${eur(r.pkv)}</b></div>`;
  b += `<div class="zrow sum"><span>Netto</span><b>${eur(r.netto)}</b></div>`;
  if (st.modus !== "Pauschal") b += `<details style="margin-top:6px"><summary class="note" style="cursor:pointer">So wird die Steuer gerechnet (Jahreswerte)</summary>
    <div class="zrow"><span>Versorgungsbezüge im Jahr</span><b>${eur(st.jahrB)}</b></div>
    <div class="zrow"><span>− Versorgungsfreibetrag ${de(st.vfbProz, 1)} %<small>Versorgungsbeginn ${st.jahr}, festgeschrieben auf Lebenszeit (§ 19 Abs. 2 EStG)</small></span><b>−${eur(st.vfb)}</b></div>
    <div class="zrow"><span>− Zuschlag zum Versorgungsfreibetrag</span><b>−${eur(st.zus)}</b></div>
    <div class="zrow"><span>− Werbungskosten-Pauschbetrag Versorgung</span><b>−${eur(st.wk)}</b></div>
    <div class="zrow"><span>− Sonderausgaben-Pauschbetrag</span><b>−${eur(st.sa)}</b></div>
    <div class="zrow"><span>− Kranken-/Pflegeversicherung (Basis)</span><b>−${eur(st.kv)}</b></div>
    ${num(state.daten.sonstEink) ? `<div class="zrow"><span>+ Weitere Einkünfte</span><b>+${eur(num(state.daten.sonstEink))}</b></div>` : ""}
    <div class="zrow sum"><span>Zu versteuerndes Einkommen</span><b>${eur(st.zve)}</b></div>
    <div class="zrow"><span>Einkommensteuer im Jahr</span><b>${eur(st.estJahr)}</b></div>
    <div class="zrow"><span>Abzüge zusammen</span><b>${de(st.quote, 1)} % vom Brutto</b></div>
    <p class="note">Gerechnet mit dem Steuertarif ${w.estJahr}; künftige Tarifänderungen kommen über „Werte aktualisieren“. Kinderfreibeträge und weitere Abzüge sind nicht berücksichtigt.</p></details>`;
  if (r.rente) {
    const R = r.rente;
    b += `<h4 class="sub" style="margin-top:16px">Mit gesetzlicher Rente ab ${dat(R.ab)} (§ 55 BeamtVG)</h4>
      <div class="zrow"><span>Höchstgrenze<small>Endstufe ${eur(R.hgDb)} × ${de(R.hgSatz)} % (${de(R.hgJahre)} Jahre ab 17)${r.abschlag.proz ? " − " + de(r.abschlag.proz, 1) + " % Abschlag" : ""}${r.fzKinder ? " + Kinderzuschlag" : ""}</small></span><b>${eur(R.hg)}</b></div>
      <div class="zrow"><span>− anzurechnende Rente${R.frei ? `<small>${eur(R.betrag)} − ${eur(R.frei)} freiwillige Beiträge</small>` : ""}</span><b>−${eur(R.anr)}</b></div>
      <div class="zrow"><span>Pension vorher</span><b>${eur(R.versorgung)}</b></div>
      <div class="zrow"><span>− Ruhensbetrag</span><b>−${eur(R.ruhen)}</b></div>
      <div class="zrow sum"><span>Pension nach Anrechnung</span><b>${eur(R.zahlbar)}</b></div>
      <div class="zrow"><span>+ Rente</span><b>+${eur(R.betrag)}</b></div>
      <div class="zrow sum"><span>Gesamt brutto</span><b>${eur(R.gesamt)}</b></div>
      <div class="zrow"><span>− Steuern zusammen<small>Rente zu ${de(R.rba, 1)} % steuerpflichtig (Rentenbeginn ${R.ab.slice(0, 4)}); als privat Versicherter keine Kranken-/Pflegebeiträge aus der Rente</small></span><b>−${eur(R.steuer)}</b></div>
      ${r.pkv ? `<div class="zrow"><span>− Private Kranken- und Pflegeversicherung</span><b>−${eur(r.pkv)}</b></div>` : ""}
      <div class="zrow sum"><span>Gesamt netto</span><b>${eur(R.netto)}</b></div>
      <p class="note">${R.ruhen >= R.betrag - 0.01 ? "Die Rente wird voll angerechnet – zusammen bekommst du nicht mehr als ohne Rente." : "Unterm Strich hast du mit Rente " + eur(R.netto - r.netto) + " netto im Monat mehr."}${R.abRuhestand ? "" : " Bis zum Rentenbeginn gilt die Pension oben ohne Anrechnung."}</p>`;
  }
  $("dBer").innerHTML = b;
  // Zeitstrahl
  const tl = P.zeitstrahl(Object.assign(datenEff(), {hoechstAb: hoechstAb(r)}), w);
  if (state.auswahl.art !== "regel") tl.push({d: r.beginn, n: "Dein gewählter Ruhestand", z: ARTEN.find(a => a[0] === state.auswahl.art)[1].replace(/­/g, ""), k: "ende"});
  tl.sort((a, b2) => a.d < b2.d ? -1 : a.d > b2.d ? 1 : 0);
  $("tl").innerHTML = tl.map(x => `<div class="tl ${x.k}${x.d < heute ? " past" : ""}"><span class="d">${dat(x.d)}</span><span class="n">${esc(x.n)}${x.z ? `<small>${esc(x.z)}</small>` : ""}</span></div>`).join("");
  renderTools(r);
  renderAlterSl(r);
  applyView();
  kuerzen(document.querySelector("main.wrap"));
}
// Lange Erklärtexte: erster Satz bleibt, der Rest kommt hinter „mehr“
function kuerzen(root) {
  if (!root) return;
  root.querySelectorAll(".ab p.note:not([data-k]), .fbox p:not([data-k]), .ab .zrow small:not([data-k]), .frow small:not([data-k])").forEach(p => {
    p.dataset.k = "1";
    const h = p.innerHTML, txt = p.textContent; if (txt.length < 150) return;
    const re = /[.!?:] (?=[A-ZÄÖÜ„(])/g; let m, cut = -1;
    while ((m = re.exec(h))) { if (m.index > 50) { cut = m.index + 1; break; } }
    if (cut < 0 || h.length - cut < 40) return;
    const a = h.slice(0, cut), b = h.slice(cut);
    if ((a.match(/</g) || []).length !== (a.match(/>/g) || []).length || (a.match(/<b>/g) || []).length !== (a.match(/<\/b>/g) || []).length) return;
    p.innerHTML = a + ` <button class="more" aria-expanded="false">mehr</button><span class="rest" hidden>${b}</span>`;
  });
}
document.addEventListener("click", e => { const b = e.target.closest("button.more"); if (!b) return; e.preventDefault(); e.stopPropagation(); const r = b.nextElementSibling; if (r) { r.hidden = !r.hidden; b.textContent = r.hidden ? "mehr" : "weniger"; b.setAttribute("aria-expanded", String(!r.hidden)); } }, true);
// Erklärung zu den sechs Ruhestands-Knöpfen (ⓘ, Doppelklick oder langes Drücken)
function artText(k) {
  const w = W(), A = de(num(w.abschlagJahr) / 12, 1);
  return ({
    regel: "",
    antrag: "Antrag ab " + w.antragsalter + ": Du kannst auf eigenen Antrag früher gehen (§ 52 Abs. 3 BBG). Dafür gibt es einen Abschlag von " + A + " % je Monat vor der Altersgrenze, höchstens " + de(w.abschlagMaxAntrag, 1) + " %, lebenslang. Mit 45 Jahren ab " + w.frei45Alter + " ohne Abschlag.",
    sb: "Schwerbehindert: Mit Schwerbehinderung (GdB ab 50) kannst du auf Antrag schon ab " + w.sbAlter + " gehen (§ 52 Abs. 1 BBG). Der Abschlag ist niedriger: " + A + " % je Monat vor dem 65. Geburtstag, höchstens " + de(w.abschlagMax, 1) + " %. Den Ausweis brauchst du schon beim Antrag.",
    datum: "Wunschtermin: Du wählst selbst ein Datum zwischen dem frühesten Antrag und der Altersgrenze. Die App rechnet den Abschlag passend dazu. Praktisch, um zu sehen, was ein paar Monate später bringen.",
    du: "Dienstunfähig: Ruhestand, weil du aus gesundheitlichen Gründen nicht mehr dienstfähig bist – in jedem Alter (§ 44 BBG). Abschlag " + A + " % je Monat vor dem 65. Geburtstag, höchstens " + de(w.abschlagMax, 1) + " %. Bis 60 wird Zeit hinzugerechnet, und es gibt eine Mindestversorgung. Bei einem Dienstunfall gibt es keinen Abschlag und ein höheres Unfallruhegehalt.",
    hinaus: "Länger arbeiten: Auf Antrag bis zu " + w.hinausMaxJahre + " Jahre über die Altersgrenze hinaus (§ 53 BBG), Antrag spätestens " + w.hinausAntragMon + " Monate vorher. Mit Höchstsatz gibt es " + de(w.hinausZuschlag, 0) + " % Zuschlag aufs Grundgehalt, sonst steigt die Pension. " + " Beförderung in dieser Zeit: siehe Punkt 3." + " Mehr unten im Bereich „Länger arbeiten und Altersteilzeit“."
  })[k] || "";
}
function regelHtml() {
  const w = W(), geb = state.daten.geburt, gj = geb ? +geb.slice(0, 4) : 0, rr = gj ? rechne("regel") : null, g = gj ? P.regelGrenze(P.D(geb), w) : null;
  return `<b>Altersgrenze ohne Abschlag</b><br>Der normale Ruhestand: beginnt automatisch, ohne Antrag, nie mit Abschlag.` +
    (g ? `<span class="fazit" style="display:block;margin:10px 0">Für dich (Jahrgang ${gj}): <b>${g.jahre} Jahre${g.monate ? " + " + g.monate + (g.monate === 1 ? " Monat" : " Monate") : ""}</b>${rr && rr.ok ? `<br>Ruhestand ab <b>${dat(rr.beginn)}</b>` : ""}</span>` : "") +
    `<b>Altersgrenze nach Jahrgang</b> (§ 51 BBG)` + uebTab(gj) +
    `<span style="display:block;margin-top:10px"><b>Tipp:</b> Mit ${w.frei45Jahre} Jahren (Dienst, Bundeswehr, Rente, Kindererziehung) auf Antrag schon mit ${w.frei45Alter} ohne Abschlag.</span>`;
}
const artInfo = k => { confirmDlg(artText(k), "OK", () => {}, false); if (k === "regel") { $("dlgT").style.whiteSpace = "normal"; $("dlgT").innerHTML = regelHtml(); } else $("dlgT").style.whiteSpace = ""; };
let artLang = null, artLangOk = false, artLetzt = {k: "", t: 0};
$("artCh").addEventListener("touchstart", e => { const b = e.target.closest("[data-art]"); if (!b) return; artLangOk = false; clearTimeout(artLang); artLang = setTimeout(() => { artLangOk = true; artInfo(b.dataset.art); }, 550); }, {passive: true});
["touchmove", "touchcancel"].forEach(ev => $("artCh").addEventListener(ev, () => clearTimeout(artLang), {passive: true}));
$("artCh").addEventListener("touchend", e => { clearTimeout(artLang); if (artLangOk) { e.preventDefault(); artLangOk = false; } });
$("artCh").addEventListener("contextmenu", e => { if (e.target.closest("[data-art]")) e.preventDefault(); });
$("artCh").addEventListener("click", e => {
  const ib = e.target.closest("[data-artinfo]"); if (ib) { e.preventDefault(); e.stopPropagation(); artInfo(ib.dataset.artinfo); return; }
  const b = e.target.closest("[data-art]"); if (!b) return;
  const jetzt = Date.now(), doppelt = artLetzt.k === b.dataset.art && jetzt - artLetzt.t < 450;
  artLetzt = {k: b.dataset.art, t: doppelt ? 0 : jetzt};
  if (doppelt) { artInfo(b.dataset.art); return; }
  state.auswahl.art = b.dataset.art;
  if ((b.dataset.art === "datum" || b.dataset.art === "du") && (!state.auswahl.wunsch || state.auswahl.wunsch > (rechne("regel").beginn || ""))) { const r = rechne("antrag"); if (r.ok) state.auswahl.wunsch = r.beginn; }
  if (b.dataset.art === "hinaus") { const r = rechne("regel"); if (r.ok && !(state.auswahl.wunsch > r.beginn)) state.auswahl.wunsch = P.iso(P.addYears(P.D(r.beginn), 1)); }
  if (b.dataset.art === "sb" && state.daten.sb !== "Ja") toast("Unter Meine Daten „Schwerbehindert: Ja“ wählen.");
  if (["datum", "du", "hinaus"].includes(b.dataset.art)) $("optD").open = true;
  persist(); render();
});
$("maxBox").addEventListener("change", e => { if (e.target.id === "maxChk") { state.auswahl.max = e.target.checked; persist(); render(); } });
$("wunsch").addEventListener("change", () => { state.auswahl.wunsch = $("wunsch").value; persist(); render(); });
$("duDienst").addEventListener("change", () => { state.auswahl.duDienst = $("duDienst").value; persist(); render(); });
$("duQual").addEventListener("change", () => { state.auswahl.duQual = $("duQual").value; persist(); render(); });
$("vgl").addEventListener("click", e => {
  const b = e.target.closest("[data-vgl]"); if (!b) return;
  if (b.dataset.vgl === "regel") state.auswahl.art = "regel"; else { state.auswahl.art = "datum"; state.auswahl.wunsch = b.dataset.vgl; }
  persist(); render(); window.scrollTo({top: 0, behavior: "smooth"});
});

// ---------- Werkzeuge in den aufklappbaren Bereichen
const tf = (n, l, info, ph, opts) => (Array.isArray(opts) && !opts.some(o => (Array.isArray(o) ? o[0] : o) === "") && (opts = [["", "–"]].concat(opts)), `<div class="set"><div class="lt">${esc(l)}${infoBtn(n)}${info ? `<small>${esc(info)}</small>` : ""}</div>${ctl(n, opts || "num", state.daten[n], ph, state.daten[n] !== undefined && state.daten[n] !== "")}</div>${infoBox(n)}`);
const tile = (l, v, sub) => `<div><span>${esc(l)}</span><b>${v}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div>`;
const setSum = (k, t) => { const el = $("sum-" + k); if (el) el.textContent = t; };
function mit(patch, auswahl, fn) {
  const od = state.daten, oa = state.auswahl;
  state.daten = Object.assign({}, od, patch || {}); state.auswahl = Object.assign({}, oa, auswahl || {});
  try { return fn(); } finally { state.daten = od; state.auswahl = oa; }
}
const jahreBis = iso => Math.max(0, (P.D(iso) - P.D(todayIso())) / (365.25 * 86400000));
function kinderHeute() { const d = state.daten, h = todayIso(); if (d.kidsOn === "Nein") return 0; return (d.kids || []).filter(c => c.on !== "Nein" && c.geb && c.geb <= h && (c.bis || P.iso(P.addYears(P.D(c.geb), 18))) >= h).length; }

const r2a = x => Math.round(x * 100) / 100;
function hbBlock(r) {
  const w = W(), d = state.daten;
  // Hinterbliebene: Beträge und Dauer
  const kidsAlle = (d.kids || []).filter(c => c.geb);
  const kae = d.kindAusEhe ? d.kindAusEhe === "Ja" : kidsAlle.length > 0;
  const todT = d.todAnnahme || r.beginn, imDienst = todT < r.beginn;
  let rH = r;
  if (imDienst) { // Tod im Dienst: Ruhegehalt, als wäre er am Todestag in den Ruhestand getreten (mit Zurechnungszeit, ohne Abschlag)
    const rT = mit(null, {duDienst: "Nein", duQual: "Nein"}, () => rechne("du", P.iso(P.D(todT) + 86400000)));
    if (rT.ok) { const rg0 = rT.mindest.gilt ? Math.max(rT.ruhegehalt, rT.mindest.betrag) : rT.ruhegehalt; rH = Object.assign({}, rT, {bruttoOhneKinder: rg0, brutto: r2a(rT.summe + rT.fzKinder)}); }
  }
  const H = P.hinterbliebene(rH, Object.assign(datenEff(), {partnerGeb: d.partnerGeb, eheSeit: d.eheSeit, kindAusEhe: kae}), w, todT, kidsAlle);
  const fr = (dd, n, z, cls) => `<div class="frow${cls ? " " + cls : ""}"><span class="d">${dd}</span><span class="n"><b>${n}</b>${z ? `<small>${z}</small>` : ""}</span></div>`;
  let hb = `<div class="tiles">${tile("Witwen-/Witwergeld", H.anspruch ? eur(H.witwe) : "kein Anspruch", H.kuerz ? "gekürzt um " + H.kuerz + " %" : H.mindest ? "Mindestwitwengeld" : de(w.witwe, 0) + " % vom Ruhegehalt")}${tile("Halbwaisengeld je Kind", eur(H.halb), de(w.waiseHalb, 0) + " %")}${tile("Vollwaisengeld je Kind", eur(H.voll), de(w.waiseVoll, 0) + " %")}${tile("Sterbegeld einmalig", eur(H.sterbegeld), de(w.sterbegeld, 0) + " Monatsbezüge")}</div>`;
  hb += `<h4 class="sub">Wie lange wird gezahlt?${infoBtn("hbDauer")}</h4>${infoBox("hbDauer")}`;
  hb += fr(dat(H.tod), "Angenommener Todestag", imDienst ? "noch im Dienst: gerechnet mit dem Ruhegehalt, das am Todestag zugestanden hätte (" + de(rH.satz) + " %, mit Zurechnungszeit, ohne Abschlag)" : "im Ruhestand – Datum unten änderbar");
  hb += fr("bis " + dat(H.sterbemonatEnde), imDienst ? "Besoldung für den Sterbemonat" : "Ruhegehalt für den Sterbemonat", "wird voll weitergezahlt (§ 17)");
  hb += fr("einmalig", "Sterbegeld " + eur(H.sterbegeld), "das Zweifache der Monatsbezüge (" + (imDienst ? "Besoldung" : "Ruhegehalt") + "), für Ehepartner und Kinder (§ 18)");
  if (H.anspruch) {
    hb += fr("ab " + dat(H.ab), "Witwen-/Witwergeld " + eur(H.witwe) + " monatlich", "lebenslang");
    hb += fr("bei Heirat", "Witwengeld endet mit Ablauf des Heiratsmonats " + `<button class="ib sm" data-info="heirat" aria-label="Was passiert, wenn die neue Ehe scheitert?">i</button>`, "einmalige Abfindung " + de(w.abfindung, 0) + " Monatsbeträge = " + eur(H.abfindung) + " (§§ 21, 61 Abs. 1 Nr. 2); wird die neue Ehe aufgelöst, lebt es wieder auf (§ 61 Abs. 3)") + heiratBox(H, w);
  } else hb += fr("–", "Kein Witwengeld", "nur Unterhaltsbeitrag möglich (§ 22)");
  H.kinder.forEach(k => {
    hb += fr(k.aktiv ? "bis " + dat(k.jetzt18 ? k.bis18 : k.bis27) : "–", "Kind " + k.nr + " (geb. " + dat(k.geb) + "): Waisengeld" + (k.aktiv ? " " + eur(H.halb) : " – wäre schon beendet"),
      k.aktiv ? (k.jetzt18 ? "bis zum 18. Geburtstag; in Schule, Ausbildung oder Studium auf Antrag bis " + dat(k.bis27) + " (27)" : "nur noch in Ausbildung, längstens bis " + dat(k.bis27) + " (27)") + "; bei Behinderung (vor 27 eingetreten) ohne Altersgrenze; Vollwaise: " + eur(H.voll) : "18 bzw. 27 sind beim angenommenen Todestag schon erreicht", k.aktiv ? "" : "past");
  });
  if (!H.kinder.length) hb += `<p class="note">Kinder trägst du unter Meine Daten → Familie und Kinder ein, dann steht hier für jedes Kind, bis wann Waisengeld gezahlt wird.</p>`;
  hb += H.hinweise.map(x => `<p class="note warn">${esc(x)}</p>`).join("");
  let ang = `<h4 class="sub">Angaben</h4>` + tf("todAnnahme", "Angenommener Todestag", "leer = Beginn des Ruhestands", "", "date") + tf("partnerGeb", "Geburtsdatum Ehepartner", "nur für die Kürzung bei mehr als " + w.witweDiff + " Jahren Altersunterschied", "", "date") + tf("eheSeit", "Verheiratet seit", "für Mindestehedauer und Kürzung", "", "date") + tf("kindAusEhe", "Gemeinsames Kind aus der Ehe?", "dann keine Kürzung wegen Altersunterschied", "", [["", "automatisch (" + (kae ? "Ja" : "Nein") + ")"], "Ja", "Nein"]);
  ang += `<p class="note">Witwen- und Waisengeld zusammen höchstens so viel wie das Ruhegehalt (§ 25). Stirbt der Beamte vor dem Ruhestand, wird mit dem Ruhegehalt gerechnet, das er am Todestag bekommen hätte. Nach einem Dienstunfall gelten höhere Sätze (§ 39: Witwengeld ${de(W().unfallWitwe, 0)} %, Waisengeld ${de(W().unfallWaise, 0)} %).</p>`;
  return {res: hb, ang, tod: todT, sum: (H.anspruch ? "Witwengeld " + eur(H.witwe) + " lebenslang" : "kein Witwengeld") + (H.kinder.some(k => k.aktiv) ? " · Waisengeld bis " + H.kinder.filter(k => k.aktiv).map(k => (k.jetzt18 ? k.bis18 : k.bis27).slice(0, 4)).join("/") : "")};
}
function tzBlock(r) {
  const w = W(), d = state.daten, heute = todayIso();
  // Teilzeit / Elternzeit
  const tzJ = num(d.tzJahre) > 0 ? num(d.tzJahre) : 1, tzP = isNaN(num(d.tzProz)) ? 50 : Math.max(0, Math.min(100, num(d.tzProz))), tzAb = d.tzAb || heute;
  const tzBis = P.iso(P.D(P.iso(P.addMonths(P.D(tzAb), Math.round(tzJ * 12)))) - 86400000);
  const r1 = mit({teilzeit: (d.teilzeit || []).concat([{von: tzAb, bis: tzBis, proz: String(tzP)}])}, null, aktuell);
  const verl = r1.ok ? Math.max(0, r.brutto - r1.brutto) : 0, verlN = r1.ok ? Math.max(0, r.netto - r1.netto) : 0;
  const res = 
    (r1.ok ? `<div class="tiles">${tile("Weniger Pension brutto", eur(verl), "pro Monat, lebenslang")}${tile("Weniger netto", eur(verlN), "pro Monat")}${tile("Ruhegehaltssatz", de(r1.satz) + " %", "statt " + de(r.satz) + " %")}${tile("Über 20 Jahre Ruhestand", de(verl * 12 * 20, 0) + " €", "brutto zusammen")}</div>
      <p class="note">${verl < 0.01 ? "Kein Verlust: Du erreichst trotzdem den Höchstsatz von " + de(w.hoechstsatz) + " %." : "Gerechnet: " + de(tzJ, 1) + " Jahre mit " + de(tzP, 0) + " % ab " + dat(tzAb) + " zählen nur anteilig als Dienstzeit (§ 6 BeamtVG), das sind " + de(tzJ * (100 - tzP) / 100, 2) + " Dienstjahre weniger."} Die ruhegehaltfähigen Bezüge bleiben voll. ${tzP === 0 ? "Bei Elternzeit für ein Kind kann der Kindererziehungszuschlag (§ 50a) einen Teil ausgleichen – Kind unter Meine Daten mit „Erziehung mir zugeordnet“ eintragen." : ""} Bereits gemachte Teilzeit trägst du unter Meine Daten ein.</p>` : "");
  return {res, tzJ, tzP, sum: r1.ok ? (verl < 0.01 ? "dein Beispiel kostet nichts – Höchstsatz bleibt" : de(tzJ, 1) + " J. mit " + de(tzP, 0) + " % kosten " + eur(verl) + " im Monat") : ""};
}
function renderTools(r) {
  const w = W(), d = state.daten, heute = todayIso();
  if (offenUndSichtbar("verlauf")) renderVerlauf(r);
  const HB = hbBlock(r), mon0 = P.D(todayIso());
  const hbMax = 600, hbVal = Math.max(0, Math.min(hbMax, Math.round((P.D(HB.tod) - mon0) / (30.4375 * 86400000))));
  $("tHinterbl").innerHTML = `<div class="sl"><div class="lt"><span>Angenommener Todestag</span><b id="hbSlV">${dat(HB.tod)}</b></div><input type="range" id="hbSl" min="0" max="${hbMax}" step="1" value="${hbVal}" aria-label="Angenommener Todestag"><div class="ends"><span>heute</span><span>in 50 Jahren</span></div></div><div id="hbRes">${HB.res}</div>${HB.ang}`;
  setSum("hinterbl", HB.sum);
  $("hbSl").oninput = e => { state.daten.todAnnahme = P.iso(P.addMonths(mon0, +e.target.value)); const x = hbBlock(aktuell()); $("hbRes").innerHTML = x.res; kuerzen($("hbRes")); $("hbSlV").textContent = dat(x.tod); setSum("hinterbl", x.sum); };
  $("hbSl").onchange = () => { persist(); render(); };
  // Beihilfe und PKV
  const PK = pkvSchaetzung(w), nK = kinderHeute(), bhA = PK ? PK.bhA : (nK >= 2 ? num(w.bhAktivKinder) : num(w.bhAktiv)), bhR = num(w.bhRuhe);
  const eigen = num(d.pkv) > 0, jB = Math.max(0, jahreBis(r.beginn));
  let bh = `<div class="tiles">${tile("Beihilfe heute", de(bhA, 0) + " %", nK >= 2 ? nK + " Kinder mit Kindergeld" : "")}${tile("Beihilfe im Ruhestand", de(bhR, 0) + " %", "§ 46 Abs. 2 BBhV")}${tile("Deine PKV zahlt dann", de(100 - bhR, 0) + " %", "der Krankheitskosten")}</div>` +
    tf("pkvHeute", "Dein PKV-Beitrag heute (€/Monat)", "Kranken- und Pflegeversicherung nur für dich, ohne Kinder/Partner", "z. B. 260");
  if (PK) {
    const nom = PK.ruhe * Math.pow(1 + num(w.pkvSteigerung) / 100, jB);
    bh += `<div class="zrow"><span>Beitrag heute</span><b>${eur(PK.heute)}</b></div>
      <div class="zrow"><span>× Restkosten ${de(100 - bhA, 0)} % → ${de(100 - bhR, 0)} %<small>die PKV muss im Ruhestand nur noch ${de(100 - bhR, 0)} % statt ${de(100 - bhA, 0)} % abdecken</small></span><b>× ${de((100 - bhR) / Math.max(1, 100 - bhA), 2)}</b></div>
      ${PK.ohneZ < 1 ? `<div class="zrow"><span>− gesetzlicher Zuschlag ${de(w.pkvZuschlag, 0)} %<small>wird ab 60 nicht mehr erhoben (§ 149 VAG)</small></span><b>× ${de(PK.ohneZ, 3)}</b></div>` : ""}
      <div class="zrow sum"><span>PKV im Ruhestand${eigen ? " (Schätzung)" : ""}<small>in heutigem Geld – ${eigen ? "die Rechnung nutzt deinen eigenen Wert " + eur(num(d.pkv)) : "wird automatisch von der Netto-Pension abgezogen"}</small></span><b>${eur(PK.ruhe)}</b></div>
      <div class="zrow"><span>Mit Beitragssteigerung bis ${r.beginn.slice(0, 4)}<small><b>Mittelwert</b> ${de(w.pkvSteigerung, 1)} % pro Jahr (Annahme; laut PKV-Verband 2017–2027 im Schnitt 5,1 %) – Besoldung und Pension steigen ebenfalls</small></span><b>${eur(nom)}</b></div>
      <div class="zrow"><span>Netto-Pension nach Steuern und PKV</span><b>${eur(r.netto)}</b></div>`;
  } else bh += `<p class="note">Trag deinen heutigen Beitrag ein – dann rechnet die App den Beitrag im Ruhestand aus und zieht ihn automatisch von der Netto-Pension ab.</p>`;
  bh += `<p class="note">Faustformel: Der Tarif deckt nur den Teil, den die Beihilfe nicht zahlt. Die genaue Umstellung (Tarif auf ${de(bhR, 0)} % Beihilfe) macht die PKV auf Antrag zum Ruhestand – Altersrückstellungen und Beitragsentlastungstarife senken den Beitrag oft zusätzlich, Beitragserhöhungen kommen dazu. Ehepartner sind beihilfeberechtigt (${de(num(w.bhPartner), 0)} %), wenn ihre Einkünfte höchstens ${de(num(w.bhPartnerGrenze), 0)} € im Jahr betragen (§ 6 BBhV). Den heutigen Beitrag kannst du jederzeit anpassen, auch unter Meine Daten → Brutto–Netto.</p>`;
  $("tBh").innerHTML = bh;
  setSum("bh", PK ? "PKV im Ruhestand ca. " + eur(eigen ? num(d.pkv) : PK.ruhe) + " statt " + eur(PK.heute) + " – schon im Netto" : "Beihilfe " + de(bhA, 0) + " % → " + de(bhR, 0) + " %");
  const TZ = tzBlock(r);
  $("tTz").innerHTML = `<div class="sl"><div class="lt"><span>Wie viele Jahre?</span><b id="tzJV">${de(TZ.tzJ, 1)} Jahre</b></div><input type="range" id="tzJSl" min="0.5" max="10" step="0.5" value="${TZ.tzJ}"><div class="ends"><span>½ Jahr</span><span>10 Jahre</span></div></div>
    <div class="sl"><div class="lt"><span>Arbeitszeit${infoBtn("tzProz")}</span><b id="tzPV">${TZ.tzP ? de(TZ.tzP, 0) + " %" : "0 % (Elternzeit)"}</b></div>${infoBox("tzProz")}<input type="range" id="tzPSl" min="0" max="90" step="5" value="${TZ.tzP}"><div class="ends"><span>0 % Elternzeit</span><span>90 %</span></div></div>
    ${tf("tzAb", "Ab", "leer = ab heute", "", "date")}<div id="tzRes">${TZ.res}</div>`;
  setSum("tz", TZ.sum);
  const tzLive = () => { const x = tzBlock(aktuell()); $("tzRes").innerHTML = x.res; kuerzen($("tzRes")); $("tzJV").textContent = de(x.tzJ, 1) + " Jahre"; $("tzPV").textContent = x.tzP ? de(x.tzP, 0) + " %" : "0 % (Elternzeit)"; setSum("tz", x.sum); };
  $("tzJSl").oninput = e => { state.daten.tzJahre = e.target.value; tzLive(); }; $("tzPSl").oninput = e => { state.daten.tzProz = e.target.value; tzLive(); };
  $("tzJSl").onchange = $("tzPSl").onchange = () => { persist(); render(); };
  // Länger arbeiten
  const rR = rechne("regel"); let hh = "";
  const ix = (k, t) => { INFO[k] = t; return infoBtn(k); };
  const H = num(w.hoechstsatz), maxJ = num(w.hinausMaxJahre) || 3, mj = s2 => dat(s2).slice(3);
  if (rR.ok && offenUndSichtbar("hinaus")) {
    const X = [0, 1, 2, 3].filter(n => n <= maxJ).map(n => n ? rechne("hinaus", P.iso(P.addYears(P.D(rR.beginn), n))) : rR);
    const gc = "grid-template-columns:minmax(0,.8fr) repeat(4,minmax(0,1fr))";
    const voll = rR.satz >= H - 1e-9, xl = X[X.length - 1], proJ = X[1] ? X[1].brutto - rR.brutto : 0;
    const fz = voll ? `<b>Für dich: ${xl.brutto - rR.brutto > 1 ? (rR.gruppe !== xl.gruppe ? "mehr Geld – und deine Beförderung zählt dann." : "mehr Geld und etwas mehr Pension.") : "mehr Geld, aber keine höhere Pension."}</b> Du hast die vollen ${de(H)} %. Länger arbeiten bringt dir, solange du arbeitest, volle Besoldung plus Zuschlag. ${xl.brutto - rR.brutto > 1 ? "Deine Pension steigt trotzdem um bis zu " + eur(xl.brutto - rR.brutto) + " im Monat, weil dann " + (rR.gruppe !== xl.gruppe ? "deine Beförderung" : "eine höhere Erfahrungsstufe") + " zählt." : "Die Pension danach steigt nur, wenn du in dieser Zeit befördert wirst (Punkt 3)."}${ix("hiFazit", "Länger arbeiten hilft der Pension nur, wenn du eine Versorgungslücke hast, also weniger als " + de(H) + " %. Dann steigt der Satz mit jedem Jahr um " + String(w.steigerung).replace(".", ",") + " Punkte, bis " + de(H) + " % erreicht sind. Mit vollem Satz bringt es nur Geld während der Arbeit (Besoldung statt Pension, dazu " + de(w.hinausZuschlag, 0) + " % Zuschlag). Die Pension wird dann nur noch höher durch eine Beförderung, die mindestens " + (num(w.amtsJahre) || 2) + " Jahre vor dem Ruhestand wirksam ist, oder durch eine höhere Erfahrungsstufe. Besoldungserhöhungen bekommst du als Pensionär ohnehin.")}`
      : `<b>Für dich: Es schließt deine Versorgungslücke.</b> Du hast ${de(rR.satz)} % statt ${de(H)} %. ${proJ > 0 ? "Schon 1 Jahr länger bringt dauerhaft ca. +" + eur(proJ) + " Pension im Monat" : "Jedes Jahr hebt den Satz"}${xl.satz >= H - 1e-9 ? ", nach spätestens " + (X.length - 1) + " Jahren hast du den Höchstsatz." : ", mit +" + (X.length - 1) + " Jahren " + de(xl.satz) + " %."}${ix("hiFazit", "Länger arbeiten hilft der Pension nur, wenn du eine Versorgungslücke hast, also weniger als " + de(H) + " %. Dann steigt der Satz mit jedem Jahr um " + String(w.steigerung).replace(".", ",") + " Punkte. Sobald " + de(H) + " % erreicht sind, steigt die Pension nicht mehr; ab dem Folgemonat gibt es stattdessen den Zuschlag. Eine Beförderung in dieser Zeit zählt zusätzlich, wenn sie mindestens " + (num(w.amtsJahre) || 2) + " Jahre vor dem Ruhestand wirksam ist.")}`;
    hh = `<h4 class="sub" style="margin-top:4px">1. Was bringt es?${ix("hiWas", "Du arbeitest nach der Altersgrenze weiter, höchstens " + maxJ + " Jahre (§ 53 BBG). Solange bekommst du volle Besoldung statt Pension. Fehlen dir noch Jahre bis " + de(H) + " %, steigt deine spätere Pension mit jedem Jahr um " + String(w.steigerung).replace(".", ",") + " Prozentpunkte. Hast du den Höchstsatz schon, steigt die Pension nicht mehr – dafür gibt es den Zuschlag (Punkt 2). Voraussetzung: dein Antrag und dienstliches Interesse." + " Beförderung in dieser Zeit: Wirst du während des Länger-Arbeitens befördert und bist bei Beginn des Ruhestands mindestens " + (num(w.amtsJahre) || 2) + " Jahre im neuen Amt, ist es ruhegehaltfähig – die Pension wird dann aus dem höheren Amt berechnet (§ 5 Abs. 3 BeamtVG, ohne Sonderregel fürs Hinausschieben). Ein Altersverbot für Beförderungen gibt es beim Bund nicht (§ 22 BBG).")}</h4>${infoBox("hiWas")}
      <div class="fazit">${fz}</div>
      <div class="srow hd" style="${gc}"><span>länger</span><span>Ruhestand</span><span>Satz</span><span>Pension</span><span>Zuschlag</span></div>`;
    X.forEach((x, n) => {
      const zm = n ? x.hinaus.zuschlagMonate : 0, spaet = zm && x.hinaus.zuschlagAb > rR.beginn;
      hh += `<div class="srow" style="${gc}"><span>${n ? "+" + n + " J." : "regulär"}</span><span>${dat(x.beginn)}</span><span>${de(x.satz)} %</span><span>${de(x.brutto, 0)} €</span><span>${zm ? "+" + de(x.hinaus.zuschlag, 0) + " €" + (spaet ? `<small style="display:block">ab ${mj(x.hinaus.zuschlagAb)}</small>` : "") : n ? "–" : ""}</span></div>`;
    });
    const aktivBrutto = rR.gruppe !== d.gruppe ? mit({amtSeit: ""}, {}, () => rechne("regel").summe) : rR.summe, x1 = X[1], zu1 = x1 && x1.hinaus.zuschlagMonate && x1.hinaus.zuschlagAb <= rR.beginn ? x1.hinaus.zuschlag : 0;
    hh += `<div class="zrow sum" style="margin-top:6px"><span>Mehr im Monat, solange du länger arbeitest<small>Besoldung ${eur(aktivBrutto)}${zu1 ? " + Zuschlag " + eur(zu1) : ""} statt Pension ${eur(rR.brutto)} (brutto, ohne nicht ruhegehaltfähige Zulagen)</small></span><b>+${eur(aktivBrutto + zu1 - rR.brutto)}</b></div>`;
    // 2. Zuschlag
    const xm = X[X.length - 1], gg = xm.hinaus.gg;
    let zt;
    if (rR.satz >= H - 1e-9) zt = `Du hast den Höchstsatz schon an der Altersgrenze. Arbeitest du länger, bekommst du ab ${dat(rR.beginn)} jeden Monat <b>${eur(gg * num(w.hinausZuschlag) / 100)}</b> extra (${de(w.hinausZuschlag, 0)} % von ${eur(gg)} Grundgehalt).`;
    else if (xm.hinaus.zuschlagMonate) zt = `Höchstsatz erst beim Länger-Arbeiten: Zuschlag ca. <b>${eur(gg * num(w.hinausZuschlag) / 100)}</b> im Monat ab ${dat(xm.hinaus.zuschlagAb)}, bis dahin steigt die Pension.`;
    else zt = `Du erreichst den Höchstsatz auch mit +${maxJ} Jahren nicht. Dann gibt es keinen Zuschlag – dafür steigt deine Pension mit jedem Jahr (siehe Tabelle).`;
    hh += `<h4 class="sub">2. Der Zuschlag (§ 7a BBesG)${ix("hiZu", "Der Zuschlag ist eine Belohnung fürs Länger-Arbeiten: " + de(w.hinausZuschlag, 0) + " % deines Grundgehalts zusätzlich zur normalen Besoldung, jeden Monat. Er wird nur gezahlt, wenn du die " + de(H) + " % schon erreicht hast – ab dem Monat nach der Altersgrenze, oder wenn du den Höchstsatz erst später erreichst, ab dem Monat danach. Er ist nicht ruhegehaltfähig: Er erhöht deine spätere Pension nicht, er endet mit dem Ruhestand. Selten: weitere " + de(w.hinausZuschlagBes, 0) + " %, wenn die oberste Dienstbehörde deine Aufgabe als unaufschiebbar einstuft (§ 7a Abs. 2).")}</h4>${infoBox("hiZu")}<p class="note" style="margin-top:0">${zt}</p>`;
    // 3. Beförderung
    const bj = num(w.amtsJahre) || 2;
    hh += `<h4 class="sub">3. Beförderung in dieser Zeit${ix("hiBef", "Geprüft: Eine Beförderung während des Länger-Arbeitens zählt voll für die Pension, wenn du bei Beginn des Ruhestands mindestens " + bj + " Jahre im neuen Amt bist (§ 5 Abs. 3 BeamtVG). Für das Hinausschieben gibt es keine Sonderregel – die Monate zählen ganz normal mit. Bist du kürzer im Amt, wird die Pension aus dem Amt davor berechnet. Ausnahme: Du schaffst die " + bj + " Jahre wegen eines Dienstunfalls nicht (§ 5 Abs. 4). Mehr Besoldung (und einen höheren Zuschlag) gibt es sofort ab der Beförderung. Ein Beförderungsverbot wegen Alters oder Hinausschiebens gibt es beim Bund nicht, nur 1 Jahr Sperre nach der letzten Beförderung (§ 22 BBG); ob du befördert wirst, entscheidet der Dienstherr. Beispiel: Beförderung am 1.3.2032, Altersgrenze 1.5.2033 – an der Altersgrenze zählt sie noch nicht, mit 1 Jahr länger (Ruhestand 1.5.2034) schon. Auch die Erfahrungsstufen steigen weiter bis Stufe 8.")}</h4>${infoBox("hiBef")}
      <p class="note" style="margin-top:0">Damit eine Beförderung für die Pension zählt, muss sie spätestens an diesem Tag wirksam sein:</p>`;
    X.forEach((x, n) => { hh += `<div class="zrow"><span>${n ? "+" + n + " J." : "Altersgrenze"}: Ruhestand ${dat(x.beginn)}</span><b>${dat(P.iso(P.addYears(P.D(x.beginn), -bj)))}</b></div>`; });
    if (d.amtSeit && d.gruppeVorher && d.gruppe) {
      const zaehlt = P.iso(P.addYears(P.D(d.amtSeit), bj));
      if (zaehlt <= rR.beginn) hh += `<p class="note">Deine Beförderung nach ${esc(d.gruppe)} am ${dat(d.amtSeit)} zählt schon an der Altersgrenze für die Pension. ✓</p>`;
      else {
        const xz = X.find(x => x.beginn >= zaehlt);
        hh += `<p class="note">Deine Beförderung nach ${esc(d.gruppe)} am ${dat(d.amtSeit)} zählt erst bei einem Ruhestand ab ${dat(zaehlt)}.${xz ? ` Mit „${X.indexOf(xz) ? "+" + X.indexOf(xz) + " J." : ""}“ wäre sie dabei: Pension ${eur(xz.brutto)} statt ${eur(rR.brutto)}.` : " Das ist auch mit Länger-Arbeiten nicht zu schaffen."}</p>`;
      }
    } else hh += `<p class="note">Schon befördert? Trage unter Meine Daten → Dienst und Besoldung „Im jetzigen Amt seit“ und die Gruppe davor ein (Modus Experte), dann rechnet die App das für dich mit.</p>`;
    // 4. Antrag
    hh += `<h4 class="sub">4. Antrag und Frist</h4><p class="note" style="margin-top:0">Antrag spätestens ${w.hinausAntragMon} Monate vor der Altersgrenze (${dat(P.iso(P.addMonths(P.D(rR.beginn), -num(w.hinausAntragMon))))}), Musterantrag unter „Anträge“. Ein Datum wählst du oben bei „Länger arbeiten“.</p>
      <h4 class="sub">Altersteilzeit</h4><p class="note" style="margin-top:0">Beim Bund gibt es derzeit keine neue Altersteilzeit: Sie musste vor dem 1. 1. 2023 beginnen (§ 93 Abs. 3 BBG). Alternativen: normale Teilzeit oder Teilzeit beim Hinausschieben – dann gibt es zur gekürzten Besoldung einen Zuschlag aus der Pension, die dir zustünde (§ 7a Abs. 3 BBesG).</p>`;
  }
  $("tHinaus").innerHTML = hh;
  setSum("hinaus", rR.ok ? (rR.satz >= H - 1e-9 ? "Höchstsatz erreicht: +" + de(w.hinausZuschlag, 0) + " % Zuschlag, Beförderung, Frist" : "Satz " + de(rR.satz) + " % – länger arbeiten erhöht die Pension") : "");
  // Nebenverdienst und Hinzuverdienst
  const Z = r.hzv, ein = Math.max(0, num(d.hzvEink) || 0), oed = d.hzvOed === "Ja";
  const vor = P.hinzuverdienst(r, ein, Z.hg, w), nach = oed ? P.hinzuverdienst(r, ein, Z.hg1, w) : {grenze: Infinity, ruhen: 0, zahlbar: r.brutto, frei: Infinity};
  const endGG = d.gruppe ? P.grundgehalt(w, d.gruppe, 8) : 0, nvJahr = endGG * 12 * num(w.nebenVerguetung) / 100, nvStd = num(w.wochenStd) * num(w.nebenZeitAnteil) / 100;
  const anzJ = Z.vorRegel ? w.ruheAnzeigeJ : w.ruheAnzeigeJRegel;
  $("tHzv").innerHTML = `<h4 class="sub" style="margin-top:4px">1. Im Dienst (auch beim Länger-Arbeiten)${ix("nvDienst", "Nebentätigkeiten brauchen meist eine Genehmigung (§ 99 BBG). Sie wird in der Regel versagt, wenn sie mehr als ein Fünftel deiner Wochenarbeitszeit kostet oder alle Vergütungen zusammen über " + de(w.nebenVerguetung, 0) + " % deines Endgrundgehalts im Jahr liegen; Ausnahmen sind möglich. Ein Minijob ist genehmigungsfrei, muss aber " + w.minijobAnzeigeMon + " Monate vorher angezeigt werden. Ohne Genehmigung, aber mit Anzeige bei Bezahlung: schriftstellerische, wissenschaftliche, künstlerische und Vortragstätigkeit sowie Arbeit für Gewerkschaft oder Berufsverband (§ 100 BBG). Die Verwaltung eigenen Vermögens (z. B. Vermietung) ist frei.")}</h4>${infoBox("nvDienst")}
    <div class="tiles">${tile("Vergütung höchstens", endGG ? eur(nvJahr) : "–", endGG ? "im Jahr (" + de(w.nebenVerguetung, 0) + " % Endgrundgehalt " + d.gruppe + ")" : "Besoldungsgruppe fehlt")}${tile("Zeit höchstens", de(nvStd, 1) + " Std.", "pro Woche (1/5 von " + de(w.wochenStd, 0) + " Std.)")}</div>
    <h4 class="sub">2. Im Ruhestand${ix("hzvRuhe", "Grenze bis zur Altersgrenze: ruhegehaltfähige Dienstbezüge aus der Endstufe (mindestens das " + de(w.hzvA4Faktor, 1) + "-Fache von A 4) plus Familienzuschlag für Kinder. Bei Dienstunfähigkeit oder Schwerbehinderung vor der Altersgrenze nur " + de(H) + " % davon plus 14/12 der Minijob-Grenze. Was darüber liegt, wird von der Pension abgezogen, mindestens " + de(w.hzvMindest, 0) + " % der Pension bleiben (§ 53 BeamtVG). Ab der Altersgrenze zählt nur noch Arbeit im öffentlichen Dienst. Nicht angerechnet: Aufwandsentschädigungen, Werbungskosten, Jubiläumszuwendungen, schriftstellerische, wissenschaftliche, künstlerische und Vortragstätigkeit. Eine Rente wird extra nach § 55 angerechnet (Bereich „Gegenrechnung mit der Rente“).")}</h4>${infoBox("hzvRuhe")}` +
    tf("hzvEink", "Hinzuverdienst brutto (€/Monat)", "Arbeitslohn, Selbständigkeit, Gewerbe – Jahresbetrag ÷ 12", "z. B. 1500") + tf("hzvOed", "Im öffentlichen Dienst?", "z. B. Angestellter beim Bund, Land, Kommune", "", JN) +
    `<div class="tiles">${Z.vorRegel ? tile("Grenze bis zur Altersgrenze", eur(Z.hg), Z.nr3 ? "§ 53 Abs. 2 Nr. 3" : "§ 53 Abs. 2 Nr. 1") + tile("Frei dazuverdienen", eur(vor.frei), "pro Monat ohne Kürzung") : ""}${tile("Ab Altersgrenze " + dat(Z.regel), oed ? eur(Z.hg1) : "unbegrenzt", oed ? "Grenze für öffentlichen Dienst" : "Privatwirtschaft wird nicht angerechnet")}</div>` +
    (ein > 0 ? (Z.vorRegel ? `<div class="zrow"><span>Pension + Hinzuverdienst bis zur Altersgrenze<small>${eur(r.brutto)} + ${eur(ein)} − Grenze ${eur(Z.hg)}</small></span><b>${vor.ruhen ? "−" + eur(vor.ruhen) : "keine Kürzung"}</b></div><div class="zrow sum"><span>Pension bleibt</span><b>${eur(vor.zahlbar)}</b></div>` : "") +
      `<div class="zrow"><span>Ab der Altersgrenze</span><b>${nach.ruhen ? "−" + eur(nach.ruhen) + " → " + eur(nach.zahlbar) : "keine Kürzung"}</b></div>` : "") +
    `<h4 class="sub">3. Anzeigepflicht nach dem Dienst${ix("nvAnz", "Willst du im Ruhestand außerhalb des öffentlichen Dienstes etwas machen, das mit deiner Arbeit der letzten 5 Jahre zu tun hat (z. B. Zoll- oder Steuerberatung, Spedition), musst du das vorher anzeigen, möglichst 1 Monat vorher. Das gilt " + w.ruheAnzeigeJRegel + " Jahre nach Ruhestand ab der Altersgrenze, sonst " + w.ruheAnzeigeJ + " Jahre. Die Behörde kann die Tätigkeit untersagen, wenn dienstliche Interessen leiden (§ 105 BBG). Andere Jobs musst du nicht anzeigen.")}</h4>${infoBox("nvAnz")}<p class="note" style="margin-top:0">Bei dir: ${anzJ} Jahre ab Ruhestand, nur für Tätigkeiten mit Bezug zu deiner letzten Arbeit.</p>`;
  setSum("hzv", (endGG ? "im Dienst bis " + eur(nvJahr) + "/Jahr · " : "") + (Z.vorRegel ? "Ruhestand bis Altersgrenze " + eur(vor.frei) + "/Monat frei" : "ab Altersgrenze Privatwirtschaft unbegrenzt"));
  // Kaufkraft
  const inf = isNaN(num(d.infl)) ? num(w.inflation) : num(d.infl), anp = isNaN(num(d.infAnp)) ? (num(w.dynamik) || 2) : num(d.infAnp);
  const base = r.brutto / (r.dynFaktor || 1), baseN = r.netto / (r.dynFaktor || 1), y0 = jahreBis(r.beginn);
  const rowI = (lab, y) => { const nom = base * Math.pow(1 + anp / 100, y), real = nom / Math.pow(1 + inf / 100, y), nomN = baseN * Math.pow(1 + anp / 100, y), realN = nomN / Math.pow(1 + inf / 100, y);
    return `<div class="srow" style="grid-template-columns:minmax(0,1.2fr) repeat(3,minmax(0,1fr))"><span>${lab}</span><span>${de(nom, 0)} €</span><span>${de(real, 0)} €</span><span>${de(realN, 0)} €</span></div>`; };
  $("tInf").innerHTML = `<div class="grid2">${tf("infl", "Inflation pro Jahr (%)", "Annahme", de(num(w.inflation), 1))}${tf("infAnp", "Erhöhung Besoldung/Versorgung pro Jahr (%)", "Annahme", de(num(w.dynamik) || 2, 1))}</div>
    <div class="srow hd" style="grid-template-columns:minmax(0,1.2fr) repeat(3,minmax(0,1fr))"><span>Zeitpunkt</span><span>brutto</span><span>in heutigen €</span><span>netto heute €</span></div>
    ${rowI("Ruhestand " + r.beginn.slice(0, 4), y0)}${rowI("10 Jahre später", y0 + 10)}${rowI("20 Jahre später", y0 + 20)}
    <p class="note">„In heutigen Euro“ heißt: so viel kannst du dir davon kaufen, gemessen an heutigen Preisen. Steigen Besoldung und Versorgung so stark wie die Preise, bleibt die Kaufkraft gleich. Netto vereinfacht mit heutiger Abzugsquote.</p>`;
  setSum("inf", "mit " + de(inf, 1) + " % Inflation: " + de(base * Math.pow(1 + anp / 100, y0) / Math.pow(1 + inf / 100, y0), 0) + " € in heutigem Geld");
  if (offenUndSichtbar("szen")) renderSzen(r); else setSum("szen", (state.szen || []).length ? state.szen.length + " gespeichert" : "verschiedene Annahmen nebeneinander");
  if (sichtbar("fristen")) renderFristen(r, rR);
  renderErinn(r, rR); renderPlausi();
  if (sichtbar("netto")) renderNetto(r);
  if (offenUndSichtbar("vors")) renderVors(r);
  if (sichtbar("frei")) renderFrei(r);
  if (sichtbar("gegen")) renderGegen(r);
  if ($("wegeD").open) renderWege(r);
  if (sichtbar("antr")) renderAntr(r);
  if (sichtbar("vst")) renderVst(r);
}


// ---------- Erinnerungen: fällige Termine oben auf der Startseite
function renderErinn(r, rR) {
  const el = $("erinn"); if (!el) return;
  if (!state.erledigt) state.erledigt = {};
  const heute = todayIso(), bis = P.iso(P.addMonths(P.D(heute), 3));
  const L = fristenL(r, rR).filter(x => x.d >= heute && x.d <= bis && !state.erledigt[x.n + "|" + x.d] && !/Ruhestands$|Jubiläum|Stufe|Kind/.test(x.n)).slice(0, 3);
  el.innerHTML = L.length ? `<details class="plaus erinD"${state.erinOffen ? " open" : ""}><summary>⏰ ${L.length === 1 ? "1 Termin" : L.length + " Termine"} fällig</summary>` + L.map((x, i) => { const t = erinText(x.n); return `<div class="erin"><span><b>${esc(x.n)}</b>${t ? `<button class="ib sm" data-erinfo="${i}" aria-label="Was ist gemeint?">i</button>` : ""}<small>${x.k === "jetzt" ? "am besten jetzt" : "fällig " + dat(x.d)}</small></span><button class="btn small" data-erl="${esc(x.n + "|" + x.d)}">Erledigt</button></div>${t ? `<p class="info" id="erinfo-${i}" hidden>${esc(t)}</p>` : ""}`; }).join("") + `</details>` : "";
  const dd = el.querySelector("details"); if (dd) dd.addEventListener("toggle", () => { state.erinOffen = dd.open; });
}
// Versorgungslücke: Ruhegehaltssatz erreicht den Höchstsatz nicht
function hatLuecke(r) { return !!(r && r.ok && num(r.satzRoh) < num(W().hoechstsatz) - 0.005); }
// Was ist mit dem Termin gemeint, was ist zu tun?
function erinText(n) {
  const w = W();
  const T = [
    [/Renteninformation/, "Die Deutsche Rentenversicherung schickt dir jedes Jahr eine Renteninformation per Post. Prüfen: 1. Den Betrag „Höhe Ihrer künftigen Regelaltersrente“ unter Meine Daten → Gesetzliche Rente eintragen, damit die Anrechnung auf die Pension (§ 55 BeamtVG) stimmt. 2. Ob im Versicherungsverlauf alle Zeiten stehen: Ausbildung, Arbeit vor dem Beamtenverhältnis, Wehrdienst, Kindererziehung. 3. Ob freiwillige Beiträge gebucht sind. Fehlt etwas: Kontenklärung beantragen."],
    [/Versorgungsauskunft/, "Eine schriftliche Auskunft deiner Versorgungsdienststelle, wie hoch deine Pension nach heutigem Stand wäre – mit allen anerkannten Zeiten (§ 49 Abs. 10 BeamtVG). Du kannst sie jederzeit beantragen. Prüfen: Stimmen Dienstzeiten, Vordienstzeiten, Teilzeit, Besoldungsgruppe und Ruhegehaltssatz mit der App überein? Abweichungen klären lassen. Musterantrag unter „Anträge und Vorlagen“."],
    [/Vorabentscheidung/, "Verbindliche Entscheidung, welche Zeiten vor dem jetzigen Dienst (Ausbildung, Bundeswehr, Landesdienst, Arbeitnehmerzeit) für die Pension zählen (§ 49 Abs. 2 BeamtVG). Je früher, desto leichter findest du die Nachweise: Zeugnisse, Dienstzeitbescheinigung der Bundeswehr, Arbeitsverträge. Musterantrag unter „Anträge und Vorlagen“."],
    [/Antrag auf Ruhestand/, "Wer vor der Altersgrenze gehen will (Antrag ab " + w.antragsalter + " oder mit Schwerbehinderung), braucht einen schriftlichen Antrag auf dem Dienstweg. Empfehlung: " + w.fristAntragMon + " Monate vorher, damit die Versorgung rechtzeitig festgesetzt ist. Vorher Versorgungsauskunft einholen und den Abschlag prüfen. Musterantrag unter „Anträge und Vorlagen“."],
    [/Hinausschieben/, "Wer länger arbeiten will, stellt den Antrag spätestens " + w.hinausAntragMon + " Monate vor der Altersgrenze auf dem Dienstweg (§ 53 BBG). Die Behörde entscheidet nach dienstlichem Interesse. Was es bringt, steht unter „Länger arbeiten und Altersteilzeit“."],
    [/PKV/, "Im Ruhestand zahlt die Beihilfe " + de(num(w.bhRuhe), 0) + " % statt " + de(num(w.bhAktiv), 0) + " %. Deine PKV muss dann weniger abdecken – den Tarif rechtzeitig anpassen lassen. Beantragst du das innerhalb von 6 Monaten nach dem Wechsel, gibt es keine neue Gesundheitsprüfung (§ 199 Abs. 2 VVG). Die PKV anschreiben und die Urkunde über den Ruhestand beilegen."],
    [/Kontenklärung/, "Bei der Deutschen Rentenversicherung Lücken im Versicherungsverlauf klären lassen (Antrag V0100), z. B. Schule ab 17, Ausbildung, Wehrdienst, Kindererziehung. Wichtig für die Rentenhöhe und für die 45-Jahre-Regel."],
    [/Rentenantrag/, "Die gesetzliche Rente kommt nicht automatisch: Antrag etwa " + w.fristRenteMon + " Monate vor Rentenbeginn bei der Deutschen Rentenversicherung stellen. Den Rentenbezug musst du deiner Versorgungsdienststelle melden (§ 62 BeamtVG), weil die Rente angerechnet werden kann (§ 55)."]
  ];
  const f = T.find(([re]) => re.test(n)); return f ? f[1] : "";
}
document.addEventListener("click", e => { const ib = e.target.closest("[data-erinfo]"); if (ib) { e.preventDefault(); e.stopPropagation(); const p = $("erinfo-" + ib.dataset.erinfo); if (p) p.hidden = !p.hidden; } }, true);
document.addEventListener("click", e => { const b = e.target.closest("[data-erl]"); if (!b) return; if (!state.erledigt) state.erledigt = {}; state.erledigt[b.dataset.erl] = todayIso(); persist(); render(); toast("Als erledigt markiert."); });

// ---------- Plausibilitätsprüfung der Eingaben
function plausi() {
  const d = state.daten, P2 = [], heute = todayIso(), D = x => x ? P.D(x) : null, J = (a, b) => (P.D(b) - P.D(a)) / (365.25 * 86400000);
  if (d.geburt && (d.geburt > P.iso(P.addYears(P.D(heute), -16)) || d.geburt < "1940-01-01")) P2.push("Geburtsdatum " + dat(d.geburt) + " wirkt unwahrscheinlich.");
  if (d.geburt && d.eintritt && J(d.geburt, d.eintritt) < 16) P2.push("Beginn Beamtenverhältnis liegt vor deinem 16. Geburtstag.");
  if (d.eintritt && d.eintritt > heute) P2.push("Beginn Beamtenverhältnis liegt in der Zukunft.");
  if (d.stufeSeit && d.stufeSeit > heute) P2.push("„Stufe seit“ liegt in der Zukunft.");
  if (d.stufeSeit && d.eintritt && d.stufeSeit < d.eintritt && num(d.stufe) > 1) P2.push("„Stufe seit“ liegt vor dem Beginn des Beamtenverhältnisses.");
  if (d.amtSeit && d.eintritt && d.amtSeit < d.eintritt) P2.push("„Im jetzigen Amt seit“ liegt vor dem Beginn des Beamtenverhältnisses.");
  if (d.amtSeit && d.amtSeit > heute) P2.push("„Im jetzigen Amt seit“ liegt in der Zukunft – trag es erst nach der Beförderung ein.");
  const gi = g => (P.GRUPPEN || []).indexOf(g);
  if (d.eintrittsamt && d.gruppe && gi(d.eintrittsamt) > gi(d.gruppe) && gi(d.gruppe) >= 0) P2.push("Eintrittsamt " + d.eintrittsamt + " ist höher als die jetzige Gruppe " + d.gruppe + ".");
  if (d.gruppeVorher && d.gruppe && gi(d.gruppeVorher) >= gi(d.gruppe) && gi(d.gruppe) >= 0) P2.push("„Besoldungsgruppe vorher“ ist nicht niedriger als " + d.gruppe + ".");
  [["lehre", "Ausbildung"], ["bw", "Bundeswehr"], ["land", "Landesdienst"], ["ad", "Arbeitnehmer im öffentlichen Dienst"]].forEach(([k, n]) => {
    const v = d[k + "Von"], b = d[k + "Bis"];
    if (v && b && b < v) P2.push(n + ": „bis“ liegt vor „von“.");
    if (v && d.geburt && J(d.geburt, v) < 14) P2.push(n + " beginnt vor deinem 14. Geburtstag.");
    if (b && b > heute && k !== "ad") P2.push(n + ": Ende liegt in der Zukunft.");
  });
  (d.teilzeit || []).forEach((t, i) => { if (t.von && t.bis && t.bis < t.von) P2.push("Teilzeit " + (i + 1) + ": „bis“ liegt vor „von“."); if (t.von && d.eintritt && t.von < d.eintritt) P2.push("Teilzeit " + (i + 1) + " beginnt vor dem Beamtenverhältnis."); });
  (d.kids || []).forEach((c, i) => { if (c.geb && d.geburt && J(d.geburt, c.geb) < 14) P2.push("Kind " + (i + 1) + ": Geburtsdatum passt nicht zu deinem."); if (c.geb && c.geb > heute) P2.push("Kind " + (i + 1) + ": Geburtsdatum in der Zukunft."); });
  if (num(d.pkvHeute) > 0 && (num(d.pkvHeute) < 40 || num(d.pkvHeute) > 1500)) P2.push("PKV-Beitrag " + eur(num(d.pkvHeute)) + " im Monat wirkt ungewöhnlich (nur dein Anteil, ohne Familie).");
  if (num(d.renteBetrag) > 3500) P2.push("Rente " + eur(num(d.renteBetrag)) + " im Monat wirkt sehr hoch – Betrag aus der Renteninformation eintragen.");
  if (num(d.hzvEink) > 15000) P2.push("Hinzuverdienst " + eur(num(d.hzvEink)) + " im Monat – bitte Monatsbetrag eintragen, nicht Jahresbetrag.");
  if (d.partnerGeb && d.eheSeit && J(d.partnerGeb, d.eheSeit) < 16) P2.push("„Verheiratet seit“ passt nicht zum Geburtsdatum des Partners.");
  const r = aktuell(); if (r.ok && r.dienst && r.dienst.jahre > 52) P2.push("Mehr als 52 Dienstjahre – sind Zeiten doppelt eingetragen?");
  return P2;
}
function renderPlausi(imSheet) {
  const L = plausi(), html = L.length ? `<details class="plaus"><summary>⚠ ${L.length === 1 ? "1 Eingabe" : L.length + " Eingaben"} bitte prüfen</summary><ul>${L.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${imSheet ? "" : `<button class="btn small" data-open-dat>Meine Daten öffnen</button>`}</details>` : "";
  if (imSheet) return html;
  if ($("plausi")) $("plausi").innerHTML = html;
  return html;
}
document.addEventListener("click", e => { if (e.target.closest("[data-open-dat]")) { e.preventDefault(); $("datBtn").click(); } });

// ---------- Netto-Vergleich: letztes Gehalt gegen Pension (in heutigem Geld)
function renderNetto(r) {
  const w = W(), d = state.daten, dyn = r.dynFaktor || 1, PK = pkvSchaetzung(w), jahr = +r.beginn.slice(0, 4);
  const aB = (r.summe + (r.fzKinder || 0)) / dyn, pB = r.brutto / dyn;
  const pkA = PK ? PK.heute : 0, pkR = num(r.pkv) || 0;
  const eff = Object.assign({}, datenEff());
  const sA = P.steuerRechnen(aB, jahr, Object.assign({}, eff, {aktiv: true, pkv: pkA}), w), sP = P.steuerRechnen(pB, jahr, Object.assign({}, eff, {pkv: pkR}), w);
  const nA = aB - sA.monat - pkA, nP = pB - sP.monat - pkR, q = nA > 0 ? nP / nA * 100 : 0;
  const col = "grid-template-columns:minmax(0,1.4fr) repeat(2,minmax(0,1fr))";
  const row = (l, a, b, cls) => `<div class="srow${cls ? " " + cls : ""}" style="${col}"><span>${l}</span><span>${a}</span><span>${b}</span></div>`;
  $("tNetto").innerHTML = `<p class="note" style="margin-top:0">Dein letztes Gehalt vor dem Ruhestand und deine Pension, beides in heutigem Geld.${infoBtnT("nettoV", "Gehalt: ruhegehaltfähige Dienstbezüge im letzten Amt und der Stufe beim Ruhestand plus Familienzuschlag für Kinder, ohne Zulagen, die nicht ruhegehaltfähig sind (z. B. Wechselschicht, Erschwernis). Steuer als Beamter: Arbeitnehmer-Pauschbetrag " + eur(num(w.wkAN)).replace(",00", "") + " statt Versorgungsfreibetrag. PKV: aktiv mit " + (PK ? de(PK.bhA, 0) : "50") + " % Beihilfe, im Ruhestand mit " + de(num(w.bhRuhe), 0) + " % – deshalb wird der Beitrag kleiner. Keine Sozialabgaben, wie bei Beamten üblich.")}</p>
    ${row("", "<b>Gehalt</b>", "<b>Pension</b>", "hd")}
    ${row("Brutto", eur(aB), eur(pB))}
    ${row("Steuern (ESt, Soli, KiSt)", "−" + eur(sA.monat), "−" + eur(sP.monat))}
    ${row("PKV-Beitrag" + (PK ? "" : " <small>(nicht eingetragen)</small>"), pkA ? "−" + eur(pkA) : "–", pkR ? "−" + eur(pkR) : "–")}
    ${row("<b>Netto</b>", "<b>" + eur(nA) + "</b>", "<b>" + eur(nP) + "</b>", "sum")}
    <div class="tiles">${tile("Du behältst", de(q, 0) + " %", "deines Nettogehalts")}${tile("Weniger netto", eur(Math.max(0, nA - nP)), "pro Monat")}</div>
    ${PK ? "" : `<p class="note">Tipp: Trag deinen PKV-Beitrag unter Meine Daten ein – im Ruhestand sinkt er wegen der höheren Beihilfe, das macht den Vergleich genauer.</p>`}`;
  setSum("netto", "du behältst ca. " + de(q, 0) + " % deines Nettogehalts");
}
const infoBtnT = (k, t) => { INFO[k] = t; return infoBtn(k) + infoBox(k); };

// ---------- Mehrere Profile (z. B. für Partner oder Kollegen)
function profInit() { if (!Array.isArray(state.profile) || !state.profile.length) { state.profile = [{}]; state.pIdx = 0; } if (!(state.pIdx >= 0 && state.pIdx < state.profile.length)) state.pIdx = 0; }
function profName(i) { const p = i === state.pIdx ? {daten: state.daten} : state.profile[i] || {}; return (p.daten && p.daten.name) || "Profil " + (i + 1); }
function profSave() { profInit(); state.profile[state.pIdx] = {}; }
function profWechsel(i) {
  profInit(); if (i === state.pIdx) return;
  state.profile[state.pIdx] = {daten: state.daten, auswahl: state.auswahl, szen: state.szen, erledigt: state.erledigt};
  const p = state.profile[i] || {};
  state.daten = p.daten || {teilzeit: []}; state.auswahl = p.auswahl || {art: "regel", wunsch: "", duDienst: "Nein", duQual: "Nein"}; state.szen = p.szen || []; state.erledigt = p.erledigt || {};
  if (!Array.isArray(state.daten.teilzeit)) state.daten.teilzeit = [];
  state.profile[i] = {}; state.pIdx = i; persist(); fillDaten(); render(); toast("Profil „" + profName(i) + "“ geladen.");
}
function profHtml() {
  profInit();
  const opts = state.profile.map((_, i) => `<option value="${i}"${i === state.pIdx ? " selected" : ""}>${esc(profName(i))}</option>`).join("");
  return `<div class="prof"><span class="lt">Profil${infoBtn("profil")}</span><select id="profSel" aria-label="Profil wählen">${opts}</select><button class="btn small" id="profNeu">+ Neu</button>${state.profile.length > 1 ? `<button class="btn small" id="profDel" aria-label="Profil löschen">✕</button>` : ""}</div>${infoBox("profil")}`;
}
document.addEventListener("change", e => { if (e.target.id === "profSel") profWechsel(+e.target.value); });
document.addEventListener("click", e => {
  if (e.target.id === "profNeu") { profInit(); state.profile.push({}); profWechsel(state.profile.length - 1); }
  else if (e.target.id === "profDel") confirmDlg("Profil „" + profName(state.pIdx) + "“ mit allen Daten löschen?", "Löschen", () => {
    const i = state.pIdx, n = state.profile.length; state.profile.splice(i, 1); const j = Math.max(0, Math.min(i, state.profile.length - 1));
    const p = state.profile[j] || {}; state.daten = p.daten || {teilzeit: []}; state.auswahl = p.auswahl || {art: "regel"}; state.szen = p.szen || []; state.erledigt = p.erledigt || {};
    state.profile[j] = {}; state.pIdx = j; persist(); fillDaten(); render(); toast(n > 1 ? "Profil gelöscht." : "");
  });
});


// ---------- Pensionsaufbesserung: private Vorsorge (Beispielrechnungen, keine Anlageberatung)
function sparEnde(monat, jahre, renditeP) { const i = renditeP / 100 / 12, n = Math.round(jahre * 12); if (n <= 0) return 0; return i ? monat * (Math.pow(1 + i, n) - 1) / i : monat * n; }
function entnahme(k, jahre, renditeP) { const i = renditeP / 100 / 12, n = jahre * 12; return i ? k * i / (1 - Math.pow(1 + i, -n)) : k / n; }
function renderVors(r) {
  const w = W(), d = state.daten, heute = todayIso();
  const B = num(d.vBeitrag) > 0 ? num(d.vBeitrag) : 100, R = isNaN(num(d.vRendite)) || d.vRendite === undefined || d.vRendite === "" ? num(w.vorsRendite) : num(d.vRendite);
  const inf = isNaN(num(d.infl)) ? num(w.inflation) : num(d.infl), ent = num(w.vorsEntnahmeJahre) || 20, rE = Math.min(R, 3);
  const alter = d.geburt ? (P.D(heute) - P.D(d.geburt)) / (365.25 * 86400000) : 40, ruAlter = alter + jahreBis(r.beginn), n = Math.max(0, jahreBis(r.beginn));
  const real = (x, j) => x / Math.pow(1 + inf / 100, j);
  const steuerQ = num(w.abgeltung) / 100 * (1 - num(w.teilfreistellung) / 100);
  const etf = j => { const k = sparEnde(B, j, R), ein = B * 12 * j, netto = k - Math.max(0, k - ein) * steuerQ; return {k, ein, netto}; };
  let h = `<p class="note" style="margin-top:0"><b>Nur zur Orientierung – keine Anlage- oder Steuerberatung.</b> Beispielrechnungen mit festen Annahmen, echte Renditen schwanken. Vor einem Abschluss unabhängig beraten lassen (z. B. Verbraucherzentrale).${infoBtnT("vorsAll", "Alle Beträge werden in heutigem Geld gezeigt, also abzüglich " + de(inf, 1) + " % Inflation pro Jahr (änderbar unter „Kaufkraft“). Die Auszahlung rechnet mit " + ent + " Jahren Entnahme und " + de(rE, 1) + " % Rendite in dieser Zeit. Steuern sind vereinfacht. Die Pension allein deckt meist 65–75 % des letzten Nettos – private Vorsorge schließt diese Lücke.")}</p>
    <div class="grid2">${tf("vBeitrag", "Monatlicher Beitrag (€)", "für alle Beispiele", "100")}${tf("vRendite", "Rendite pro Jahr (%)", "Annahme, z. B. Aktien-ETF", de(num(w.vorsRendite), 1))}</div>`;
  // 1. Früher angefangen?
  const starts = [25, 30, 35, 40, 45, 50, 55].filter(a => a < ruAlter - 1);
  const col = "grid-template-columns:minmax(0,1.1fr) repeat(3,minmax(0,1fr))";
  h += `<h4 class="sub">1. Was bringt ein früher Start?${infoBtnT("vorsStart", "So viel hättest du bei deinem Ruhestand mit " + eur(B) + " im Monat in einem Aktien-ETF mit " + de(R, 1) + " % Rendite – je nachdem, mit welchem Alter du angefangen hättest. Der Zinseszins macht den Unterschied: Wer 10 Jahre früher anfängt, hat oft doppelt so viel. Die markierte Zeile ist dein Start ab heute.")}</h4>
    <div class="srow hd" style="${col}"><span>Start mit</span><span>eingezahlt</span><span>Vermögen*</span><span>pro Monat*</span></div>`;
  const zeile = (lab, j, cur) => { const e = etf(j), kr = real(e.netto, j), m = entnahme(kr, ent, rE); return `<div class="srow${cur ? " cur" : ""}" style="${col}"><span>${lab}</span><span>${de(e.ein, 0)} €</span><span>${de(kr, 0)} €</span><span>${de(m, 0)} €</span></div>`; };
  starts.filter(a => a < alter - 0.5).forEach(a => { h += zeile(a + " J.", ruAlter - a, false); });
  h += n > 0.5 ? zeile("heute (" + Math.floor(alter) + ")", n, true) : "";
  h += `<p class="note">* nach Abgeltungsteuer, in heutigem Geld; „pro Monat“ = Auszahlung über ${ent} Jahre ab dem Ruhestand.</p>`;
  // 2. Modelle
  h += `<h4 class="sub">2. Modelle im Überblick</h4>`;
  const M = (id, titel, kurz, inhalt) => `<details class="opt vm"${state.offen["vm_" + id] ? " open" : ""} data-vm="${id}"><summary><b>${titel}</b><small>${kurz}</small></summary>${inhalt}</details>`;
  // ETF
  const e0 = etf(n), kr0 = real(e0.netto, n);
  h += M("etf", "ETF-Sparplan (Depot)", "flexibel, günstig, Kursschwankungen", `<p class="note" style="margin-top:4px">Breit gestreuter Aktien-Indexfonds (z. B. Welt-Index), monatlich besparbar ab wenigen Euro, jederzeit verfügbar. Kosten meist unter 0,3 % im Jahr. Gewinne kosten Abgeltungsteuer (bei Aktienfonds sind ${de(w.teilfreistellung, 0)} % steuerfrei), ${de(w.sparerPB, 0)} € Sparerpauschbetrag pro Jahr. Risiko: Kurseinbrüche, daher eher für 10+ Jahre.</p>
    <div class="tiles">${tile("Bis zum Ruhestand", eur(kr0), "nach Steuer, heutiges Geld")}${tile("Entnahme", eur(entnahme(kr0, ent, rE)), "pro Monat über " + ent + " Jahre")}</div>`);
  // Altersvorsorgedepot
  const nK = kinderHeute(), E = B * 12, gz = Math.min(E, num(w.avdGrenze1)) * num(w.avdSatz1) / 100 + Math.max(0, Math.min(E, num(w.avdGrenze2)) - num(w.avdGrenze1)) * num(w.avdSatz2) / 100;
  const kz = nK * Math.min(E, num(w.avdKindMax)), nA = Math.max(0, n - Math.max(0, num(w.avdStartJahr) - +heute.slice(0, 4)));
  const kA = sparEnde((Math.min(E, num(w.avdGrenze2)) + gz + kz) / 12, nA, R - num(w.avdKosten)) + sparEnde(Math.max(0, E - num(w.avdGrenze2)) / 12, nA, R - num(w.avdKosten));
  h += M("avd", "Altersvorsorgedepot (neu ab " + w.avdStartJahr + ")", "Staat legt bis " + eur(num(w.avdGrenze1) * num(w.avdSatz1) / 100 + (num(w.avdGrenze2) - num(w.avdGrenze1)) * num(w.avdSatz2) / 100).replace(",00", "") + " im Jahr dazu", `<p class="note" style="margin-top:4px">Nachfolger der Riester-Rente (Altersvorsorgereformgesetz, ab 1. 1. ${w.avdStartJahr}). Auch Beamte sind förderberechtigt – dafür willigst du beim Dienstherrn in die Datenübermittlung ein. Zulage: ${de(w.avdSatz1, 0)} Cent je Euro bis ${de(w.avdGrenze1, 0)} € Eigenbeitrag im Jahr, ${de(w.avdSatz2, 0)} Cent je Euro bis ${de(w.avdGrenze2, 0)} €; Kinderzulage 1 € je Euro bis ${de(w.avdKindMax, 0)} € je Kind mit Kindergeld; Bonus ${de(w.avdEinsteiger, 0)} € für Einsteiger unter 25. Anlage in Fonds/ETF möglich, Standardprodukt mit höchstens ${de(w.avdKosten, 0)} % Kosten. Auszahlung erst im Alter (z. B. Auszahlplan bis 85), dann voll steuerpflichtig. Details regelt noch eine Verordnung.</p>
    <div class="tiles">${tile("Deine Zulage", eur(gz + kz), "pro Jahr bei " + eur(E).replace(",00", "") + " Eigenbeitrag" + (nK ? " (mit " + nK + (nK === 1 ? " Kind)" : " Kindern)") : ""))}${tile("Bis zum Ruhestand", nA > 0 ? eur(real(kA, n)) : "–", nA > 0 ? "inkl. Zulagen, heutiges Geld, vor Steuer" : "Start erst " + w.avdStartJahr)}</div>
    <p class="note">Am meisten bringt der Staat bei kleinen Beiträgen: bis ${de(w.avdGrenze1, 0)} € im Jahr (${de(num(w.avdGrenze1) / 12, 0)} € im Monat) gibt es 50 % dazu.</p>`);
  // Riester
  h += M("riester", "Riester-Rente (Bestand)", "keine neuen Verträge mehr ab " + w.avdStartJahr, `<p class="note" style="margin-top:4px">Bestehende Verträge laufen weiter. Du kannst sie ins neue Altersvorsorgedepot wechseln, ohne Zulagen zurückzuzahlen – vorher Kosten des Wechsels prüfen. Beamte waren und bleiben förderberechtigt. Tipp: Prüfen, ob die Zulagen jedes Jahr wirklich ankommen (Zulagenantrag bzw. Dauerzulagenantrag).</p>`);
  // Freiwillige gesetzliche Rente
  const rvB = Math.max(num(w.rvMinBeitrag), Math.min(num(w.rvMaxBeitrag), B)), ep = rvB * 12 / (num(w.rvSatz) / 100 * num(w.rvDurchschnitt)), jR = Math.floor(n);
  const renteM = ep * jR * num(w.rentenwert);
  h += M("grv", "Freiwillige Beiträge zur gesetzlichen Rente", "bleibt bei der Pension anrechnungsfrei", `<p class="note" style="margin-top:4px">Auch Beamte dürfen freiwillig einzahlen (§ 7 SGB VI): ${eur(num(w.rvMinBeitrag))} bis ${eur(num(w.rvMaxBeitrag))} im Monat, jederzeit änderbar. Vorteil: Die Rente aus freiwilligen Beiträgen wird <b>nicht</b> auf die Pension angerechnet (§ 55 BeamtVG), sie ist lebenslang, steigt mit den Rentenerhöhungen und hat Hinterbliebenenschutz. Voraussetzung für eine Rente: mindestens 5 Jahre Beiträge (Wartezeit) – frühere Zeiten aus Ausbildung oder Bundeswehr zählen mit. Die Rente ist größtenteils steuerpflichtig.</p>
    <div class="tiles">${tile("Beitrag", eur(rvB), rvB !== B ? "auf Mindest-/Höchstbeitrag gesetzt" : "pro Monat")}${tile("Rente dafür", jR > 0 ? "ca. " + eur(renteM) : "–", jR > 0 ? "pro Monat nach " + jR + " Jahren, heutige Werte" : "")}</div>
    ${jR > 0 && jR < 5 ? `<p class="note warn">Weniger als 5 Jahre: Rente nur, wenn du mit früheren Zeiten auf 60 Monate kommst.</p>` : ""}`);
  // Rürup
  let rr = "";
  try {
    const dyn = r.dynFaktor || 1, aB = (r.summe + (r.fzKinder || 0)) / dyn, PK = pkvSchaetzung(w), eff = Object.assign({}, datenEff(), {aktiv: true, pkv: PK ? PK.heute : 0});
    const st = P.steuerRechnen(aB, +heute.slice(0, 4), eff, w), zve = st.zve || 0, grenz = zve > 0 ? (P.tarif(zve + 1200, w) - P.tarif(zve, w)) / 1200 : 0;
    const maxAbz = Math.max(0, num(w.ruerupMax) - aB * 12 * num(w.rvSatz) / 100);
    rr = `<div class="tiles">${tile("Absetzbar bis", eur(maxAbz).replace(",00", ""), "pro Jahr (Höchstbetrag minus " + de(w.rvSatz, 1) + " % deiner Besoldung)")}${tile("Steuer sparst du", "ca. " + de(grenz * 100, 0) + " %", "von jedem eingezahlten Euro (" + eur(E * grenz).replace(",00", "") + " bei " + eur(E).replace(",00", "") + "/Jahr)")}</div>`;
  } catch (e) { rr = ""; }
  h += M("ruerup", "Basisrente (Rürup)", "Steuervorteil jetzt, Steuer später", `<p class="note" style="margin-top:4px">Beiträge sind als Sonderausgaben absetzbar (§ 10 Abs. 3 EStG, ${eur(num(w.ruerupMax)).replace(",00", "")} im Jahr). Bei Beamten wird der Höchstbetrag um einen gedachten Rentenbeitrag von ${de(w.rvSatz, 1)} % der Besoldung gekürzt. Nachteile: nicht kündbar, nicht vererbbar (nur Hinterbliebenenschutz), nur als lebenslange Rente, später steuerpflichtig. Lohnt sich vor allem bei hohem Steuersatz.</p>${rr}`);
  // Private Rentenversicherung
  h += M("prv", "Private Rentenversicherung", "Sicherheit oder Fonds, oft teuer", `<p class="note" style="margin-top:4px">Klassisch mit Garantie (niedrige Verzinsung) oder fondsgebunden. Vorteil: lebenslange Rente, Langlebigkeitsschutz. Nachteil: Abschluss- und Verwaltungskosten fressen oft 1–2 % Rendite. Steuer: Rente nur mit dem Ertragsanteil (z. B. 17 % ab 67), Kapitalauszahlung nach 12 Jahren und ab 62 nur zur Hälfte steuerpflichtig. Vor Abschluss Effektivkosten vergleichen.</p>`);
  // Immobilie
  h += M("immo", "Eigene Immobilie und Sondertilgung", "mietfrei wohnen als „Rente“", `<p class="note" style="margin-top:4px">Wer im Ruhestand schuldenfrei wohnt, spart die Miete – oft der größte Ausgabenposten. Sondertilgungen vor dem Ruhestand senken Zinsen und machen dich früher schuldenfrei. Bausparen sichert Zinsen für später. Instandhaltung (ca. 1 % des Hauswerts im Jahr) einplanen. Mit Wohn-Riester bzw. dem neuen Altersvorsorgedepot kann geförderte Vorsorge auch in die Tilgung fließen.</p>`);
  h += `<p class="note">Faustregel: zuerst Notgroschen (3 Monatsgehälter), dann Zulagen mitnehmen (Altersvorsorgedepot mit kleinem Beitrag), dann ETF für den Rest. Freiwillige Rentenbeiträge lohnen sich besonders, wenn schon Rentenzeiten da sind.</p>`;
  $("tVors").innerHTML = h;
  $("tVors").querySelectorAll("details[data-vm]").forEach(x => x.addEventListener("toggle", () => { state.offen["vm_" + x.dataset.vm] = x.open; persist(); }));
  setSum("vors", "z. B. " + de(B, 0) + " €/Monat ab heute: ca. " + de(entnahme(kr0, ent, rE), 0) + " € im Monat extra");
}


// ---------- Datenschutzhinweis (einmal beim ersten Öffnen, später unter ⚙)
// 2.43: bewusst keine Kontaktdaten (Thomas): private Bereitstellung, Nutzung in eigener Verantwortung
function dsHtml() {
  const art = !!(window.claude && window.claude.use);
  const H = t => `<b style="display:block;margin:10px 0 2px">${t}</b>`;
  return `<b>Datenschutz – kurz gesagt</b>
    <ul style="margin:8px 0 0 18px;padding:0">
    <li>${art ? "Deine Eingaben werden auf diesem Gerät und in <b>deinem eigenen Claude-Konto</b> gespeichert. Niemand sonst sieht sie." : "Deine Eingaben werden <b>nur auf diesem Gerät</b> gespeichert. Niemand sonst sieht sie."}</li>
    <li><b>Keine Weitergabe</b>, keine Cookies, kein Tracking, keine Werbung.</li>
    <li>PDFs, Anträge und Sicherungen verlassen das Gerät nur, wenn du sie selbst teilst – dafür bist <b>du selbst verantwortlich</b>.</li>
    <li>Private App ohne Betreiber: Nutzung <b>in eigener Verantwortung</b>. Schätzung ohne Gewähr, keine Rechts-, Steuer- oder Anlageberatung.</li></ul>
    <details style="margin-top:10px"><summary style="font-weight:700;color:var(--navy2)">Datenschutzerklärung ausführlich</summary><div style="font-size:14px">
    ${H("1. Private App – Nutzung in eigener Verantwortung")}Diese App ist ein privates, kostenloses Hilfsmittel ohne Gewinnabsicht und kein Angebot des Dienstherrn. Es gibt keinen Betreiber, der deine Daten erhält, speichert oder auswertet – alles bleibt bei dir. Wer die App herunterlädt, öffnet und nutzt, tut das freiwillig und <b>in eigener Verantwortung</b>: für alles, was er einträgt, sichert, löscht, ausdruckt oder an andere weitergibt.${art ? " Die App läuft in Claude (Anthropic). Für die Speicherung in deinem Claude-Konto ist Anthropic zuständig; dort gilt dessen Datenschutzerklärung." : ""}
    ${H("2. Welche Daten und wofür?")}Was du einträgst: z. B. Name, Anschrift, Geburtsdatum, Dienstzeiten, Besoldung, Familie, Kinder, Rente, PKV und gegebenenfalls Schwerbehinderung oder Dienstunfähigkeit (Gesundheitsdaten). Die Daten dienen nur dazu, deine Versorgung zu berechnen und auf Wunsch PDFs und Anträge zu erstellen. Pflicht ist keine Angabe.
    ${H("3. Wo werden sie gespeichert?")}${art ? "Im Speicher dieses Geräts und in deinem Claude-Konto, damit deine Daten auf deinen Geräten gleich sind." : "Ausschließlich im Speicher dieses Browsers bzw. der installierten App (localStorage) auf deinem Gerät."} Die Berechnung läuft vollständig auf dem Gerät. Es werden keine Cookies gesetzt; die Speicherung auf dem Gerät ist für die von dir gewünschte Funktion unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG).
    ${H("4. Internetverbindungen")}${art ? "Claude lädt die App von den Servern von Anthropic." : "Öffnest du die App über eine Webseite (z. B. GitHub Pages), lädt dein Gerät nur die Programmdateien; deine Eingaben werden nicht gesendet."} Die Funktion „Werte aktualisieren“ lädt nur eine Datei mit Gesetzeswerten von GitHub (raw.githubusercontent.com). Dabei werden <b>keine Eingaben</b> übertragen. Wie bei jedem Seitenaufruf verarbeitet der Anbieter (GitHub Inc., USA) technisch die IP-Adresse und Browserangaben in Server-Protokollen (Art. 6 Abs. 1 lit. f DSGVO, sicherer Betrieb); es gilt die Datenschutzerklärung von GitHub. Eine Auswertung findet nicht statt. Das automatische Werte-Update kannst du unter ⚙ ausschalten.
    ${H("5. Keine Weitergabe")}Keine Übermittlung an Dienststellen, Versicherungen, Banken oder sonstige Dritte. Kein Tracking, keine Analyse, keine Werbung, keine Profilbildung.
    ${H("6. Deine Verantwortung bei PDFs, Anträgen und Sicherungen")}Erzeugte PDFs, Musteranträge und Sicherungsdateien enthalten deine persönlichen Daten. Sobald du sie speicherst, druckst, per Mail, Messenger oder Cloud teilst oder an andere schickst, entscheidest und verantwortest du selbst, wer sie erhält und auf welchem Weg. Unverschlüsselte E-Mails können von Dritten gelesen werden. Beachte dienstliche Vorgaben (z. B. Anträge auf dem Dienstweg). Sicherungsdateien sind nicht verschlüsselt – bewahre sie sicher auf. Daten anderer Personen (z. B. in einem Profil für Partner oder Kollegen) gib nur mit deren Einverständnis ein.
    ${H("7. Deine Rechte")}Da die App deine Daten an niemanden schickt, kannst du alles jederzeit selbst einsehen, ändern und löschen. Du hast das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO).
    ${H("8. Löschen")}Unter ⚙ → „Alle Daten löschen“ entfernst du alle Eingaben${art ? " auf diesem Gerät und in deinem Claude-Konto" : " auf diesem Gerät"}. Alternativ die Website-Daten im Browser löschen oder die App entfernen.
    ${H("9. Haftungsausschluss")}Alle Ergebnisse sind Schätzungen ohne Gewähr nach bestem Wissen zum angegebenen Rechtsstand. Sie ersetzen keine Rechts-, Steuer- oder Anlageberatung. Verbindlich sind nur die Versorgungsauskunft und die Festsetzung deiner Versorgungsdienststelle.
    <p style="margin:10px 0 0;color:var(--mut,#6b7385);font-size:12px">Stand: ${dat(WERTE_STAND)}</p></div></details>`;
}
async function allesLoeschen() {
  try { if (db && uid) { const ref = db.collection("data/users/" + uid).doc("pension"); if (ref.delete) await ref.delete(); else await ref.set({v: "{}", t: Date.now()}); } } catch (e) {}
  try { localStorage.removeItem(LS); } catch (e) {}
  location.reload();
}
document.addEventListener("click", e => { if (e.target.id === "allDel") confirmDlg("Wirklich alle Daten löschen? Alle Profile, Eingaben, Szenarien und eigenen Werte werden entfernt. Vorher ggf. eine Sicherung speichern.", "Alles löschen", allesLoeschen); });
function zeigeDS(danach) {
  confirmDlg("", "Verstanden", () => { state.dsOk = todayIso(); persist(); if (danach) setTimeout(danach, 250); }, false);
  $("dlgT").style.whiteSpace = "normal"; $("dlgT").innerHTML = dsHtml();
}
document.addEventListener("click", e => { if (e.target.closest("[data-ds]")) { e.preventDefault(); zeigeDS(); } });


// ---------- 2.43: Anleitung direkt in der App (anleitung.js). BEI JEDER ÄNDERUNG HIER MITPFLEGEN!
const ANLEITUNG = [
  {ic: "🚀", t: "Erster Start", k: "Daten eingeben, fertig", p: ["Beim ersten Öffnen fragt die App die **Stammdaten** ab: Geburtsdatum, Diensteintritt, Eintrittsamt, Besoldungsgruppe, Stufe und Familienstand.", "Orange umrandete Felder sind **Pflichtfelder**, grün hinterlegte haben schon einen Standardwert.", "Danach siehst du sofort deine Resttage, dein Ruhegehalt und den Ruhestandstermin."], tipp: "Jedes Feld lässt sich mit ✕ wieder leeren, Auswahlfelder mit „–“."},
  {ic: "🧭", t: "Bedienung oben und unten", k: "👤, 👁, ⚙ und PDF", p: ["Oben links **👤** öffnet „Meine Daten“.", "Oben rechts **👁** öffnet die Ansicht: Einfach/Experte umschalten und Bereiche ein- und ausblenden.", "Unten **⚙** öffnet die Einstellungen, **Meine Daten** deine Angaben und **PDF** die Versorgungsübersicht.", "**Einfach** zeigt nur das Wichtigste, **Experte** alle Bereiche und Felder."], tipp: "Ein ⓘ neben einem Wert erklärt ihn kurz. Auf den Ruhestands-Knöpfen geht das auch per Doppeltipp oder langem Drücken."},
  {ic: "🏛️", t: "Startseite und Ruhestandstermin", k: "Resttage, Pension, Wann in den Ruhestand?", p: ["Oben stehen die **Resttage** bis zur Pension und das **Ruhegehalt brutto** mit Netto.", "Unter „Wann in den Ruhestand?“ wählst du: Altersgrenze, Antrag ab 63, Schwerbehindert, Wunschtermin, Dienstunfähig oder Länger arbeiten.", "Mit dem Schieber ziehst du den Termin. Satz, Abschlag und Betrag rechnen sofort mit.", "**Weitere Einstellungen** enthält z. B. „Höchstmöglich rechnen“ (Endamt, Stufe 8).", "**Wege, früher zu Hause zu bleiben** zeigt alle gesetzlichen Wege ohne Abschlag, etwa „mit 65 nach 45 Jahren“."]},
  {ic: "🗂️", t: "Reiter Pension, Geld, Planen, Anträge", k: "alles nach Themen sortiert", p: ["**🏛️ Pension:** Meilensteine, Berechnung Schritt für Schritt, Früher ohne Abschlag, Vergleich nach Alter, Verlauf als Grafik, Zeitstrahl.", "**💶 Geld:** Netto Gehalt gegen Pension, Kaufkraft, Beihilfe und PKV, Gegenrechnung mit der Rente, private Vorsorge.", "**🗓️ Planen:** Länger arbeiten, Teilzeit und Elternzeit, Nebenverdienst, Hinterbliebene, Szenarien vergleichen.", "**📄 Anträge:** Musteranträge, Fristen und Erinnerungen, Gespräch mit der Versorgungsstelle, Wege früher zu Hause zu bleiben.", "**Langzeitkonto:** unter „Wege, früher zu Hause zu bleiben“ zeigt das **ⓘ** die Vorschriften (§§ 7a–7c AZV), ob 1.400 Stunden wirklich erlaubt sind, und ein Rechenbeispiel für den Zoll-Schichtdienst.", "Ist ein Reiter leer, sind dort alle Bereiche ausgeblendet. Dann über **👁** wieder einblenden oder auf Experte schalten."]},
  {ic: "👤", t: "Meine Daten", k: "Person, Besoldung, Zeiten, Familie, Rente & Steuer", p: ["Oben steht immer der Block **Stammdaten**, alles Nötige für die Berechnung.", "Die Reiter: **Person** (Name, Anschrift, Personalnummer), **Besoldung** (Zulagen, Polizeizulage), **Zeiten** (Bundeswehr, frühere Dienstherren, Teilzeit), **Familie** (Kinder, Kindererziehungszuschlag), **Rente & Steuer** (Rente, PKV, Steuer).", "Vordienstzeiten werden immer voll addiert. Überschneidungen zeigt die App nur als Hinweis.", "Über **Profil** kannst du mehrere Personen anlegen, z. B. für Partner oder Kollegen."]},
  {ic: "📄", t: "PDF ansehen und teilen", k: "Vorschau, Zoom, Passwort", p: ["Jedes PDF öffnet sich zuerst als **Vorschau** in der App.", "**Zoomen:** zwei Finger spreizen, doppelt tippen oder unten − / +.", "Oben **⬆︎ Teilen** fragt: **🔒 mit Passwort verschlüsseln** (AES-256) oder ohne Passwort senden.", "Mit Passwort: mindestens 8 Zeichen, zweimal eingeben, dann „Jetzt teilen“."], tipp: "Das Passwort nie im selben Chat oder in derselben Mail mitschicken, lieber anrufen oder per SMS."},
  {ic: "✍️", t: "Anträge ausfüllen", k: "Musteranträge nach DIN 5008", p: ["Reiter **📄 Anträge** → „Anträge und Vorlagen“ → Antrag antippen.", "Es öffnet sich ein Blatt zum Eintragen: fehlende Angaben, Empfänger, Begründung, Ergänzung und Anlagen.", "Oben wählst du den Absender: privat oder dienstlich.", "**📄 PDF erstellen** baut den Antrag im Briefbild nach DIN 5008. Lange Texte brechen sauber um, bei Bedarf geht es auf Seite 2.", "Ausdrucken, unterschreiben und auf dem Dienstweg abgeben."]},
  {ic: "🤝", t: "Gespräch mit der Versorgungsstelle", k: "Unterlage mit Fragen", p: ["Reiter **📄 Anträge** → „Gespräch mit der Versorgungsstelle“.", "Die App stellt passende Fragen zusammen. Eigene Fragen trägst du im Feld darunter ein, eine pro Zeile.", "Das PDF enthält Daten, Zeiten, Berechnung, Fragen, Unterlagen-Liste und Platz für Notizen."]},
  {ic: "⏰", t: "Fristen und Erinnerungen", k: "Termine nicht verpassen", p: ["Reiter **📄 Anträge** → „Fristen und Erinnerungen“ listet alle Termine, z. B. Antrag Hinausschieben oder Rentenantrag.", "Jeder Termin hat ein ⓘ mit Erklärung. Erledigtes lässt sich abhaken."]},
  {ic: "§", t: "Werte und Gesetz aktualisieren", k: "⚙ → Werte", p: ["Unter **⚙ → Werte** steht „Werte jetzt aktualisieren“. Damit holt die App die aktuelle Werte-Datei mit Besoldung, Zulagen, Sätzen und Steuer.", "Danach listet sie, was sich geändert hat.", "Eigene Werte (orange) bleiben erhalten."]},
  {ic: "💾", t: "Sicherung und Löschen", k: "⚙ → Sicherung", p: ["**Sicherung speichern** erzeugt eine Datei mit allen Daten. Bewahre sie sicher auf.", "**Sicherung laden** stellt alles wieder her, z. B. auf einem neuen Handy.", "**Alle Daten löschen** entfernt alles. Vorher sichern!"]},
  {ic: "♿", t: "Barrierefreiheit", k: "⚙ → App → Barrierefreiheit", p: ["Hoher Kontrast, größere Schrift bis „Riesig“ und weniger Bewegung.", "**Vorlesen**: Antippen liest vor, 🔊 liest die Startseite. Das funktioniert auch ohne VoiceOver.", "Die App ist für VoiceOver beschriftet (WCAG 2.1 AA)."]},
  {ic: "🎨", t: "Aussehen anpassen", k: "Farben, Ecken, Schrift", p: ["**⚙ → App → Aussehen**.", "**Farbbalken:** am Balken ziehen ändert die Akzentfarbe (Orange) bzw. die Hauptfarbe (Marineblau). Oder einen Vorschlag antippen.", "**Ecken:** Rund, Leicht oder Eckig. **Schriftstärke:** Dünn, Normal, Fett. **Schriftart:** Standard, Schmal, Serifen, Rund.", "**↺ Alles auf Standard** stellt das Original wieder her."], tipp: "Die App rechnet Textfarben automatisch so, dass sie gut lesbar bleiben – auch im Dunkelmodus."},
  {ic: "🔒", t: "Datenschutz", k: "alles bleibt bei dir", p: ["Deine Eingaben bleiben auf deinem Gerät (in Claude zusätzlich in deinem Claude-Konto).", "Kein Tracking, keine Werbung, keine Weitergabe.", "Die App ist privat und ohne Betreiber. Du nutzt sie **in eigener Verantwortung**, auch für alles, was du teilst."]}];
document.addEventListener("click", e => { if (e.target.closest("[data-anl]")) { e.preventDefault(); if (window.anleitungZeigen) window.anleitungZeigen(ANLEITUNG, {intro: "Hier findest du alles zur Bedienung. Tippe ein Thema an oder suche oben.", fuss: "Pensionsrechner " + APP_VERSION}); } });

// ---------- Was ist neu?
document.addEventListener("click", e => { if (e.target.closest("[data-neu]")) { e.preventDefault(); zeigeNeu(true); } });
const NEU = [
  ["2.46", ["Neu: ⚙ → App → 🎨 Aussehen – Farbbalken für Akzent- und Hauptfarbe, Ecken rund/leicht/eckig, Schrift dünn/normal/fett und Schriftart (Schmal, Serifen, Rund). Textfarben bleiben immer gut lesbar.", "Info-Knöpfe in „Meine Daten“ (z. B. PKV-Beitrag) öffnen wieder ihre Erklärung.", "Hinterbliebene: neues ⓘ bei „Heirat“ – was passiert, wenn die neue Ehe scheitert, mit Beispiel aus deinen Zahlen (§§ 21, 61 BeamtVG)."]],
  ["2.45", ["Langzeitkonto genauer erklärt: was erlaubt ist (bis 1.400 Std. insgesamt), wie Zeit aufs Konto kommt (§ 7a AZV, Zoll-Schichtdienst bis 196 Std. je Jahr) und wie sie genommen wird (§ 7b). Im ⓘ mit Rechenbeispiel."]],
  ["2.44", ["Anleitung und Passwort-Dialog lassen sich am iPhone wieder wischen (scrollen).", "Felder, deren Inhalt nicht passt, nehmen automatisch die ganze Breite – nichts mehr abgeschnitten.", "Große Schrift (Groß bis Riesig): Kacheln untereinander, Beträge und Kopfzeile passen, lange Texte brechen um."]],
  ["2.43", ["Neu: 📖 Anleitung direkt in der App – ⚙ → App → Anleitung, mit Suche. Sie wird bei jeder Änderung mitgepflegt.", "Datenschutz: private App ohne Betreiber, Nutzung in eigener Verantwortung."]],
  ["2.42", ["Oben rechts jetzt 👁 Ansicht (wie in der Arbeitszeit-App): Bereiche ein- und ausblenden, Einfach/Experte. Einstellungen bleiben unten beim ⚙.", "Doppelte Knöpfe „Ansicht anpassen“ und „Bereiche ein- und ausblenden“ entfernt.", "Ist ein Reiter leer, weil alles ausgeblendet ist, steht dort ein Hinweis mit Knopf zur Ansicht."]],
  ["2.41", ["Anträge: Vor dem PDF öffnet sich ein Blatt zum Eintragen – Begründung, Ergänzung, Anlagen und Empfänger. Der Text bricht im PDF sauber um.", "Anträge im Briefbild nach DIN 5008: Absender, Anschriftfeld mit „Auf dem Dienstweg“, Infoblock mit Personalnummer und Datum, Falzmarken, Seitenzahlen bei langen Anträgen.", "Gespräch mit der Versorgungsstelle: eigene Fragen ergänzen."]],
  ["2.40", ["PDF-Vorschau zoomen: zwei Finger spreizen, doppelt tippen oder unten − / +.", "Optik an die Arbeitszeit-App angeglichen: Info-Knöpfe, Reiter und „Fertig“-Knopf sehen jetzt gleich aus."]],
  ["2.39", ["Vor dem Teilen fragt die App: mit Passwort verschlüsseln (AES-256) oder ohne – wichtig bei persönlichen Daten.", "Das Passwort nie im selben Chat oder in derselben Mail mitschicken – lieber anrufen oder per SMS."]],
  ["2.38", ["PDFs öffnen sich zuerst als Vorschau in der App – oben „Teilen“ schickt sie per Mail, WhatsApp usw.", "Seite antippen = größer"]],
  ["2.37", ["Einstellungen → App: Barrierefreiheit als aufklappbare Karte wie der Rest"]],
  ["2.36", ["Neu sortiert nach Themen: Startseite mit Reitern Pension, Geld, Planen, Anträge", "Meine Daten mit Reitern Person, Besoldung, Zeiten, Familie, Rente & Steuer", "Einstellungen mit Reitern App, Werte, Sicherung", "Symbole statt langer Texte, Erklärungen hinter ⓘ"]],
  ["2.35", ["Neuer Bereich Barrierefreiheit unter ⚙: hoher Kontrast, Schriftgröße, Bewegung reduzieren, Vorlesen (auch ohne VoiceOver) und Anleitung für VoiceOver"]],
  ["2.34", ["Barrierefreiheit nach WCAG 2.1 AA: VoiceOver liest alle Felder und Info-Knöpfe vor, bessere Kontraste, Schrift folgt der iPhone-Textgröße, Tastatur und Fokus in Dialogen"]],
  ["2.33", ["Meine Daten: alle Eingabefelder gleich breit, Datumsfelder bleiben sauber im Rahmen (iPhone)"]],
  ["2.32", ["„Werte aktualisieren“ zeigt jetzt genau, welche Werte sich ändern, und den Werte-Stand", "Alle Gesetzeswerte (auch Rente, Altersvorsorgedepot, Steuer, Kirchensteuer, Zulagen in Texten) kommen aus der Werte-Datei"]],
  ["2.31", ["Meine Daten → Stammdaten: neue Frage „Rentenzeiten vor der Verbeamtung?“", "Renten-Erinnerungen nur noch bei einer echten Versorgungslücke, bei „Nein“ verschwinden alle Renten-Hinweise"]],
  ["2.30", ["ⓘ an jedem fälligen Termin auf der Startseite: was gemeint ist und was zu tun ist", "Doppelte Hinweise aufgeräumt, falscher Erklärtext am Bundesland korrigiert"]],
  ["2.29", ["Datenschutzhinweis beim ersten Öffnen mit ausführlicher Datenschutzerklärung und Haftungsausschluss, jederzeit unter ⚙ „Datenschutz“", "Knopf „Alle Daten löschen“ unter ⚙"]],
  ["2.28", ["Neuer Bereich „Pensionsaufbesserung“: ETF, neues Altersvorsorgedepot, Riester, freiwillige Rente, Rürup, private Rente, Immobilie – mit kleinen Rechnern", "Tabelle: Was hätte ein früherer Start gebracht?"]],
  ["2.27", ["Erinnerungen: fällige Termine stehen oben auf der Startseite (mit „Erledigt“)", "Netto-Vergleich: letztes Gehalt gegen Pension, mit Steuern und PKV", "Pension in heutigem Geld direkt unter dem Betrag", "Prüfung der Eingaben: unstimmige Daten werden gemeldet", "Mehrere Profile, z. B. für Partner oder Kollegen (Meine Daten oben)", "Dieses Fenster „Was ist neu?“"]],
  ["2.26", ["Altersgrenze ohne Abschlag als Tabelle je Jahrgang", "Beförderung beim Länger-Arbeiten: geprüft und erklärt"]],
  ["2.22", ["Länger arbeiten neu gegliedert: Zuschlag, Beförderung, Frist", "Nebenverdienst im Dienst und im Ruhestand", "ⓘ an den 6 Ruhestands-Knöpfen (auch Doppeltipp oder lang drücken)"]]
];
const vNum = v => { const m = String(v || "").match(/(\d+)\.(\d+)/); return m ? +m[1] * 1000 + +m[2] : 0; };
function zeigeNeu(alle, ab) {
  const seit = alle ? 0 : ab != null ? ab : vNum(state.seenV), L = NEU.filter(([v]) => vNum(v) > seit);
  if (!L.length) return false;
  confirmDlg("", "OK", () => {}, false); $("dlgT").style.whiteSpace = "normal";
  $("dlgT").innerHTML = `<b>Was ist neu?</b>` + L.map(([v, t]) => `<div class="neu"><b>Version ${v}</b><ul>${t.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("");
  return true;
}
function neuBeimStart() {
  if (vNum(state.seenV) >= vNum(APP_VERSION)) return;
  const ab = vNum(state.seenV);
  if (state.wizDone && state.daten.geburt) setTimeout(() => zeigeNeu(false, ab), 900);
  state.seenV = APP_VERSION.replace("Version ", ""); persist();
}

// Verlauf: Ruhegehaltssatz, wenn der Ruhestand in diesem Dienstjahr beginnen würde (ohne Abschlag)
function renderVerlauf(r) {
  const w = W(), d = state.daten, rR = rechne("regel"); if (!rR.ok) { $("verlauf").innerHTML = ""; return; }
  const ein = P.D(d.eintritt), endT = P.D(rR.beginn), pts = [];
  for (let n = 1; ; n++) {
    let t = P.addYears(ein, n); if (t > endT) t = endT;
    const x = t >= endT ? rR : rechne("datum", P.iso(t));
    pts.push({n, d: P.iso(t), satz: x.satzNormal != null ? x.satzNormal : x.satz, rg: x.ruhegehalt, jahre: x.dienst.jahre});
    if (t >= endT || n > 60) break;
  }
  const W0 = 480, H0 = 230, L = 40, R = 6, T = 14, B = 26, max = 75, bw = (W0 - L - R) / pts.length, ys = v => T + (H0 - T - B) * (1 - v / max);
  const heute = todayIso(); let svg = `<svg class="chart" viewBox="0 0 ${W0} ${H0}" role="img" aria-label="Ruhegehaltssatz je Dienstjahr">`;
  [0, 25, 50, 75].forEach(v => svg += `<line class="grid" x1="${L}" x2="${W0 - R}" y1="${ys(v)}" y2="${ys(v)}"/><text x="${L - 4}" y="${ys(v) + 4}" text-anchor="end">${v} %</text>`);
  pts.forEach((p, i) => { const x = L + i * bw + 1, h = ys(0) - ys(p.satz), wd = Math.max(1, bw - 2), rr = Math.min(4, wd / 2);
    svg += `<path class="bar${p.d > heute ? " fut" : ""}" data-pi="${i}" d="M${x},${ys(0)} v${-(h - rr)} q0,${-rr} ${rr},${-rr} h${wd - 2 * rr} q${rr},0 ${rr},${rr} v${h - rr} z"><title>${p.n}. Dienstjahr (${dat(p.d)}): ${de(p.satz)} %</title></path>`;
    if (p.n % 5 === 0 || i === pts.length - 1) svg += `<text x="${x + wd / 2}" y="${H0 - 8}" text-anchor="middle">${p.n}</text>`; });
  svg += `<line class="ref" x1="${L}" x2="${W0 - R}" y1="${ys(num(w.hoechstsatz))}" y2="${ys(num(w.hoechstsatz))}"/><text x="${W0 - R}" y="${ys(num(w.hoechstsatz)) - 4}" text-anchor="end">Höchstsatz ${de(w.hoechstsatz)} %</text>`;
  const hi = pts.findIndex(p => p.d > heute); if (hi > 0) { const x = L + hi * bw; svg += `<line class="today" x1="${x}" x2="${x}" y1="${T}" y2="${ys(0)}"/><text x="${x - 4}" y="${T + 12}" text-anchor="end">heute</text>`; }
  svg += `</svg>`;
  const maxP = pts.find(p => p.satz >= num(w.hoechstsatz) - 1e-9);
  $("verlauf").innerHTML = `<div class="cap" id="vCap">Balken antippen für Details. Dunkel = schon geschafft.</div>${svg}<p class="note">Dienstjahre ab ${dat(d.eintritt)}; Vordienstzeiten zählen von Anfang an mit, Teilzeit anteilig. ${maxP ? "Den Höchstsatz erreichst du im " + maxP.n + ". Dienstjahr (" + dat(maxP.d) + ")." : "Bis zur Altersgrenze erreichst du " + de(rR.satz) + " %."}</p>
    <details><summary class="note" style="cursor:pointer">Als Tabelle</summary>${pts.map(p => `<div class="zrow"><span>${p.n}. Dienstjahr · ${dat(p.d)}</span><b>${de(p.satz)} % · ${eur(p.rg)}</b></div>`).join("")}</details>`;
  $("verlauf").querySelector("svg").addEventListener("click", e => { const b = e.target.closest("[data-pi]"); if (!b) return; const p = pts[+b.dataset.pi];
    $("verlauf").querySelectorAll(".bar.sel").forEach(x => x.classList.remove("sel")); b.classList.add("sel");
    $("vCap").innerHTML = `<b>${p.n}. Dienstjahr</b> (${dat(p.d)}): ${de(p.jahre)} Dienstjahre → <b>${de(p.satz)} %</b> = ${eur(p.rg)} vor Abschlag`; });
  setSum("verlauf", maxP ? "Höchstsatz im " + maxP.n + ". Dienstjahr (" + maxP.d.slice(0, 4) + ")" : "bis zur Altersgrenze " + de(rR.satz) + " %");
}

// Szenarien
function renderSzen(r) {
  if (!Array.isArray(state.szen)) state.szen = [];
  const cols = "minmax(0,1.4fr) repeat(4,minmax(0,1fr)) 70px";
  let h = `<div class="set"><div class="lt">Name für den aktuellen Stand<small>z. B. „mit 63“, „Teilzeit 2 Jahre“, „A 9 höchstmöglich“</small></div><input id="szName" type="text" autocomplete="off" placeholder="Szenario ${state.szen.length + 1}"></div><button class="btn small" id="szSave" style="margin:8px 0">Aktuellen Stand speichern</button>`;
  if (state.szen.length) {
    h += `<div class="srow hd" style="grid-template-columns:${cols}"><span>Szenario</span><span>ab</span><span>Satz</span><span>Brutto</span><span>Netto</span><span></span></div>`;
    const akt = r && r.ok ? r : null;
    if (akt) h += `<div class="srow cur" style="grid-template-columns:${cols}"><span>Jetzt angezeigt</span><span>${dat(akt.beginn).slice(3)}</span><span>${de(akt.satz)} %</span><span>${de(akt.brutto, 0)} €</span><span>${de(akt.netto, 0)} €</span><span></span></div>`;
    state.szen.forEach((s, i) => {
      const x = mit(null, null, () => { state.daten = JSON.parse(JSON.stringify(s.daten)); state.auswahl = Object.assign({}, s.auswahl); return aktuell(); });
      h += `<div class="srow" style="grid-template-columns:${cols}"><span title="${esc(s.name)}">${esc(s.name)}</span>${x.ok ? `<span>${dat(x.beginn).slice(3)}</span><span>${de(x.satz)} %</span><span>${de(x.brutto, 0)} €</span><span>${de(x.netto, 0)} €</span>` : `<span></span><span></span><span></span><span>–</span>`}<span class="x"><button data-szload="${i}" aria-label="Laden">↺</button><button data-szdel="${i}" aria-label="Löschen">✕</button></span></div>`;
    });
    h += `<p class="note">↺ lädt ein Szenario in die Ansicht (deine jetzigen Eingaben werden ersetzt – vorher speichern). Gerechnet wird immer mit den aktuellen Werten und Gesetzen.</p>`;
  } else h += `<p class="note">Speichere den jetzigen Stand, ändere dann z. B. Ruhestandstermin, Teilzeit oder Besoldungsgruppe und speichere wieder – hier stehen dann alle nebeneinander.</p>`;
  $("tSzen").innerHTML = h;
  $("szSave").onclick = () => { const n = $("szName").value.trim() || "Szenario " + (state.szen.length + 1); state.szen.push({name: n, daten: JSON.parse(JSON.stringify(state.daten)), auswahl: Object.assign({}, state.auswahl), t: Date.now()}); persist(); render(); toast("„" + n + "“ gespeichert."); };
  setSum("szen", state.szen.length ? state.szen.length + " gespeichert" : "verschiedene Annahmen nebeneinander");
}
$("tSzen").addEventListener("click", e => {
  const l = e.target.closest("[data-szload]"), x = e.target.closest("[data-szdel]");
  if (l) { const s = state.szen[+l.dataset.szload]; confirmDlg("„" + s.name + "“ laden? Deine aktuellen Eingaben werden ersetzt.", "Laden", () => { state.daten = JSON.parse(JSON.stringify(s.daten)); state.auswahl = Object.assign({}, s.auswahl); persist(); render(); toast("„" + s.name + "“ geladen."); }); }
  if (x) { const s = state.szen[+x.dataset.szdel]; confirmDlg("„" + s.name + "“ löschen?", "Löschen", () => { state.szen.splice(+x.dataset.szdel, 1); persist(); render(); }); }
});

// Fristen und Erinnerungen
let fristListe = [];
function fristenL(r, rR) {
  const w = W(), d = state.daten, heute = todayIso(), L = [], geb = P.D(d.geburt);
  const mon = (iso, m) => P.iso(P.addMonths(P.D(iso), -m));
  const hatVor = ["lehreVon", "bwVon", "landVon", "adVon", "hochschuleTage"].some(k => d[k]);
  if (hatVor) L.push({d: heute, n: "Vorabentscheidung über Vordienstzeiten beantragen", z: "Ausbildung, Bundeswehr, Land, Arbeitnehmerzeiten verbindlich anerkennen lassen (§ 49 Abs. 2 BeamtVG) – so früh wie möglich", k: "jetzt"});
  const auskunft = P.iso(P.ruhestandNach(geb, num(w.fristAuskunftAlter) || 55, 0));
  L.push({d: auskunft < heute ? heute : auskunft, n: "Versorgungsauskunft beantragen", z: "jederzeit auf Antrag möglich (§ 49 Abs. 10 BeamtVG), sinnvoll ab " + w.fristAuskunftAlter + " und vor jeder wichtigen Entscheidung – Antrag fertig unter „Anträge und Vorlagen“"});
  if (["antrag", "sb", "datum"].includes(state.auswahl.art)) L.push({d: mon(r.beginn, num(w.fristAntragMon)), n: "Antrag auf Ruhestand stellen", z: "für den Ruhestand ab " + dat(r.beginn) + " – Empfehlung " + w.fristAntragMon + " Monate vorher über den Dienstweg"});
  if (state.auswahl.art === "hinaus" && rR.ok) L.push({d: mon(rR.beginn, num(w.hinausAntragMon)), n: "Antrag auf Hinausschieben – letzter Termin", z: "spätestens " + w.hinausAntragMon + " Monate vor der Altersgrenze (§ 53 Abs. 1 BBG)"});
  L.push({d: mon(r.beginn, num(w.fristPkvMon)), n: "PKV auf Beihilfe " + de(num(w.bhRuhe), 0) + " % umstellen", z: "Tarifanpassung zum Ruhestand bei der Krankenversicherung beantragen"});
  if (d.renteOn === "Ja") {
    const rab = r.rente ? r.rente.ab : rR.beginn, lueck = hatLuecke(r);
    if (lueck) L.push({d: mon(rab, 60), n: "Kontenklärung bei der Rentenversicherung", z: "Lücken im Rentenkonto klären, damit die Rente stimmt"});
    L.push({d: mon(rab, num(w.fristRenteMon)), n: "Rentenantrag stellen", z: "Rente kommt nur auf Antrag – Empfehlung " + w.fristRenteMon + " Monate vor Rentenbeginn " + dat(rab)});
    const nj = (+heute.slice(0, 4) + 1) + "-01-15";
    if (lueck) L.push({d: nj, n: "Renteninformation prüfen", z: "jedes Jahr: neuen Betrag unter Meine Daten → Gesetzliche Rente eintragen"});
  }
  P.zeitstrahl(datenEff(), w).filter(x => ["jub", "pz", "kind", "ende"].includes(x.k) && x.d >= heute).forEach(x => L.push({d: x.d, n: x.n, z: x.z || ""}));
  if (state.auswahl.art !== "regel") L.push({d: r.beginn, n: "Beginn deines Ruhestands", z: ARTEN.find(a => a[0] === state.auswahl.art)[1].replace(/­/g, "")});
  L.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  return L;
}
function renderFristen(r, rR) {
  const w = W(), heute = todayIso(), L = fristenL(r, rR);
  fristListe = L;
  const bald = P.iso(P.addMonths(P.D(heute), 12));
  $("tFristen").innerHTML = L.map(x => `<div class="frow${x.d < heute ? " past" : x.d <= bald ? " soon" : ""}"><span class="d">${x.d === heute && x.k === "jetzt" ? "jetzt" : dat(x.d)}</span><span class="n"><b>${esc(x.n)}</b><small>${esc(x.z)}</small></span></div>`).join("") +
    `<button class="btn small" id="icsBtn" style="margin-top:10px">In den Kalender übernehmen (.ics)</button><p class="note">Orange = in den nächsten 12 Monaten. Die Kalenderdatei enthält alle Termine mit Erinnerung eine Woche vorher. Gesetzlich ist nur die Frist fürs Hinausschieben, alles andere sind Empfehlungen.</p>`;
  $("icsBtn").onclick = () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", e8 = s => s.replace(/-/g, ""), next = s => P.iso(P.D(s) + 86400000).replace(/-/g, "");
    const escI = s => String(s).replace(/[\\,;]/g, m => "\\" + m).replace(/\n/g, "\\n");
    const ev = fristListe.filter(x => x.d >= heute).map((x, i) => ["BEGIN:VEVENT", "UID:pension-" + e8(x.d) + "-" + i + "@pensionsrechner", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + e8(x.d), "DTEND;VALUE=DATE:" + next(x.d), "SUMMARY:" + escI(x.n), "DESCRIPTION:" + escI(x.z + " (Pensionsrechner)"), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escI(x.n), "TRIGGER:-P7D", "END:VALARM", "END:VEVENT"].join("\r\n"));
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pensionsrechner//DE", "CALSCALE:GREGORIAN"].concat(ev, ["END:VCALENDAR"]).join("\r\n");
    deliver(new Blob([ics], {type: "text/calendar"}), "Pension-Termine.ics", "Pension-Termine");
  };
  const n1 = L.find(x => x.d >= heute);
  setSum("fristen", n1 ? "nächster: " + (n1.k === "jetzt" ? "jetzt" : dat(n1.d)) + " – " + n1.n : "");
}

// Fragen für die Versorgungsstelle
function vstFragen(r) {
  const d = state.daten, F = [];
  const hatVor = ["lehreVon", "bwVon", "landVon", "adVon", "hochschuleTage"].some(k => d[k]);
  if (hatVor) F.push("Welche Vordienstzeiten werden anerkannt (Ausbildung, Bundeswehr, Landesdienst, Arbeitnehmerzeit)? Bitte Vorabentscheidung nach § 49 Abs. 2 BeamtVG.");
  if (d.pz === "Ja") F.push("Ist die Polizeizulage ruhegehaltfähig (Vorbem. Nr. 3a BBesO)? Welche Zeiten werden gezählt?");
  if (d.mz === "Ja") F.push("Ist die Zulage für den maritimen Bereich ruhegehaltfähig, ab wann?");
  if ((d.teilzeit || []).length) F.push("Sind meine Teilzeit- und Beurlaubungszeiten richtig erfasst?");
  if ((d.kids || []).some(c => c.kez === "Ja")) F.push("Steht mir ein Kindererziehungszuschlag nach § 50a BeamtVG zu, in welcher Höhe?");
  if (d.renteOn === "Ja") F.push("Wie wirkt sich meine gesetzliche Rente nach § 55 BeamtVG aus (Höchstgrenze)?");
  if (num(d.vaKuerzung) > 0) F.push("Wie hoch ist die Kürzung aus dem Versorgungsausgleich aktuell (§ 57 BeamtVG)?");
  if (r.abschlag && r.abschlag.proz) F.push("Stimmt der Versorgungsabschlag von " + de(r.abschlag.proz) + " %? Zählen Zeiten für die 45-Jahre-Regel?");
  if (r.unfall) F.push("Wie wird das Unfallruhegehalt berechnet (§§ 36, 37 BeamtVG)?");
  F.push("Wie hoch ist mein Ruhegehalt zum geplanten Termin " + dat(r.beginn) + " (Versorgungsauskunft)?");
  F.push("Welche Unterlagen brauchen Sie noch von mir?");
  (d.vst_eigen || "").split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(x => F.push(x)); // 2.41: eigene Fragen
  return F;
}
function renderVst(r) {
  const F = vstFragen(r);
  $("tVst").innerHTML = `<p class="note" style="margin-top:0">Das PDF enthält deine Daten, alle Zeiten, die Berechnung und diese Fragen – zum Mitnehmen oder Vorabschicken.</p>
    <h4 class="sub">Fragen</h4><ol style="margin:4px 0 8px 20px;padding:0;font-size:14px">${F.map(f => `<li style="margin-bottom:4px">${esc(f)}</li>`).join("")}</ol>
    ${antrTa("vst_eigen", "Eigene Fragen ergänzen (eine pro Zeile)", "Stehen im PDF unter „Meine Fragen“ und brechen sauber um.", "", 3)}
    <h4 class="sub">Mitnehmen</h4><p class="note" style="margin-top:0">Letzte Bezügemitteilung · Ernennungsurkunden · Nachweise über Ausbildung, Bundeswehr, frühere Dienstherren · Teilzeit- und Beurlaubungsbescheide · Geburtsurkunden der Kinder · Renteninformation · ggf. Schwerbehindertenausweis, Scheidungsurteil (Versorgungsausgleich), Dienstunfallbescheid</p>
    <button class="btn pri small" id="vstPdf" style="margin-top:8px;width:100%">PDF für die Versorgungsstelle</button>`;
  $("vstPdf").onclick = async () => { try { await ladePdf(); const {blob, name} = makePdf(true); deliver(blob, name, "Unterlage Versorgungsstelle"); } catch (e) { console.error(e); toast("PDF konnte nicht erstellt werden."); } };
  setSum("vst", F.length + " Fragen und Unterlagen als PDF");
}

// ✕ an jedem ausgefüllten Feld: leeren (auch Datumsfelder, die sich auf dem iPhone sonst nicht löschen lassen)
document.addEventListener("click", e => {
  const b = e.target.closest("[data-clr]"); if (!b) return; e.preventDefault(); e.stopPropagation();
  const n = b.dataset.clr; delete state.daten[n]; persist();
  if (b.closest("#datBody")) { const sc = $("datBody").scrollTop; fillDaten(); $("datBody").scrollTop = sc; }
  if (b.closest("#wizBody")) fillWiz();
  if (b.closest("#antrBody")) fillAntr();
  render(); toast("Feld geleert.");
}, true);
// Eingaben in den Bereichen
document.querySelector("main.wrap").addEventListener("change", e => {
  const i = e.target.closest(".ab [data-d]"); if (!i) return;
  state.daten[i.dataset.d] = i.value.trim();
  if (i.dataset.d === "renteBetrag" && num(i.value) > 0) state.daten.renteOn = "Ja"; // Gegenrechnung: Betrag eingetragen = Rente einrechnen
  persist(); render();
});
document.querySelector("main.wrap").addEventListener("click", e => { const ib = e.target.closest(".ab [data-info]"); if (ib) { e.preventDefault(); const p = infoZiel(ib); if (p) p.hidden = !p.hidden; } });
$("meilenD").open = !!(state.offen && state.offen.meilen0); $("meilenD").addEventListener("toggle", () => { state.offen.meilen0 = $("meilenD").open; persist(); });
document.querySelectorAll("details.acc[data-acc]").forEach(el => {
  if (!state.offen) state.offen = {};
  el.open = !!state.offen[el.dataset.acc];
  el.addEventListener("toggle", () => { state.offen[el.dataset.acc] = el.open; persist(); if (el.open && ["verlauf", "hinaus", "szen", "vors"].includes(el.dataset.acc)) render(); });
});

// ---------- Ansicht: Einfach/Experte, Bereiche, Dunkelmodus
const ACC = [["frei", "Früher ohne Abschlag?"], ["vgl", "Früher gehen? Vergleich nach Alter"], ["netto", "Netto: Gehalt gegen Pension"], ["gegen", "Gegenrechnung mit der Rente"], ["verlauf", "Verlauf als Grafik"], ["ber", "Berechnung Schritt für Schritt"], ["tl", "Zeitstrahl: Jubiläen und Stufen"],
  ["hinterbl", "Hinterbliebene"], ["bh", "Beihilfe und PKV im Ruhestand"], ["tz", "Teilzeit und Elternzeit"], ["hinaus", "Länger arbeiten und Altersteilzeit"], ["hzv", "Nebenverdienst und Hinzuverdienst"], ["inf", "Kaufkraft (Inflation)"], ["vors", "Pensionsaufbesserung: private Vorsorge"],
  ["szen", "Szenarien speichern und vergleichen"], ["antr", "Anträge und Vorlagen"], ["fristen", "Fristen und Erinnerungen"], ["vst", "Gespräch mit der Versorgungsstelle"]];
const EINFACH = ["frei", "vgl", "netto", "gegen", "vors", "verlauf", "tl", "hinterbl", "antr", "fristen"];
const DG_EINFACH = ["Zur Person (steht auf dem PDF)", "Familie und Kinder"];
const F_EXPERTE = ["jubStart", "amtSeit", "gruppeVorher", "amtszulageVorher"];
const modus = () => state.modus === "experte" ? "experte" : "einfach";
// Startseite: Themen-Reiter
const HTABS = [["pension", "🏛️", "Pension", ["meilen", "ber", "frei", "vgl", "verlauf", "tl"]], ["geld", "💶", "Geld", ["netto", "inf", "bh", "gegen", "vors"]], ["plan", "🗓️", "Planen", ["hinaus", "tz", "hzv", "hinterbl", "szen"]], ["antr", "📄", "Anträge", ["antr", "fristen", "vst"]]];
const hTab = () => HTABS.some(t => t[0] === state.hTab) ? state.hTab : "pension";
const tabVonAcc = k => (HTABS.find(t => t[3].includes(k)) || HTABS[0])[0];
(function hTabsAufbauen() {
  const bar = $("hTabs"); let nach = bar;
  HTABS.forEach(([, , , ks]) => ks.forEach(k => { const el = k === "meilen" ? $("meilenD") : document.querySelector('details.acc[data-acc="' + k + '"]'); if (el) { nach.after(el); nach = el; } }));
  bar.addEventListener("click", e => { const b = e.target.closest("[data-htab]"); if (!b) return; state.hTab = b.dataset.htab; persist(); render(); });
  bar.addEventListener("keydown", e => { if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return; const i = HTABS.findIndex(t => t[0] === hTab()), j = (i + (e.key === "ArrowRight" ? 1 : HTABS.length - 1)) % HTABS.length; state.hTab = HTABS[j][0]; persist(); render(); bar.querySelector('[data-htab="' + state.hTab + '"]').focus(); });
})();
function renderHTabs() {
  const t = hTab();
  $("hTabs").innerHTML = HTABS.map(([k, ic, l, ks]) => { const n = ks.filter(x => x === "meilen" || sichtbarOhneTab(x)).length; return `<button role="tab" data-htab="${k}" class="${k === t ? "on" : ""}" aria-selected="${k === t}" tabindex="${k === t ? 0 : -1}" aria-label="${l}, ${n} Bereiche"><i aria-hidden="true">${ic}</i>${l}</button>`; }).join("");
  $("meilenD").hidden = t !== "pension";
}
const sichtbarOhneTab = k => !(k === "gegen" && state.daten.renteOn === "Nein") && !(state.hidden && state.hidden[k]) && (modus() === "experte" || EINFACH.includes(k));
const sichtbar = k => tabVonAcc(k) === hTab() && sichtbarOhneTab(k);
const offenUndSichtbar = k => sichtbar(k) && !!(state.offen && state.offen[k]);
function applyTheme() { const t = state.theme || "auto"; document.documentElement.style.colorScheme = t === "hell" ? "light" : t === "dunkel" ? "dark" : ""; }
function applyView() {
  document.querySelectorAll("#modeSeg [data-mode]").forEach(b => b.classList.toggle("on", b.dataset.mode === modus()));
  document.querySelectorAll("details.acc[data-acc]").forEach(el => el.hidden = !sichtbar(el.dataset.acc));
  renderHTabs();
  // 2.42: leerer Reiter (alles ausgeblendet) – Hinweis statt leerer Fläche
  const T = HTABS.find(x => x[0] === hTab()), leer = T && !T[3].some(k => k !== "meilen" && sichtbar(k)) && T[0] !== "pension", tl = $("tabLeer");
  if (tl) { tl.hidden = !leer; if (leer) { const nurExp = modus() === "einfach" && T[3].some(k => !EINFACH.includes(k)); tl.innerHTML = `In „${esc(T[2])}“ ist gerade nichts eingeblendet.${nurExp ? " Weitere Bereiche gibt es im Modus Experte." : ""}<br><button class="btn ghost small" data-leer-view>👁 Ansicht öffnen</button>`; } }
}
$("modeSeg").addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (!b) return; state.modus = b.dataset.mode; persist(); render(); toast(b.dataset.mode === "experte" ? "Experte: alle Bereiche und Felder." : "Einfach: nur die wichtigsten Bereiche und Felder."); });
function fillView() {
  const h = state.hidden || {};
  let x = `<div class="sec"><h3>Ansicht</h3><div class="set"><div class="lt">Modus<small>Einfach = nur die Kernfelder und wichtigsten Bereiche</small></div><select data-v="modus"><option value="einfach"${modus() === "einfach" ? " selected" : ""}>Einfach</option><option value="experte"${modus() === "experte" ? " selected" : ""}>Experte</option></select></div>
    <div class="set"><div class="lt">Farben<small>Auto folgt der Einstellung des Handys</small></div><select data-v="theme">${[["auto", "Auto"], ["hell", "Hell"], ["dunkel", "Dunkel"]].map(([v, l]) => `<option value="${v}"${(state.theme || "auto") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div></div>`;
  x += `<div class="sec"><h3>Bereiche auf der Startseite</h3><p class="note" style="margin:0 0 6px">Haken weg = Bereich ausgeblendet.${modus() === "einfach" ? " Im Modus Einfach sind ein paar Bereiche zusätzlich ausgeblendet." : ""}</p>` +
    ACC.map(([k, l]) => { const nurExp = !EINFACH.includes(k) && modus() === "einfach"; return `<label class="vrow"><input type="checkbox" class="zchk" data-hide="${k}"${h[k] ? "" : " checked"}${nurExp ? " disabled" : ""}><span>${esc(l)}${nurExp ? "<small>nur im Modus Experte</small>" : ""}</span></label>`; }).join("") + `</div>`;
  x += `<div class="sec"><h3>Einrichtung</h3><button class="btn" id="wizAgain" style="width:100%">Einrichtungs-Assistent noch einmal starten</button></div>`;
  $("viewBody").innerHTML = x;
  $("wizAgain").onclick = () => { closeSheet("viewS"); openWiz(0); };
}
$("viewBody").addEventListener("change", e => {
  const v = e.target.closest("[data-v]"); if (v) { state[v.dataset.v] = v.value; if (v.dataset.v === "theme") applyTheme(); persist(); fillView(); render(); return; }
  const c = e.target.closest("[data-hide]"); if (c) { if (!state.hidden) state.hidden = {}; state.hidden[c.dataset.hide] = !c.checked; persist(); render(); }
});
const openView = () => { fillView(); openSheet("viewS"); };
document.addEventListener("click", e => { if (e.target.closest("[data-leer-view]")) openView(); });
$("viewBtn").onclick = openView; $("viewBtn2").onclick = openView;

// ---------- Meilensteine (Ampel)
function renderMeilen(r) {
  const d = state.daten, w = W(), heute = todayIso(), M = [];
  const ms = (cls, txt, k) => `<span class="ms ${cls}"><i aria-hidden="true"></i><span>${txt}</span>${k ? `<button class="ib sm" data-ki="${k}" aria-label="Erklärung">i</button>` : ""}</span>`;
  const st = cls => ({ok: "erreicht", soon: "kommt", bad: "Achtung"})[cls];
  // Höchstsatz
  const jMax = num(w.hoechstsatz) / num(w.steigerung);
  const tMax = hoechstAb(r);
  if (tMax) {
    M.push(tMax <= heute ? ms("ok", "<b>Höchstsatz " + de(w.hoechstsatz) + " %</b> erreicht", "hoechst") : ms("soon", "<b>Höchstsatz</b> ab " + dat(tMax), "hoechst"));
  } else M.push(ms("bad", "<b>Höchstsatz</b> nicht erreicht: " + de(r.satz) + " %", "hoechst"));
  // Polizeizulage
  if (r.pz) { const ab = r.pz.rgfAb; M.push(ab && ab <= heute ? ms("ok", "<b>Polizeizulage</b> zählt seit " + dat(ab), "pz") : r.pz.rgf ? ms("soon", "<b>Polizeizulage</b> zählt ab " + dat(ab), "pz") : ms("bad", "<b>Polizeizulage</b> zählt bis zum Ruhestand nicht", "pz")); }
  // Endstufe
  if (d.stufe && d.stufeSeit) { const pl = P.stufeAm(num(d.stufe), P.D(d.stufeSeit), P.D("2200-01-01")).wechsel; const e8 = pl.length ? P.iso(pl[pl.length - 1].ab) : null;
    if (num(d.stufe) >= 8 || (e8 && e8 <= heute)) M.push(ms("ok", "<b>Stufe 8</b> erreicht", "stufe")); else if (e8) M.push(ms(e8 < r.beginn ? "soon" : "bad", "<b>Stufe 8</b> ab " + dat(e8), "stufe")); }
  // Wartezeit
  if (d.eintritt) { const t5 = P.iso(P.addYears(P.D(d.eintritt), num(w.mindestJahre) || 5)); if (t5 > heute) M.push(ms("soon", "<b>Pensionsanspruch</b> (5 Jahre) ab " + dat(t5), "warte")); }
  // Abschlag
  if (r.abschlag.proz) M.push(ms("bad", "<b>Abschlag " + de(r.abschlag.proz, 1) + " %</b> – ohne Abschlag ab " + dat(r.grenzen.regel), "abs"));
  else M.push(ms("ok", "<b>Ohne Abschlag</b> zum " + dat(r.beginn), "ohneAbs"));
  // 45 Jahre: mit 65 ohne Abschlag (Zeitpunkt)
  if (d.geburt && d.eintritt) { const R = pruef45(), A = w.frei45Alter, N = w.frei45Jahre; if (!R.sinnlos) M.push(R.ok ? ms("ok", "<b>" + N + " Jahre bis " + A + "</b>: schaffst du – ohne Abschlag ab " + dat(R.t65) + " (" + de(R.have, 1) + " J.)", "z45m") : R.ab ? ms("soon", "<b>" + N + " Jahre bis " + A + "</b>: nicht geschafft, es fehlen " + de(R.fehlt, 1) + " J. – ohne Abschlag erst ab " + dat(R.ab), "z45m") : ms("bad", "<b>" + N + " Jahre bis " + A + "</b>: nicht erreichbar, es fehlen " + de(R.fehlt, 1) + " J.", "z45m")); }
  // Nächstes Jubiläum
  const jub = P.zeitstrahl(datenEff(), w).find(x => x.k === "jub" && x.d >= heute);
  if (jub) M.push(ms("soon", "<b>" + esc(jub.n.replace("-jähriges Dienstjubiläum", "-jähriges Dienstjubiläum")) + "</b> am " + dat(jub.d), "jub"));
  $("meilen").innerHTML = M.join("") + `<p class="info kinfo" hidden></p>`;
  const nOk = M.filter(x => x.includes('ms ok')).length, nBad = M.filter(x => x.includes('ms bad')).length, next = M.find(x => x.includes('ms soon'));
  $("meilenSum").innerHTML = nOk + " von " + M.length + " erreicht" + (nBad ? " · " + nBad + "× Achtung" : "") + (next ? " · nächster: " + next.replace(/<button[^>]*>.*?<\/button>/g, "").replace(/<[^>]+>/g, "").trim() : "");
  $("meilen").setAttribute("aria-label", "Meilensteine: " + M.length);
}

// ---------- Schieberegler Ruhestandsalter (live)
function renderAlterSl(r) {
  const d = state.daten, w = W(); if (!d.geburt || !r.ok) { $("alterSl").innerHTML = ""; return; }
  const geb = P.D(d.geburt), g = r.grenzen, minT = P.D(d.sb === "Ja" ? g.sb : g.antrag), regT = P.D(g.regel), maxT = P.addYears(regT, num(w.hinausMaxJahre) || 3);
  const monZw = (a, b) => { const A = new Date(a), B = new Date(b); return (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth(); };
  const max = monZw(minT, maxT), reg = monZw(minT, regT), val = Math.max(0, Math.min(max, monZw(minT, P.D(r.beginn))));
  const lab = t => { const iso = P.iso(t), mon = monZw(P.D(P.iso(P.addYears(geb, 0))), t) - 1, j = Math.floor(mon / 12), m = mon % 12; return "ab " + dat(iso).slice(3) + " · mit " + j + " J." + (m ? " " + m + " M." : ""); };
  $("alterSl").innerHTML = `<div class="sl"><div class="lt"><span>Ruhestand ziehen</span><b id="alterV">${lab(P.D(r.beginn))}</b></div><input type="range" id="alterR" min="0" max="${max}" step="1" value="${val}" aria-label="Ruhestandsbeginn"><div class="ends"><span>${d.sb === "Ja" ? "Schwerbehindert" : "Antrag"} ${dat(P.iso(minT)).slice(3)}</span><span>Altersgrenze ${dat(g.regel).slice(3)}</span><span>+${w.hinausMaxJahre} J.</span></div></div>`;
  const setze = v => { const t = P.addMonths(minT, v); if (v === reg) state.auswahl.art = "regel"; else { state.auswahl.art = v < reg ? "datum" : "hinaus"; state.auswahl.wunsch = P.iso(t); } return t; };
  $("alterR").oninput = e => { const t = setze(+e.target.value); $("alterV").textContent = lab(t); const x = aktuell(); if (x.ok) renderTop(x); document.querySelectorAll("#artCh .ch").forEach(b => b.classList.toggle("on", b.dataset.art === state.auswahl.art)); };
  $("alterR").onchange = () => { persist(); render(); };
}

// ---------- Einrichtungs-Assistent
const wizSteps = () => [
  {t: "Wann bist du geboren?", s: "Daraus ergeben sich deine Altersgrenzen.", f: [["geburt", "Geburtsdatum", "", "date", true], ["name", "Dein Name", "steht oben auf dem PDF (freiwillig)", "text"]]},
  {t: "Seit wann bist du Beamter beim Bund?", s: "Erster Tag beim jetzigen Dienstherrn, auch als Anwärter.", f: [["eintritt", "Diensteintritt", "", "date", true]]},
  {t: "Laufbahn und Besoldung", s: "Steht auf deiner Bezügemitteilung.", f: [["laufbahn", "Laufbahn", "", ["mittlerer Dienst", "gehobener Dienst"]], ["eintrittsamt", "Eintrittsamt", "Besoldungsgruppe bei der Einstellung", "GRUPPE", true], ["gruppe", "Besoldungsgruppe heute", "", "GRUPPE", true], ["stufe", "Erfahrungsstufe", "", STUFEN, true], ["stufeSeit", "In dieser Stufe seit", "für den automatischen Aufstieg", "date", true]]},
  {t: "Welche Zulagen bekommst du?", s: "Polizeizulage zählt nach 10 Jahren für die Pension, die Amtszulage immer.", f: [["pz", "Polizeizulage", "", JN], ["pzVon", "Polizeizulage seit", "nur wenn ja", "date"], ["azOn", "Amtszulage (A 9 mD / A 13 gD)", "", JN]]},
  {t: "Familie und Steuern", s: "Für Familienzuschlag und die Netto-Rechnung.", f: [["fz1", "Verheiratet / Lebenspartnerschaft", "", JN], ["land", "Bundesland", "für die Kirchensteuer", LAENDER], ["kirche", "Kirchensteuerpflichtig", "", JN]]}];
let wizI = 0;
function openWiz(i) { wizI = i || 0; fillWiz(); openSheet("wizS"); }
function fillWiz() {
  const WIZ = wizSteps(), st = WIZ[wizI];
  let h = `<p class="wizstep">Schritt ${wizI + 1} von ${WIZ.length}</p><div class="wizdots">${WIZ.map((_, i) => `<i class="${i <= wizI ? "on" : ""}"></i>`).join("")}</div><p class="wizq">${esc(st.t)}</p><p class="note" style="margin:0 0 10px">${esc(st.s)}</p>`;
  st.f.forEach(([n, l, info, opts, req]) => { h += feld(n, l, info, opts, req); });
  if (wizI === WIZ.length - 1) h += `<p class="note">Kinder, Vordienstzeiten, Rente und mehr kannst du danach unter „Meine Daten“ eintragen.</p>`;
  h += `<div class="wiznav">${wizI ? `<button class="btn" id="wizBack">Zurück</button>` : ""}<button class="btn pri" id="wizNext">${wizI === WIZ.length - 1 ? "Fertig" : "Weiter"}</button></div>`;
  $("wizBody").innerHTML = h;
  if ($("wizBack")) $("wizBack").onclick = () => { wizI--; fillWiz(); };
  $("wizNext").onclick = () => {
    const fehlt = st.f.filter(x => x[4] && !state.daten[x[0]]);
    if (fehlt.length) { toast("Bitte noch ausfüllen: " + fehlt.map(x => x[1]).join(", ")); return; }
    if (wizI < WIZ.length - 1) { wizI++; fillWiz(); return; }
    state.wizDone = true; if (!state.modus) state.modus = "einfach"; persist(); closeSheet("wizS"); toast("Fertig! Deine Pension ist berechnet.");
  };
}
$("wizBody").addEventListener("change", e => { const i = e.target.closest("[data-d]"); if (!i) return; const n = i.dataset.d; let v = i.value.trim(); if (DEFD[n] !== undefined && v === DEFD[n]) v = ""; state.daten[n] = v; persist(); if (n === "laufbahn") fillWiz(); });
$("wizSkip").onclick = () => { state.wizDone = true; persist(); closeSheet("wizS"); };

// ---------- jsPDF erst bei Bedarf laden
let pdfLib = null;
function ladePdf() {
  if (window.jspdf) return Promise.resolve();
  if (!pdfLib) pdfLib = new Promise((ok, err) => { const sc = document.createElement("script"); sc.src = "jspdf.umd.min.js"; sc.onload = ok; sc.onerror = () => { pdfLib = null; err(new Error("PDF-Modul nicht geladen")); }; document.head.appendChild(sc); });
  return pdfLib;
}

// Übergangsregel Altersgrenze (§ 51 Abs. 2 BBG) – einfach erklärt, mit Tabelle aus regelGrenze
function uebTab(gj) {
  const w = W(), rows = [];
  for (let y = 1946; y <= 1964; y++) rows.push([y, y === 1946 ? "bis 1946" : y === 1964 ? "ab 1964" : String(y)]);
  return `<table class="ueb"><tr><th>Jahrgang</th><th>Altersgrenze</th></tr>` + rows.map(([y, l]) => { const g = P.regelGrenze(P.D(y + "-06-15"), w); return `<tr${y === gj || (y === 1964 && gj > 1964) || (y === 1946 && gj && gj < 1946) ? ' class="me"' : ""}><td>${l}${y === gj || (y === 1964 && gj > 1964) || (y === 1946 && gj && gj < 1946) ? " ← du" : ""}</td><td>${g.jahre} Jahre${g.monate ? " + " + g.monate + (g.monate === 1 ? " Monat" : " Monate") : ""}</td></tr>`; }).join("") + `</table>`;
}
function uebergangBox(gj) {
  const t = uebTab(gj).replace(/^<table class="ueb"><tr><th>Jahrgang<\/th><th>Altersgrenze<\/th><\/tr>/, "").replace(/<\/table>$/, "");
  return `<div class="info" id="info-uebergang" hidden><b>Was ist die Übergangsregel?</b><br>Früher gingen Bundesbeamte mit 65 in Pension. Seit 2012 steigt die Grenze Schritt für Schritt auf 67 – je nachdem, wann du geboren bist: bis Jahrgang 1958 je Jahrgang 1 Monat mehr, ab 1959 je Jahrgang 2 Monate mehr. Wer 1964 oder später geboren ist, geht glatt mit 67 – für ihn gibt es keine Übergangsregel mehr (§ 51 BBG).<table class="ueb"><tr><th>Jahrgang</th><th>Altersgrenze</th></tr>${t}</table></div>`;
}
// Heirat und Scheitern der neuen Ehe (§§ 21, 61 BeamtVG) – Erklärung mit Beispiel aus den eigenen Zahlen
function heiratBox(H, w) {
  const m = num(w.abfindung) || 24, wg = H.witwe, abf = H.abfindung, nach = 12, rest = Math.max(0, m - nach) * wg, unt = 500, rate = Math.min(wg / 2, Math.max(200, Math.round(rest / 48 / 10) * 10));
  return `<div class="info" id="info-heirat" hidden><b>Heiraten – was passiert mit dem Witwengeld?</b><br>Das Witwengeld endet mit Ablauf des Monats der Heirat (§ 61 Abs. 1 Nr. 2 BeamtVG). Dafür gibt es einmalig eine Abfindung: das ${de(m, 0)}-Fache des Monatsbetrags, in einer Summe (§ 21 Abs. 1, 2). Bei dir: ${eur(abf)}.<br><br><b>Die neue Ehe scheitert</b><br>Wird die neue Ehe <b>aufgelöst</b> – durch Scheidung, Aufhebung oder Tod des neuen Partners – oder für nichtig erklärt, lebt das Witwengeld wieder auf (§ 61 Abs. 3). Beantragen bei der Versorgungsstelle, Urteil oder Sterbeurkunde beilegen.<br>• <b>Nur getrennt leben reicht nicht:</b> Solange die Ehe besteht, gibt es kein Witwengeld zurück.<br>• <b>Neue Ansprüche werden angerechnet:</b> Unterhalt vom geschiedenen Partner, eine Witwenrente oder Versorgung aus der neuen Ehe mindern das Witwengeld. Auch wenn du auf Unterhalt verzichtest oder dich abfinden lässt, wird der Betrag angerechnet, der sonst zu zahlen wäre (§ 61 Abs. 3 Satz 2, 3).<br>• <b>Abfindung teilweise zurück:</b> Lebt das Witwengeld innerhalb der ${de(m, 0)} Monate wieder auf, wird der Teil der Abfindung, der auf die Zeit danach entfällt, in angemessenen Monatsraten einbehalten (§ 21 Abs. 3).<br><br><b>Beispiel mit deinen Zahlen</b><br>Witwengeld ${eur(wg)} → Heirat → Abfindung ${eur(abf)}.<br>Die neue Ehe wird nach ${nach} Monaten geschieden. Der Ex-Partner zahlt z. B. ${eur(unt)} Unterhalt.<br>Witwengeld lebt wieder auf: ${eur(wg)} − ${eur(unt)} Unterhalt = <b>${eur(Math.max(0, wg - unt))}</b> im Monat.<br>Von der Abfindung sind ${de(Math.max(0, m - nach), 0)} Monate „zu viel“ gezahlt = ${eur(rest)}. Das wird in Raten einbehalten, z. B. ${eur(rate)} im Monat – dann kommen anfangs ${eur(Math.max(0, wg - unt - rate))} an.<br>Nach ${de(m, 0)} Monaten oder mehr Ehe wird nichts von der Abfindung einbehalten.<br><br><small>Quelle: §§ 21, 61 BeamtVG (gesetze-im-internet.de/beamtvg). Höhe der Raten legt die Versorgungsstelle fest; Beispielwerte (12 Monate, ${eur(unt)} Unterhalt) frei angenommen.</small></div>`;
}
// Langzeitkonto (§§ 7a–7c AZV): Vorschriften und Rechenbeispiel im ⓘ
function lzkBox(w) {
  const max = num(w.lzkMax), wo = num(w.lzkWoche), ma = num(w.lzkMehrarbeit), zj = num(w.lzkZollJahr), ws = num(w.wochenStd) || 41, bm = num(w.lzkBlockMon) || 3;
  const proJahr = wo * 43 + 60, jahre = max / proJahr, wochen = max / ws, block = Math.round(bm * 13 / 3 * ws);
  return `<div class="info" id="info-lzk" hidden><b>Darf man wirklich ${de(max, 0)} Stunden ansparen?</b><br>Ja. „Dem Langzeitkonto kann ein Zeitguthaben bis zur Höhe von ${de(max, 0)} Stunden gutgeschrieben werden“ (§ 7a Abs. 5 Satz 4 AZV). Das ist die Grenze für das ganze Konto, keine Jahresgrenze. Aber: Es gibt keinen Anspruch auf ein Konto. Die oberste Dienstbehörde entscheidet, ob Langzeitkonten geführt werden (Abs. 1), die Einzelheiten stehen in einer Dienstvereinbarung (Abs. 9). Nicht für Beamte auf Widerruf (Abs. 3).<br><br><b>So kommt Zeit auf das Konto</b><br>1. Auf Antrag bis ${de(wo, 0)} Std. je Woche länger arbeiten, wenn der Arbeitsanfall es rechtfertigt – die Differenz wird gutgeschrieben (§ 7a Abs. 4, 5).<br>2. Freizeitausgleich für angeordnete Mehrarbeit (§ 88 BBG): bis ${de(ma, 0)} Std. je Jahr (§ 7a Abs. 5).<br>3. Zoll im Schichtdienst (z. B. Grenzabfertigung, vollzugspolizeiliche Aufgaben): Ansprüche auf Dienstbefreiung nach § 88 BBG bis ${de(zj, 0)} Std. je Jahr (§ 7a Abs. 6, 7).<br><br><b>So wird es genommen (§ 7b AZV)</b><br>Nur als Freistellung bei voller Besoldung – Geld gibt es nie, auch nicht beim Ruhestand. Höchstens ${de(bm, 0)} Monate am Stück, auch direkt vor dem Ruhestand. Mehr als 6 Wochen: Antrag 3 Monate vorher. Die Dienststelle kann aus dienstlichen Gründen einen anderen Zeitraum festlegen. Nicht zusammen mit dem Hinausschieben des Ruhestands (§ 53 BBG). Während einer Abordnung wird nicht angespart, bei Versetzung wird abgebaut oder übertragen (§ 7c AZV). Die freie Zeit ist normale Dienstzeit und zählt voll für die Pension.<br><br><b>Beispiel: Zoll im Schichtdienst</b><br>${de(wo, 0)} Std. je Woche länger × 43 Arbeitswochen ≈ ${de(wo * 43, 0)} Std.<br>+ Dienstbefreiung aus Schicht-Mehrarbeit, z. B. 60 Std.<br>= ≈ ${de(proJahr, 0)} Std. im Jahr → nach gut ${de(Math.floor(jahre), 0)} Jahren sind ${de(max, 0)} Std. voll.<br>${de(max, 0)} Std. : ${de(ws, 0)} Std. je Woche ≈ ${de(Math.round(wochen), 0)} Wochen, also rund ${de(Math.round(wochen / 4.33), 0)} Monate frei bei vollem Gehalt.<br>Am Stück gehen höchstens ${de(bm, 0)} Monate (≈ ${de(block, 0)} Std.). Darum z. B.: je ${de(bm, 0)} Monate in den zwei Jahren vor dem Ruhestand und die letzten ${de(Math.max(0, Math.round(wochen / 4.33) - 2 * bm), 0)} Monate direkt davor.<br><br><small>Quelle: §§ 7a–7c AZV (gesetze-im-internet.de/azv). Ob und wie deine Behörde das Konto anbietet, steht in der Dienstvereinbarung – beim Personalrat oder der Personalstelle nachfragen.</small></div>`;
}
// ---------- Schnellinfo: Wege, früher zu Hause zu bleiben (persönlich ausgerechnet)
function renderWege(r) {
  const d = state.daten, w = W(), el = $("wege"); if (!el || !d.geburt || !d.eintritt) { if (el) el.innerHTML = `<p class="note">Erst die Stammdaten ausfüllen.</p>`; return; }
  const geb = P.D(d.geburt), sg = P.sbGrenze(geb, w), R = pruef45(), xr = mit({}, null, () => rechne("regel")), xa = mit({}, null, () => rechne("antrag"));
  const jMax = num(w.hoechstsatz) / num(w.steigerung), ueber = xr.dienst.jahre - jMax, A = w.frei45Alter, N = w.frei45Jahre;
  const li = (t, s) => `<li>${t}${s ? `<small>${s}</small>` : ""}</li>`;
  let h = `<ul class="wege">`;
  h += li(`<b>${N} Jahre → mit ${A} ohne Abschlag:</b> ` + (R.sinnlos ? "bringt dir nichts (Altersgrenze nicht nach " + A + ")" : R.ok ? "schaffst du – ab " + dat(R.t65) : R.ab ? "mit " + A + " fehlen " + de(R.fehlt, 1) + " J., ohne Abschlag ab " + dat(R.ab) : "nicht erreichbar, es fehlen " + de(R.fehlt, 1) + " J."), `§ 52 Abs. 3 BBG, § 14 Abs. 3 BeamtVG – zählen auch Bundeswehr, Rentenpflichtzeiten, Kindererziehung. Genau prüfen unter „Früher ohne Abschlag?“`);
  if (xa.ok) h += li(`<b>Antrag ab ${num(w.antragsalter) || 63}:</b> ab ${dat(xa.beginn)} mit ${de(xa.abschlag.proz, 1)} % Abschlag = ${eur(xr.brutto - xa.brutto).replace(",00", "")} weniger im Monat`, `${de(num(w.abschlagJahr), 1)} % je Jahr früher, höchstens ${de(w.abschlagMaxAntrag, 1)} %, lebenslang`);
  h += li(`<b>Schwerbehinderung (GdB 50):</b> ab ${dat(P.iso(P.ruhestandNach(geb, sg.jahre, sg.monate)))}, Abschlag höchstens ${de(w.abschlagMax, 1)} %, ohne Abschlag ab ${w.refAlterSbDu || 65}`, "§ 52 Abs. 1 BBG");
  h += li(`<b>Teilzeit im Blockmodell bis zum Ruhestand:</b> erst arbeiten, dann am Ende frei – z. B. 4 Jahre mit 75 %: 3 Jahre voll, 1 Jahr frei`, (ueber > 0 ? "Du hast bis zur Altersgrenze " + de(ueber, 1) + " Jahre mehr als für den Höchstsatz nötig – solange das reicht, kostet Teilzeit keinen Prozentpunkt Pension, nur weniger Gehalt in der Zeit. " : "Achtung: Teilzeit senkt deine Dienstjahre anteilig. ") + "§ 9 Abs. 2 AZV, auf Antrag");
  h += `<li><b>Langzeitkonto:</b> bis ${de(num(w.lzkMax), 0)} Stunden ansparen und später als bezahlte Freizeit nehmen <button class="ib sm" data-info="lzk" aria-label="Langzeitkonto: Vorschriften und Beispiel">i</button><small>Ja, ${de(num(w.lzkMax), 0)} Std. sind erlaubt – das ist die Obergrenze für das ganze Konto, nicht je Jahr (§ 7a Abs. 5 AZV). Ansparen: bis ${de(num(w.lzkWoche), 0)} Std. je Woche länger arbeiten (Abs. 4), bis ${de(num(w.lzkMehrarbeit), 0)} Std. Mehrarbeit je Jahr (Abs. 5), im Zoll-Schichtdienst bis ${de(num(w.lzkZollJahr), 0)} Std. Dienstbefreiung je Jahr (Abs. 6, 7). Nur wenn deine Behörde Langzeitkonten führt (Dienstvereinbarung). Keine Auszahlung (§ 7b AZV).</small>${lzkBox(w)}</li>`;
  h += li(`<b>Resturlaub und Gleitzeit</b> vor dem letzten Diensttag abbauen`, "Urlaub verfällt sonst; ausgezahlt wird nur in Ausnahmefällen");
  h += li(`<b>Gesetzliche Rente</b> füllt einen Abschlag meist nicht auf`, "§ 55 BeamtVG – die Grenze sinkt mit dem Abschlag. Details in „Gegenrechnung mit der Rente“");
  el.innerHTML = h + `</ul>`;
}
$("wege").addEventListener("click", e => { const ib = e.target.closest("[data-info]"); if (ib) { e.preventDefault(); const p = infoZiel(ib); if (p) { p.hidden = !p.hidden; ib.setAttribute("aria-expanded", String(!p.hidden)); } } });
$("wegeD").addEventListener("toggle", () => { if ($("wegeD").open) { const r = aktuell(); if (r.ok) renderWege(r); } });
// ---------- Gegenrechnung: Pension mit Abschlag + gesetzliche Rente nach § 55 BeamtVG
function renderGegen(r) {
  const d = state.daten, w = W(), el = $("tGegen"); if (!el || !d.geburt) return;
  const rb = num(d.renteBetrag) || 0;
  let h = `<p class="note" style="margin-top:0">Trag den Betrag aus deiner jährlichen Renteninformation ein. Die App zeigt je Ruhestandsalter, was die Rente ab Rentenbeginn noch auffüllt.${infoBtn("gegen")}</p>${infoBox("gegen")}` +
    tf("renteBetrag", "Rente laut Renteninformation (€/Monat)", "„Höhe Ihrer künftigen Regelaltersrente“", "z. B. 250") + tf("renteFrei", "davon aus freiwilligen Beiträgen (€/Monat)", "bleibt immer frei – meist 0", "0");
  if (!(rb > 0)) { el.innerHTML = h; setSum("gegen", "Füllt die gesetzliche Rente den Abschlag wieder auf?"); return; }
  const geb = P.D(d.geburt), rg = P.regelGrenze(geb, w), sg = P.sbGrenze(geb, w), tReg = P.ruhestandNach(geb, rg.jahre, rg.monate);
  const voll = mit({renteOn: "Nein"}, null, () => rechne("regel")).brutto;
  const minA = d.sb === "Ja" ? sg.jahre : num(w.antragsalter) || 63;
  let rows = "", ab = null, best = null;
  for (let a = minA; ; a++) {
    let t = P.ruhestandNach(geb, a, 0); if (t > tReg) t = tReg; const reg = t >= tReg;
    const x = mit({renteOn: "Ja"}, null, () => reg ? rechne("regel") : rechne("datum", P.iso(t)));
    if (!x.ok || !x.rente) break;
    ab = x.rente.ab;
    const auf = Math.max(0, x.rente.gesamt - x.brutto), fehlt = Math.max(0, voll - x.rente.gesamt);
    if (a === minA) best = {x, auf, fehlt};
    rows += `<div class="mrow g5"><span>${reg ? rg.jahre + (rg.monate ? "/" + rg.monate : "") : a}</span><span>${eur(x.brutto).replace(",00", "")}</span><span>${eur(x.rente.gesamt).replace(",00", "")}</span><span class="${auf > 0.5 ? "pos" : ""}">${auf > 0.5 ? "+" + eur(auf).replace(",00", "") : "0 €"}</span><span>${fehlt > 0.5 ? "−" + eur(fehlt).replace(",00", "") : "✓"}</span></div>`;
    if (reg) break;
  }
  h += `<div class="mrow g5 hd"><span>Alter</span><span>bis Rente</span><span>ab Rente</span><span>Rente füllt</span><span>zum Vollen</span></div>${rows}`;
  h += `<p class="note">Beträge brutto im Monat. „Bis Rente“ = nur Pension mit Abschlag bis ${dat(ab)}. „Ab Rente“ = Pension und Rente zusammen nach § 55. „Zum Vollen“ = Abstand zur Pension ohne Abschlag (${eur(voll)}).</p>`;
  el.innerHTML = h;
  setSum("gegen", best ? (best.auf > 0.5 ? "Mit " + minA + ": Rente füllt ab " + dat(ab).slice(3) + " " + eur(best.auf).replace(",00", "") + " auf" : "Mit " + minA + ": Rente füllt nichts auf – Grenze nach § 55 erreicht") : "");
}
// ---------- Früher ohne Abschlag: alle gesetzlichen Wege
function renderFrei(r) {
  const d = state.daten, w = W(); if (!d.geburt) return;
  const geb = P.D(d.geburt), rg = P.regelGrenze(geb, w), tReg = P.ruhestandNach(geb, rg.jahre, rg.monate), sg = P.sbGrenze(geb, w);
  const gj = +d.geburt.slice(0, 4), J = 365.25 * 86400000;
  const box = (cls, titel, txt, btn) => `<div class="fbox ${cls}"><div class="ms ${cls}" style="background:none;padding:0"><i></i><b>${titel}</b></div><p>${txt}</p>${btn || ""}</div>`;
  const take = (iso, art) => `<button class="btn small" data-take="${art || "datum"}|${iso}">Diesen Termin übernehmen</button>`;
  let h = "";
  // 1. Regelaltersgrenze
  h += box("ok", "Altersgrenze: " + dat(P.iso(tReg)), "Jahrgang " + gj + ": Ruhestand mit " + rg.jahre + (rg.monate ? " Jahren und " + rg.monate + " Monaten" : " Jahren") + " (§ 51 BBG), immer ohne Abschlag." + (gj >= 1964 ? "" : " Für deinen Jahrgang gilt eine Übergangsregel.") + ` <button class="ib sm" data-info="uebergang" aria-label="Was ist die Übergangsregel?">i</button>`, uebergangBox(gj));
  // 2. Mit 65 nach 45 Jahren (§ 52 Abs. 3 BBG + § 14 Abs. 3 BeamtVG)
  const t65 = P.ruhestandNach(geb, num(w.frei45Alter) || 65, 0);
  if (t65 < tReg) {
    const x = rechne("datum", P.iso(t65)), have = x.anrJahre, need = num(w.frei45Jahre) || 45;
    const pr = `<button class="btn pri small" data-chk45="1" style="margin-right:6px">Genau prüfen und Zeiten eintragen</button>`;
    if (have >= need - 1e-9) h += box("ok", "Mit " + w.frei45Alter + " ohne Abschlag: ab " + dat(P.iso(t65)), "Du hast dann " + de(have, 1) + " von " + need + " Jahren – das reicht. Ruhestand auf Antrag (§ 52 Abs. 3 BBG), kein Abschlag (§ 14 Abs. 3 Satz 5 BeamtVG). " + de((tReg - t65) / J * 12, 0) + " Monate früher als die Altersgrenze.", pr + take(P.iso(t65)));
    else { const t45 = P.D(P.iso(t65 + Math.ceil((need - have) * 365.25) * 86400000)), ab = P.iso(P.D(P.iso(new Date(Date.UTC(new Date(t45).getUTCFullYear(), new Date(t45).getUTCMonth() + 1, 1)).getTime())));
      h += box(P.D(ab) < tReg ? "soon" : "bad", "Mit " + w.frei45Alter + " nach " + need + " Jahren", "Mit " + w.frei45Alter + " hast du erst " + de(have, 1) + " Jahre. " + (P.D(ab) < tReg ? "Die " + need + " Jahre hast du ab " + dat(ab) + " – dann ohne Abschlag möglich." : "Die " + need + " Jahre erreichst du nicht vor der Altersgrenze.") + " Es zählen Dienstzeit (Teilzeit anteilig), Wehrdienst, Vordienstzeiten, Rentenpflichtbeiträge (z. B. Ausbildung), Kindererziehung bis 10 und Pflege – Überschneidungen nur einmal.", pr + (P.D(ab) < tReg ? take(ab) : "")); }
  }
  // 3. Schwerbehinderung
  const tSb = P.ruhestandNach(geb, sg.jahre, sg.monate), tSb0 = P.ruhestandNach(geb, num(w.refAlterSbDu) || 65, 0);
  h += box(d.sb === "Ja" ? "ok" : "", "Schwerbehinderung (GdB ab 50)", "Antrag ab " + dat(P.iso(tSb)) + " (§ 52 Abs. 1 BBG) mit Abschlag 0,3 % je Monat, höchstens " + de(w.abschlagMax, 1) + " %; <b>ohne Abschlag ab " + dat(P.iso(tSb0)) + "</b> (mit " + w.refAlterSbDu + "). " + (d.sb === "Ja" ? "Bei dir eingetragen." : "Gilt nur mit Schwerbehindertenausweis – unter Meine Daten einschalten."), d.sb === "Ja" && tSb0 < tReg ? take(P.iso(tSb0)) : "");
  // 4. Dienstunfähigkeit
  const t63 = P.ruhestandNach(geb, num(w.frei40Alter) || 63, 0), x63 = rechne("datum", P.iso(t63));
  h += box("", "Dienstunfähigkeit", "Ohne Abschlag, wenn du bei Ruhestandsbeginn mindestens " + w.frei40Alter + " bist und " + w.frei40Jahre + " Jahre hast (§ 14 Abs. 3 Satz 6) – mit " + w.frei40Alter + " hättest du " + de(x63.anrJahre, 1) + " Jahre. Sonst Abschlag bis " + de(W().abschlagMax, 1) + " %. Beruht die Dienstunfähigkeit auf einem <b>Dienstunfall</b>, gibt es nie einen Abschlag und sogar Unfallruhegehalt (§ 36). Die Versetzung erfolgt nach amtsärztlicher Untersuchung, nicht auf Wunsch.");
  // 5. Was es nicht gibt
  h += `<p class="note">Andere Wege ohne Abschlag gibt es für Bundesbeamte beim Zoll nicht: Eine besondere Altersgrenze (z. B. 62 bei der Bundespolizei) gilt im Zoll nicht, Altersteilzeit kann seit 2023 nicht mehr neu beginnen (§ 93 BBG).</p>`;
  $("tFrei").innerHTML = h;
  const best = [t65 < tReg && rechne("datum", P.iso(t65)).abschlag.proz === 0 ? t65 : null, d.sb === "Ja" ? tSb0 : null].filter(Boolean).sort((a, b) => a - b)[0];
  setSum("frei", best ? "Ohne Abschlag schon ab " + dat(P.iso(best)) + " möglich" : "Ohne Abschlag ab " + dat(P.iso(tReg)) + " – Wege geprüft");
}
$("tFrei").addEventListener("click", e => { if (e.target.closest("[data-chk45]")) { openChk(); return; } const b = e.target.closest("[data-take]"); if (!b) return; const [art, iso] = b.dataset.take.split("|"); state.auswahl.art = art; state.auswahl.wunsch = iso; persist(); render(); window.scrollTo({top: 0, behavior: "smooth"}); toast("Ruhestand ab " + dat(iso) + " übernommen."); });
$("freiBtn").onclick = () => { state.hTab = "pension"; applyView(); const el = document.querySelector('details[data-acc="frei"]'); if (state.hidden) delete state.hidden.frei; el.hidden = false; el.open = true; el.scrollIntoView({behavior: "smooth", block: "start"}); };

// ---------- Anträge und Vorlagen (vorausgefüllt)
const ANTR = [
  ["a45", "Antrag auf Ruhestand ohne Abschlag (65 nach 45 Jahren)", "§ 52 Abs. 3 BBG, § 14 Abs. 3 Satz 5 BeamtVG – mit Auflistung deiner Zeiten"],
  ["p45", "Bitte um Prüfung der 45 Jahre", "Bestätigung, ab wann du ohne Abschlag gehen kannst"],
  ["antrag", "Antrag auf Ruhestand ab " + "63", "§ 52 Abs. 3 BBG – mit Abschlag, oder ohne Abschlag mit 65 nach 45 Jahren"],
  ["sb", "Antrag auf Ruhestand mit Schwerbehinderung", "§ 52 Abs. 1 BBG"],
  ["hinaus", "Antrag auf Hinausschieben des Ruhestands", "§ 53 Abs. 1 BBG – spätestens 6 Monate vorher"],
  ["auskunft", "Antrag auf Versorgungsauskunft", "§ 49 Abs. 10 BeamtVG"],
  ["vorab", "Antrag auf Vorabentscheidung über Vordienstzeiten", "§ 49 Abs. 2 Satz 2 BeamtVG"]];
function renderAntr(r) {
  const dienst = state.daten.absender === "Dienstanschrift";
  $("tAntr").innerHTML = `<div class="absSeg" role="group" aria-label="Absender"><span class="lbl">Absender:</span><button data-absw="Privatanschrift" class="${dienst ? "" : "on"}">privat</button><button data-absw="Dienstanschrift" class="${dienst ? "on" : ""}">dienstlich</button></div>` + `<p class="note" style="margin-top:0">Fertige Musteranträge mit deinen Daten und dem aktuellen Rechtsstand – ausdrucken, unterschreiben, auf dem Dienstweg abgeben. Die Paragrafen und Fristen kommen aus der Werte-Datei und sind damit immer aktuell.</p>` +
    ANTR.map(([k, t, s]) => `<button class="vrow" data-antr="${k}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left"><span><b>${esc(t)}</b><small>${esc(s)}</small></span><b style="color:var(--navy2)">PDF</b></button>`).join("") +
    `<p class="note">Offizielle Vordrucke: Beim Zoll gibt es sie im Intranet bzw. bei deiner Personalstelle; die Musteranträge enthalten alle nötigen Angaben und können formlos eingereicht werden. Der Ruhestand zur Altersgrenze kommt automatisch – dafür ist kein Antrag nötig. Fehlende Angaben (Personalnummer, Stellenzeichen, Anschrift) unter Meine Daten ergänzen.</p>`;
}
$("tAntr").addEventListener("click", e => { const sw = e.target.closest("[data-absw]"); if (!sw) return; e.stopPropagation(); state.daten.absender = sw.dataset.absw; persist(); renderAntr(aktuell()); if ((sw.dataset.absw === "Dienstanschrift" ? !(state.daten.dStrasse || state.daten.dOrt) : !(state.daten.strasse || state.daten.ort))) toast("Bitte unter Meine Daten → Zur Person die " + sw.dataset.absw + " eintragen."); }, true);
$("tAntr").addEventListener("click", e => { const b = e.target.closest("[data-antr]"); if (!b) return; antrTyp = b.dataset.antr; antrSnap = null; fillAntr(); openSheet("antrS"); ladePdf().catch(() => {}); });
// 2.41: Vor dem PDF alles eintragen, was im Antrag noch fehlt – der Text bricht im PDF automatisch sauber um
let antrTyp = "", antrSnap = null;
function antrTa(n, l, info, ph, rows) {
  const v = state.daten[n] || "", has = !!v;
  return `<div class="set full"><div class="lt">${esc(l)}${info ? `<small>${esc(info)}</small>` : ""}</div><span class="inx"><textarea data-d="${n}" rows="${rows || 3}" placeholder="${esc(ph || "")}" aria-label="${esc(l)}">${esc(v)}</textarea>${has ? `<button type="button" class="x" data-clr="${n}" aria-label="Feld leeren">✕</button>` : ""}</span></div>`;
}
function antrIn(n, l, ph) { const v = state.daten[n] || ""; return `<div class="set full"><div class="lt">${esc(l)}</div>${ctl(n, "text", v, ph, !!v)}</div>`; }
function fillAntr() {
  const d = state.daten, typ = antrTyp, A = ANTR.find(x => x[0] === typ); if (!A) return;
  $("antrS-h").textContent = A[1].replace(/^Antrag auf /, "").replace(/^\w/, c => c.toUpperCase());
  const dienst = d.absender === "Dienstanschrift", fehlt = [];
  if (!antrSnap) antrSnap = {name: !d.name, persNr: !d.persNr, str: dienst ? !d.dStrasse : !d.strasse, ort: dienst ? !d.dOrt : !d.ort}; // beim Öffnen merken, damit Felder beim Tippen nicht verschwinden
  if (antrSnap.name) fehlt.push(antrIn("name", "Name", "Vor- und Nachname"));
  if (antrSnap.persNr) fehlt.push(antrIn("persNr", "Personalnummer", ""));
  if (antrSnap.str) fehlt.push(antrIn(dienst ? "dStrasse" : "strasse", "Straße und Hausnummer", ""));
  if (antrSnap.ort) fehlt.push(antrIn(dienst ? "dPlz" : "plz", "PLZ", ""), antrIn(dienst ? "dOrt" : "ort", "Ort", ""));
  let h = `<p class="note" style="margin-top:0">Trag hier ein, was im Antrag noch fehlt. Längere Texte brechen im PDF automatisch sauber um. Alles wird gespeichert und ist beim nächsten Mal schon da.</p>`;
  if (fehlt.length) h += `<h3 class="antrH">✍️ Absender – fehlt noch</h3>` + fehlt.join("");
  h += `<h3 class="antrH">📮 Empfänger</h3>` + antrIn("ant_empf", "Stelle", "Dienststellenleitung") + antrIn("dienststelle", "Behörde / Dienststelle", "z. B. Hauptzollamt …")
    + antrIn("ant_empfStr", "Straße", dienst || d.dStrasse ? d.dStrasse || "" : "") + antrIn("ant_empfOrt", "PLZ und Ort", [d.dPlz, d.dOrt].filter(Boolean).join(" "))
    + `<p class="note">Leere Felder: oben „Dienststellenleitung“ und die Anschrift aus deiner Dienstanschrift. Der Antrag geht „auf dem Dienstweg“.</p>`;
  h += `<h3 class="antrH">📝 Text</h3>`;
  if (typ === "hinaus") h += antrTa("ant_begr", "Begründung (dienstliches Interesse)", "Warum dein Weiterarbeiten im Interesse des Dienstes liegt, z. B. Einarbeitung, Personalmangel, laufende Projekte.", "", 5);
  if (typ === "vorab") h += antrTa("ant_zeiten", "Weitere Zeiten (eine pro Zeile)", "Zeiten, die nicht unter Meine Daten stehen – z. B. „Studium 01.10.1995 – 30.09.1998“.", "", 3);
  h += antrTa("ant_erg_" + typ, "Ergänzung (optional)", "Eigener Absatz vor dem Gruß.", "", 3) + antrTa("ant_anl_" + typ, "Anlagen (optional, eine pro Zeile)", "", typ === "sb" ? "Kopie Schwerbehindertenausweis" : "z. B. Kopie Wehrdienstbescheinigung", 2);
  h += `<button class="btn pri" id="antrGo" style="width:100%;margin-top:14px">📄 PDF erstellen</button>`;
  $("antrBody").innerHTML = h;
  $("antrGo").onclick = async () => { try { await ladePdf(); const {blob, name} = makeAntrag(typ); deliver(blob, name, name.replace(".pdf", "")); } catch (err) { console.error(err); toast("PDF konnte nicht erstellt werden – Daten vollständig?"); } };
}
$("antrBody").addEventListener("change", e => { const i = e.target.closest("[data-d]"); if (!i) return; state.daten[i.dataset.d] = i.value.trim(); persist(); const sc = $("antrBody").scrollTop, fo = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.d : null; fillAntr(); $("antrBody").scrollTop = sc; if (fo) { const f = $("antrBody").querySelector(`[data-d="${fo}"]`); if (f) f.focus(); } });
function makeAntrag(typ) {
  // 2.41: Briefbild nach DIN 5008 (Form B): Rand links 25 mm, Anschriftfeld ab 45 mm, Informationsblock rechts ab 125 mm,
  // Falz- und Lochmarken, Betreff fett ohne „Betreff:“, automatischer Seitenumbruch mit Seitenzahlen
  const d = state.daten, w = W(), {jsPDF} = window.jspdf, doc = new jsPDF({unit: "pt", format: "a4"}), mm = x => x * 72 / 25.4, M = mm(25), W0 = 595.28, MR = mm(20);
  const pdfTxt = s => String(s).replace(/−/g, "-").replace(/–/g, "-").replace(/­/g, "").replace(/[„“]/g, '"').replace(/[‚‘’]/g, "'");
  let y = 70;
  const neueSeite = () => { doc.addPage(); y = mm(25); };
  const t = (s, o = {}) => {
    doc.setFont("helvetica", o.b ? "bold" : "normal"); doc.setFontSize(o.s || 11); doc.setTextColor(0);
    const L = doc.splitTextToSize(pdfTxt(s), o.w || W0 - M - MR), lh = o.lh || 15;
    L.forEach(z => { if (!o.fest && y > 842 - mm(25)) neueSeite(); doc.text(z, o.x || M, y); y += lh; });
    y += o.gap || 0;
  };
  const heute = todayIso(), geb = P.D(d.geburt), rg = P.regelGrenze(geb, w), tReg = P.iso(P.ruhestandNach(geb, rg.jahre, rg.monate));
  const dienstl = d.absender === "Dienstanschrift" && (d.dStrasse || d.dOrt);
  const strasse = dienstl ? d.dStrasse : d.strasse, plzOrt = (dienstl ? [d.dPlz, d.dOrt] : [d.plz, d.ort]).filter(Boolean).join(" ");
  // Briefkopf: Absender
  y = mm(17);
  if (d.name) t(d.name, {b: true, s: 12, lh: 15, fest: true});
  [dienstl ? d.dienststelle : "", strasse, plzOrt].filter(Boolean).forEach(x => t(x, {s: 10, lh: 13, fest: true}));
  // Anschriftfeld (85 × 45 mm ab 45 mm): Rücksendeangabe, Vermerk, Empfänger
  y = mm(45) + mm(12.7) - 9;
  doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(90);
  doc.text(pdfTxt([d.name, strasse, plzOrt].filter(Boolean).join(" · ")), M, y, {maxWidth: mm(85)}); doc.setDrawColor(150); doc.setLineWidth(0.4); doc.line(M, y + 2, M + mm(80), y + 2);
  doc.setFontSize(9); doc.setTextColor(0); doc.text("Auf dem Dienstweg", M, mm(45) + mm(17.7) - 4);
  y = mm(45) + mm(17.7) + 12;
  const empfOrt = d.ant_empfOrt || [d.dPlz, d.dOrt].filter(Boolean).join(" "), empfStr = d.ant_empfStr || d.dStrasse;
  [d.ant_empf || "Dienststellenleitung", d.dienststelle || "", empfStr, empfOrt].filter(Boolean).slice(0, 6).forEach(x => t(x, {lh: 13.5, w: mm(85), fest: true}));
  // Informationsblock rechts (ab 125 mm, oben bündig mit dem Anschriftfeld 50 mm)
  let yR = mm(50); const XL = mm(125), XV = mm(125) + 78;
  [["Name", d.name], ["Personalnummer", d.persNr], ["Stellenzeichen", d.stellenz], ["Amtsbezeichnung", d.amtsbez], ["Datum", dat(heute)]].filter(x => x[1]).forEach(([l, v]) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(90); doc.text(pdfTxt(l), XL, yR);
    doc.setFontSize(9.5); doc.setTextColor(0); const L = doc.splitTextToSize(pdfTxt(v), W0 - MR - XV); doc.text(L, XV, yR); yR += 12.5 * L.length;
  });
  // Falzmarken (105 / 210 mm) und Lochmarke (148,5 mm)
  doc.setDrawColor(160); doc.setLineWidth(0.5); [105, 210].forEach(f => doc.line(mm(4), mm(f), mm(9), mm(f))); doc.line(mm(4), mm(148.5), mm(11), mm(148.5));
  y = Math.max(mm(103.4), yR + 14);
  const a = aktuell();
  let betreff = "", text = [];
  if (typ === "antrag") {
    const t65 = P.ruhestandNach(geb, num(w.frei45Alter) || 65, 0), x65 = P.D(tReg) > t65 ? rechne("datum", P.iso(t65)) : null, frei = x65 && x65.anrJahre >= num(w.frei45Jahre);
    const ab = state.auswahl.art === "datum" && state.auswahl.wunsch ? state.auswahl.wunsch : frei ? P.iso(t65) : rechne("antrag").beginn;
    betreff = "Antrag auf Versetzung in den Ruhestand nach § 52 Abs. 3 BBG";
    text = ["Sehr geehrte Damen und Herren,", "hiermit beantrage ich, mich mit Ablauf des " + dat(P.iso(P.D(ab) - 86400000)) + " nach § 52 Abs. 3 des Bundesbeamtengesetzes in den Ruhestand zu versetzen (Ruhestand ab " + dat(ab) + "). Ich habe zu diesem Zeitpunkt das " + rechne("datum", ab).alter + ". Lebensjahr vollendet.",
      frei && ab >= P.iso(t65) ? "Zum Ruhestandsbeginn habe ich das " + w.frei45Alter + ". Lebensjahr vollendet und mindestens " + w.frei45Jahre + " Jahre berücksichtigungsfähige Zeiten (nach meiner Berechnung " + de(x65.anrJahre, 1) + " Jahre). Ich bitte daher, das Ruhegehalt nach § 14 Abs. 3 Satz 5 BeamtVG ohne Versorgungsabschlag festzusetzen." : "Mir ist bekannt, dass sich das Ruhegehalt um einen Versorgungsabschlag nach § 14 Abs. 3 BeamtVG vermindert.",
      "Ich bitte um Bestätigung des Eingangs und um eine Versorgungsauskunft nach § 49 Abs. 10 BeamtVG zum genannten Termin."];
  } else if (typ === "sb") {
    const ab = state.auswahl.art === "sb" ? a.beginn : rechne("sb").beginn;
    betreff = "Antrag auf Versetzung in den Ruhestand nach § 52 Abs. 1 BBG (Schwerbehinderung)";
    text = ["Sehr geehrte Damen und Herren,", "hiermit beantrage ich, mich nach § 52 Abs. 1 des Bundesbeamtengesetzes mit Beginn des " + dat(ab) + " in den Ruhestand zu versetzen. Ich bin schwerbehindert im Sinne von § 2 Abs. 2 SGB IX; eine Kopie meines Schwerbehindertenausweises liegt bei.",
      "Mir ist bekannt, dass sich das Ruhegehalt vor Vollendung des " + w.refAlterSbDu + ". Lebensjahres um einen Versorgungsabschlag von 0,3 % je Monat, höchstens " + de(w.abschlagMax, 1) + " %, vermindert (§ 14 Abs. 3 BeamtVG).", "Ich bitte um eine Versorgungsauskunft nach § 49 Abs. 10 BeamtVG zum genannten Termin."];
  } else if (typ === "hinaus") {
    const bis = state.auswahl.art === "hinaus" && state.auswahl.wunsch ? state.auswahl.wunsch : P.iso(P.addYears(P.D(tReg), 1));
    const frist = P.iso(P.addMonths(P.D(tReg), -num(w.hinausAntragMon)));
    betreff = "Antrag auf Hinausschieben des Eintritts in den Ruhestand nach § 53 Abs. 1 BBG";
    text = ["Sehr geehrte Damen und Herren,", "ich erreiche die gesetzliche Altersgrenze mit Ablauf des " + dat(P.iso(P.D(tReg) - 86400000)) + ". Hiermit beantrage ich nach § 53 Abs. 1 des Bundesbeamtengesetzes, den Eintritt in den Ruhestand bis zum Ablauf des " + dat(P.iso(P.D(bis) - 86400000)) + " hinauszuschieben" + " (höchstens " + w.hinausMaxJahre + " Jahre).",
      "Begründung (dienstliches Interesse): ______________________________________________________________ ______________________________________________________________________________________________ ______________________________________________________________________________________________",
      "Für die Zeit nach Erreichen des Höchstruhegehaltssatzes bitte ich um Zahlung des Zuschlags nach § 7a BBesG (" + de(w.hinausZuschlag, 0) + " % des Grundgehalts).", "Der Antrag wird fristgerecht spätestens sechs Monate vor Erreichen der Altersgrenze gestellt (Frist: " + dat(frist) + ")."];
  } else if (typ === "auskunft") {
    betreff = "Antrag auf Erteilung einer Versorgungsauskunft nach § 49 Abs. 10 BeamtVG";
    text = ["Sehr geehrte Damen und Herren,", "hiermit beantrage ich eine Auskunft über meinen Anspruch auf Versorgungsbezüge nach § 49 Abs. 10 BeamtVG.", "Bitte legen Sie folgende Ruhestandstermine zugrunde: Altersgrenze " + dat(tReg) + (a.beginn !== tReg ? " sowie " + dat(a.beginn) : "") + ".",
      "Bitte berücksichtigen Sie dabei insbesondere: " + [d.pz === "Ja" ? "die Polizeizulage (Vorbem. Nr. 3a BBesO)" : "", d.azOn === "Ja" ? "die Amtszulage" : "", d.bwVon ? "Wehrdienst " + dat(d.bwVon) + " – " + dat(d.bwBis) : "", d.landVon ? "Beamtenzeit beim früheren Dienstherrn " + dat(d.landVon) + " – " + dat(d.landBis) : "", (d.kids || []).some(c => c.kez === "Ja") ? "Kindererziehungszuschläge (§ 50a BeamtVG)" : "", d.renteOn === "Ja" ? "meine gesetzliche Rente (§ 55 BeamtVG)" : ""].filter(Boolean).join("; ") + ".", "Vielen Dank."];
  } else if (typ === "vorab") {
    betreff = "Antrag auf Vorabentscheidung über die Berücksichtigung von Zeiten als ruhegehaltfähig (§ 49 Abs. 2 Satz 2 BeamtVG)";
    const z = [d.lehreVon ? "Berufsausbildung " + dat(d.lehreVon) + " – " + dat(d.lehreBis) + " (§ 12 BeamtVG)" : "", d.bwVon ? (d.bwArt || "Wehrdienst") + " " + dat(d.bwVon) + " – " + dat(d.bwBis) + " (§§ 8, 9 BeamtVG)" : "", d.landVon ? "Beamtenverhältnis bei einem anderen Dienstherrn " + dat(d.landVon) + " – " + dat(d.landBis) + " (§ 6 BeamtVG)" : "", d.adVon ? "Tätigkeit als Arbeitnehmer im öffentlichen Dienst " + dat(d.adVon) + " – " + dat(d.adBis) + " (§ 10 BeamtVG)" : "", num(d.hochschuleTage) > 0 ? "Hochschul-/Fachschulausbildung, " + d.hochschuleTage + " Tage (§ 12 BeamtVG)" : ""].filter(Boolean);
    text = ["Sehr geehrte Damen und Herren,", "hiermit beantrage ich nach § 49 Abs. 2 Satz 2 BeamtVG eine Vorabentscheidung darüber, welche der folgenden Zeiten als ruhegehaltfähige Dienstzeit berücksichtigt werden:", (z.length ? z.map(x => "– " + x).join("\n") : "– ____________________________________________"), "Nachweise (Zeugnisse, Dienstzeitbescheinigung, Wehrdienstbescheinigung) liegen bei bzw. werden nachgereicht."];
  }
  if (typ === "a45" || typ === "p45") {
    const R = pruef45(), ab = R.ab || R.t65, z = typ === "a45" ? rechne("datum", ab).z45 : R.x.z45; // Zeiten bis zum beantragten Ruhestand
    const liste = z.liste.sort((a, b) => a.von < b.von ? -1 : 1).map(x => "– " + x.n + ": " + dat(x.von) + " bis " + dat(x.bis) + (x.anteil < 1 ? " (zu " + de(x.anteil * 100, 0) + " %)" : "")).concat(z.pausch ? ["– weitere Zeiten (Kindererziehung/Pflege/Pflichtbeiträge) pauschal: " + de(z.pausch, 2) + " Jahre"] : []);
    if (typ === "a45") {
      betreff = "Antrag auf Versetzung in den Ruhestand nach § 52 Abs. 3 BBG ohne Versorgungsabschlag (§ 14 Abs. 3 Satz 5 BeamtVG)";
      text = ["Sehr geehrte Damen und Herren,", "hiermit beantrage ich, mich mit Ablauf des " + dat(P.iso(P.D(ab) - 86400000)) + " nach § 52 Abs. 3 BBG in den Ruhestand zu versetzen (Ruhestand ab " + dat(ab) + "). Zu diesem Zeitpunkt habe ich das " + rechne("datum", ab).alter + ". Lebensjahr vollendet.",
        "Ich habe nach meiner Berechnung " + de(rechne("datum", ab).anrJahre, 2) + " Jahre berücksichtigungsfähige Zeiten im Sinne von § 14 Abs. 3 Satz 5 BeamtVG zurückgelegt (erforderlich: " + R.need + " Jahre). Ich bitte daher, das Ruhegehalt ohne Versorgungsabschlag festzusetzen. Folgende Zeiten mache ich geltend (Überschneidungen nur einmal gezählt):", liste.join("\n"),
        "Nachweise (Versicherungsverlauf der Deutschen Rentenversicherung, Dienstzeitbescheinigungen, Geburtsurkunden) füge ich bei bzw. reiche ich nach. Sollten aus Ihrer Sicht Zeiten fehlen, bitte ich um kurzfristige Mitteilung."];
    } else {
      betreff = "Bitte um Prüfung der berücksichtigungsfähigen Zeiten nach § 14 Abs. 3 Satz 5 BeamtVG (Ruhestand mit " + w.frei45Alter + " ohne Abschlag)";
      text = ["Sehr geehrte Damen und Herren,", "ich beabsichtige, nach § 52 Abs. 3 BBG vorzeitig in den Ruhestand zu treten, frühestens zum " + dat(R.t65) + ". Ich bitte um Prüfung und schriftliche Bestätigung, ob und ab wann ich die Voraussetzung von mindestens " + R.need + " Jahren berücksichtigungsfähiger Zeiten nach § 14 Abs. 3 Satz 5 BeamtVG erfülle, sodass kein Versorgungsabschlag anfällt.",
        "Nach meiner Berechnung habe ich mit " + w.frei45Alter + " Jahren " + de(R.have, 2) + " Jahre" + (R.ok ? "." : "; die " + R.need + " Jahre wären " + (R.ab ? "ab " + dat(R.ab) : "nicht vor der Altersgrenze") + " erfüllt.") + " Folgende Zeiten mache ich geltend:", liste.join("\n"),
        z.luecken.length ? "Lücken in meinem Verlauf: " + z.luecken.map(l => dat(l.von) + " – " + dat(l.bis)).join("; ") + ". Bitte teilen Sie mir mit, ob hierfür Nachweise anerkannt werden können." : "",
        "Ich bitte außerdem um eine Versorgungsauskunft nach § 49 Abs. 10 BeamtVG zum " + dat(R.ab || R.t65) + "."].filter(Boolean);
    }
  }
  if (typ === "hinaus" && d.ant_begr) text = text.map(x => /^Begründung \(dienstliches Interesse\)/.test(x) ? "Begründung (dienstliches Interesse): " + d.ant_begr : x);
  if (typ === "vorab" && d.ant_zeiten) { const extra = d.ant_zeiten.split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => "– " + x).join("\n"); if (extra) text[2] = /^– _+$/.test(text[2]) ? extra : text[2] + "\n" + extra; }
  if (d["ant_erg_" + typ]) text.push(d["ant_erg_" + typ]);
  t(betreff, {b: true, s: 11, gap: 15});
  text.forEach(x => t(x, {gap: x === "Sehr geehrte Damen und Herren," ? 6 : 9}));
  if (y > 842 - mm(25) - 75) neueSeite();
  y += 4; t("Mit freundlichen Grüßen"); y += 42;
  t(d.name || "", {s: 11});
  const anl = (d["ant_anl_" + typ] || (typ === "sb" ? "Kopie Schwerbehindertenausweis" : "")).split(/\n+/).map(x => x.trim()).filter(Boolean);
  if (anl.length) { y += 14; t(anl.length > 1 ? "Anlagen" : "Anlage", {b: true, s: 10.5, lh: 14}); anl.forEach(x => t(x, {s: 10.5, lh: 14})); }
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i); doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(130);
    doc.text(pdfTxt("Musterantrag aus dem Pensionsrechner " + APP_VERSION + ", Rechtsstand " + dat(state.basis && state.basis.stand || WERTE_STAND) + " – bitte vor dem Absenden prüfen."), W0 / 2, 822, {align: "center"});
    if (seiten > 1) { doc.setFontSize(9); doc.setTextColor(60); doc.text("Seite " + i + " von " + seiten, W0 - MR, 822, {align: "right"}); }
  }
  doc.setProperties({title: betreff, author: d.name || ""});
  const n = {a45: "Antrag Ruhestand ohne Abschlag 45 Jahre", p45: "Bitte um Prüfung 45 Jahre", antrag: "Antrag Ruhestand", sb: "Antrag Ruhestand Schwerbehinderung", hinaus: "Antrag Hinausschieben", auskunft: "Antrag Versorgungsauskunft", vorab: "Antrag Vorabentscheidung"}[typ];
  return {blob: doc.output("blob"), name: n + (d.name ? " " + d.name.replace(/[\\/:*?"<>|]/g, "") : "") + ".pdf", doc};
}

// ---------- Prüfung „mit 65 nach 45 Jahren“ (§ 52 Abs. 3 BBG, § 14 Abs. 3 Satz 5 BeamtVG)
function pruef45() {
  const d = state.daten, w = W(), geb = P.D(d.geburt), rg = P.regelGrenze(geb, w), tReg = P.ruhestandNach(geb, rg.jahre, rg.monate);
  const t65 = P.ruhestandNach(geb, num(w.frei45Alter) || 65, 0), need = num(w.frei45Jahre) || 45;
  const x = rechne("datum", P.iso(Math.min(t65, tReg)));
  let ab = null;
  if (x.anrJahre >= need - 1e-9) ab = P.iso(t65);
  else for (let m = 1; P.addMonths(t65, m) < tReg; m++) { const t = P.addMonths(t65, m), y = rechne("datum", P.iso(t)); if (y.anrJahre >= need - 1e-9) { ab = P.iso(t); break; } }
  return {x, t65: P.iso(t65), tReg: P.iso(tReg), need, have: x.anrJahre, ok: x.anrJahre >= need - 1e-9, ab, fehlt: Math.max(0, need - x.anrJahre), sinnlos: t65 >= tReg};
}
function openChk() { fillChk(); openSheet("chkS"); }
function fillChk() {
  const d = state.daten, w = W(); if (!Array.isArray(d.z45)) d.z45 = [];
  if (!d.geburt || !d.eintritt) { $("chkBody").innerHTML = `<p class="note">Bitte zuerst die Stammdaten ausfüllen.</p>`; return; }
  const R = pruef45(), z = R.x.z45;
  let h = `<p class="note" style="margin-top:0">Voraussetzung (§ 14 Abs. 3 Satz 5 BeamtVG): Beim Ruhestand auf Antrag (§ 52 Abs. 3 BBG) bist du mindestens ${w.frei45Alter} und hast mindestens ${R.need} Jahre berücksichtigungsfähige Zeiten – dann gibt es keinen Abschlag.${infoBtn("z45")}</p>${infoBox("z45")}`;
  // Ergebnis
  const cls = R.sinnlos ? "" : R.ok ? "ok" : R.ab ? "soon" : "bad";
  h += `<div class="res45 ${cls}">${R.sinnlos ? `<b>Deine Altersgrenze liegt nicht nach ${w.frei45Alter} – die Regel bringt dir nichts.</b>` :
    `<span class="lbl">Berücksichtigungsfähige Zeiten bis ${dat(R.t65)} (mit ${w.frei45Alter})</span><span class="big2">${de(R.have, 2)} von ${R.need} Jahren</span>
    <b>${R.ok ? "✓ Erfüllt – Ruhestand ohne Abschlag ab " + dat(R.t65) + " möglich" : R.ab ? "Noch nicht mit " + w.frei45Alter + ": es fehlen " + de(R.fehlt, 2) + " Jahre. Erfüllt ab " + dat(R.ab) : "Nicht erfüllt: es fehlen " + de(R.fehlt, 2) + " Jahre bis zur Altersgrenze"}</b>
    <p class="note">${R.ok || R.ab ? "Das sind " + de((P.D(R.tReg) - P.D(R.ab)) / (30.4375 * 86400000), 0) + " Monate vor deiner Altersgrenze (" + dat(R.tReg) + ") – ohne Abschlag. Ohne die Regel kostet derselbe Termin " + de(rechne("datum", R.ab || R.t65).abschlag.proz || Math.min(num(w.abschlagMaxAntrag), Math.round((P.D(R.tReg) - P.D(R.ab)) / (30.4375 * 86400000)) * 0.3), 1) + " % Abschlag." : "Fehlende Zeiten unten ergänzen, z. B. Rentenbeiträge aus Arbeit vor dem öffentlichen Dienst, Kindererziehung oder Pflege."}</p>`}</div>`;
  if (!R.sinnlos) h += `<div class="grid2">${R.ok || R.ab ? `<button class="btn acc small" id="c45take">Termin ${dat(R.ab)} übernehmen</button>` : ""}<button class="btn pri small" id="c45pdfA">Antrag ohne Abschlag (PDF)</button><button class="btn pri small" id="c45pdfP">Bitte um Prüfung (PDF)</button></div>`;
  // gezählte Zeiten
  h += `<h4 class="sub">Diese Zeiten zählen (Überschneidungen nur einmal)</h4>`;
  h += z.liste.sort((a, b) => a.von < b.von ? -1 : 1).map(x => `<div class="zrow"><span>${esc(x.n)}<small>${dat(x.von)} – ${dat(x.bis)}${x.anteil < 1 ? " · zu " + de(x.anteil * 100, 0) + " %" : ""}${x.k === "dienst" && (d.teilzeit || []).length && x.n.startsWith("Beamtenzeit") ? " · Teilzeit anteilig" : ""}</small></span><b>${de((P.D(x.bis) - P.D(x.von)) / (365.25 * 86400000) + 1 / 365.25, 2)} J.</b></div>`).join("");
  if (z.pausch) h += `<div class="zrow"><span>Pauschal eingetragene Jahre<small>Meine Daten → Zeiten (Kindererziehung/Pflege, Pflichtbeitragsjahre)</small></span><b>${de(z.pausch, 2)} J.</b></div>`;
  h += `<div class="zrow sum"><span>Zusammen, ohne Doppelzählung</span><b>${de(R.have, 2)} J.</b></div>`;
  if (z.luecken.length) h += `<h4 class="sub">Lücken ab 1 Monat</h4>` + z.luecken.map(l => `<div class="zrow"><span>${dat(l.von)} – ${dat(l.bis)}<small>Was war da? Arbeit mit Rentenbeiträgen, Ausbildung, Wehrdienst, Kindererziehung oder Pflege unten eintragen.</small></span><b>${l.tage} T.</b></div>`).join("");
  h += `<label class="sw" style="margin-top:12px"><input type="checkbox" class="zchk" id="kez45"${d.kez45 !== "Nein" ? " checked" : ""}><span><b>Kindererziehung automatisch aus meinen Kindern</b><small>bis zum 10. Geburtstag, nur Kinder mit „Erziehung mir zugeordnet“ (Meine Daten → Familie)</small></span></label>`;
  // weitere Zeiten
  h += `<h4 class="sub">Weitere Zeiten eintragen</h4>`;
  h += d.z45.length ? `<div class="z45 lbl"><span>Art</span><span>von</span><span>bis</span><span></span></div>` : `<p class="note" style="margin:0 0 6px">Bundeswehr, Ausbildung, frühere Dienstherren und Teilzeit trägst du unter Meine Daten ein – sie sind oben schon dabei. Hier kommt alles andere hin.</p>`;
  d.z45.forEach((x, i) => h += `<div class="z45"><select data-z45="${i}|art">${Object.entries(P.Z45ART).map(([k, l]) => `<option value="${k}"${(x.art || "rv") === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select><input type="date" data-z45="${i}|von" value="${esc(x.von || "")}"><input type="date" data-z45="${i}|bis" value="${esc(x.bis || "")}"><button data-z45del="${i}" aria-label="Löschen">✕</button></div>`);
  h += `<button class="btn small" id="z45Add">+ Zeit</button>`;
  h += `<p class="note">Zählt nicht: Studium und Schule (außer mit Rentenbeiträgen), Arbeitslosigkeit, freiwillige Rentenbeiträge, Minijob ohne Rentenbeiträge. Verbindlich prüft die Versorgungsstelle – am besten mit dem Formschreiben oben.</p>`;
  const sc = $("chkBody").scrollTop; $("chkBody").innerHTML = h; $("chkBody").scrollTop = sc;
  $("z45Add").onclick = () => { d.z45.push({art: "rv", von: "", bis: ""}); persist(); fillChk(); };
  $("kez45").onchange = e => { d.kez45 = e.target.checked ? "Ja" : "Nein"; persist(); fillChk(); render(); };
  if ($("c45take")) $("c45take").onclick = () => { state.auswahl.art = "datum"; state.auswahl.wunsch = R.ab; persist(); closeSheet("chkS"); window.scrollTo({top: 0, behavior: "smooth"}); toast("Ruhestand ab " + dat(R.ab) + " übernommen."); };
  const pdf = typ => async () => { try { await ladePdf(); const {blob, name} = makeAntrag(typ); deliver(blob, name, name.replace(".pdf", "")); } catch (err) { console.error(err); toast("PDF konnte nicht erstellt werden."); } };
  if ($("c45pdfA")) { $("c45pdfA").onclick = pdf("a45"); $("c45pdfP").onclick = pdf("p45"); }
}
$("chkBody").addEventListener("change", e => { const i = e.target.closest("[data-z45]"); if (!i) return; const [k, f] = i.dataset.z45.split("|"); state.daten.z45[+k][f] = i.value; persist(); fillChk(); render(); });
$("chkBody").addEventListener("click", e => { const b = e.target.closest("[data-z45del]"); if (b) { state.daten.z45.splice(+b.dataset.z45del, 1); persist(); fillChk(); render(); return; } const ib = e.target.closest("[data-info]"); if (ib) { const p = infoZiel(ib); if (p) p.hidden = !p.hidden; } });

// ---------- Blätter
// Hintergrund sperren, solange ein Blatt oder Dialog offen ist (auch iOS: body fixieren, Position merken)
let lockN = 0, lockY = 0;
function lockScroll() { if (lockN++ > 0) return; lockY = window.scrollY; const b = document.body.style; b.position = "fixed"; b.top = -lockY + "px"; b.left = "0"; b.right = "0"; b.width = "100%"; b.overflow = "hidden"; }
function unlockScroll() { if (lockN === 0 || --lockN > 0) return; const b = document.body.style; b.position = b.top = b.left = b.right = b.width = b.overflow = ""; window.scrollTo(0, lockY); }
function openSheet(id) { if ($(id).classList.contains("open")) return; fokusMerken(); $(id).classList.add("open"); lockScroll(); fokusSetzen($(id).querySelector(".sh h2")); }
function closeSheet(id) { if (!$(id).classList.contains("open")) return; $(id).classList.remove("open"); unlockScroll(); render(); fokusZurueck(); }
// Wischen auf dem abgedunkelten Hintergrund oder am Rand eines Blatts darf die Seite dahinter nicht bewegen
document.addEventListener("touchmove", e => { if (lockN && !e.target.closest(".sb, .dlg .box, .pvb, .anlB, .psd .pb")) e.preventDefault(); }, {passive: false});
document.querySelectorAll(".sheet").forEach(s => s.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(s.id); }));
document.addEventListener("keydown", e => { if (e.key === "Escape") { if ($("dlg").classList.contains("open")) { if (!$("dlgNo").hidden) dlgZu(); else $("dlgYes").click(); return; } document.querySelectorAll(".sheet.open").forEach(s => closeSheet(s.id)); } if (e.key === "Tab") fokusFalle(e); });
let toastT = null;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2600); }
let dlgYes = null;
function confirmDlg(text, yesLabel, fn, noLabel) { $("dlgT").style.whiteSpace = ""; $("dlgT").textContent = text; $("dlgYes").textContent = yesLabel; $("dlgNo").textContent = noLabel || "Abbrechen"; $("dlgNo").hidden = noLabel === false; dlgYes = fn; if (!$("dlg").classList.contains("open")) { fokusMerken(); $("dlg").classList.add("open"); lockScroll(); } fokusSetzen($("dlgYes")); }
const dlgZu = () => { if ($("dlg").classList.contains("open")) { $("dlg").classList.remove("open"); unlockScroll(); fokusZurueck(); } };

// ---------- Einstellungen: Reiter
const STABS = [["app", "⚙️", "App", "App und Barrierefreiheit"], ["werte", "§", "Werte", "Werte und Gesetz"], ["sich", "💾", "Sicherung", "Sicherung"]];
const sTab = () => STABS.some(t => t[0] === state.sTab) ? state.sTab : "app";
document.addEventListener("click", e => { const b = e.target.closest("[data-stab]"); if (!b || !$("setBody").contains(b)) return; state.sTab = b.dataset.stab; persist(); fillWerte(); $("setBody").scrollTop = 0; });
// ---------- Einstellungen „Barrierefreiheit“: Kontrast, Schriftgröße, Bewegung, Vorlesen
const A11Y_FZ = {"": 1, gross: 1.15, sgross: 1.3, riesig: 1.5};
function a11yAnwenden() {
  const a = state.a11y || {}, h = document.documentElement;
  h.classList.toggle("hk", a.kontrast === "Ja"); h.classList.toggle("rm", a.bewegung === "Ja"); h.classList.toggle("gz", !!a.schrift);
  h.style.setProperty("--fz", A11Y_FZ[a.schrift || ""] || 1); h.dataset.fz = a.schrift || "";
}
function sagbar() { return "speechSynthesis" in window; }
function sag(t) {
  if (!sagbar() || !t) return; speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(t).replace(/§/g, "Paragraf").replace(/ⓘ/g, "").replace(/(\d),(\d)/g, "$1 Komma $2"));
  u.lang = "de-DE"; u.rate = num((state.a11y || {}).tempo) || 1; const v = speechSynthesis.getVoices().find(x => /^de/i.test(x.lang)); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function startVorlesen() {
  const T = id => ($(id) && $(id).innerText || "").replace(/\s+/g, " ").trim();
  sag(["Resttage bis zur Pension: " + T("cTage") + ".", T("cRuh"), T("cDatum"), "Ruhegehalt brutto im Monat: " + T("eBrutto") + ".", T("eNetto"), "Ruhegehaltssatz " + T("eSatz") + "."].filter(Boolean).join(" "));
}
// Aussehen (aussehen.js, gleich in beiden Apps): Farbbalken, Ecken, Schriftstärke, Schriftart
function ausHtml() {
  if (!window.aussehen) return "";
  const a = aussehen.get(), sub = [a.akzent || a.haupt ? "eigene Farben" : "", a.ecken !== "rund" ? "Ecken " + a.ecken : "", a.staerke !== "normal" ? (a.staerke === "fett" ? "fett" : "dünn") : "", a.art !== "standard" ? "Schrift " + a.art : ""].filter(Boolean).join(" · ");
  return wAcc("Aussehen", sub || "Farben, Ecken, Schrift – nach deinem Geschmack") + `<p class="note" style="margin:0 0 10px">Am Farbbalken ziehen oder einen Vorschlag antippen. Textfarben passt die App so an, dass sie immer gut lesbar bleiben.</p>` + aussehen.html() + `</div></details>`;
}
function a11yHtml() {
  const a = state.a11y || {}, sw = (k, t, sub) => `<label class="sw"><input type="checkbox" class="zchk" data-a11y="${k}"${a[k] === "Ja" ? " checked" : ""}><span><b>${t}</b><small>${sub}</small></span></label>`;
  return wAcc("Barrierefreiheit", [a.kontrast === "Ja" ? "hoher Kontrast" : "", a.schrift ? "große Schrift" : "", a.bewegung === "Ja" ? "ohne Animation" : "", a.vorlesen === "Ja" ? "Vorlesen an" : ""].filter(Boolean).join(" · ") || "Kontrast, Schrift, Vorlesen, VoiceOver")
    + sw("kontrast", "Hoher Kontrast", "dunklere Schrift, kräftige Rahmen, reines Weiß bzw. Schwarz")
    + `<div class="set"><div class="lt">Schriftgröße<small>zusätzlich zur iPhone-Einstellung</small></div><select data-a11y="schrift">${[["", "Normal"], ["gross", "Groß"], ["sgross", "Sehr groß"], ["riesig", "Riesig"]].map(([v, l]) => `<option value="${v}"${(a.schrift || "") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>`
    + sw("bewegung", "Bewegung reduzieren", "keine Animationen beim Öffnen der Blätter")
    + (sagbar() ? sw("vorlesen", "Vorlesen", "liest ⓘ-Erklärungen beim Antippen vor – auch ohne VoiceOver")
      + (a.vorlesen === "Ja" ? `<div class="set"><div class="lt">Sprechtempo</div><select data-a11y="tempo">${[["0.8", "langsam"], ["", "normal"], ["1.2", "schnell"]].map(([v, l]) => `<option value="${v}"${(a.tempo || "") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div><button class="btn small" data-sag="start" style="width:100%;margin:4px 0 8px">🔊 Startseite vorlesen (Resttage, Pension)</button>` : "") : "")
    + `<details class="opt" style="margin-top:8px"><summary>📱 VoiceOver und iPhone-Einstellungen</summary><p class="note" style="margin:6px 0 0">Eine Web-App kann VoiceOver nicht selbst ein- oder ausschalten – das geht nur in iOS:</p><ul style="margin:4px 0 6px;padding-left:18px;font-size:calc(14*var(--u))"><li>Einschalten: <b>Einstellungen → Bedienungshilfen → VoiceOver</b></li><li>Schneller: <b>Einstellungen → Bedienungshilfen → Kurzbefehl → VoiceOver</b>, dann Seitentaste dreimal drücken</li><li>Oder Siri: „VoiceOver einschalten“</li><li>Bedienen: einmal tippen = vorlesen, zweimal tippen = auslösen, mit drei Fingern wischen = blättern</li><li>Textgröße fürs ganze iPhone: <b>Bedienungshilfen → Anzeige &amp; Textgröße → Größerer Text</b></li></ul><p class="note" style="margin:0">Die App ist für VoiceOver vorbereitet: alle Felder, Knöpfe und Erklärungen haben Namen.</p></details></div></details>`;
}
document.addEventListener("click", e => {
  const s2 = e.target.closest("[data-sag]"); if (s2) { e.preventDefault(); startVorlesen(); return; }
  if ((state.a11y || {}).vorlesen !== "Ja") return;
  const ib = e.target.closest("[data-info], [data-erinfo], [data-ki], [data-artinfo]");
  if (ib) setTimeout(() => { const id = ib.dataset.info ? "info-" + ib.dataset.info : ib.dataset.erinfo ? "erinfo-" + ib.dataset.erinfo : ib.dataset.ki ? "kInfo" : null;
    const p = ib.dataset.info ? infoZiel(ib) : id ? $(id) : ($("dlg").classList.contains("open") ? $("dlgT") : null); if (p && !p.hidden) sag(p.innerText); else speechSynthesis.cancel(); }, 80);
});
a11yAnwenden();

// ---------- Barrierefreiheit (WCAG 2.1 AA): Fokus in Blättern und Dialogen, Feldnamen, ⓘ-Status, Überschriften
const fokusStapel = [];
function fokusMerken() { fokusStapel.push(document.activeElement); }
function fokusSetzen(el) { if (el) setTimeout(() => { try { el.focus({preventScroll: true}); } catch (e) {} }, 60); }
function fokusZurueck() { const el = fokusStapel.pop(); if (el && el.focus && document.contains(el)) setTimeout(() => { try { el.focus({preventScroll: true}); } catch (e) {} }, 60); }
function fokusFalle(e) {
  const box = $("dlg").classList.contains("open") ? $("dlg").querySelector(".box") : $("pdfV").classList.contains("open") ? $("pdfV") : [...document.querySelectorAll(".sheet.open")].pop();
  if (!box) return;
  const f = [...box.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const erst = f[0], letzt = f[f.length - 1];
  if (!box.contains(document.activeElement)) { e.preventDefault(); erst.focus(); }
  else if (e.shiftKey && document.activeElement === erst) { e.preventDefault(); letzt.focus(); }
  else if (!e.shiftKey && document.activeElement === letzt) { e.preventDefault(); erst.focus(); }
}
function a11yName(el) {
  const set = el.closest(".set");
  if (set) { const lt = set.querySelector(".lt"); if (lt) { const c = lt.cloneNode(true); c.querySelectorAll(".tg, button, small, .info").forEach(x => x.remove()); const t = c.textContent.replace(/\s+/g, " ").trim(); if (t) return t; } }
  if (el.dataset.tz) { const [i, f] = el.dataset.tz.split("|"); return "Teilzeit " + (+i + 1) + ": " + ({von: "von", bis: "bis", proz: "Prozent"}[f] || f); }
  if (el.dataset.kid) { const [i, f] = el.dataset.kid.split("|"); return "Kind " + (+i + 1) + ": " + ({geb: "Geburtsdatum", bis: "Kindergeld bis"}[f] || f); }
  const row = el.closest("label, .row, div"); const lb = row && row.querySelector(".lbl, b, label");
  if (lb && lb.textContent.trim()) return lb.textContent.replace(/\s+/g, " ").trim().slice(0, 80);
  return el.placeholder || el.title || el.dataset.d || "";
}
function a11yPass() {
  document.querySelectorAll("input:not([type=hidden]), select, textarea").forEach(el => {
    if (el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby") || el.closest("label") || (el.id && document.querySelector('label[for="' + el.id + '"]'))) return;
    const t = a11yName(el); if (t) el.setAttribute("aria-label", t);
  });
  document.querySelectorAll("[data-info], [data-erinfo]").forEach(b => {
    const id = b.dataset.info ? "info-" + b.dataset.info : "erinfo-" + b.dataset.erinfo, p = document.getElementById(id);
    if (p) { b.setAttribute("aria-controls", id); const v = String(!p.hidden); if (b.getAttribute("aria-expanded") !== v) b.setAttribute("aria-expanded", v); }
  });
  document.querySelectorAll("details.acc > summary .at > b, details.dacc > summary .at > b").forEach(b => { if (!b.hasAttribute("role")) { b.setAttribute("role", "heading"); b.setAttribute("aria-level", "3"); } });
  const md = document.querySelector("#meilenD > summary .at > b"); if (md) { md.setAttribute("role", "heading"); md.setAttribute("aria-level", "2"); }
}
let a11yT = 0;
// 2.44: Felder, deren Inhalt nicht in die rechte Spalte passt, bekommen die ganze Breite (Beschriftung oben, Feld darunter)
const felderCtx = document.createElement("canvas").getContext("2d");
function felderPass() {
  document.querySelectorAll(".set:not(.full) select, .set:not(.full) input:not([type=checkbox]):not([type=radio]):not([type=date]):not([type=range])").forEach(e => {
    if (!e.offsetParent || e.closest(".srow, .tabw, table")) return; const set = e.closest(".set"); if (!set) return;
    let eng = false;
    if (e.tagName === "SELECT") { const o = e.options[e.selectedIndex]; if (o) { const cs = getComputedStyle(e); felderCtx.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; eng = felderCtx.measureText(o.text).width > e.clientWidth - 30; } }
    else eng = e.scrollWidth > e.clientWidth + 2;
    if (eng) set.classList.add("full");
  });
}
let felderT = 0; const felderBald = () => { if (!felderT) felderT = requestAnimationFrame(() => { felderT = 0; felderPass(); }); };
document.addEventListener("toggle", felderBald, true); window.addEventListener("resize", felderBald); document.addEventListener("change", felderBald, true); document.addEventListener("input", e => { if (e.target.closest && e.target.closest(".set:not(.full)")) felderBald(); }, true);
new MutationObserver(() => { felderBald(); if (!a11yT) a11yT = requestAnimationFrame(() => { a11yT = 0; a11yPass(); }); }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]});
setTimeout(a11yPass, 0);
$("dlgNo").onclick = dlgZu;
$("dlgYes").onclick = () => { dlgZu(); if (dlgYes) dlgYes(); };

// ---------- Meine Daten
const JN = ["Nein", "Ja"], STUFEN = ["1", "2", "3", "4", "5", "6", "7", "8"];
const AZ = [["keine", "keine"], ["A9", "A 9 + Amtszulage (mD)"], ["A13", "A 13 + Amtszulage (gD)"], ["eigene", "eigener Betrag"]];
const LAENDER = ["Baden-Württemberg", "Bayern", "Berlin", "Brandenburg", "Bremen", "Hamburg", "Hessen", "Mecklenburg-Vorpommern", "Niedersachsen", "Nordrhein-Westfalen", "Rheinland-Pfalz", "Saarland", "Sachsen", "Sachsen-Anhalt", "Schleswig-Holstein", "Thüringen"];
const DGROUPS = [
  ["Zur Person (steht auf dem PDF)", [["name", "Name", "steht oben auf dem PDF", "text"], ["persNr", "Personalnummer", "steht auf der Bezügemitteilung", "text"], ["stellenz", "Stellenzeichen", "z. B. Aktenzeichen deiner Personalakte/Stelle", "text"], ["ADR"], ["amtsbez", "Amtsbezeichnung", "z. B. Zollobersekretär", "text"], ["dienststelle", "Dienststelle", "z. B. HZA …, Kontrolleinheit", "text"],
    ["sb", "Schwerbehindert (GdB ab 50)", "Antrag ab 62, Abschlag höchstens 10,8 %", JN]]],
  ["Familie und Kinder", [["#Kinder", "kinder"], ["KIDS"]]],
  ["Dienst und Besoldung", [["jubStart", "Beginn Dienstzeit fürs Jubiläum", "leer = wie oben; frühere Zeiten im öffentlichen Dienst zählen mit (DJubV)", "date"],
    ["amtSeit", "Im jetzigen Amt seit", "letzte Beförderung – Bezüge zählen erst nach 2 Jahren (§ 5 Abs. 3 BeamtVG)", "date"], ["gruppeVorher", "Besoldungsgruppe vorher", "falls Ruhestand vor Ablauf der 2 Jahre", "GRUPPE"], ["amtszulageVorher", "Amtszulage vorher", "", AZ]]],
  ["Weitere Zulagen", "ZULAGEN"],
  ["Zeiten vor dem jetzigen Dienstherrn", [
    ["#Berufsausbildung / Lehre", "lehre"], ["lehreVon", "von", "", "date"], ["lehreBis", "bis", "", "date"], ["lehreVorg", "War sie Einstellungsvoraussetzung?", "nur dann zählt sie (§ 12 BeamtVG)", JN],
    ["#Bundeswehr", "bw"], ["bwArt", "Art", "", ["Wehrdienst / Zivildienst", "Soldat auf Zeit / Berufssoldat"]], ["bwVon", "von", "", "date"], ["bwBis", "bis", "", "date"],
    ["#Beamter bei Land, Kommune oder anderem Dienstherrn", "landD"], ["landVon", "von", "", "date"], ["landBis", "bis", "", "date"], ["landProz", "Durchschnittliche Arbeitszeit (%)", "leer = Vollzeit", "num"],
    ["#Angestellter im öffentlichen Dienst", "ad"], ["adVon", "von", "", "date"], ["adBis", "bis", "", "date"], ["adProz", "Durchschnittliche Arbeitszeit (%)", "leer = Vollzeit", "num"],
    ["#Studium und Sonstiges", "hs"], ["hochschuleTage", "Hochschul-/Fachschulzeit (Tage)", "nur vorgeschriebene Ausbildung, höchstens 855 Tage Hochschule", "num"],
    ["vorJahre", "Weitere anerkannte Zeiten (Jahre)", "z. B. laut Vorabentscheidung der Versorgungsstelle", "num"], ["vorTage", "… und Tage", "", "num"],
    ["kindJahre", "Kindererziehung bis 10 / Pflege (Jahre)", "nur für die 45-/40-Jahre-Regel beim Abschlag, ohne Überschneidung mit Dienstzeit", "num"],
    ["rvJahre", "Weitere Pflichtbeitragsjahre Rente", "z. B. Arbeit vor dem öffentlichen Dienst – zählt nur für die 45-Jahre-Regel (§ 14 Abs. 3)", "num"]]],
  ["Teilzeit und Beurlaubung", "TZ"],
  ["Gesetzliche Rente", "RENTE"],
  ["Zuschläge und Versorgungsausgleich", [["kez", "Kindererziehungs-/Pflegezuschlag (€/Monat)", "nur wenn du ihn aus der Versorgungsauskunft kennst – ersetzt die Schätzung aus den Kindern", "num"],
    ["vaKuerzung", "Kürzung Versorgungsausgleich (€/Monat)", "nach einer Scheidung: Betrag aus der Mitteilung der Versorgungsstelle (§ 57 BeamtVG)", "num"]]],
  ["Brutto–Netto (Steuern und Versicherung)", [["stModus", "Steuer rechnen", "Genau = Einkommensteuer nach Tarif mit Versorgungsfreibetrag, Soli, Kirchensteuer", ["Genau", "Pauschal"]],
    ["land", "Bundesland (Wohnsitz)", "für die Kirchensteuer: {kist8} % in Bayern und Baden-Württemberg, sonst {kist9} %", LAENDER], ["kirche", "Kirchensteuerpflichtig", "", JN],
    ["splitting", "Veranlagung", "Splitting bei Verheirateten", ["Einzeln", "Zusammen (Splitting)"]], ["partnerZve", "Zu versteuerndes Einkommen Partner (€/Jahr)", "nur bei Splitting, z. B. aus dem Steuerbescheid", "num"],
    ["sonstEink", "Weitere Einkünfte (€/Jahr)", "z. B. Rente, Mieteinnahmen (zu versteuern)", "num"],
    ["pkvZ", "Enthält den gesetzlichen Zuschlag ({pkvZuschlag} %)?", "steht auf der Beitragsrechnung; entfällt ab 60", JN.slice().reverse()],
    ["pkv", "Beitrag im Ruhestand, falls bekannt (€/Monat)", "ersetzt die Schätzung, z. B. aus einem Angebot deiner PKV", "num"], ["pkvAbz", "davon steuerlich absetzbar (%)", "Basisabsicherung, steht in der Bescheinigung der PKV; Standard 80 %", "num"],
    ["steuer", "Nur bei „Pauschal“: Steuern (%)", "Standard 15 %", "num"]]]];

const STAMM = [["geburt", "Geburtsdatum", "bestimmt die Altersgrenzen", "date"], ["eintritt", "Diensteintritt beim Bund", "erster Tag als Beamter beim jetzigen Dienstherrn, auch als Anwärter", "date"],
  ["laufbahn", "Laufbahn", "bestimmt Besoldungsgruppen und Endamt", ["mittlerer Dienst", "gehobener Dienst"]], ["eintrittsamt", "Eintrittsamt", "Besoldungsgruppe bei der Einstellung bzw. nach der Ausbildung", "GRUPPE"],
  ["gruppe", "Besoldungsgruppe heute", "", "GRUPPE"], ["stufe", "Erfahrungsstufe heute", "von der Bezügemitteilung", STUFEN], ["stufeSeit", "In dieser Stufe seit", "für den automatischen Stufenaufstieg (2/3/3/3/4/4/4 Jahre)", "date"],
  ["fz1", "Verheiratet / eingetragene Lebenspartnerschaft", "Familienzuschlag Stufe 1 – zählt fürs Ruhegehalt", JN]];
function ctl(n, opts, v, ph, clr) {
  if (!Array.isArray(opts) && clr) return `<span class="inx">${ctl(n, opts, v, ph)}<button type="button" class="x" data-clr="${n}" aria-label="Feld leeren">✕</button></span>`;
  if (Array.isArray(opts)) return `<select data-d="${n}">${opts.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o || "–"]; return `<option value="${esc(val)}"${String(val) === String(v == null ? "" : v) ? " selected" : ""}>${esc(lab)}</option>`; }).join("")}</select>`;
  const type = opts === "date" ? "date" : "text", im = opts === "num" ? ' inputmode="decimal"' : opts === "text" ? ' autocomplete="off"' : "";
  return `<input data-d="${n}" type="${type}"${im} value="${esc(v || "")}" placeholder="${esc(ph || "")}">`;
}
const REQ = ["geburt", "eintritt", "eintrittsamt", "gruppe", "stufe", "stufeSeit", "fz1"];
const DEFD = {laufbahn: "mittlerer Dienst", stModus: "Genau", land: "Nordrhein-Westfalen", splitting: "Einzeln", steuer: "15", pkvAbz: "80"};
const TG_DEF = `<span class="tg def">Wert hinterlegt</span>`, TG_OWN = `<span class="tg own">eigener Wert</span>`, TG_REQ = `<span class="tg req">Pflichtfeld</span>`;
function feld(n, l, info, opts, req) {
  if (opts === "GRUPPE") opts = [["", "–"]].concat(LB[laufbahn()].gr.map(g => [g, g.replace("A", "A ")])).concat(state.daten[n] && !LB[laufbahn()].gr.includes(state.daten[n]) ? [[state.daten[n], state.daten[n]]] : []);
  if (req && Array.isArray(opts) && !opts.some(o => (Array.isArray(o) ? o[0] : o) === "")) opts = [["", "– bitte wählen –"]].concat(opts);
  else if (Array.isArray(opts) && !opts.some(o => (Array.isArray(o) ? o[0] : o) === "")) opts = [["", ({pkvZ: "– (Standard: Ja)"})[n] || (DEFD[n] !== undefined ? "– (Standard: " + DEFD[n] + ")" : "–")]].concat(opts); // jedes Auswahlfeld lässt sich wieder leeren
  const d = state.daten, has = d[n] !== undefined && d[n] !== "", def = DEFD[n];
  const tag = req ? TG_REQ : def !== undefined ? (has && String(d[n]) !== def ? TG_OWN : TG_DEF) : "";
  const cls = "set" + (opts === "text" ? " wide" : "") + (req ? " req" + (has ? "" : " leer") : "") + (def !== undefined && !(has && String(d[n]) !== def) ? " def" : "");
  if (info && info.length > 48) { if (!INFO[n]) INFO[n] = info; else if (!INFO[n].startsWith(info)) INFO[n] = info + " " + INFO[n]; info = ""; }
  const ib2 = infoBtn(n), ibx = infoBox(n);
  return `<div class="${cls}"><div class="lt">${esc(wtxt(l))}${tag}${ib2}${info ? `<small>${esc(wtxt(info))}</small>` : ""}</div>${ctl(n, opts, has ? d[n] : (Array.isArray(opts) ? "" : (def || "")), "", has)}</div>${ibx}`;
}
const INFO = {
  renteOn: "Hast du vor der Verbeamtung mindestens 5 Jahre in die gesetzliche Rentenversicherung eingezahlt (Ausbildung, Arbeit als Angestellter, Zeit als Soldat auf Zeit mit Nachversicherung), bekommst du später eine Rente. Ja: die App rechnet sie nach § 55 BeamtVG an und erinnert dich an Rentenantrag und Meldung – an Renteninformation und Kontenklärung nur, wenn dein Satz unter dem Höchstsatz bleibt. Nein (seit der Ausbildung nur Beamter): alle Renten-Hinweise und die Gegenrechnung werden ausgeblendet.",
  rente: "Neben der Pension wird eine gesetzliche Rente nicht einfach dazugezahlt: Pension und Rente zusammen dürfen eine Höchstgrenze nicht übersteigen (§ 55 BeamtVG). Die Grenze ist die Pension, die du hättest, wenn du ab 17 durchgehend Beamter gewesen wärst (Endstufe, höchstens 71,75 %, Abschlag wird übernommen). Was darüber liegt, wird von der Pension abgezogen – die Rente selbst bekommst du voll. Bei vollem Höchstsatz bringt die Rente unterm Strich also meist nichts zusätzlich.",
  kinder: "Familienzuschlag fürs Kind gibt es nur, solange Kindergeld zusteht (meist bis 18, in Ausbildung oder Studium bis 25). Ältere Kinder trotzdem eintragen: Hast du sie als Beamter erzogen, gibt es den Kindererziehungszuschlag (§ 50a BeamtVG) – bis 36 Monate je Kind (vor 1992 geboren: 30), rund {kez} € im Monat. Nur für den Elternteil, dem die Erziehung zugeordnet ist, und nur bis zum Höchstsatz.",
  eintritt: "Erster Tag als Beamter beim jetzigen Dienstherrn (Bund/Zoll), auch als Anwärter. Frühere Beamtenzeit bei einem Land oder einer Kommune trägst du unten unter „Zeiten vor dem jetzigen Dienstherrn“ ein.",
  lehre: "Zählt nur, wenn die Ausbildung für deine Laufbahn vorgeschrieben war (Einstellungsvoraussetzung, § 12 BeamtVG) – beim Zoll meist nicht. Kann-Regel, zusammen mit Studium höchstens 1 095 Tage. Sonst bringt sie dir Rentenpunkte bei der Rentenversicherung.",
  bw: "Wehrpflicht oder Zivildienst zählen immer voll (§ 9). Soldat auf Zeit und Berufssoldat zählen ebenfalls voll (§ 8). Wurdest du für die Bundeswehrzeit in der Rentenversicherung nachversichert, kann die Rente daraus das Ruhegehalt kürzen (§ 55 BeamtVG) – das rechnet die App nicht.",
  land: "Das Bundesland deines Wohnsitzes bestimmt nur den Kirchensteuersatz: {kist8} % in Bayern und Baden-Württemberg, sonst {kist9} % der Einkommensteuer. Ohne Kirchenmitgliedschaft spielt es keine Rolle.",
  landD: "Zeiten als Beamter bei jedem öffentlichen Dienstherrn zählen voll (§ 6), Teilzeit anteilig. Bei Versetzung zahlt das Land dem Bund einen Ausgleich (Versorgungslastenteilungs-Staatsvertrag) – für dich ändert sich nichts. Wurdest du beim Land entlassen und neu eingestellt, kann es eine Nachversicherung oder Altersgeld gegeben haben: dann bitte prüfen lassen.",
  ad: "Zählt in der Regel (Soll-Regel, § 10), wenn die Tätigkeit hauptberuflich war, ohne selbst verschuldete Unterbrechung zur Verbeamtung geführt hat und typisch für Beamte oder für die Laufbahn förderlich war. Eine Rente aus dieser Zeit wird angerechnet (§ 55).",
  hs: "Studium zählt nur, wenn es vorgeschrieben war (§ 12): Hochschule höchstens 855 Tage, Fachschule höchstens 1 095 Tage, alles zusammen höchstens 1 095 Tage. Das Studium an der Hochschule des Bundes als Anwärter ist schon Beamtenzeit. Verbindlich ist eine Vorabentscheidung der Versorgungsstelle (auf Antrag)."
};
Object.assign(INFO, {
  pkvHeute: "Trag ein, was du heute im Monat an die PKV zahlst (Kranken- und Pflegeversicherung nur für dich, ohne Krankentagegeld – steht auf der Beitragsrechnung). Die App rechnet daraus den Beitrag im Ruhestand aus und zieht ihn automatisch von der Netto-Pension ab.",
  profil: "Mehrere Personen in einer App, z. B. du und dein Partner oder ein Kollege. Jedes Profil hat eigene Daten, Szenarien und Erinnerungen. Der Name unter „Zur Person“ ist der Profilname. Die Sicherung enthält alle Profile.",
  hzvEink: "Brutto aus Arbeit, Selbständigkeit oder Gewerbe. Angerechnet wird je Monat ein Zwölftel des Jahreseinkommens (§ 53 Abs. 7). Minijob zählt mit.",
  hzvOed: "Arbeit im öffentlichen Dienst (Bund, Land, Kommune und vergleichbare Einrichtungen) heißt Verwendungseinkommen. Es wird auch nach der Altersgrenze angerechnet, Arbeit in der Privatwirtschaft nicht.",
  vaKuerzung: "Nach einer Scheidung wird ein Teil der Anwartschaft auf den Ex-Partner übertragen. Die Versorgungsstelle teilt dir den monatlichen Kürzungsbetrag mit; er steigt mit jeder Besoldungserhöhung. Den Betrag hier eintragen.",
  hbDauer: "Witwengeld gibt es lebenslang. Es endet nur bei erneuter Heirat – dann gibt es einmalig 24 Monatsbeträge als Abfindung. Waisengeld gibt es bis 18, in Schule, Ausbildung, Studium oder Freiwilligendienst auf Antrag bis 27 (verlängert um Wehr-/Zivildienst), bei Behinderung, die vor 27 eingetreten ist, ohne Altersgrenze (§ 61 BeamtVG).",
  z45: "Es zählen (§ 14 Abs. 3 Satz 5 BeamtVG): ruhegehaltfähige Dienstzeiten (§§ 6, 8–10 – Beamtenzeit, Wehr- und Zivildienst, Soldat auf Zeit, Arbeitnehmer im öffentlichen Dienst; Teilzeit nur anteilig), Pflichtbeitragszeiten in der Rentenversicherung (§ 14a Abs. 2 – Arbeit, Ausbildung, aber nicht wegen Arbeitslosigkeit), Pflege von Angehörigen (§ 50d) und Kindererziehung bis zum 10. Lebensjahr des Kindes. Überschneidende Zeiten zählen nur einmal – deshalb gleicht Kindererziehung z. B. Teilzeit aus.",
  gegen: "Pension und Rente zusammen dürfen eine Höchstgrenze nicht übersteigen (§ 55 BeamtVG): 71,75 % aus der Endstufe deiner Besoldungsgruppe, gerechnet mit Dienstzeit ab 17. Gehst du mit Abschlag, sinkt auch diese Grenze um denselben Prozentsatz. Die Rente füllt also nur auf, wenn deine Pension unter der Grenze liegt – z. B. weil du nicht in Stufe 8 bist oder den Höchstsatz nicht erreichst. Der Abschlag selbst gilt lebenslang.",
  tzProz: "50 = halbe Stelle. 0 = Elternzeit oder Beurlaubung ohne Bezüge. Die Zeit zählt dann anteilig als Dienstzeit."
});
// Platzhalter in festen Texten: {kez}, {kist8}, {kist9}, {name} = aktueller Wert aus WERTE (zieht „Werte aktualisieren“ mit)
function wtxt(t) { const w = W(); return String(t).replace(/\{(\w+)\}/g, (m, k) => k === "kez" ? de(num(w.kezEP) * num(w.rentenwert) * 36, 0) : k === "kist8" ? de(w.kistSatz8, 0) : k === "kist9" ? de(w.kistSatz9, 0) : w[k] !== undefined ? de(num(w[k]), Number.isInteger(num(w[k])) ? 0 : 2) : m); }
// gleiche ⓘ kann in Startseite und Blatt stehen: immer die Box im selben Blatt öffnen
function infoZiel(ib) { const id = "info-" + ib.dataset.info, c = ib.closest(".sheet, .sb, .dlg"); return (c && c.querySelector("#" + CSS.escape(id))) || $(id); }
const infoBtn = k => INFO[k] ? `<button class="ib" data-info="${k}" aria-label="Erklärung">i</button>` : "";
const infoBox = k => INFO[k] ? `<p class="info" id="info-${k}" hidden>${esc(wtxt(INFO[k]))}</p>` : "";
function kidsHtml() {
  const d = state.daten; if (!Array.isArray(d.kids)) d.kids = [];
  const on = d.kidsOn !== "Nein";
  let h = `<label class="sw"><input type="checkbox" class="zchk" data-chk="kidsOn"${on ? " checked" : ""}><span><b>Kinder berücksichtigen</b><small>${on ? "eingeschaltet – ausschalten, wenn bis zur Pension keine Kinder mehr zählen" : "ausgeschaltet – die eingetragenen Kinder bleiben gespeichert"}</small></span></label>`;
  if (!on) return h;
  h += d.kids.length ? `<div class="kid lbl"><span>zählt</span><span>Geburtsdatum</span><span>Kindergeld bis</span><span>Erziehung mir zugeordnet</span><span></span></div>` : `<p class="note" style="margin:0 0 6px">Noch keine Kinder eingetragen.</p>`;
  d.kids.forEach((c, i) => {
    const defBis = c.geb ? (() => { const [y, m, dd] = c.geb.split("-").map(Number); const t = new Date(Date.UTC(y + 18, m - 1, dd - 1)); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).toISOString().slice(0, 10); })() : "";
    h += `<div class="kid${c.on === "Nein" ? " off" : ""}"><input type="checkbox" class="zchk" data-kidon="${i}"${c.on !== "Nein" ? " checked" : ""} aria-label="Kind ${i + 1} zählt"><input type="date" data-kid="${i}|geb" value="${esc(c.geb || "")}" class="${c.geb ? "" : "leer"}"><input type="date" data-kid="${i}|bis" value="${esc(c.bis || defBis)}" title="leer = bis 18"><select data-kid="${i}|kez"><option${c.kez !== "Ja" ? " selected" : ""}>Nein</option><option${c.kez === "Ja" ? " selected" : ""}>Ja</option></select><button data-kiddel="${i}" aria-label="Kind löschen">✕</button></div>`;
  });
  h += `<button class="btn small" id="kidAdd">+ Kind</button><p class="note">„Kindergeld bis“ ist mit dem 18. Geburtstag vorbelegt – bei Ausbildung oder Studium auf bis zu 25 Jahre ändern.</p>`;
  return h;
}
function renteStamm() {
  const d = state.daten;
  let h = `<h4 class="sub">Gesetzliche Rente</h4>` + feld("renteOn", "Rentenzeiten vor der Verbeamtung?", "", [["", "–"], ["Ja", "Ja"], ["Nein", "Nein"]]);
  if (d.renteOn !== "Ja") return h;
  h += feld("renteBetrag", "Rente brutto (€/Monat)", "aus der jährlichen Renteninformation: „Höhe Ihrer künftigen Regelaltersrente“", "num", true);
  let r = null; try { r = aktuell(); } catch (e) {}
  if (r && r.ok) h += hatLuecke(r)
    ? `<p class="note" style="margin:0 0 8px">Dein Satz: ${de(r.satzRoh, 2)} % – unter dem Höchstsatz. Die Rente füllt die Lücke teilweise; Erinnerungen zur Renteninformation sind an.${infoBtnT("rStat", "Bis zur Höchstgrenze des § 55 BeamtVG bekommst du Pension und Rente nebeneinander. Deshalb lohnt es sich, den Rentenverlauf jedes Jahr zu prüfen und Lücken (Ausbildung, Wehrdienst, Kindererziehung) klären zu lassen.")}</p>`
    : `<p class="note" style="margin:0 0 8px">Du erreichst den Höchstsatz, also keine Versorgungslücke: keine Erinnerungen zur Renteninformation. Rentenantrag und Meldung bleiben Pflicht.${infoBtnT("rStat", "Bei vollem Satz (" + String(W().hoechstsatz).replace(".", ",") + " %) liegen Pension und Rente zusammen meist über der Höchstgrenze des § 55 BeamtVG, der Überschuss wird von der Pension abgezogen. Die Rente kommt trotzdem nur auf Antrag, und du musst sie melden (§ 62 BeamtVG). Beide Termine bleiben unter „Fristen“.")}</p>`;
  return h;
}
function renteHtml() {
  const d = state.daten, on = d.renteOn === "Ja";
  if (!on) return `<p class="note" style="margin:0">Ausgeschaltet. Einstellen oben in den Stammdaten unter „Rentenzeiten vor der Verbeamtung?“.</p>`;
  let h = `<p class="note" style="margin:0 0 6px">Rentenbetrag steht oben in den Stammdaten.${infoBtn("rente")}</p>${infoBox("rente")}`;
  h += feld("renteFrei", "davon aus freiwilligen Beiträgen (€/Monat)", "bleibt anrechnungsfrei (§ 55 Abs. 4) – meist 0", "num");
  h += feld("renteAb", "Rente ab", "leer = mit deiner Altersgrenze", "date");
  return h;
}
function zulagenHtml(teil) {
  const d = state.daten, w = W();
  const chk = (k, on) => `<input type="checkbox" class="zchk" data-chk="${k}"${on ? " checked" : ""}>`;
  const betrag = k => { const key = ZKEY[k], has = num(d[key]) > 0, def = zulDefault(k);
    return `<div class="set${has ? "" : " def"}"><div class="lt">Betrag (€/Monat)${has ? TG_OWN : isNaN(def) ? TG_REQ : TG_DEF}<small>${isNaN(def) ? "bitte eintragen" : "hinterlegt: " + eur(def) + " – Feld leeren = hinterlegter Wert"}</small></div><input data-d="${key}" inputmode="decimal" value="${has ? esc(d[key]) : isNaN(def) ? "" : de(def)}"></div>`; };
  const azOn = d.azOn ? d.azOn === "Ja" : (d.amtszulage && d.amtszulage !== "keine");
  const z = (k, on, titel, info, inner) => `<div class="zul${on ? " on" : ""}"><label class="zh">${chk(k, on)}<span><b>${titel}</b><small>${info}</small></span></label>${on ? `<div class="zb">${inner}</div>` : ""}</div>`;
  let h = "";
  if (teil === "stamm") { h += z("pz", d.pz === "Ja", "Polizeizulage (Vorbem. Nr. 9)", de(w.pz1, 0) + " € nach 1 Jahr, " + de(w.pz2) + " € nach 2 Jahren · ruhegehaltfähig nach " + w.pzJahre + " Jahren Bezug",
    betrag("pz") + feld("pzVon", "Polizeizulage seit", "Beginn der zulageberechtigenden Verwendung (Kontrolleinheit, FKS, Grenzabfertigung, Zollfahndung …)", "date", true) +
    feld("pzBis", "Polizeizulage bis", "leer = bis zum Ruhestand", "date") + feld("pzVorher", "Frühere Zeiten mit Polizeizulage (Jahre)", "z. B. 3,5 – auch andere Verwendungen oder Behörden", "num"));
  h += z("azOn", azOn, "Amtszulage", "A 9 mD " + eur(num(w.azA9)) + " · A 13 gD " + eur(num(w.azA13)) + " · immer ruhegehaltfähig (§ 42 Abs. 2 BBesG)",
    `<div class="set"><div class="lt">Welche Amtszulage?</div>${ctl("amtszulage", AZTYP, d.amtszulage && d.amtszulage !== "keine" ? d.amtszulage : LB[laufbahn()].az)}</div>` + betrag("az") + feld("azSeit", "Amtszulage seit", "Beginn (Beförderung ins Amt mit Zulage)", "date"));
    return h; }
  h += `<p class="note" style="margin:0 0 8px">Polizei- und Amtszulage stehen oben bei den Stammdaten. Haken setzen, was du sonst bekommst; Beträge sind hinterlegt und frei änderbar.</p>`;
  h += z("mz", d.mz === "Ja", "Zulage maritimer Bereich (Nr. 9a)", "z. B. Wasserzoll · " + de(w.mz5, 0) + " € bis " + de(w.mz2, 0) + " € · ruhegehaltfähig nach " + w.pzJahre + " Jahren",
    `<div class="set"><div class="lt">Art laut Bezügemitteilung</div>${ctl("mzArt", MZART.map(([v, l]) => [v, l + " – " + de(num(w["mz" + v]), 0) + " €"]), d.mzArt || "3")}</div>` + betrag("mz") + feld("mzJahre", "Bezogen (Jahre bis zum Ruhestand)", "", "num", true));
  [1, 2].forEach(i => { const on = d["z" + i + "on"] ? d["z" + i + "on"] === "Ja" : num(d["z" + i + "b"]) > 0;
    h += z("z" + i + "on", on, "Weitere ruhegehaltfähige Zulage " + i, "eigene Bezeichnung und Betrag", feld("z" + i + "n", "Bezeichnung", "", "text") + feld("z" + i + "b", "Betrag (€/Monat)", "", "num", true)); });
  h += `<details style="margin-top:10px"><summary class="note" style="cursor:pointer">Nicht ruhegehaltfähig (aktuelle Beträge zur Info)</summary>
    <div class="zrow"><span>Prüfer-/Außendienstzulage Nr. 13 Abs. 1</span><b>mD ${de(num(w.pruefMd), 0)} € · gD ${de(num(w.pruefGd), 0)} €</b></div>
    <div class="zrow"><span>FIU-Zulage Nr. 13 Abs. 2</span><b>${de(num(w.fiu1), 0)} / ${de(num(w.fiu2), 0)} / ${de(num(w.fiu3), 0)} €</b></div>
    <div class="zrow"><span>DuZ je Std. (§ 4 EZulV): Sonn-/Feiertag · Samstag · Nacht</span><b>${de(num(w.duzSf))} · ${de(num(w.duzSa))} · ${de(num(w.duzNacht))} €</b></div>
    <div class="zrow"><span>Wechselschicht-/Schichtzulage, Zulage Dienst zu wechselnden Zeiten, Erschwerniszulagen (§ 22 EZulV), Mehrarbeit</span><b>nein</b></div></details>`;
  return h;
}
function gruppenStatus(g, items) {
  const d = state.daten, has = k => d[k] !== undefined && d[k] !== "";
  if (Array.isArray(items)) {
    const keys = [].concat(...items.filter(x => x[0] && x[0][0] !== "#" && x[0] !== "KIDS").map(x => x[0] === "ADR" ? ["strasse", "plz", "ort", "dStrasse", "dPlz", "dOrt"] : [x[0]]));
    const offen = keys.filter(k => REQ.includes(k) && !has(k)).length, n = keys.filter(has).length;
    if (offen) return {cls: "open", txt: offen + (offen === 1 ? " Pflichtfeld offen" : " Pflichtfelder offen")};
    if (items.some(x => x[0] === "KIDS")) { const k = (d.kids || []).length; return {cls: k || has("fz1") ? "done" : "", txt: (d.fz1 === "Ja" ? "verheiratet" : has("fz1") ? "nicht verheiratet" : "Familienstand") + " · " + (k ? k + (k === 1 ? " Kind" : " Kinder") + (d.kidsOn === "Nein" ? " (aus)" : "") : "keine Kinder")}; }
    return {cls: n ? "done" : "", txt: n ? n + " von " + keys.length + " ausgefüllt" : "optional, noch leer"};
  }
  if (items === "ZULAGEN") { const on = [d.mz === "Ja" && "maritim", d.z1on === "Ja" && "Zulage 1", d.z2on === "Ja" && "Zulage 2"].filter(Boolean);
    return {cls: on.length ? "done" : "", txt: on.length ? on.join(", ") : "keine Zulage ausgewählt"}; }
  if (items === "RENTE") return {cls: d.renteOn === "Ja" ? "done" : "", txt: d.renteOn === "Ja" ? (num(d.renteBetrag) > 0 ? eur(num(d.renteBetrag)) + " Rente" : "Betrag fehlt") : "ausgeschaltet"};
  if (items === "TZ") { const n = (d.teilzeit || []).length; return {cls: n ? "done" : "", txt: n ? n + " Zeitraum" + (n > 1 ? "e" : "") : "Vollzeit, nichts eingetragen"}; }
  return {cls: "", txt: ""};
}
// Meine Daten: Themen-Reiter
const DTABS = [["stamm", "👤", "Person", "Person: Stammdaten"], ["bes", "💶", "Besoldung", "Besoldung und Zulagen"], ["zeit", "⏱️", "Zeiten", "Zeiten: Dienstzeiten"], ["fam", "👪", "Familie", "Familie"], ["rst", "🧾", "Rente & Steuer", "Rente & Steuer: Rente, Steuer und PKV"]];
const DG_TAB = {"Zur Person (steht auf dem PDF)": "stamm", "Familie und Kinder": "fam", "Dienst und Besoldung": "bes", "Weitere Zulagen": "bes", "Zeiten vor dem jetzigen Dienstherrn": "zeit", "Teilzeit und Beurlaubung": "zeit", "Gesetzliche Rente": "rst", "Zuschläge und Versorgungsausgleich": "fam", "Brutto–Netto (Steuern und Versicherung)": "rst"};
const dTab = () => DTABS.some(t => t[0] === state.dTab) ? state.dTab : "stamm";
function fillDaten() {
  const d = state.daten, T = dTab();
  const stOffen0 = STAMM.filter(x => REQ.includes(x[0]) && !(d[x[0]] !== undefined && d[x[0]] !== "")).length, zulOffen = d.pz === "Ja" && !d.pzVon ? 1 : 0;
  const tOffen = {stamm: stOffen0, bes: zulOffen, rst: d.renteOn === "Ja" && !(num(d.renteBetrag) > 0) ? 1 : 0};
  let h = `<div class="pltab dtab" role="tablist" aria-label="Themen">${DTABS.map(([k, ic, l, lang]) => `<button role="tab" data-dtab="${k}" class="${k === T ? "on" : ""}" aria-selected="${k === T}" tabindex="${k === T ? 0 : -1}" aria-label="${lang}${tOffen[k] ? ", " + tOffen[k] + " offen" : ""}"><i aria-hidden="true">${ic}</i>${l}${tOffen[k] ? `<span class="tdot">${tOffen[k]}</span>` : ""}</button>`).join("")}</div>`;
  if (T === "stamm") h += profHtml() + renderPlausi(true);
  h += `<p class="hint" style="margin:0 2px 8px"><span class="tg req">Pflicht</span> <span class="tg def">hinterlegt</span>${infoBtnT("legende", "Orange = Pflichtfeld, muss ausgefüllt sein. Grün = Wert hinterlegt, ist schon mit dem aktuellen Wert vorbelegt. Alles andere ist freiwillig. Deine Daten bleiben auf deinem Gerät.")}</p>`;
  const stOffen = stOffen0;
  const stZul = zulOffen ? ["Polizeizulage seit"] : [];
  if (T === "stamm") { h += `<section class="stamm"><h3>Stammdaten <span class="tg ${stOffen ? "req" : "def"}">${stOffen ? stOffen + " offen" : "vollständig"}</span>${infoBtnT("stammI", "Das braucht die Berechnung. Einmal ausfüllen – alles in den anderen Reitern ist freiwillig und macht die Rechnung genauer.")}</h3>`;
    STAMM.forEach(([n, l, info, opts]) => h += feld(n, l, info, opts, REQ.includes(n))); h += `</section>`; }
  if (T === "bes") h += `<section class="stamm"><h3>Zulagen für die Pension <span class="tg ${stZul.length ? "req" : "def"}">${stZul.length ? stZul.length + " offen" : "ok"}</span>${infoBtnT("zulI", "Schalter an, wenn du die Zulage bekommst – dann erscheinen die Felder. Polizei- und Amtszulage zählen für die Pension.")}</h3>` + zulagenHtml("stamm") + `</section>`;
  if (T === "rst") h += `<section class="stamm"><h3>Rente und PKV</h3>` + renteStamm().replace('<h4 class="sub">Gesetzliche Rente</h4>', "") + feld("pkvHeute", "Mein PKV-Beitrag heute (€/Monat)", "freiwillig – wird vom Netto abgezogen", "num") + `</section>`;
  if (modus() === "einfach" && T !== "stamm") h += `<p class="note" style="margin:-4px 4px 10px">Modus Einfach: nur die wichtigsten Felder.${infoBtnT("einfI", "Vordienstzeiten, Teilzeit, Rente und Steuern gibt es im Modus Experte (oben auf der Startseite umschalten).")}</p>`;
  DGROUPS.forEach(([g, items], gi) => {
    if (modus() === "einfach" && !DG_EINFACH.includes(g)) return;
    if ((DG_TAB[g] || "stamm") !== T) return;
    if (modus() === "einfach" && Array.isArray(items)) items = items.filter(x => !F_EXPERTE.includes(x[0]));
    if (Array.isArray(items) && !items.length) return;
    const st = gruppenStatus(g, items);
    h += `<details class="acc dacc" data-dg="${gi}"${state.dOffen && state.dOffen[gi] ? " open" : ""}><summary><span class="ai" aria-hidden="true">${({"Zur Person (steht auf dem PDF)": "🪪", "Familie und Kinder": "👶", "Dienst und Besoldung": "🏢", "Weitere Zulagen": "➕", "Zeiten vor dem jetzigen Dienstherrn": "🎖️", "Teilzeit und Beurlaubung": "⏳", "Gesetzliche Rente": "🌱", "Zuschläge und Versorgungsausgleich": "⚖️", "Brutto–Netto (Steuern und Versicherung)": "🧾"})[g] || "•"}</span><span class="at"><b>${esc(g)}</b><small class="${st.cls}">${esc(st.txt)}</small></span></summary><div class="ab">`;
    if (items === "ZULAGEN") h += zulagenHtml();
    else if (items === "RENTE") h += renteHtml();
    else if (items === "TZ") {}
    else items.forEach(([n, l, info, opts]) => {
      if (n === "KIDS") { h += kidsHtml(); return; }
      if (n === "ADR") { const dienst = d.absender === "Dienstanschrift";
        const kopf = (titel, wert, on) => `<label class="abs"><input type="checkbox" class="zchk" data-abs="${wert}"${on ? " checked" : ""}><span><b>${titel}</b><small>${on ? "wird als Absender in den Anträgen verwendet" : "als Absender verwenden"}</small></span></label>`;
        h += `<div class="adr${dienst ? "" : " on"}">` + kopf("Privatanschrift", "Privatanschrift", !dienst) + feld("strasse", "Straße und Hausnummer", "", "text") + `<div class="adr2">` + feld("plz", "PLZ", "", "text") + feld("ort", "Ort", "", "text") + `</div></div>`
        + `<div class="adr${dienst ? " on" : ""}">` + kopf("Dienstanschrift", "Dienstanschrift", dienst) + feld("dStrasse", "Straße und Hausnummer", "", "text") + `<div class="adr2">` + feld("dPlz", "PLZ", "", "text") + feld("dOrt", "Ort", "", "text") + `</div></div>`; return; }
      if (n[0] === "#") { h += `<h4 class="sub">${esc(n.slice(1))}${infoBtn(l)}</h4>${infoBox(l)}`; return; }
      h += feld(n, l, info, opts, REQ.includes(n));
    });
    if (items === "TZ") {
      h += `<p class="note" style="margin:0 0 8px">Zählt nur anteilig (§ 6 BeamtVG). Beurlaubung ohne Bezüge und Elternzeit = 0 %. Was künftige Teilzeit kostet, zeigt der Bereich „Teilzeit und Elternzeit“ auf der Startseite.</p>`;
      h += `<div class="tz lbl"><span>von</span><span>bis</span><span>%</span><span></span></div>`;
      d.teilzeit.forEach((t, i) => h += `<div class="tz"><input type="date" data-tz="${i}|von" value="${esc(t.von || "")}"><input type="date" data-tz="${i}|bis" value="${esc(t.bis || "")}"><input inputmode="decimal" data-tz="${i}|proz" value="${esc(t.proz || "")}" placeholder="50"><button data-tzdel="${i}" aria-label="Zeile löschen">✕</button></div>`);
      h += `<button class="btn small" id="tzAdd">+ Zeitraum</button>`;
    }
    h += `</div></details>`;
  });
  $("datBody").innerHTML = h;
  $("datBody").querySelectorAll("details[data-dg]").forEach(el => el.addEventListener("toggle", () => { if (!state.dOffen) state.dOffen = {}; state.dOffen[el.dataset.dg] = el.open; persist(); }));
  if ($("kidAdd")) $("kidAdd").onclick = () => { d.kids.push({geb: "", bis: "", kez: "Nein"}); persist(); fillDaten(); };
  if ($("tzAdd")) $("tzAdd").onclick = () => { d.teilzeit.push({von: "", bis: "", proz: "50"}); persist(); fillDaten(); };
}
$("datBody").addEventListener("change", e => {
  const ab = e.target.closest("[data-abs]");
  if (ab) { const v = ab.dataset.abs; state.daten.absender = ab.checked ? v : (v === "Privatanschrift" ? "Dienstanschrift" : "Privatanschrift"); persist(); const sc = $("datBody").scrollTop; fillDaten(); $("datBody").scrollTop = sc; return; }
  const c = e.target.closest("[data-chk]");
  if (c) { state.daten[c.dataset.chk] = c.checked ? "Ja" : "Nein"; persist(); const sc = $("datBody").scrollTop; fillDaten(); $("datBody").scrollTop = sc; render(); return; }
  const i = e.target.closest("[data-d]");
  if (i) {
    const n = i.dataset.d; let v = i.value.trim();
    const zk = Object.keys(ZKEY).find(k => ZKEY[k] === n);
    if (zk && !isNaN(zulDefault(zk)) && Math.abs(num(v) - zulDefault(zk)) < 0.005) v = "";
    if (DEFD[n] !== undefined && v === DEFD[n]) v = "";
    state.daten[n] = v; persist(); render();
    { const sc = $("datBody").scrollTop; fillDaten(); $("datBody").scrollTop = sc; } // Zähler „x von y ausgefüllt“ und ✕ sofort aktualisieren
    return;
  }
  const ko = e.target.closest("[data-kidon]");
  if (ko) { state.daten.kids[+ko.dataset.kidon].on = ko.checked ? "Ja" : "Nein"; persist(); render(); const sc = $("datBody").scrollTop; fillDaten(); $("datBody").scrollTop = sc; return; }
  const kd = e.target.closest("[data-kid]");
  if (kd) { const [k, f] = kd.dataset.kid.split("|"); state.daten.kids[+k][f] = kd.value.trim(); persist(); render(); if (f === "geb") { const sc = $("datBody").scrollTop; fillDaten(); $("datBody").scrollTop = sc; } return; }
  const t = e.target.closest("[data-tz]");
  if (t) { const [k, f] = t.dataset.tz.split("|"); state.daten.teilzeit[+k][f] = t.value.trim(); persist(); render(); }
});
$("datBody").addEventListener("click", e => {
  const dt = e.target.closest("[data-dtab]"); if (dt) { state.dTab = dt.dataset.dtab; persist(); fillDaten(); $("datBody").scrollTop = 0; return; }
  const kdel = e.target.closest("[data-kiddel]"); if (kdel) { state.daten.kids.splice(+kdel.dataset.kiddel, 1); persist(); fillDaten(); render(); return; }
  const ib = e.target.closest("[data-info]"); if (ib) { e.preventDefault(); const p = infoZiel(ib); if (p) p.hidden = !p.hidden; return; } const b = e.target.closest("[data-tzdel]"); if (b) { state.daten.teilzeit.splice(+b.dataset.tzdel, 1); persist(); fillDaten(); } });
const openDaten = () => { fillDaten(); openSheet("datS"); };
$("datBtn").onclick = openDaten; $("datBtnTop").onclick = openDaten; $("startBtn").onclick = openDaten;

// ---------- Werte und Gesetz
const VGROUPS = [
  ["Besoldung", [["fz1", "Familienzuschlag Stufe 1 (€)", "§ 40 Abs. 1 BBesG, ab 05/2026"], ["fzKind12", "Familienzuschlag 1. und 2. Kind (€ je Kind)", ""], ["fzKind3", "Familienzuschlag ab 3. Kind (€ je Kind)", ""],
    ["azA9", "Amtszulage A 9 mD (€)", "Anlage IX BBesG, ab 05/2026"], ["azA13", "Amtszulage A 13 gD (€)", "Anlage IX BBesG, ab 05/2026"], ["dynamik", "Angenommene Besoldungserhöhung pro Jahr (%)", "bis zum Ruhestand; 0 = heutige Werte"]]],
  ["Ruhegehalt (§§ 5, 14 BeamtVG)", [["faktor", "Faktor ruhegehaltfähige Dienstbezüge", "§ 5 Abs. 1 Satz 2"], ["steigerung", "Steigerung je Dienstjahr (%)", "§ 14 Abs. 1"], ["hoechstsatz", "Höchstsatz (%)", "§ 14 Abs. 1"],
    ["mindestProz", "Mindestversorgung amtsabhängig (%)", "§ 14 Abs. 4 Satz 1"], ["mindestA4Proz", "Mindestversorgung aus A 4 Endstufe (%)", "§ 14 Abs. 4 Satz 2"], ["mindestErh", "Erhöhungsbetrag Mindestversorgung (€)", "§ 14 Abs. 4 Satz 3"],
    ["mindestJahre", "Wartezeit (Jahre)", "§ 4 Abs. 1"], ["amtsJahre", "Mindestzeit im letzten Amt (Jahre)", "§ 5 Abs. 3"], ["hochschuleMax", "Hochschulzeit höchstens (Tage)", "§ 12 Abs. 1"], ["ausbildungMax", "Ausbildungszeiten zusammen höchstens (Tage)", "§ 12 Abs. 1"],
    ["zurechnungBis", "Zurechnungszeit bis Alter", "§ 13 Abs. 1 (zu zwei Dritteln)"], ["rentenwert", "Aktueller Rentenwert (€)", "ab 1. 7. 2026, für den Kindererziehungszuschlag"], ["kezEP", "Entgeltpunkte je Erziehungsmonat", "§ 70 Abs. 2 SGB VI"], ["hgAlter", "Höchstgrenze § 55: Dienstzeit ab Alter", "§ 55 Abs. 2"], ["rbaBasis", "Besteuerungsanteil Rente im Basisjahr (%)", "§ 22 Nr. 1 EStG"], ["rbaBasisJahr", "… Basisjahr", ""], ["rbaSchritt", "… plus je Jahr (%-Punkte)", ""], ["wkRente", "Werbungskosten-Pauschbetrag Rente (€)", "§ 9a Nr. 3 EStG"]]],
  ["Hinterbliebene (§§ 17–25, 61 BeamtVG)", [["witwe", "Witwen-/Witwergeld (%)", "§ 20"], ["waiseHalb", "Halbwaisengeld (%)", "§ 24 Abs. 1"], ["waiseVoll", "Vollwaisengeld (%)", "§ 24 Abs. 1"], ["sterbegeld", "Sterbegeld (Monatsbezüge)", "§ 18"], ["witweMinProz", "Mindestwitwengeld (% des Mindestruhegehalts)", "§ 20 Abs. 1"], ["witweDiff", "Kürzung ab Altersunterschied (Jahre)", "§ 20 Abs. 2"], ["witweKuerzung", "… Kürzung je Jahr (%)", "§ 20 Abs. 2"], ["witweKuerzungMax", "… höchstens (%)", "§ 20 Abs. 2"], ["witweEheJahre", "… Wiederauffüllung nach Ehejahren", "§ 20 Abs. 2"], ["witweMindestEhe", "Mindestehedauer (Jahre)", "§ 19 Abs. 1 Nr. 1"], ["abfindung", "Abfindung bei Wiederheirat (Monatsbeträge)", "§ 21"], ["waiseAlter", "Waisengeld bis Alter", "§ 61 Abs. 1 Nr. 3"], ["waiseAusbAlter", "… in Ausbildung bis Alter", "§ 61 Abs. 2"]]],
  ["Beihilfe (§§ 6, 46 BBhV)", [["bhAktiv", "Bemessungssatz aktiv (%)", "§ 46 Abs. 2 Nr. 1"], ["bhAktivKinder", "… mit zwei und mehr Kindern (%)", "§ 46 Abs. 3"], ["bhRuhe", "Versorgungsempfänger (%)", "§ 46 Abs. 2 Nr. 2"], ["bhPartner", "Ehepartner (%)", "§ 46 Abs. 2 Nr. 3"], ["bhKind", "Kinder (%)", "§ 46 Abs. 2 Nr. 4"], ["bhPartnerGrenze", "Einkünftegrenze Ehepartner (€/Jahr)", "§ 6 Abs. 2"]]],
  ["Dienstunfall (§§ 36, 37 BeamtVG)", [["unfallPlus", "Erhöhung Ruhegehaltssatz (%-Punkte)", "§ 36 Abs. 3"], ["unfallWitwe", "Unfall-Witwengeld (%)", "§ 39"], ["unfallWaise", "Unfall-Waisengeld (%)", "§ 39"], ["unfallMin", "Mindestsatz (%)", "§ 36 Abs. 3"], ["unfallMax", "Höchstsatz (%)", "§ 36 Abs. 3"], ["unfallA4Proz", "Mindestens … % aus A 4 Endstufe", "§ 36 Abs. 3 Satz 3"], ["unfallZurFaktor", "Anteil Zurechnungszeit", "§ 36 Abs. 2 (0,5 = Hälfte)"], ["unfallQual", "Erhöhtes Unfallruhegehalt (%)", "§ 37 Abs. 1"]]],
  ["Hinzuverdienst (§ 53 BeamtVG)", [["hzvA4Faktor", "Höchstgrenze mindestens … × A 4 Endstufe", "§ 53 Abs. 2 Nr. 1"], ["hzvMindest", "Mindestbelassung (%)", "§ 53 Abs. 5"], ["geringGrenze", "Geringfügigkeitsgrenze (€/Monat)", "§ 8 Abs. 1a SGB IV, 2026"], ["hzvGeringFaktor", "… davon × (14/12)", "§ 53 Abs. 2 Nr. 3"]]],
  ["Länger arbeiten (§ 53 BBG, § 7a BBesG)", [["hinausMaxJahre", "Hinausschieben höchstens (Jahre)", "§ 53 Abs. 1 BBG"], ["hinausZuschlag", "Zuschlag aufs Grundgehalt (%)", "§ 7a Abs. 1 BBesG"], ["hinausAntragMon", "Antrag spätestens … Monate vorher", "§ 53 Abs. 1 BBG"], ["hinausZuschlagBes", "Besonderer Zuschlag (%)", "§ 7a Abs. 2 BBesG"]]],
  ["Nebentätigkeit (§§ 99, 105 BBG)", [["nebenVerguetung", "Vergütung höchstens (% Endgrundgehalt/Jahr)", "§ 99 Abs. 3 BBG"], ["nebenZeitAnteil", "Zeit höchstens (% der Wochenarbeitszeit)", "§ 99 Abs. 3 BBG"], ["wochenStd", "Wochenarbeitszeit (Std.)", "§ 3 AZV"], ["minijobAnzeigeMon", "Minijob anzeigen … Monate vorher", "§ 99 Abs. 6 BBG"], ["ruheAnzeigeJ", "Anzeigepflicht im Ruhestand (Jahre)", "§ 105 BBG"], ["ruheAnzeigeJRegel", "… ab Altersgrenze (Jahre)", "§ 105 BBG"]]],
  ["Dienstjubiläum (DJubV, SUrlV)", [["jub25", "Zuwendung 25 Jahre (€)", "§ 2 Abs. 2 DJubV"], ["jub40", "Zuwendung 40 Jahre (€)", "§ 2 Abs. 2 DJubV"], ["jub50", "Zuwendung 50 Jahre (€)", "§ 2 Abs. 2 DJubV"], ["jubUrlaub", "Sonderurlaub am Jubiläum (Arbeitstage)", "§ 19 Abs. 1 Nr. 3 SUrlV"]]],
  ["Private Krankenversicherung", [["pkvZuschlag", "Gesetzlicher Zuschlag bis 60 (%)", "§ 149 VAG"], ["pkvSteigerung", "Beitragssteigerung pro Jahr (%) – Mittelwert", "Annahme; PKV-Verband 2017–2027: 5,1 %"]]],
  ["Fristen (Empfehlungen) und Annahmen", [["fristAuskunftAlter", "Versorgungsauskunft ab Alter", "Empfehlung"], ["fristAntragMon", "Ruhestandsantrag … Monate vorher", "Empfehlung"], ["fristRenteMon", "Rentenantrag … Monate vorher", "Empfehlung DRV"], ["fristPkvMon", "PKV-Umstellung … Monate vorher", "Empfehlung"], ["inflation", "Inflation pro Jahr (%)", "Annahme für die Kaufkraft"]]],
  ["Vorzeitiger Ruhestand", [["abschlagJahr", "Abschlag je Jahr (%)", "§ 14 Abs. 3 Satz 1"], ["abschlagMaxAntrag", "Höchstabschlag Antrag ab 63 (%)", "§ 14 Abs. 3 Satz 2"], ["abschlagMax", "Höchstabschlag Schwerbehinderung/Dienstunfähigkeit (%)", "§ 14 Abs. 3 Satz 2"],
    ["frei45Alter", "Kein Abschlag ab Alter …", "§ 14 Abs. 3 Satz 5"], ["frei45Jahre", "… mit Jahren", ""], ["frei40Alter", "Dienstunfähigkeit kein Abschlag ab Alter …", "§ 14 Abs. 3 Satz 6"], ["frei40Jahre", "… mit Jahren", ""]]],
  ["Altersgrenzen (BBG)", [["regelalter", "Regelaltersgrenze", "§ 51 Abs. 1; Jahrgänge bis 1963 automatisch gestaffelt"], ["besondereAlter", "Besondere Altersgrenze", "0 = keine (Zoll); z. B. 62 bei Bundespolizei"], ["antragsalter", "Antragsaltersgrenze", "§ 52 Abs. 3"], ["sbAlter", "Antrag mit Schwerbehinderung", "§ 52 Abs. 1"], ["refAlterSbDu", "Abschlagsfrei ab (Schwerbeh./Dienstunf.)", "§ 14 Abs. 3 Satz 1 Nr. 1 und 3"]]],
  ["Zulagen (Anlage IX BBesG)", [["mz1", "Maritime Zulage Nr. 9a Abs. 1 Nr. 1 (€)", ""], ["mz2", "… Abs. 1 Nr. 2 (€)", ""], ["mz3", "… Abs. 1 Nr. 3 (€)", ""], ["mz4", "… Abs. 3 Nr. 1 (€)", ""], ["mz5", "… Abs. 3 Nr. 2 und 3 (€)", ""],
    ["pruefMd", "Prüferzulage Nr. 13 mD (€, nicht rgf.)", ""], ["pruefGd", "Prüferzulage Nr. 13 gD (€, nicht rgf.)", ""], ["fiu1", "FIU-Zulage A 6–A 9 (€, nicht rgf.)", ""], ["fiu2", "FIU-Zulage A 10–A 13 (€, nicht rgf.)", ""], ["fiu3", "FIU-Zulage A 14–A 16 (€, nicht rgf.)", ""],
    ["duzSf", "DuZ Sonn-/Feiertag (€/Std., nicht rgf.)", "§ 4 EZulV"], ["duzSa", "DuZ Samstag (€/Std.)", ""], ["duzNacht", "DuZ Nacht (€/Std.)", ""]]],
  ["Polizeizulage (Vorbem. Nr. 9 und 3a BBesO)", [["pz1", "Polizeizulage nach 1 Jahr (€)", "Anlage IX BBesG"], ["pz2", "Polizeizulage nach 2 Jahren (€)", "Anlage IX BBesG"], ["pzJahre", "Ruhegehaltfähig nach … Jahren", "Nr. 3a Abs. 1 Satz 1"], ["pzJahreDu", "… bei Dienstunfall-Dienstunfähigkeit nach Jahren", "Nr. 3a Abs. 1 Satz 2"]]],
  ["Steuern (EStG, SolZG)", [["estJahr", "Tarifjahr", "§ 32a EStG"], ["gfb", "Grundfreibetrag (€)", ""], ["z2", "Zone 2 bis (€)", ""], ["a2", "Zone 2 Faktor a", "(a·y + b)·y"], ["b2", "Zone 2 Faktor b", ""], ["z3", "Zone 3 bis (€)", ""], ["a3", "Zone 3 Faktor a", "(a·z + b)·z + c"], ["b3", "Zone 3 Faktor b", ""], ["c3", "Zone 3 Faktor c", ""],
    ["s4", "Zone 4 Satz", "0,42 · x − d"], ["d4", "Zone 4 Abzug d", ""], ["z4", "Zone 4 bis (€)", ""], ["s5", "Zone 5 Satz", "0,45 · x − d"], ["d5", "Zone 5 Abzug d", ""],
    ["soliSatz", "Solidaritätszuschlag (%)", ""], ["soliFrei", "Soli-Freigrenze Einzelveranlagung (€ Steuer)", "Zusammenveranlagung doppelt"], ["soliMild", "Soli-Milderungszone (%)", ""],
    ["kistSatz8", "Kirchensteuer BY/BW (%)", ""], ["kistSatz9", "Kirchensteuer übrige Länder (%)", ""], ["wkVers", "Werbungskosten-Pauschbetrag Versorgung (€)", "§ 9a Nr. 1 b EStG"], ["wkAN", "Arbeitnehmer-Pauschbetrag (€)", "§ 9a Nr. 1 a EStG"], ["saPausch", "Sonderausgaben-Pauschbetrag (€)", "§ 10c EStG"],
    ["vfbBasisJahr", "Versorgungsfreibetrag: Basisjahr", "§ 19 Abs. 2 EStG"], ["vfbProz", "… Prozent im Basisjahr", ""], ["vfbMax", "… Höchstbetrag im Basisjahr (€)", ""], ["vfbZus", "… Zuschlag im Basisjahr (€)", ""], ["vfbSchrittProz", "… weniger je Jahr (%-Punkte)", "0,4 seit Wachstumschancengesetz"], ["vfbSchrittMax", "… Höchstbetrag weniger je Jahr (€)", ""], ["vfbSchrittZus", "… Zuschlag weniger je Jahr (€)", ""]]],
  ["Arbeitszeit (AZV)", [["lzkMax", "Langzeitkonto höchstens (Std.)", "§ 7a AZV"], ["lzkZollJahr", "Langzeitkonto Zoll je Jahr (Std.)", "§ 7a AZV"], ["lzkWoche", "Langzeitkonto: Mehrarbeitszeit je Woche (Std.)", "§ 7a Abs. 4 AZV"], ["lzkMehrarbeit", "Langzeitkonto: Mehrarbeit je Jahr (Std.)", "§ 7a Abs. 5 AZV"], ["lzkBlockMon", "Langzeitkonto: Freistellung am Stück (Monate)", "§ 7b AZV"], ["blockFreiMax", "Freistellung am Ende der Teilzeit (Jahre)", "§ 9 AZV"]]],
  ["Gesetzliche Rente und private Vorsorge", [["rvSatz", "Beitragssatz Rentenversicherung (%)", "§ 158 SGB VI"], ["rvMinBeitrag", "Freiwilliger Beitrag mindestens (€/Monat)", "DRV"], ["rvMaxBeitrag", "Freiwilliger Beitrag höchstens (€/Monat)", "DRV"], ["rvDurchschnitt", "Durchschnittsentgelt (€/Jahr)", "Anlage 1 SGB VI"],
    ["avdStartJahr", "Altersvorsorgedepot ab Jahr", "Altersvorsorgereformgesetz"], ["avdSatz1", "Zulage Stufe 1 (Cent je Euro)", ""], ["avdGrenze1", "… bis Eigenbeitrag (€/Jahr)", ""], ["avdSatz2", "Zulage Stufe 2 (Cent je Euro)", ""], ["avdGrenze2", "… bis Eigenbeitrag (€/Jahr)", ""], ["avdKindMax", "Kinderzulage höchstens (€/Jahr)", ""], ["avdEinsteiger", "Berufseinsteigerbonus (€)", ""], ["avdKosten", "Kostendeckel Standardprodukt (%)", ""],
    ["ruerupMax", "Basisrente Höchstbetrag (€/Jahr)", "§ 10 Abs. 3 EStG"], ["abgeltung", "Abgeltungsteuer inkl. Soli (%)", "§ 32d EStG"], ["teilfreistellung", "Teilfreistellung Aktienfonds (%)", "§ 20 InvStG"], ["sparerPB", "Sparerpauschbetrag (€)", "§ 20 Abs. 9 EStG"], ["vorsRendite", "Angenommene Rendite (%)", "Annahme"], ["vorsEntnahmeJahre", "Entnahme über … Jahre", "Annahme"]]]];
const QUELLEN = [
  ["BeamtVG (Bund), §§ 4–6, 12–14, 18–25, 50, 50a, 55, 57, 69n", "https://www.gesetze-im-internet.de/beamtvg/"],
  ["§ 53 BeamtVG Hinzuverdienst (Höchstgrenzen, Mindestbelassung)", "https://www.gesetze-im-internet.de/beamtvg/__53.html"],
  ["§§ 36, 37 BeamtVG Unfallruhegehalt", "https://www.gesetze-im-internet.de/beamtvg/__36.html"],
  ["§ 7a BBesG Zuschlag beim Hinausschieben, § 53 BBG", "https://www.gesetze-im-internet.de/bbesg/__7a.html"],
  ["§ 93 BBG Altersteilzeit (Beginn nur bis 31. 12. 2022)", "https://www.gesetze-im-internet.de/bbg_2009/__93.html"],
  ["§ 46 BBhV Bemessungssätze Beihilfe", "https://www.gesetze-im-internet.de/bbhv/__46.html"],
  ["BBesG Anlage I, Vorbemerkungen Nr. 3a und 9 (Polizeizulage, Ruhegehaltfähigkeit)", "https://www.gesetze-im-internet.de/bbesg/anlage_i.html"],
  ["BBesG Anlage IX (Amts- und Stellenzulagen)", "https://www.buzer.de/Anlage_IX_BBesG.htm"],
  ["BBG § 51 (Regelaltersgrenze), § 52 (Antragsruhestand)", "https://www.gesetze-im-internet.de/bbg_2009/__51.html"],
  ["VV-BMF-PolZul: Polizeizulage in der Zollverwaltung", "https://www.verwaltungsvorschriften-im-internet.de/bsvwvbund_01122019_ZB2P15391610008001DOK20191125865ZB2P15391810005003DOK20210034797.htm"],
  ["dbb Besoldungstabelle Bund ab 1. Mai 2026 (Entwurf, Abschlag)", "https://www.dbb.de/fileadmin/user_upload/globale_elemente/pdfs/2026/Besoldungstabellen/260526__Entwurf_Bund.pdf"],
  ["Entwurf Bundesalimentationsgesetz – Tabelle ab Mai 2026", "https://oeffentlicher-dienst-news.de/neue-besoldungstabellen-bund-2026/"],
  ["Stand Besoldung Bund Dezember 2026 (Abschläge, Gesetz offen)", "https://oeffentlicher-dienst-news.de/oeffentlicher-dienst-im-dezember-2026-diese-fristen-und-termine-muessen-beamte-und-angestellte-kennen/"],
  ["EStG § 32a (Tarif 2026) und § 19 Abs. 2 (Versorgungsfreibetrag)", "https://www.gesetze-im-internet.de/estg/__19.html"],
  ["Tarifformeln 2026 und Soli-Freigrenze", "https://meinrechner.eu/ratgeber/einkommensteuer-tabelle-2026/"],
  ["Dienstjubiläumsverordnung (DJubV)", "https://www.gesetze-im-internet.de/djubv/BJNR226700014.html"]];
const W_ICON = [[/^Besoldungstabelle/, "📊"], [/^Besoldung/, "💶"], [/^Ruhegehalt/, "🏛️"], [/^Hinterbliebene/, "❤️"], [/^Beihilfe/, "🩺"], [/^Dienstunfall/, "🚑"], [/^Hinzuverdienst/, "💼"], [/^Länger/, "⏩"], [/^Nebentätigkeit/, "🧰"], [/^Dienstjubiläum/, "🎉"], [/^Private Kranken/, "🏥"], [/^Fristen/, "⏰"], [/^Vorzeitiger/, "⏪"], [/^Altersgrenzen/, "🎂"], [/^Zulagen/, "➕"], [/^Polizeizulage/, "👮"], [/^Steuern/, "🧾"], [/^Arbeitszeit/, "🕒"], [/^Gesetzliche Rente/, "🌱"], [/^Nicht ruhegehalt/, "🚫"], [/^Quellen/, "📚"], [/^Barrierefreiheit/, "♿"], [/^Aussehen/, "🎨"]];
const wAcc = (t, sub) => { const ic = (W_ICON.find(([re]) => re.test(t)) || [, ""])[1]; return `<details class="acc dacc" data-wg="${esc(t)}"${state.wOffen && state.wOffen[t] ? " open" : ""}><summary>${ic ? `<span class="ai" aria-hidden="true">${ic}</span>` : ""}<span class="at"><b>${esc(t)}</b><small>${esc(sub)}</small></span></summary><div class="ab">`; };
function fillWerte() {
  const w = W(), base = baseWerte(), u = state.update;
  const T = sTab();
  let h = `<div class="verb"><span>${APP_VERSION} · Werte ${dat(state.basis && state.basis.stand || WERTE_STAND)}</span></div>`
    + `<div class="pltab stb" role="tablist" aria-label="Einstellungen">${STABS.map(([k, ic, l, lang]) => `<button role="tab" data-stab="${k}" class="${k === T ? "on" : ""}" aria-selected="${k === T}" tabindex="${k === T ? 0 : -1}" aria-label="${lang}"><i aria-hidden="true">${ic}</i>${l}</button>`).join("")}</div>`;
  h += `<div data-st="app"${T === "app" ? "" : " hidden"}>`
    + `<div class="kach">${[["viewBtn3", "🧭", "Ansicht", "Einfach/Experte, Bereiche"], ["dsBtn2", "🔒", "Datenschutz", "Was mit deinen Daten passiert"], ["neuBtn2", "✨", "Was ist neu?", APP_VERSION], ["anlBtn", "📖", "Anleitung", "So funktioniert die App"]].map(([id, ic, t, sub]) => `<button class="kb" id="${id}"${id === "dsBtn2" ? " data-ds" : id === "neuBtn2" ? " data-neu" : id === "anlBtn" ? " data-anl" : ""}><i aria-hidden="true">${ic}</i><span><b>${t}</b><small>${esc(sub)}</small></span><em aria-hidden="true">›</em></button>`).join("")}</div>`
    + a11yHtml() + ausHtml() + `</div><div data-st="werte"${T === "werte" ? "" : " hidden"}>`;
  h += `<div class="sec"><h3>🔄 Werte aktualisieren${infoBtnT("upHolt", "Holt die aktuelle Werte-Datei (Besoldungstabelle, Zulagen, Gesetzeswerte) aus dem GitHub-Repo. Deine eigenen Änderungen (orange umrandet) bleiben erhalten.")}</h3>
    <button class="btn pri" id="upNow" style="width:100%">Werte jetzt aktualisieren</button>
    <div class="set"><div class="lt">Beim Start automatisch prüfen<small>höchstens einmal am Tag</small></div><select id="upAuto">${JN.slice().reverse().map(o => `<option${o === (u.auto || "Ja") ? " selected" : ""}>${o}</option>`).join("")}</select></div>
    <details class="opt"><summary>Erweitert: eigene Werte-Datei</summary><div class="set wide"><div class="lt">Adresse der Werte-Datei<small>leer = Standard (${esc(UPDATE_URL)})</small></div><input id="upUrl" value="${esc(u.url || "")}" placeholder="https://…/werte.json"></div></details>
    <p class="note">Werte-Stand: <b>${dat(state.basis && state.basis.stand || WERTE_STAND)}</b> · ${u.last ? "zuletzt geprüft " + new Date(u.last).toLocaleString("de-DE") : "noch nicht geprüft"}${infoBtnT("upWas", "Der Knopf holt die Werte-Datei aus dem GitHub-Repo. Darin stehen alle Gesetzes- und Versorgungswerte der App: Besoldungstabelle, Familienzuschlag, Zulagen, Ruhegehaltssatz, Abschläge, Altersgrenzen, Mindestversorgung, Hinterbliebene, Beihilfe, PKV-Zuschlag, Steuertarif, Soli, Kirchensteuer, Rente, Altersvorsorgedepot, Basisrente, Jubiläum, Fristen. Was die App rechnet und erklärt, nimmt diese Werte. Neue Werte gibt es, sobald die Datei im Repo aktualisiert wurde.")}</p>${u.letzte && u.letzte.liste ? `<details class="erinD plaus" style="margin-top:6px"><summary>Letzte Aktualisierung: Stand ${dat(u.letzte.stand)}, ${u.letzte.liste.length} Änderung${u.letzte.liste.length === 1 ? "" : "en"}</summary><ul style="margin:6px 0 0;padding-left:18px;font-size:13px">${u.letzte.liste.map(x => `<li>${esc(x)}</li>`).join("") || "<li>keine Beträge geändert</li>"}</ul></details>` : ""}</div>`;
  h += `${wAcc("Besoldungstabelle", "A 3 bis A 16, Stufen 1 bis 8")}<div class="set wide"><div class="lt">Welche Tabelle?<small>Geltend = was seit Mai 2026 als Abschlag gezahlt wird. Entwurf = Bundesalimentationsgesetz (noch nicht beschlossen).</small></div><select data-w="tabelle">${Object.values(TABN).map(o => `<option${o === w.tabelle ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
  const tk = w.tabelle === TABN.entwurf ? "entwurf" : "geltend", t = tab(tk), bt = baseTab(tk), own = state.tab[tk] || {};
  h += `<div class="tabw"><table class="tab"><tr><th>BesGr</th>${STUFEN.map(s => `<th>St. ${s}</th>`).join("")}</tr>` + P.GRUPPEN.map(g => `<tr><th>${g}</th>${t[g].map((v, i) => `<td><input inputmode="decimal" data-tab="${tk}|${g}|${i}" class="${own[g + "|" + i] ? "man" : ""}" value="${de(v)}" aria-label="${g} Stufe ${i + 1}"></td>`).join("")}</tr>`).join("") + `</table></div>
    <p class="note">Monatsbeträge in Euro. Feld leeren = Standardwert ${bt.A9 ? "" : ""}aus der Werte-Datei.</p></div></details>`;
  VGROUPS.forEach(([g, items]) => {
    const nOwn = items.filter(([n]) => state.werte[n] !== undefined && state.werte[n] !== "").length;
    h += wAcc(g, items.length + " Werte" + (nOwn ? " · " + nOwn + " eigene" : " · alle hinterlegt"));
    items.forEach(([n, l, info]) => { const v = state.werte[n]; const own = v !== undefined && v !== ""; h += `<div class="set${own ? "" : " def"}"><div class="lt">${esc(l)}${own ? TG_OWN : TG_DEF}${info ? `<small>${esc(info)}</small>` : ""}</div><input data-w="${n}" inputmode="decimal" class="${own ? "man" : ""}" value="${esc(v !== undefined && v !== "" ? v : String(Math.round(num(base[n]) * 1e6) / 1e6).replace(".", ","))}"></div>`; });
    h += `</div></details>`;
  });
  h += `${wAcc("Nicht ruhegehaltfähig (zur Info)", "welche Zulagen nicht zählen")}<p class="note" style="margin:0">Zulage für Dienst zu ungünstigen Zeiten (DuZ), Wechselschicht- und Schichtzulage, Zulage für Dienst zu wechselnden Zeiten, Erschwerniszulagen nach EZulV, Prüfer-/Außendienstzulage Nr. 13, Mehrarbeitsvergütung, Auslandszuschläge. Die Polizeizulage ist seit 1. 1. 2024 wieder ruhegehaltfähig, wenn sie mindestens 10 Jahre bezogen wurde – auch wenn sie bei Ruhestandsbeginn nicht mehr gezahlt wird; maßgeblich ist der Betrag beim letzten Bezug (Vorbem. Nr. 3a Abs. 4).</p></div></details>`;
  h += `${wAcc("Quellen", "Gesetze und Tabellen, Stand " + dat(WERTE_STAND))}<ul class="src" style="margin:0;padding-left:18px">${QUELLEN.map(([n, u2]) => `<li><a href="${esc(u2)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join("")}</ul>
    <p class="note">${esc(state.basis && state.basis.hinweis || "Besoldung Bund: 3,0 % ab 1. 4. 2025 und 2,8 % ab 1. 5. 2026 werden nur als Abschlag unter Vorbehalt gezahlt; das Anpassungs- und Alimentationsgesetz war im Dezember 2026 noch nicht beschlossen. Sobald es verkündet ist, wird die Werte-Datei aktualisiert.")}</p></div></details>`;
  h += `</div><div data-st="sich"${T === "sich" ? "" : " hidden"}><div class="sec"><h3>💾 Sicherung${infoBtnT("sichI", "Daten und eigene Werte als Datei sichern oder auf ein neues Handy übertragen. Die Datei enthält persönliche Daten – sicher aufbewahren.")}</h3>
    <div class="grid2"><button class="btn" id="bkSave">Sicherung speichern</button><button class="btn" id="bkLoad">Sicherung laden</button></div>
    <button class="btn ghost" id="allDel" style="width:100%;margin-top:6px;color:#C0392B">Alle Daten löschen</button>
    <button class="btn ghost" id="setReset" style="width:100%;margin-top:6px">Eigene Werte auf Standard zurücksetzen</button>
    <p class="note" id="syncSet">${esc(syncNote)}</p></div></div>`;
  const sc = $("setBody").scrollTop;
  $("setBody").innerHTML = h; $("setBody").scrollTop = sc;
  $("setBody").querySelectorAll("details[data-wg]").forEach(el => el.addEventListener("toggle", () => { if (!state.wOffen) state.wOffen = {}; state.wOffen[el.dataset.wg] = el.open; persist(); }));
  $("upNow").onclick = () => checkUpdate(true);
  $("viewBtn3").onclick = () => { closeSheet("setS"); openView(); };
  $("upAuto").onchange = e => { state.update.auto = e.target.value; persist(); };
  $("upUrl").onchange = e => { state.update.url = e.target.value.trim(); persist(); };
  $("bkSave").onclick = saveBackup; $("bkLoad").onclick = () => $("restoreIn").click();
  $("setReset").onclick = () => confirmDlg("Alle eigenen Werte und Tabellenänderungen auf Standard zurücksetzen? Deine Daten bleiben.", "Zurücksetzen", () => {
    state.werte = {}; state.tab = {geltend: {}, entwurf: {}}; persist(); fillWerte(); render(); toast("Standardwerte gesetzt.");
  });
}
$("setBody").addEventListener("change", e => {
  const ax = e.target.closest("[data-a11y]");
  if (ax) { const k = ax.dataset.a11y; state.a11y = state.a11y || {}; state.a11y[k] = ax.type === "checkbox" ? (ax.checked ? "Ja" : "") : ax.value; persist(); a11yAnwenden(); fillWerte(); render(); if (k === "vorlesen" && ax.checked) sag("Vorlesen ist eingeschaltet. Tippe auf ein i, dann lese ich die Erklärung vor."); return; }
  const i = e.target.closest("[data-w]");
  if (i) {
    const n = i.dataset.w, v = i.value.trim();
    if (n === "tabelle") state.werte.tabelle = v;
    else { const b = baseWerte()[n]; state.werte[n] = (v === "" || num(v) === num(b)) ? "" : v; }
    persist(); fillWerte(); render(); return;
  }
  const t = e.target.closest("[data-tab]");
  if (t) {
    const [k, g, idx] = t.dataset.tab.split("|"), v = t.value.trim(), b = baseTab(k)[g][+idx];
    state.tab[k][g + "|" + idx] = (v === "" || Math.abs(num(v) - b) < 0.005) ? "" : v;
    if (!state.tab[k][g + "|" + idx]) delete state.tab[k][g + "|" + idx];
    persist(); fillWerte(); render();
  }
});
$("setBody").addEventListener("click", e => { const ib = e.target.closest("[data-info]"); if (ib) { e.preventDefault(); const p = infoZiel(ib); if (p) p.hidden = !p.hidden; } });
const openWerte = () => { fillWerte(); openSheet("setS"); };
$("setBtn").onclick = openWerte; $("setBtnTop").onclick = () => openView(); // 2.42: oben 👁 = Ansicht (wie Arbeitszeit-App), ⚙ unten = Einstellungen

// ---------- Werte-Datei aus dem Repo holen
async function holeJson(url) {
  const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), {cache: "no-store"});
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json(); if (!j || j.app !== "pensionsrechner" || !j.stand) throw new Error("keine Werte-Datei"); return j;
}
async function checkUpdate(manuell) {
  const urls = [state.update.url || UPDATE_URL, "werte.json"];
  let j = null, err = null;
  for (const u of urls) { try { j = await holeJson(u); break; } catch (e) { err = e; } }
  state.update.last = Date.now(); persist();
  if (!j) { if (manuell) toast("Werte-Datei nicht erreichbar (" + (err && err.message || "offline") + "). Die eingebauten Werte gelten weiter."); return; }
  const aktStand = state.basis && state.basis.stand || WERTE_STAND;
  if (j.stand <= aktStand) { if (manuell) toast("Alles aktuell – Werte-Stand " + dat(aktStand) + "."); if (document.getElementById("upNow")) fillWerte(); return; }
  const alt = baseWerte(), lab = {}; VGROUPS.forEach(([, it]) => it.forEach(([k, l]) => lab[k] = l.replace(/^… /, "")));
  const aend = []; Object.keys(j.werte || {}).forEach(k => { if (typeof j.werte[k] === "number" ? Math.abs(j.werte[k] - num(alt[k])) > 1e-4 : String(j.werte[k]) !== String(alt[k])) aend.push((lab[k] || k) + ": " + (alt[k] === undefined ? "neu" : String(alt[k]).replace(".", ",")) + " → " + String(j.werte[k]).replace(".", ",")); });
  let tabN = 0; ["geltend", "entwurf"].forEach(tk => { const nt = j.tabellen && j.tabellen[tk]; if (!nt) return; const at = baseTab(tk); Object.keys(nt).forEach(g => (nt[g] || []).forEach((v, i) => { if (!at[g] || Math.abs(num(v) - num(at[g][i])) > 0.004) tabN++; })); });
  const n = aend.length;
  const liste = aend.concat(tabN ? ["Besoldungstabelle: " + tabN + (tabN === 1 ? " Betrag" : " Beträge") + " geändert"] : []);
  confirmDlg("Neue Werte vom " + dat(j.stand) + " gefunden." + (j.hinweis ? "\n\n" + j.hinweis : "") + "\n\n" + (liste.length ? "Das ändert sich:\n• " + liste.slice(0, 15).join("\n• ") + (liste.length > 15 ? "\n• … und " + (liste.length - 15) + " weitere" : "") : "Keine Beträge geändert, nur Stand und Hinweise.") + "\n\nDeine eigenen Änderungen bleiben.", "Übernehmen", () => {
    state.basis = j; state.update.letzte = {stand: j.stand, am: Date.now(), liste}; persist(); render(); if (document.getElementById("upNow")) fillWerte(); toast("Werte vom " + dat(j.stand) + " übernommen.");
  }, "Später");
}

// ---------- Sicherung
function saveBackup() {
  const json = JSON.stringify({app: "pensionsrechner", version: 1, saved: new Date().toISOString(), state}, null, 1);
  deliver(new Blob([json], {type: "application/json"}), "Pension-Sicherung " + todayIso() + ".json", "Pension-Sicherung");
}
$("restoreIn").addEventListener("change", async () => {
  const f = $("restoreIn").files[0]; if (!f) return;
  try {
    const o = JSON.parse(await f.text()); if (o.app !== "pensionsrechner" || !o.state) throw 0;
    confirmDlg("Sicherung laden? Deine Daten und eigenen Werte werden ersetzt.", "Laden", () => { state = Object.assign(state, o.state); if (state.basis && !(state.basis.stand >= WERTE_STAND)) state.basis = null; persist(); render(); fillWerte(); toast("Sicherung geladen."); });
  } catch (e) { toast("Diese Datei ist keine Pension-Sicherung."); }
  $("restoreIn").value = "";
});

// ---------- Datei weitergeben (Teilen-Menü → Mail, sonst Download)
let downloads = null;
// PDF erst als Vorschau zeigen, Teilen-Knopf oben (statt sofort Teilen-Menü)
async function deliver(blob, filename, title, direkt) {
  if (!direkt && blob && blob.type === "application/pdf") return pdfVorschau(blob, filename, title);
  return deliverDirekt(blob, filename, title);
}
let pdfJsLib = null;
function ladePdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfJsLib) pdfJsLib = new Promise((ok, err) => { const sc = document.createElement("script"); sc.src = "pdf.min.js"; sc.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js"; } catch (e) {} ok(window.pdfjsLib); }; sc.onerror = () => { pdfJsLib = null; err(new Error("Vorschau-Modul nicht geladen")); }; document.head.appendChild(sc); });
  return pdfJsLib;
}
async function pdfVorschau(blob, filename, title) {
  const v = $("pdfV"), body = $("pdfVBody");
  $("pdfVT").textContent = title || filename.replace(/\.pdf$/, "");
  body.innerHTML = `<p class="note" style="text-align:center;margin:30px 0">Vorschau wird erstellt …</p>`;
  $("pdfVShare").onclick = () => deliverDirekt(blob, filename, title);
  if (!v.classList.contains("open")) { fokusMerken(); v.classList.add("open"); lockScroll(); fokusSetzen($("pdfVT")); }
  try {
    const lib = await ladePdfJs(), doc = await lib.getDocument({data: new Uint8Array(await blob.arrayBuffer())}).promise;
    body.innerHTML = `<p style="margin:0;color:#fff;font-size:12px;opacity:.9">Zoomen: zwei Finger spreizen, doppelt tippen oder − / + · oben „Teilen“ zum Senden</p>`; if (window.pdfZoom) window.pdfZoom.an(body); const breite = Math.min(body.clientWidth || 360, 760) - 16, dpr = Math.min(window.devicePixelRatio || 1, 3);
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), vp0 = page.getViewport({scale: 1}), sc = breite / vp0.width, vp = page.getViewport({scale: sc * dpr * 2});
      const cv = document.createElement("canvas"); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height); cv.style.width = Math.floor(vp.width / dpr / 2) + "px"; cv.dataset.w = Math.floor(vp.width / dpr / 2); if (body._pvz && body._pvz.z > 1) { cv.style.width = Math.round(cv.dataset.w * body._pvz.z) + "px"; cv.style.maxWidth = "none"; } cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Seite " + i + " von " + doc.numPages);
      body.appendChild(cv); await page.render({canvasContext: cv.getContext("2d"), viewport: vp}).promise;
      if (!$("pdfV").classList.contains("open")) return;
    }
    const txt = []; for (let i = 1; i <= doc.numPages; i++) { const tc = await (await doc.getPage(i)).getTextContent(); txt.push(tc.items.map(x => x.str).join(" ")); }
    body.dataset.text = txt.join("\n");
  } catch (e) {
    const url = URL.createObjectURL(blob); body.innerHTML = `<iframe title="PDF-Vorschau" src="${url}" style="width:100%;height:70vh;border:0;background:#fff;border-radius:8px"></iframe>`; setTimeout(() => URL.revokeObjectURL(url), 600000);
  }
}
function pdfVZu() { const v = $("pdfV"); if (!v.classList.contains("open")) return; v.classList.remove("open"); unlockScroll(); $("pdfVBody").innerHTML = ""; fokusZurueck(); }
$("pdfVClose").onclick = pdfVZu;
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("pdfV").classList.contains("open")) { e.stopImmediatePropagation(); pdfVZu(); } }, true);
async function deliverDirekt(blob, filename, title, geprueft) {
  // 2.39: vor dem Senden eines PDFs fragen: mit Passwort (AES-256) verschlüsseln oder ohne?
  if (!geprueft && blob && blob.type === "application/pdf" && window.pdfSchutz) return window.pdfSchutz.fragen([{blob, name: filename}], aus => deliverDirekt(aus[0].blob, aus[0].name, title, true));
  if (!downloads && window.claude && window.claude.use) { try { downloads = await window.claude.use("downloads"); } catch (e) {} }
  if (downloads) {
    try { await downloads.save({filename, data: blob}); toast("Datei bereit – im Teilen-Menü „Mail“ wählen."); return; }
    catch (e) { if (e && e.code === "declined") return; if (e && e.code === "rate_limited") { toast("Bitte kurz warten und noch einmal tippen."); return; } }
  }
  const file = (() => { try { return new File([blob], filename, {type: blob.type}); } catch (e) { return null; } })();
  if (file && navigator.canShare && navigator.share) {
    try { if (navigator.canShare({files: [file]})) { await navigator.share({files: [file], title}); return; } }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  try { const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  catch (e) { toast("Speichern ist hier leider nicht möglich."); }
}

// ---------- PDF
function makePdf(gespraech) {
  const r = aktuell(); if (!r.ok) throw new Error("Daten fehlen");
  const {jsPDF} = window.jspdf, doc = new jsPDF({unit: "pt", format: "a4"}), W0 = 595, M = 36, d = state.daten, w = W();
  const NAVY = [31, 56, 100], ACC = [232, 131, 58], GREY = [93, 106, 128], INK = [21, 34, 56], WHITE = [255, 255, 255];
  const pdfTxt = s => String(s).replace(/−/g, "-").replace(/–/g, "-").replace(/[⅔]/g, "2/3").replace(/­/g, "").replace(/≥/g, ">=");
  const t = (s, x, y, o = {}) => { doc.setFont("helvetica", o.b ? "bold" : "normal"); doc.setFontSize(o.s || 9); doc.setTextColor(...(o.c || INK)); doc.text(pdfTxt(s), x, y, {align: o.a || "left", maxWidth: o.w}); };
  doc.setFillColor(...NAVY); doc.rect(0, 0, W0, 78, "F");
  t(gespraech ? "Unterlage für die Versorgungsstelle" : "Versorgungsübersicht", M, 34, {s: 18, b: true, c: WHITE}); t("Schätzung des Ruhegehalts nach BeamtVG (Bund)" + (state.auswahl.max ? " - höchstmöglich (Endamt, Stufe 8)" : ""), M, 52, {s: 9, c: [205, 218, 240]});
  if (d.name) t(d.name, W0 - M, 32, {s: 13, b: true, c: WHITE, a: "right"});
  t([d.amtsbez, d.dienststelle].filter(Boolean).join("  ·  "), W0 - M, 48, {s: 8.5, c: [205, 218, 240], a: "right"});
  t("geb. " + dat(d.geburt) + "  ·  " + r.gruppe + " Stufe " + r.stufe + (d.persNr ? "  ·  Pers.-Nr. " + d.persNr : "") + (d.stellenz ? "  ·  " + d.stellenz : ""), W0 - M, 61, {s: 8.5, c: [175, 195, 230], a: "right"});
  let y = 100;
  const box = (label, val, x, wd, hl) => { doc.setFillColor(...(hl ? NAVY : [238, 242, 248])); doc.roundedRect(x, y, wd, 44, 6, 6, "F"); t(label, x + 8, y + 15, {s: 7.5, c: hl ? [205, 218, 240] : GREY}); t(val, x + 8, y + 34, {s: 14, b: true, c: hl ? WHITE : INK}); };
  const bw = (W0 - 2 * M - 30) / 4;
  box("Ruhegehalt brutto", eur(r.brutto), M, bw, true); box("Ruhestand ab", dat(r.beginn), M + bw + 10, bw); box("Ruhegehaltssatz", de(r.satz) + " %", M + 2 * (bw + 10), bw); box("Resttage", Math.max(0, Math.round((P.D(r.letzterTag) - P.D(todayIso())) / 86400000)).toLocaleString("de-DE"), M + 3 * (bw + 10), bw);
  y += 66;
  const sec = s => { t(s, M, y, {s: 10.5, b: true, c: NAVY}); doc.setDrawColor(...NAVY); doc.setLineWidth(.8); doc.line(M, y + 4, W0 - M, y + 4); y += 18; };
  const row = (a, b, o = {}) => { t(a, M, y, {s: 8.5, b: o.b, w: 400}); t(b, W0 - M, y, {s: 8.5, b: o.b, a: "right"}); y += 13; };
  sec("Ruhegehaltfähige Dienstbezüge");
  r.posten.forEach(p => row(p.n, eur(p.b))); row("Summe x Faktor " + String(r.faktor).replace(".", ",") + " (§ 5 Abs. 1 BeamtVG)", eur(r.rgfDb), {b: true});
  y += 6; sec("Ruhegehaltfähige Dienstzeit");
  zeitRows(r, d, w).forEach(x => row(x.l.replace("⅔", "2/3").replace(/−/g, "-").replace(/–/g, "-"), x.v.replace(/−/g, "-"), {b: x.b}));
  y += 6; sec("Berechnung");
  row("Ruhegehaltssatz " + de(r.dienst.jahre) + " x " + String(w.steigerung).replace(".", ",") + " % (höchstens " + de(w.hoechstsatz) + " %)", de(r.satz) + " %");
  row("Ruhegehalt", eur(r.ruhegehalt));
  if (r.abschlag.grund) row("Versorgungsabschlag " + de(r.abschlag.proz) + " % - " + r.abschlag.grund, "-" + eur(r.abschlag.betrag));
  row("Mindestversorgung (§ 14 Abs. 4)" + (r.mindest.greift ? " - greift" : ""), eur(r.mindest.betrag));
  if (r.fzKinder) row("Familienzuschlag Kinder", "+" + eur(r.fzKinder)); if (r.zuschlaege) row("Kindererziehungs-/Pflegezuschläge", "+" + eur(r.zuschlaege));
  row("Ruhegehalt brutto", eur(r.brutto), {b: true});
  if (r.st.modus === "Pauschal") row("Steuern pauschal " + de(w.steuer, 1) + " %", "-" + eur(r.steuer));
  else { row("Lohn-/Einkommensteuer (Tarif " + w.estJahr + ", Versorgungsfreibetrag " + de(r.st.vfbProz, 1) + " %, zvE " + eur(r.st.zve) + "/Jahr)", "-" + eur(r.st.est)); row("Solidaritätszuschlag", "-" + eur(r.st.soli)); row("Kirchensteuer" + (r.st.kistSatz ? " " + r.st.kistSatz + " % (" + daten().land + ")" : ""), "-" + eur(r.st.kist)); }
  if (r.pkv) row("Private Kranken- und Pflegeversicherung", "-" + eur(r.pkv));
  row("Netto", eur(r.netto), {b: true});
  if (r.rente) { const R = r.rente; y += 4;
    row("Mit gesetzlicher Rente ab " + dat(R.ab) + ": Höchstgrenze § 55 (" + de(R.hgSatz) + " %, Endstufe)", eur(R.hg));
    row("Rente " + eur(R.betrag) + (R.frei ? " (frei " + eur(R.frei) + ")" : "") + " - Ruhensbetrag Pension", "-" + eur(R.ruhen));
    row("Pension nach Anrechnung + Rente = Gesamt brutto", eur(R.gesamt), {b: true});
    row("Gesamt netto (Steuern " + eur(R.steuer) + (r.pkv ? ", PKV " + eur(r.pkv) : "") + ")", eur(R.netto), {b: true}); }
  y += 6; sec("Früher gehen? Vergleich");
  const geb = P.D(d.geburt), rg = P.regelGrenze(geb, w), tReg = P.ruhestandNach(geb, rg.jahre, rg.monate), minA = state.daten.sb === "Ja" ? P.sbGrenze(geb, w).jahre : num(w.antragsalter);
  const cx = [M, M + 70, M + 170, M + 260, M + 360, W0 - M];
  ["Alter", "Ruhestand ab", "Satz", "Abschlag", "Brutto", "Netto"].forEach((h, i) => t(h, cx[i], y, {s: 7.5, c: GREY, a: i === 5 ? "right" : "left"})); y += 12;
  for (let a = minA; a <= rg.jahre + 1; a++) {
    let tt = P.ruhestandNach(geb, a, 0); const reg = tt >= tReg; if (reg) tt = tReg;
    const x = reg ? rechne("regel") : rechne("datum", P.iso(tt));
    [String(reg ? rg.jahre + (rg.monate ? "/" + rg.monate : "") : a), dat(x.beginn), de(x.satz) + " %", x.abschlag.proz ? "-" + de(x.abschlag.proz, 1) + " %" : "0", eur(x.brutto), eur(x.netto)].forEach((v, i) => t(v, cx[i], y, {s: 8.5, b: x.beginn === r.beginn, a: i === 5 ? "right" : "left"}));
    y += 13; if (reg) break;
  }
  y += 6; sec("Termine");
  const tl = P.zeitstrahl(Object.assign(datenEff(), {hoechstAb: hoechstAb(r)}), w).filter(x => x.k !== "stufe" || x.d >= todayIso());
  tl.forEach(x => { if (y > 790) return; t(dat(x.d), M, y, {s: 8.5, c: x.k === "jub" ? ACC : INK, b: x.k === "jub" || x.k === "ende"}); t(x.n + (x.z ? "  (" + x.z + ")" : ""), M + 70, y, {s: 8.5, w: W0 - 2 * M - 70}); y += 12; });
  if (r.hinweise.length && y < 780) { y += 4; r.hinweise.forEach(hh => { if (y > 800) return; t("Hinweis: " + hh, M, y, {s: 7.5, c: ACC, w: W0 - 2 * M}); y += 11; }); }
  const n = new Date();
  const fuss = () => t("Erstellt am " + pad2(n.getDate()) + "." + pad2(n.getMonth() + 1) + "." + n.getFullYear() + " mit dem Pensionsrechner " + APP_VERSION + " · Werte-Stand " + dat(state.basis && state.basis.stand || WERTE_STAND) + " · Schätzung ohne Gewähr, verbindlich ist die Versorgungsauskunft.", W0 / 2, 828, {s: 6.3, c: GREY, a: "center"});
  if (gespraech) {
    fuss(); doc.addPage();
    const neu = () => { fuss(); doc.addPage(); y = 50; };
    const need = k => { if (y + k > 805) neu(); };
    doc.setFillColor(...NAVY); doc.rect(0, 0, W0, 30, "F"); t("Unterlage für die Versorgungsstelle – Seite 2" + (d.name ? "  ·  " + d.name : ""), M, 20, {s: 10, b: true, c: WHITE});
    y = 52;
    const sec2 = s2 => { y += 8; need(40); sec(s2); };
    const row2 = (a, b) => { need(14); row(a, b); };
    sec2("Persönliche und dienstliche Daten");
    row2("Name", d.name || "–"); row2("Personalnummer / Stellenzeichen", [d.persNr, d.stellenz].filter(Boolean).join(" / ") || "–"); row2("Amtsbezeichnung / Dienststelle", [d.amtsbez, d.dienststelle].filter(Boolean).join(", ") || "–");
    row2("Geburtsdatum", dat(d.geburt)); row2("Laufbahn", laufbahn()); row2("Besoldungsgruppe, Stufe heute", (d.gruppe || "–") + ", Stufe " + (d.stufe || "–") + (d.stufeSeit ? " seit " + dat(d.stufeSeit) : ""));
    row2("Diensteintritt beim Bund", dat(d.eintritt)); if (d.eintrittsamt) row2("Eintrittsamt", d.eintrittsamt.replace("A", "A "));
    if (d.azOn === "Ja") row2("Amtszulage" + (d.azSeit ? " seit " + dat(d.azSeit) : ""), eur(zulBetrag("az"))); if (d.amtSeit) row2("Im jetzigen Amt seit", dat(d.amtSeit));
    row2("Familienstand", d.fz1 === "Ja" ? "verheiratet / Lebenspartnerschaft" : "ledig / geschieden / verwitwet"); row2("Schwerbehindert", d.sb === "Ja" ? "ja" : "nein");
    (d.kids || []).forEach((c, i) => row2("Kind " + (i + 1), "geb. " + dat(c.geb) + (c.bis ? ", Kindergeld bis " + dat(c.bis) : "") + (c.kez === "Ja" ? ", Erziehung mir zugeordnet" : "")));
    sec2("Zeiten");
    const vz = [["Berufsausbildung", d.lehreVon, d.lehreBis, d.lehreVorg === "Ja" ? "Einstellungsvoraussetzung" : "keine Voraussetzung"], ["Bundeswehr", d.bwVon, d.bwBis, d.bwArt || "Wehr-/Zivildienst"], ["Beamter anderer Dienstherr", d.landVon, d.landBis, num(d.landProz) > 0 ? d.landProz + " %" : "Vollzeit"], ["Arbeitnehmer öffentlicher Dienst", d.adVon, d.adBis, num(d.adProz) > 0 ? d.adProz + " %" : "Vollzeit"]].filter(x => x[1]);
    vz.forEach(x => row2(x[0] + (x[3] ? " (" + x[3] + ")" : ""), dat(x[1]) + " - " + dat(x[2])));
    if (num(d.hochschuleTage) > 0) row2("Hochschul-/Fachschulzeit", de(num(d.hochschuleTage), 0) + " Tage");
    (d.teilzeit || []).forEach(x => row2("Teilzeit/Beurlaubung " + (x.proz || "") + " %", dat(x.von) + " - " + dat(x.bis)));
    if (!vz.length && !(d.teilzeit || []).length) row2("Keine Vordienst- oder Teilzeiten eingetragen", "");
    sec2("Zulagen, Rente und Besonderheiten");
    if (d.pz === "Ja") row2("Polizeizulage seit " + dat(d.pzVon) + (d.pzBis ? " bis " + dat(d.pzBis) : "") + (num(d.pzVorher) ? ", früher " + d.pzVorher + " Jahre" : ""), r.pz && r.pz.rgf ? "ruhegehaltfähig" : "noch nicht ruhegehaltfähig");
    if (d.mz === "Ja") row2("Zulage maritimer Bereich, " + (d.mzJahre || "?") + " Jahre", eur(zulBetrag("mz")));
    if (r.rente) row2("Gesetzliche Rente ab " + dat(r.rente.ab) + " laut Renteninformation", eur(r.rente.betrag));
    if (r.va) row2("Kürzung Versorgungsausgleich", "-" + eur(r.va));
    if (r.unfall) row2(r.unfall.qual ? "Erhöhtes Unfallruhegehalt (§ 37)" : "Unfallruhegehalt (§ 36)", de(r.satz) + " %");
    row2("Witwen-/Witwergeld (§ 20) / Halbwaisengeld (§ 24)", eur(r.hinterbl.witwe) + " / " + eur(r.hinterbl.halb));
    if (r.hzv.vorRegel) row2("Hinzuverdienstgrenze bis zur Altersgrenze (§ 53)", eur(r.hzv.hg));
    sec2("Meine Fragen");
    vstFragen(r).forEach((f, i) => { need(24); t((i + 1) + ".", M, y, {s: 8.5, b: true}); const lines = doc.splitTextToSize(pdfTxt(f), W0 - 2 * M - 16); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.text(lines, M + 16, y); y += 12 * lines.length + 2; });
    sec2("Unterlagen");
    ["Letzte Bezügemitteilung", "Ernennungsurkunden", "Nachweise Ausbildung, Bundeswehr, frühere Dienstherren", "Teilzeit- und Beurlaubungsbescheide", "Geburtsurkunden der Kinder", "Renteninformation / Rentenbescheid", "ggf. Schwerbehindertenausweis, Scheidungsurteil, Dienstunfallbescheid"].forEach(u => { need(13); doc.setDrawColor(...GREY); doc.rect(M, y - 7, 7, 7); t(u, M + 14, y, {s: 8.5}); y += 13; });
    sec2("Notizen aus dem Gespräch");
    doc.setDrawColor(200, 206, 216); doc.setLineWidth(.5); while (y < 800) { doc.line(M, y + 8, W0 - M, y + 8); y += 20; }
  }
  t("Erstellt am " + pad2(n.getDate()) + "." + pad2(n.getMonth() + 1) + "." + n.getFullYear() + " mit dem Pensionsrechner " + APP_VERSION + " · Werte-Stand " + dat(state.basis && state.basis.stand || WERTE_STAND) + " · Schätzung ohne Gewähr, verbindlich ist die Versorgungsauskunft.", W0 / 2, 828, {s: 6.3, c: GREY, a: "center"});
  doc.setProperties({title: (gespraech ? "Unterlage Versorgungsstelle" : "Versorgungsübersicht") + (d.name ? " – " + d.name : ""), author: d.name || ""});
  const fn = (gespraech ? "Unterlage Versorgungsstelle " : "Versorgungsübersicht ") + todayIso() + (d.name ? " " + d.name.replace(/[\\/:*?"<>|]/g, "") : "") + ".pdf";
  return {blob: doc.output("blob"), name: fn, doc};
}
$("pdfBtn").onclick = async () => {
  try { await ladePdf(); const {blob, name} = makePdf(); deliver(blob, name, "Versorgungsübersicht"); }
  catch (e) { console.error(e); toast(aktuell().ok ? "PDF konnte nicht erstellt werden." : "Bitte zuerst Meine Daten ausfüllen."); }
};
window.__pension = {makePdf, makeAntrag, ladePdf, aktuell, state: () => state};

// ---------- Start
applyTheme();
render();
const startWeiter = () => { if (!state.daten.geburt && !state.wizDone) setTimeout(() => openWiz(0), 300); neuBeimStart(); };
if (!state.dsOk) setTimeout(() => zeigeDS(startWeiter), 300); else startWeiter();
connectDb();
if ((state.update.auto || "Ja") === "Ja" && Date.now() - (state.update.last || 0) > 20 * 3600 * 1000) setTimeout(() => checkUpdate(false), 1500);
if ("serviceWorker" in navigator && location.protocol === "https:" && !/claude/.test(location.hostname) && !window.claude) { navigator.serviceWorker.register("sw.js").catch(() => {}); }
}
