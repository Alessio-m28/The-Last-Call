/**
 * v4.3 — LE MONDE VIVANT checks: new rooms/objects/clues, deterministic ambient
 * events, night journal, v4.2 save compatibility and static wiring.
 * Runs in Node, without a browser, as part of `npm run validate`.
 */
import { readFileSync } from 'node:fs';
import {
  AMBIENT_FIRST_MIN,
  AMBIENT_MAX_PER_NIGHT,
  AMBIENT_MIN_GAP,
  ambientEnabled,
  ambientSchedule,
  ambientSequence,
  nextAmbientCue,
} from '../src/core/ambient-events';
import {
  ambientLogKey,
  buildNightJournal,
  journalClueTitles,
  journalDocTitles,
  journalRecordingTitles,
  journalSnapshot,
  parseAmbientLog,
  parseJournalSnapshot,
  serializeJournalSnapshot,
} from '../src/core/journal';
import { makeRecord, normalizeLoadedState, restoreState, validateState, verifyRecord } from '../src/core/save';
import { DEFAULT_SETTINGS, applyEffect, newGame, unlockedRooms } from '../src/core/state';
import type { GameState, SaveRecord } from '../src/core/types';
import { CALLS } from '../src/data';
import { DOCS, RECORDINGS } from '../src/data/archives';
import { CLUES } from '../src/data/clues';
import { INSPECT_IDS, getInspect } from '../src/data/inspect';
import { ROOMS, ROOM_ORDER } from '../src/world/rooms';
import { ensureAllData } from '../src/data/live';
await ensureAllData();

const problems: string[] = [];
const checks: string[] = [];
function fail(message: string): void {
  problems.push(message);
}
function ok(message: string): void {
  checks.push(message);
}
function expect(cond: boolean, label: string): void {
  if (!cond) fail(label);
}

// ── 1. new rooms, objects, clues ────────────────────────────────────────────

const NEW_ROOMS = ['vestiaire', 'palier', 'sous_sol'];
expect(Object.keys(ROOMS).length === 14, `expected 14 rooms, got ${Object.keys(ROOMS).length}`);
expect(ROOM_ORDER.length === 14, `expected 14 rooms in ROOM_ORDER, got ${ROOM_ORDER.length}`);
for (const id of NEW_ROOMS) {
  const room = ROOMS[id];
  expect(!!room, `missing new room "${id}"`);
  if (!room) continue;
  expect(ROOM_ORDER.includes(id), `new room "${id}" missing from ROOM_ORDER`);
  expect(room.lights.length >= 1, `new room "${id}" has no lighting`);
  expect(room.hotspots.length >= 2, `new room "${id}" needs at least two examinable hotspots`);
  expect(room.doors.length >= 1, `new room "${id}" has no door`);
  expect(room.subtitle.length > 0 && room.name.length > 0, `new room "${id}" lacks name/subtitle`);
}
expect(unlockedRooms(1).includes('vestiaire') && unlockedRooms(1).includes('palier'), 'vestiaire and palier must be open from night 1');
expect(!unlockedRooms(2).includes('sous_sol') && unlockedRooms(3).includes('sous_sol'), 'sous_sol must open with the archives on night 3');
for (let n = 1; n <= 6; n++) {
  for (const id of ['vestiaire', 'palier']) expect(unlockedRooms(n).includes(id), `room "${id}" must be reachable on night ${n}`);
  if (n >= 3) expect(unlockedRooms(n).includes('sous_sol'), `sous_sol must be reachable on night ${n}`);
}
const neighbours = (id: string): string[] => ROOMS[id]?.doors.map((d) => d.to) ?? [];
expect(neighbours('couloir').includes('vestiaire') && neighbours('vestiaire').includes('couloir'), 'couloir <-> vestiaire doors missing');
expect(neighbours('couloir').includes('palier') && neighbours('palier').includes('couloir'), 'couloir <-> palier doors missing');
expect(neighbours('archives').includes('sous_sol') && neighbours('sous_sol').includes('archives'), 'archives <-> sous_sol doors missing');
const doorLabels = new Set(Object.values(ROOMS).flatMap((r) => r.doors.map((d) => d.label)));
// signLabels() = unique door labels + 4 extras (SORTIE, POSTE 04, NE PAS ENTRER, LIGNE 0), 16 rows max.
expect(doorLabels.size <= 18, `door sign sheet would overflow 22 rows (${doorLabels.size} door labels + 4 extras)`);
expect(doorLabels.has('VESTIAIRE') && doorLabels.has('ASCENSEUR') && doorLabels.has('RÉSERVE'), 'new door labels missing from sign sheet');

