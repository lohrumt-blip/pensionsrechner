# Pensionsrechner (Bundesbeamte, Zoll)

Handy-App (PWA) zur Schätzung des Ruhegehalts nach dem Beamtenversorgungsgesetz des Bundes – aufgebaut wie die Arbeitszeit-App.

**Was sie rechnet**
- Resttage bis zur Pension (Countdown, Jahre/Monate/Tage, Arbeitstage)
- Ruhegehaltfähige Dienstbezüge (§ 5 BeamtVG, Faktor 0,9901): Grundgehalt mit automatischem Stufenaufstieg, Familienzuschlag Stufe 1, Amtszulage, **Polizeizulage (Vorbem. Nr. 9 BBesO, ruhegehaltfähig nach 10 Jahren, Nr. 3a)**, maritime Zulage, weitere Zulagen
- Ruhegehaltfähige Dienstzeit mit Teilzeit/Beurlaubung, Vordienstzeiten, Hochschulzeit (max. 855 Tage), Zurechnungszeit bei Dienstunfähigkeit
- Ruhegehaltssatz 1,79375 % je Jahr, höchstens 71,75 %
- Versorgungsabschlag 3,6 % je Jahr (max. 14,4 % Antrag ab 63, max. 10,8 % Schwerbehinderung/Dienstunfähigkeit), Ausnahmen 65/45 und 63/40
- Mindestversorgung (35 % bzw. 65 % aus A 4 Endstufe + 30,68 €)
- Vergleich „früher gehen“ für jedes Alter, Dienstjubiläen 25/40/50 (DJubV), Altersgrenzen nach §§ 51, 52 BBG
- **Brutto–Netto**: Einkommensteuer nach Tarif § 32a EStG 2026 mit Versorgungsfreibetrag nach Jahr des Ruhestands (§ 19 Abs. 2 EStG), Solidaritätszuschlag, Kirchensteuer 8 %/9 % je Bundesland, Splitting, private Kranken-/Pflegeversicherung
- **Gesetzliche Rente** aus der Renteninformation mit Ruhensregelung § 55 BeamtVG (Höchstgrenze ab 17, Endstufe, Abschlag), freiwillige Beiträge anrechnungsfrei, Gesamtversorgung brutto/netto mit Besteuerungsanteil
- Vordienstzeiten (Ausbildung, Bundeswehr, Land, Angestellter) und Kinder mit Kindergeld-Ende und Kindererziehungszuschlag, jeweils mit Info-Knopf
- PDF „Versorgungsübersicht“ mit Name, Sicherung als Datei
- **Neu in Version 2.0** – alles in aufklappbaren Bereichen sortiert (Startseite, Meine Daten, Werte):
  - Hinterbliebene: Witwen-/Witwergeld 55 % (lebenslang, Abfindung 24 Monatsbeträge bei Heirat, Kürzung bei Altersunterschied, Mindestehedauer), Halb-/Vollwaisengeld 12/20 % mit Enddatum je Kind (18, in Ausbildung 27), Sterbemonat und Sterbegeld; Tod im Dienst oder im Ruhestand (§§ 17–25, 61 BeamtVG)
  - Beihilfe im Ruhestand 70 % (§ 46 BBhV) mit Schätzung des PKV-Beitrags, übernehmbar in die Netto-Rechnung
  - Teilzeit/Elternzeit-Rechner: was kostet ein Jahr weniger Arbeit an Pension
  - Länger arbeiten: Hinausschieben bis 3 Jahre (§ 53 BBG) mit 10 % Zuschlag (§ 7a BBesG); Hinweis Altersteilzeit Bund (§ 93 BBG, kein Neubeginn seit 2023)
  - Hinzuverdienst im Ruhestand mit Höchstgrenzen und 20 % Mindestbelassung (§ 53 BeamtVG)
  - Dienstunfall: Unfallruhegehalt § 36 (+20 Punkte, 66,67–75 %) und erhöhtes Unfallruhegehalt § 37 (80 % aus übernächster Besoldungsgruppe)
  - Versorgungsausgleich nach Scheidung als Kürzungsbetrag (§ 57 BeamtVG)
  - Kaufkraft in heutigen Euro mit eigener Inflationsannahme
  - Szenarien speichern und nebeneinander vergleichen
  - Fristen und Erinnerungen, als Kalenderdatei (.ics)
  - Verlauf des Ruhegehaltssatzes je Dienstjahr als Grafik
  - PDF „Unterlage für die Versorgungsstelle“ mit Daten, Zeiten, Fragen, Unterlagen-Checkliste und Notizfeld