const NEW_CLUES = ['vestiaire_voss', 'ascenseur_boucle', 'magneto_2011', 'lettre_interne', 'postit_manquant'];
for (const id of NEW_CLUES) {
  expect(!!CLUES[id], `missing new clue "${id}"`);
  expect(CLUES[id]?.title.length > 3 && CLUES[id]?.text.length > 40, `clue "${id}" is not written`);
}
expect(Object.keys(CLUES).length >= 40, `expected at least 40 clues (35 v4.2 + 5 v4.3), got ${Object.keys(CLUES).length}`);
for (const id of NEW_CLUES) expect(!!CLUES[id], `v4.3 clue "${id}" missing after later updates`);
for (const id of ['enfant_2011', 'nora_vasseur', 'photo_mere', 'lettre_ilya', 'derniere_parole']) {
  expect(!!CLUES[id]?.secret || !!CLUES[id]?.optional, `existing clue "${id}" changed`);
}
expect(Object.keys(DOCS).length >= 18, `expected at least 18 documents (18 v4.3 + 1 caché v4.5), got ${Object.keys(DOCS).length}`);
expect(Object.keys(RECORDINGS).length === 17, `expected 16 recordings, got ${Object.keys(RECORDINGS).length}`);
for (const id of ['lettre_demission_voss', 'maintenance_ascenseur', 'lettre_interne']) {
  expect(!!DOCS[id], `missing new document "${id}"`);
  expect(DOCS[id]?.body.length > 200, `document "${id}" is too short`);
}
expect(!!RECORDINGS.rec_magneto_2011 && RECORDINGS.rec_magneto_2011.lines.length >= 6, 'missing new recording rec_magneto_2011');

const roomActions = (id: string): string[] => ROOMS[id]?.hotspots.map((h) => h.action) ?? [];
expect(roomActions('vestiaire').some((a) => a === 'inspect:casier_voss') && roomActions('vestiaire').some((a) => a === 'inspect:boite_lettres'), 'vestiaire must expose casier_voss and boite_lettres');
expect(roomActions('palier').some((a) => a === 'inspect:ascenseur') && roomActions('palier').some((a) => a === 'doc:maintenance_ascenseur'), 'palier must expose ascenseur and maintenance_ascenseur');
expect(roomActions('sous_sol').some((a) => a === 'inspect:magneto') && roomActions('sous_sol').some((a) => a === 'inspect:cassette_2011'), 'sous_sol must expose magneto and cassette_2011');
expect(roomActions('bureau').includes('inspect:tiroir_bureau'), 'bureau must expose the new tiroir_bureau');
const postitSpot = ROOMS.salle.hotspots.find((h) => h.id === 'postit_poste');
expect(!!postitSpot && postitSpot.requiresFlag === 'ambient_postit' && postitSpot.hiddenByFlag === 'taken:postit_poste', 'post-it hotspot must be conditional on ambient_postit and hide once taken');

const NEW_INSPECTS = [
  'tiroir_bureau',
  'casier_voss',
  'boite_lettres',
  'baie_palier',
  'ascenseur',
  'magneto',
  'cassette_2011',
  'classeurs_sous_sol',
  'postit_poste',
];
for (const id of NEW_INSPECTS) {
  expect(INSPECT_IDS.includes(id), `missing new inspectable "${id}"`);
  const def = getInspect(id, newGame(1, DEFAULT_SETTINGS));
  expect(!!def && def.text.length > 60, `inspectable "${id}" has no care put into its text`);
  expect(!!(def.effect?.note || def.effect?.clue || def.effect?.doc || def.effect?.recording), `important object "${id}" does not enrich the notebook`);
}
let rotationCount = 0;
let takeCount = 0;
let rotationViews = 0;
for (const id of INSPECT_IDS) {
  const def = getInspect(id, newGame(1, DEFAULT_SETTINGS));
  if (def.rotation?.length) {
    rotationCount += 1;
    rotationViews += def.rotation.length;
    for (const v of def.rotation) {
      expect(v.label.length > 1 && v.text.length > 30, `inspect "${id}" has an empty rotation view`);
      const clues = v.effect?.clue;
      for (const c of clues ? (Array.isArray(clues) ? clues : [clues]) : []) expect(!!CLUES[c], `inspect "${id}" rotation references missing clue "${c}"`);
    }
  }
  if (def.take) {
    takeCount += 1;
    expect(def.take.label.length > 3, `inspect "${id}" take label missing`);
    const doc = def.take.effect?.doc;
    const rec = def.take.effect?.recording;
    for (const d of doc ? (Array.isArray(doc) ? doc : [doc]) : []) expect(!!DOCS[d], `inspect "${id}" take references missing doc "${d}"`);
    for (const r of rec ? (Array.isArray(rec) ? rec : [rec]) : []) expect(!!RECORDINGS[r], `inspect "${id}" take references missing recording "${r}"`);
  }
}
expect(rotationCount >= 10, `expected at least 10 rotatable objects, got ${rotationCount}`);
expect(takeCount >= 4, `expected at least 4 takeable objects, got ${takeCount}`);
expect(INSPECT_IDS.includes('badge') && !!getInspect('badge', newGame(1, DEFAULT_SETTINGS)).take, 'existing badge should now be takeable');
expect(!!getInspect('photo_repos', newGame(1, DEFAULT_SETTINGS)).rotation?.length, 'existing photo should now rotate');
expect(!!getInspect('registre', newGame(1, DEFAULT_SETTINGS)).rotation?.length, 'existing register should now rotate');
expect(!!getInspect('casiers', newGame(1, DEFAULT_SETTINGS)).rotation?.length, 'existing lockers should now rotate');
ok(
  `content: ${Object.keys(ROOMS).length} rooms (+3), ${INSPECT_IDS.length} inspectables (${NEW_INSPECTS.length} new), ${rotationCount} rotatable (${rotationViews} faces), ${takeCount} takeable, ${Object.keys(DOCS).length} docs, ${Object.keys(RECORDINGS).length} recordings, ${Object.keys(CLUES).length} clues (+5)`,
);

// ── 2. deterministic ambient events ─────────────────────────────────────────

const ALLOWED_SFX = new Set(['door', 'paper', 'switch', 'ringback']);
const seenKinds = new Set<string>();
for (let n = 1; n <= 6; n++) {
  const a = ambientSchedule(n);
  const b = ambientSchedule(n);
  expect(JSON.stringify(a) === JSON.stringify(b), `night ${n}: ambient schedule is not deterministic`);
  expect(a.length >= 3 && a.length <= AMBIENT_MAX_PER_NIGHT, `night ${n}: expected 3..5 ambient events, got ${a.length}`);
  expect(a.length === ambientSequence(n).length, `night ${n}: schedule should use the full night sequence`);
  expect(a[0].atSeconds >= AMBIENT_FIRST_MIN, `night ${n}: first event fires too early (${a[0].atSeconds}s)`);
  let prev = 0;
  for (let i = 0; i < a.length; i++) {
    const cue = a[i];
    if (i > 0) expect(cue.atSeconds - prev >= AMBIENT_MIN_GAP, `night ${n}: events ${i - 1}/${i} are ${cue.atSeconds - prev}s apart (< ${AMBIENT_MIN_GAP}s)`);
    prev = cue.atSeconds;
    expect(ALLOWED_SFX.has(cue.sfx), `night ${n}: ambient cue ${cue.kind} uses unknown sfx "${cue.sfx}"`);
    expect(cue.stress >= 1 && cue.stress <= 6, `night ${n}: ambient stress ${cue.stress} out of range`);
    expect(cue.label.length > 3 && cue.text.length > 25, `night ${n}: ambient cue ${cue.kind} lacks text`);
    expect(cue.index === i, `night ${n}: cue index must match sequence position`);
    seenKinds.add(cue.kind);
  }
  const kinds = new Set(a.map((c) => c.kind));
  expect(kinds.has('door') && kinds.has('light') && kinds.has('phone'), `night ${n}: must contain a door, a light and a phone cue`);
  const filtered = ambientSchedule(n, { postitSeen: true });
  expect(filtered.length >= 3 && filtered.length <= AMBIENT_MAX_PER_NIGHT, `night ${n}: filtered schedule out of 3..5 (${filtered.length})`);
  expect(filtered.every((c) => c.kind !== 'postit'), `night ${n}: post-it should not reappear once seen`);
  const filteredTimes = filtered.map((c) => c.atSeconds);
  for (let i = 1; i < filteredTimes.length; i++) {
    expect(filteredTimes[i] - filteredTimes[i - 1] >= AMBIENT_MIN_GAP, `night ${n}: filtered cues break the minimum gap`);
  }
}
expect(seenKinds.size === 4 && seenKinds.has('postit'), `all four ambient event kinds must exist, got ${[...seenKinds].join(',')}`);
const sched1 = ambientSchedule(1);
expect(nextAmbientCue(1, 0, 0) === null, 'no ambient cue should fire at t=0');
expect(nextAmbientCue(1, sched1[0].atSeconds - 1, 0) === null, 'ambient cue fires before its scheduled time');
expect(nextAmbientCue(1, sched1[0].atSeconds, 0)?.kind === sched1[0].kind, 'ambient cue does not fire at its scheduled time');
expect(nextAmbientCue(1, 9999, sched1.length) === null, 'nextAmbientCue must stop after the last cue');
expect(JSON.stringify(ambientSchedule(0)) === JSON.stringify(ambientSchedule(1)), 'night 0 must clamp to night 1');
expect(JSON.stringify(ambientSchedule(99)) === JSON.stringify(ambientSchedule(6)), 'night 99 must clamp to night 6');
expect(ambientEnabled({ reducedAudio: false }) && !ambientEnabled({ reducedAudio: true }), 'reducedAudio must disable ambient events');
ok(`ambient: 6 deterministic schedules (3–5 cues each, min gap ${AMBIENT_MIN_GAP}s, 4 kinds, existing sfx only, reduced-audio aware)`);