- **Neu in Version 2.2:** Einrichtungs-Assistent beim ersten Start (5 Fragen), Umschalter Einfach/Experte, Schieberegler mit Live-Ergebnis (Ruhestandsbeginn, Teilzeit, Todestag), Bereiche ein-/ausblendbar, Meilenstein-Ampel (Höchstsatz, Polizeizulage, Stufe 8, Abschlag, Jubiläum), Farben Auto/Hell/Dunkel, PDF-Modul und aufwendige Bereiche werden erst bei Bedarf geladen
- **Version 2.3/2.4:** Stammdaten-Block oben in „Meine Daten“ (Eintrittsamt, Polizei-/Amtszulage mit Schalter), Personalnummer und Stellenzeichen; Vordienstzeiten werden nur ohne Überschneidung mit der Beamtenzeit gezählt (mit Warnung); PKV-Beitrag heute → Schätzung im Ruhestand (Beihilfe 70 %, Zuschlag entfällt ab 60, Mittelwert Beitragssteigerung) automatisch im Netto; „Früher ohne Abschlag?“ prüft 65/45 Jahre, Schwerbehinderung, Dienstunfähigkeit 63/40, Dienstunfall; Musteranträge als PDF (Ruhestand § 52 Abs. 3 und Abs. 1 BBG, Hinausschieben § 53 BBG, Versorgungsauskunft § 49 Abs. 10, Vorabentscheidung § 49 Abs. 2 BeamtVG); Dienstjubiläum mit 1 Tag Sonderurlaub (§ 19 SUrlV)
- **Version 2.5:** Prüfung „mit 65 nach 45 Jahren“: alle zählenden Zeiten (§ 14 Abs. 3 BeamtVG) tagesgenau ohne Doppelzählung, Lücken, frühestes Datum, eigene Zeiten eintragen, Formschreiben als PDF (Antrag ohne Abschlag / Bitte um Prüfung)
- **Version 2.6:** Aufgeräumt: Startseite zeigt nur Countdown, Pension und Ruhestandstermin; Meilensteine, Zusatzoptionen und Hinweise eingeklappt; lange Erklärungen hinter „mehr“ oder Info-Knopf; Funktionen unverändert
- **Version 2.7:** „Wann in den Ruhestand?“: Höchstmöglich direkt unter dem Schieberegler, Wunschdatum/Dienstunfall/Prüfung im Bereich „Weitere Einstellungen“; Ruhestandsbeginn mit Variante und Abschlag oben beim Countdown
- **Version 2.8:** PKV-Beitrag heute direkt in den Stammdaten unter „Meine Daten“ (freiwillig, mit Info-Knopf), wird automatisch auf den Ruhestand umgerechnet und vom Netto abgezogen
- **Version 2.9:** Vordienstzeiten (z. B. Bundeswehr) werden wieder immer voll dazugerechnet, Überschneidungen nur als Hinweis; Dienstzeit in App und PDF einzeln aufgeschlüsselt (Zeitraum, Tage, Jahre, Summe)
- **Version 2.10:** Info-Knöpfe an Satz, Dienstjahre, Abschlag und jedem Meilenstein; neuer Meilenstein „45 Jahre bis 65“ (schaffst du / es fehlen …); Jubiläum zählt Bundeswehr und Vordienstzeiten als Summe mit
- **Version 2.11:** Info-Knopf zur Übergangsregel der Altersgrenze (einfach erklärt, Tabelle nach Jahrgang)
- **Version 2.12:** Fehlerprüfung: Mindestversorgung (Erhöhungsbetrag nur zur amtsunabhängigen, § 14 Abs. 4), Zeitstrahl-Höchstsatz mit Vordienstzeiten wie in den Meilensteinen, veraltete geholte Werte überdecken keine neueren eingebauten mehr, Offline-Speicher ohne Datei-Wildwuchs, Tabelle „Vergleich nach Alter“ lesbar, Testbilder aus dem Repo entfernt
- **Version 2.13:** Jedes ausgefüllte Eingabefeld hat ein ✕ zum Leeren (wichtig für Datumsfelder auf dem iPhone, z. B. Vordienstzeiten)
- **Version 2.14:** Jedes Auswahlfeld hat eine leere Option „–“ (bei hinterlegten Werten „– (Standard: …)“); leere Felder zählen nicht mehr als ausgefüllt, der Zähler aktualisiert sich sofort
- **Version 2.15:** Frist Versorgungsauskunft: jederzeit auf Antrag möglich (§ 49 Abs. 10 BeamtVG), Hinweis auf den fertigen Antrag
- **Version 2.16:** Neuer Bereich „Gegenrechnung mit der Rente“: je Ruhestandsalter Pension bis Rentenbeginn, Pension + Rente nach § 55 und wie viel die Rente auffüllt; Mindestversorgung mit Rente nach § 14 Abs. 5 BeamtVG
- **Version 2.17:** Schnellinfo „Wege, früher zu Hause zu bleiben“ unter „Wann in den Ruhestand?“ – persönlich ausgerechnet (45 Jahre, Antrag 63, Schwerbehinderung, Blockmodell § 9 AZV, Langzeitkonto § 7a AZV, Rente § 55)
- **Version 2.18:** Hintergrund ist gesperrt, solange ein Fenster (Meine Daten, Werte, Ansicht, Prüfung, Dialog) offen ist – auch auf dem iPhone; Scrollposition bleibt erhalten
- **Version 2.19:** Anschrift als umrandeter Block mit Straße, PLZ und Ort (alte Anschrift wird automatisch übernommen); in den Anträgen sauber zweizeilig
- **Version 2.20:** Briefkopf der Anträge neu (Absender links, Personalnummer/Datum/Ort rechts, Trennlinie, Empfänger abgesetzt); Dienstanschrift als eigener Block und Auswahl „Absender: Privat-/Dienstanschrift“; Antrag 45 Jahre listet die Zeiten bis zum beantragten Ruhestand
- **Version 2.21:** Haken „als Absender verwenden“ direkt an Privat- und Dienstanschrift; Umschalter privat/dienstlich auch bei „Anträge und Vorlagen“
- **Version 2.22:** „Länger arbeiten“ neu gegliedert (Was bringt es, Zuschlag § 7a BBesG ab Erreichen des Höchstsatzes, Beförderung und 2-Jahres-Frist, Antrag); „Nebenverdienst und Hinzuverdienst“ mit Grenzen im Dienst (§ 99 BBG), im Ruhestand (§ 53 BeamtVG) und Anzeigepflicht (§ 105 BBG); Erklärung zu den 6 Ruhestands-Knöpfen per ⓘ, Doppeltipp oder langem Drücken
- **Version 2.23:** „Länger arbeiten“ zeigt oben „Für dich“: Versorgungslücke schließen oder – bei vollem Satz – nur mehr Geld; Beförderung im Verlängerungszeitraum zählt nach 2 Jahren (§ 5 Abs. 3 BeamtVG), kein Altersverbot (§ 22 BBG)
- **Version 2.24:** Erklärung „Altersgrenze ohne Abschlag“ mit deiner persönlichen Grenze, der Übergangsstaffel für ältere Jahrgänge (§ 51 BBG) und der 45-Jahre-Regel
- **Version 2.26:** Beförderungs-Prüfung (§ 5 Abs. 3/4 BeamtVG, § 22 BBG) mit Beispiel in den ⓘ bei „Länger arbeiten“; Altersgrenze-Erklärung als übersichtliche Tabelle je Jahrgang mit deiner Zeile markiert
- **Version 2.27:** Erinnerungen an fällige Termine oben auf der Startseite; Netto-Vergleich Gehalt gegen Pension (Steuern, PKV mit Beihilfe); Kaufkraft-Hinweis unter dem Betrag; Prüfung der Eingaben; mehrere Profile; „Was ist neu?“; PKV-Beitrag mindert jetzt auch bei geschätztem Beitrag die Steuer
- **Version 2.28:** Neuer Bereich „Pensionsaufbesserung: private Vorsorge“ – ETF-Sparplan, Altersvorsorgedepot ab 2027 (Zulagen nach Altersvorsorgereformgesetz), Riester-Bestand, freiwillige Rentenbeiträge (anrechnungsfrei nach § 55 BeamtVG), Basisrente mit Höchstbetrag für Beamte, private Rentenversicherung, Immobilie; Tabelle „Was bringt ein früher Start?“
- **Version 2.29:** Datenschutzhinweis beim ersten Öffnen (kurz + ausführliche Datenschutzerklärung nach Art. 13 DSGVO, § 25 TDDDG, Eigenverantwortung bei PDFs und Sicherungen, Haftungsausschluss), jederzeit unter ⚙; Knopf „Alle Daten löschen“
- **Version 2.30:** ⓘ an fälligen Terminen (was ist zu prüfen/zu tun), doppelte Hinweise aufgeräumt, Erklärtext am Bundesland korrigiert
- **Version 2.31:** Stammdaten-Frage „Rentenzeiten vor der Verbeamtung?“; Renten-Erinnerungen (Renteninformation, Kontenklärung) nur bei Versorgungslücke, bei „Nein“ keine Renten-Hinweise und keine Gegenrechnung
- **Version 2.32:** „Werte aktualisieren“ zeigt Werte-Stand und Liste der Änderungen; alle Gesetzeswerte (auch in Erklärtexten) kommen aus WERTE/werte.json; Werte-Blatt um Rente/Vorsorge, Arbeitszeit, Unfall-Hinterbliebene ergänzt
- **Version 2.33:** Meine Daten: alle Eingabefelder gleich breit, Datumsfelder bleiben auf dem iPhone im Rahmen
- **Version 2.34:** Barrierefreiheit nach WCAG 2.1 AA: Feldnamen für Screenreader, ⓘ mit aria-expanded, Kontraste (Orange als Text dunkler), Fokus in Blättern/Dialogen, Überschriften-Struktur, Schrift folgt der iPhone-Textgröße
- **Version 2.35:** Einstellungen → Barrierefreiheit: hoher Kontrast, Schriftgröße (bis Riesig, Felder dann untereinander), Bewegung reduzieren, Vorlesen per Sprachausgabe (ⓘ-Texte, Startseite), Anleitung für VoiceOver
- **Version 2.36:** Nach Themen sortiert: Startseite mit Reitern Pension/Geld/Planen/Anträge, Meine Daten mit Reitern Person/Besoldung/Zeiten/Familie/Rente & Steuer, Einstellungen mit Reitern App/Werte/Sicherung; Symbole an allen Bereichen, Erklärungen hinter ⓘ
- **Version 2.37:** Barrierefreiheit in den Einstellungen als aufklappbare Karte
- **Version 2.38:** PDF-Vorschau in der App (pdf.js 3.11, Apache-2.0) mit Teilen-Knopf statt sofortigem Teilen-Menü
- **Version 2.39:** PDF-Versand mit optionalem Passwortschutz (AES-256, PDF 2.0 Standard R6, lokal per WebCrypto in pdfcrypt.js)
- **Version 2.40:** Zoom in der PDF-Vorschau (pdfzoom.js, Pinch/Doppeltipp/Knöpfe), Optik an Arbeitszeit-App angeglichen
- **Version 2.41:** Ausfüll-Blatt für Anträge (Begründung/Ergänzung/Anlagen/Empfänger), Briefbild nach DIN 5008 mit Seitenumbruch, eigene Fragen im Gesprächs-PDF
- **Version 2.42:** Kopfzeile: 👁 Ansicht statt doppeltem ⚙, doppelte Ansicht-Knöpfe entfernt, Hinweis bei leerem Reiter
- **Version 2.43:** Anleitung in der App (anleitung.js + ANLEITUNG in app.js), Datenschutz ohne Kontaktdaten: Nutzung in eigener Verantwortung
- **Version 2.44:** Wischen in Anleitung/Passwort-Dialog behoben (touchmove-Sperre), automatische Feldbreite (felderPass), große Schrift ohne Abschneiden
- **Version 2.45:** Langzeitkonto ausführlich (§§ 7a–7c AZV) mit ⓘ und Rechenbeispiel; neue Werte lzkWoche, lzkMehrarbeit, lzkBlockMon
- **Version 2.46:** 🎨 Aussehen (aussehen.js, gleich in beiden Repos: Farbbalken, Ecken, Schriftstärke/-art, Kontrast automatisch), ⓘ in Blättern öffnet die richtige Box (infoZiel), Heirat-ⓘ mit Beispiel (§§ 21, 61 BeamtVG)