// ── 3. night journal ────────────────────────────────────────────────────────

const js = newGame(1, DEFAULT_SETTINGS);
const baseSnap = journalSnapshot(js);
const baseRaw = serializeJournalSnapshot(js);
expect(JSON.stringify(baseSnap) === JSON.stringify(journalSnapshot(js)), 'snapshot must be stable');
const parsedSnap = parseJournalSnapshot(baseRaw);
expect(!!parsedSnap && parsedSnap.clues.length === 0 && parsedSnap.seen.length === 0, 'snapshot roundtrip failed');
expect(parseJournalSnapshot('not json') === null && parseJournalSnapshot(null) === null, 'broken snapshot must parse to null');
expect(JSON.stringify(parseAmbientLog(JSON.stringify(['Une porte claque']))) === JSON.stringify(['Une porte claque']), 'ambient log roundtrip failed');
expect(parseAmbientLog(undefined).length === 0 && parseAmbientLog('{bad').length === 0, 'missing/broken ambient log must be empty');

const night1Calls = Object.values(CALLS).filter((c) => c.night === 1 && !c.ambient);
const night1Ambient = Object.values(CALLS).filter((c) => c.night === 1 && c.ambient);
expect(night1Calls.length >= 2 && night1Ambient.length >= 1, 'night 1 call fixtures missing');
js.flags[`call_done:${night1Calls[0].id}`] = true;
if (night1Ambient[0]) js.flags[`call_done:${night1Ambient[0].id}`] = true;
applyEffect(js, { clue: 'vestiaire_voss', doc: 'lettre_demission_voss', recording: 'rec_magneto_2011' });
js.seen.push('casier_voss');
js.flags['doc_read:lettre_demission_voss'] = true;
const journal = buildNightJournal(js, 1, baseRaw, ['Une porte claque', 'Un post-it apparaît']);
expect(journal.night === 1, 'journal night mismatch');
expect(journal.callsTotal === night1Calls.length, `journal callsTotal ${journal.callsTotal} != ${night1Calls.length}`);
expect(journal.callsHandled === 1, `journal callsHandled ${journal.callsHandled} != 1`);
expect(journal.ambientCallsHandled === 1, `journal ambientCallsHandled ${journal.ambientCallsHandled} != 1`);
expect(journal.clues.length === 1 && journal.clues[0] === 'vestiaire_voss', 'journal must list the clue found tonight');
expect(journal.docs.length === 1 && journal.docs[0] === 'lettre_demission_voss', 'journal must list the document found tonight');
expect(journal.recordings.length === 1 && journal.recordings[0] === 'rec_magneto_2011', 'journal must list the recording found tonight');
expect(journal.objects.length === 1 && journal.objects[0] === getInspect('casier_voss', js).title, 'journal must list the object examined tonight');
expect(journal.ambient.length === 2 && journal.ambient[0] === 'Une porte claque', 'journal must list ambient events of the night');
expect(journalClueTitles(journal)[0] === CLUES.vestiaire_voss.title, 'journal clue title lookup failed');
expect(journalDocTitles(journal)[0] === DOCS.lettre_demission_voss.title, 'journal doc title lookup failed');
expect(journalRecordingTitles(journal)[0] === RECORDINGS.rec_magneto_2011.title, 'journal recording title lookup failed');
expect(journal.missed.some((m) => m.startsWith('Appel non traité —')), 'journal must list missed calls');
expect(journal.missed.length <= 6, `journal missed list too long (${journal.missed.length})`);

for (const c of night1Calls) js.flags[`call_done:${c.id}`] = true;
const journal2 = buildNightJournal(js, 1, baseRaw, []);
expect(journal2.callsHandled === night1Calls.length, 'journal must count every handled call');
expect(!journal2.missed.some((m) => m.startsWith('Appel non traité')), 'no call should be reported missed when all are handled');
expect(journal2.missed.some((m) => m.startsWith('Document non lu —')), 'journal must list unread documents');
expect(journal2.missed.length <= 6, `journal2 missed list too long (${journal2.missed.length})`);
// Legacy save fallback (no baseline): everything currently owned counts as found.
const legacyJournal = buildNightJournal(js, 1, undefined, []);
expect(legacyJournal.clues.includes('vestiaire_voss') && legacyJournal.objects.length === 1, 'journal fallback without baseline lost content');
// Already-seen objects from earlier nights are not counted again.
js.seen.push('badge');
const journal3 = buildNightJournal(js, 1, baseRaw, []);
expect(journal3.objects.length === 2, 'journal should count every newly examined object exactly once');
ok(`journal: calls ${journal2.callsHandled}/${journal2.callsTotal}, ambient calls, clues/docs/recordings/objects, missed calls & docs, legacy fallback`);

// ── 4. v4.2 save compatibility & journal persistence ───────────────────────

const legacy = newGame(2, DEFAULT_SETTINGS);
legacy.night = 3;
legacy.beat = 2;
legacy.clock = 128;
legacy.stress = 44;
legacy.flags = { __room: 'archives', visit: true, 'visit:archives': true, doc_read: true };
legacy.clues = ['voss_disparu', 'enregistrement_2011'];
legacy.docs = ['dossier_voss'];
legacy.rooms = ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance', 'archives'];
delete (legacy as Partial<GameState>).journal;
expect(validateState(legacy), 'v4.2 legacy state must validate');
const legacyRec: SaveRecord = makeRecord(legacy);
expect(!legacyRec.state.journal, 'legacy fixture must not contain a journal');
expect(verifyRecord(legacyRec), 'v4.2 legacy record must verify');
const restoredLegacy = restoreState(legacyRec);
expect(restoredLegacy.journal === undefined, 'v4.2 legacy save must load without a journal');
expect(restoredLegacy.night === 3 && restoredLegacy.beat === 2 && restoredLegacy.clues.includes('voss_disparu') && restoredLegacy.rooms.includes('archives'), 'v4.2 legacy save lost progress');
expect(restoredLegacy.flags['doc_read'] === true && restoredLegacy.flags['visit:archives'] === true, 'v4.2 legacy flags changed');

const withJournal = restoreState(legacyRec);
withJournal.journal = journal;
const jRec = makeRecord(withJournal);
expect(verifyRecord(jRec), 'v4.3 record with journal must verify');
const restoredJournal = restoreState(jRec);
expect(!!restoredJournal.journal && restoredJournal.journal.clues[0] === 'vestiaire_voss' && restoredJournal.journal.callsHandled === 1, 'journal lost across save/restore');
const dirty = restoreState(jRec);
(dirty.journal as unknown as { clues: unknown }).clues = 'not-an-array';
const cleaned = normalizeLoadedState(dirty);
expect(Array.isArray(cleaned.journal?.clues) && cleaned.journal?.clues.length === 0, 'corrupt journal arrays must be normalized');
const noJournal = restoreState(jRec);
delete (noJournal as Partial<GameState>).journal;
expect(normalizeLoadedState(noJournal).journal === undefined, 'save without journal must stay valid');
ok('saves: v4.2 legacy saves load unchanged without journal; v4.3 journal persists and is normalized on load');