📖 **Anleitung:** direkt in der App unter ⚙ → App → Anleitung – wird mit jeder Version mitgepflegt.
- Alle Gesetzeswerte (auch die neuen) stehen in `werte.json` und werden mit „Werte aktualisieren“ übernommen

**Zulagen per Haken**: Polizeizulage, Amtszulage, maritime Zulage und eigene Zulagen sind mit aktuellen Beträgen hinterlegt und frei änderbar. Pflichtfelder sind orange, hinterlegte Werte grün markiert.

**Alle Werte sind in der App änderbar** (⚙︎ Werte und Gesetz). Der Knopf **„Werte jetzt aktualisieren“** holt `werte.json` aus diesem Repo.
Ändert sich ein Prozentsatz oder die Besoldung, wird nur `werte.json` angepasst und `stand` erhöht.

**Stand der Werte: 12.12.2026.** Besoldung Bund ab 1. 5. 2026 wird als Abschlag unter Vorbehalt gezahlt (+3,0 % ab 4/2025, +2,8 % ab 5/2026); das Anpassungs- und Alimentationsgesetz ist noch nicht beschlossen. Die Entwurfstabelle (Stufe 1 entfällt, Familienzuschlag Stufe 1 eingebaut) ist zum Vergleich wählbar.

Schätzung ohne Gewähr – verbindlich ist die Versorgungsauskunft der Versorgungsdienststelle.

Installation: siehe `LIESMICH.txt`.