// ── 5. static wiring checks ─────────────────────────────────────────────────

const appSrc = readFileSync('src/ui/app.ts', 'utf8');
const runnerSrc = readFileSync('src/game/runner.ts', 'utf8');
const sceneSrc = readFileSync('src/world/scene.ts', 'utf8');
const viewSrc = readFileSync('src/world/view.ts', 'utf8');
const rooms3dSrc = readFileSync('src/world/rooms3d.ts', 'utf8');
const roomsSrc = readFileSync('src/world/rooms.ts', 'utf8');
const swSrc = readFileSync('public/sw.js', 'utf8');
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const htmlSrc = readFileSync('index.html', 'utf8');
const wiring: Array<[boolean, string]> = [
  [appSrc.includes('ambientSchedule(night)') && appSrc.includes('ambientAllowed()'), 'app.ts: ambient schedule/host guard missing'],
  [appSrc.includes('ambientEnabled(this.settings)') && appSrc.includes('fireAmbientCue('), 'app.ts: ambient events not reduced-audio aware or not fired'],
  [appSrc.includes("this.world?.refreshRoom()") && appSrc.includes("this.world?.ambientCue(cue.kind)"), 'app.ts: ambient visual hooks missing'],
  [appSrc.includes("flags[`taken:${id}`] = true") && appSrc.includes('view_seen:'), 'app.ts: take/rotation state flags missing'],
  [appSrc.includes('showNightJournal(journal: NightJournal') && appSrc.includes('JOURNAL DE NUIT'), 'app.ts: night journal screen missing'],
  [appSrc.includes('s.seen.push(id)') && appSrc.includes('journalClueTitles(journal)'), 'app.ts: objects not recorded for the journal'],
  [runnerSrc.includes('buildNightJournal(') && runnerSrc.includes('this.rt.showNightJournal(journal'), 'runner.ts: end-of-night journal not wired'],
  [runnerSrc.includes('serializeJournalSnapshot(s)') && runnerSrc.includes('ambientLogKey(night.night)'), 'runner.ts: night baseline/ambient log not initialized'],
  [sceneSrc.includes('refreshRoom(): void') && sceneSrc.includes('ambientCue(kind:'), 'scene.ts: refreshRoom/ambientCue missing'],
  [sceneSrc.includes('ambientFlashUntil') && sceneSrc.includes('this.shakeUntil = performance.now() + 420'), 'scene.ts: ambient visual effects missing'],
  [viewSrc.includes('refreshRoom(): void') && viewSrc.includes('ambientCue(kind:'), 'view.ts: ambient methods not exposed'],
  [rooms3dSrc.includes("case 'mailbox':") && rooms3dSrc.includes("case 'elevator':") && rooms3dSrc.includes("case 'magnetoscope':") && rooms3dSrc.includes("case 'postit':"), 'rooms3d.ts: new props missing'],
  [rooms3dSrc.includes("'mailbox'") && rooms3dSrc.includes("'elevator'") && rooms3dSrc.includes('state.flags.ambient_postit'), 'rooms3d.ts: wall props/post-it conditional missing'],
  [roomsSrc.includes("id: 'vestiaire'") && roomsSrc.includes("id: 'palier'") && roomsSrc.includes("id: 'sous_sol'"), 'rooms.ts: new rooms missing'],
  [swSrc.includes("const CACHE = 'tlc-shell-v6-3-0'"), 'sw.js: cache not bumped to v6.3.0'],
  [pkg.version === '6.3.0', `package.json version is ${pkg.version}, expected 5.8.0`],
  [htmlSrc.includes('v6.3') && htmlSrc.includes('74 appels') && htmlSrc.includes('77 indices') && htmlSrc.includes('22 fins') && htmlSrc.includes('112 succès'), 'index.html: meta description not updated to v6.0'],
];
for (const [cond, msg] of wiring) expect(cond, msg);
ok(`${wiring.length} wiring checks across app, runner, scene, view, rooms3d, rooms, sw, package and index`);

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} v4.3 check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
}
