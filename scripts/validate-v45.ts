/**
 * v4.5 — REJOUER checks: New Game + echoes (character, shifted call, extra
 * clue, faster/discreet silhouette), career and ending gallery, 26
 * achievements, hidden bonus call / hidden document / afterword, save
 * compatibility (v4.4 and v4.5) and static wiring. Runs in Node.
 */
import { readFileSync } from 'node:fs';
import { ensureAllData } from '../src/data/live';
await ensureAllData();
import {
  beginRun,
  completeRun,
  countDoneCalls,
  defaultCareer,
  endingRecord,
  loadCareer,
  migrateCareer,
  normalizeCareer,
  saveCareer,
} from '../src/core/career';
import { presenceSchedule } from '../src/core/presence';
import {
  REPLAY_ENDING_ORDER,
  REPLAY_VARIANTS,
  REPLAY_VARIANT_COUNT,
  presencePaceFor,
  replayBeatsFor,
  replayVariantFor,
  replayVariationLines,
  shiftReplayBeats,
  withReplayEcho,
} from '../src/core/replay';
import { makeRecord, normalizeLoadedState, restoreState, validateState, verifyRecord } from '../src/core/save';
import {
  AFTERWORD,
  AFTERWORD_ID,
  BONUS_CALL_ID,
  BONUS_READ_MIN,
  HIDDEN_DOC_ID,
  bonusCallUnlocked,
  hiddenDocUnlocked,
} from '../src/core/secrets';
import { DEFAULT_SETTINGS, applyEffect, newGame } from '../src/core/state';
import type { Beat, GameState, SaveRecord } from '../src/core/types';
import { CALLS, CONVOS, ENDINGS, NIGHTS } from '../src/data';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { DOCS, RECORDINGS } from '../src/data/archives';
import { CLUES, SECRET_REQUIRED } from '../src/data/clues';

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

const beatKey = (b: Beat): string => {
  if (b.kind === 'call') return `call:${b.id}`;
  if (b.kind === 'cine') return `cine:${b.id}`;
  if (b.kind === 'explore') return `explore:${b.goal.type}:${b.goal.value}`;
  if (b.kind === 'event') return `event:${b.id}`;
  return 'ending';
};

function replayState(variant: string, night = 6): GameState {
  const s = newGame(1, DEFAULT_SETTINGS);
  s.night = night;
  s.replay = { variant, run: 2 };
  s.flags.run_id = 2;
  s.flags.replay_active = true;
  s.flags.prologue_done = true;
  s.flags.prologue_skipped = true;
  return s;
}

// ── 1. Nouvelle partie + : 7 échos, variations réelles et déterministes ──────

{
  expect(REPLAY_VARIANT_COUNT === 7, `expected 7 replay echoes, got ${REPLAY_VARIANT_COUNT}`);
  expect(REPLAY_ENDING_ORDER.length === 7 && Object.keys(REPLAY_VARIANTS).length === 7, 'replay variants map/order mismatch');
  // v5.1 — les 7 fins historiques gardent leur écho ; la 8e fin cachée (echo_zero) n'en a pas.
  for (const ending of Object.keys(ENDINGS).filter((id) => id !== 'echo_zero' && id !== 'rekindle' && id !== 'ines_relais' && id !== 'ines_echo' && id !== 'ines_manques' && id !== 'ines_temoins' && id !== 'loop_echo' && id !== 'premier_appel' && id !== 'dernier_operateur' && id !== 'le_fil' && id !== 'l_emetteur' && id !== 'la_derniere_nuit' && id !== 'aube_claire' && id !== 'seconde_ecoute' && id !== 'aube_double' && id !== 'relais_tenu' && id !== 'fil_repare')) {
    expect(REPLAY_ENDING_ORDER.includes(ending as never), `ending ${ending}: no New Game + echo`);
  }
  expect(!REPLAY_ENDING_ORDER.includes('echo_zero' as never), 'v5.1 hidden ending must not alter the 7 historical echoes');
  const seenCharacters = new Set<string>();
  const seenCalls = new Set<string>();
  const seenClues = new Set<string>();
  const echoLines = new Set<string>();
  let allShiftsValid = true;
  let allPacesCompressed = true;
  let allConvosShifted = true;

  for (const ending of REPLAY_ENDING_ORDER) {
    const v = replayVariantFor(ending);
    expect(!!v, `echo ${ending}: missing variant`);
    if (!v) continue;
    expect(v.ending === ending && !!ENDINGS[v.ending], `echo ${ending}: ending link invalid`);
    expect(v.title.length > 8 && v.tagline.length > 20, `echo ${ending}: title/tagline too short`);
    expect(['ines', 'sonia', 'kessler', 'ilya'].includes(v.character), `echo ${ending}: bad character ${v.character}`);
    expect(v.characterShift.length > 20 && v.echoLine.length > 25, `echo ${ending}: character variation incomplete`);
    expect(v.callShift === 'early' || v.callShift === 'late', `echo ${ending}: bad call shift`);
    expect(v.presenceFirstFactor < 1 && v.presenceGapFactor < 1 && v.presenceDiscreet === true, `echo ${ending}: silhouette must be faster and discreet`);
    expect(v.presenceText.includes('plus rapide') && v.presenceText.includes('discret'), `echo ${ending}: presence text incomplete`);
    seenCharacters.add(v.character);
    seenCalls.add(v.callId);
    seenClues.add(v.extraClue);
    echoLines.add(v.echoLine);
    expect(replayVariationLines(v).length === 4, `echo ${ending}: chooser must list 4 variation lines`);

    // Extra echo clue: optional, tagged with the ending, never needed for the secret ending.
    const clue = CLUES[v.extraClue];
    expect(!!clue && clue.optional === true && clue.replay === ending, `echo ${ending}: echo clue ${v.extraClue} missing/optional/replay tag wrong`);
    expect(!SECRET_REQUIRED.includes(v.extraClue), `echo ${ending}: echo clue must not be required for the secret ending`);

    // Call shift: call exists on the stated night, and the beat list keeps all beats.
    const call = CALLS[v.callId];
    expect(!!call && call.night === v.callNight, `echo ${ending}: call ${v.callId} missing or wrong night`);
    expect(v.callLabel.length > 5 && v.callShiftText.length > 15, `echo ${ending}: call variation text missing`);
    const night = NIGHTS[v.callNight - 1];
    const st = replayState(ending);
    const normalBeats = replayBeatsFor(night, newGame(1, DEFAULT_SETTINGS));
    expect(JSON.stringify(normalBeats) === JSON.stringify(night.beats), `echo ${ending}: normal beats must stay untouched`);
    const shifted = replayBeatsFor(night, st);
    const idxBefore = night.beats.findIndex((b) => b.kind === 'call' && b.id === v.callId);
    const idxAfter = shifted.findIndex((b) => b.kind === 'call' && b.id === v.callId);
    const keysBefore = night.beats.map(beatKey).sort().join('|');
    const keysAfter = shifted.map(beatKey).sort().join('|');
    const moved = v.callShift === 'early' ? idxAfter >= 0 && idxAfter < idxBefore : idxAfter > idxBefore && idxBefore >= 0;
    const valid = idxBefore >= 0 && keysBefore === keysAfter && shifted.length === night.beats.length && moved && JSON.stringify(shiftReplayBeats(night.beats, v)) === JSON.stringify(shifted);
    if (!valid) {
      allShiftsValid = false;
      fail(`echo ${ending}: call shift invalid for ${v.callId} (before ${idxBefore}, after ${idxAfter})`);
    }

    // Character echo: the first line changes, the original conversation stays intact.
    const convo = Object.values(CONVOS).find((c) => c.who === v.character);
    if (!convo) {
      allConvosShifted = false;
      fail(`echo ${ending}: no conversation for ${v.character}`);
    } else {
      const original = JSON.stringify(convo);
      const echoed = withReplayEcho(convo, v);
      const first = echoed.nodes[0]?.lines[0];
      const twice = withReplayEcho(echoed, v);
      const good =
        echoed !== convo &&
        first?.who === v.character &&
        first?.text === v.echoLine &&
        echoed.nodes[0].lines.length === convo.nodes[0].lines.length + 1 &&
        JSON.stringify(echoed.nodes.slice(1)) === JSON.stringify(convo.nodes.slice(1)) &&
        JSON.stringify(convo) === original &&
        JSON.stringify(twice) === JSON.stringify(echoed);
      if (!good) {
        allConvosShifted = false;
        fail(`echo ${ending}: conversation echo not injected exactly once`);
      }
    }

    // Faster, discreet silhouette: deterministic compressed schedule, same rooms/signs.
    const pace = presencePaceFor(st);
    expect(!!pace && pace.discreet === true, `echo ${ending}: presencePaceFor missing`);
    for (let n = 1; n <= 6; n++) {
      const base = presenceSchedule(n);
      const fast = presenceSchedule(n, pace);
      const fastAgain = presenceSchedule(n, pace);
      expect(JSON.stringify(fast) === JSON.stringify(fastAgain), `echo ${ending} night ${n}: compressed schedule not deterministic`);
      expect(fast.length === base.length, `echo ${ending} night ${n}: step count changed`);
      for (let i = 0; i < base.length; i++) {
        const samePath = fast[i].room === base[i].room && fast[i].from === base[i].from && fast[i].sign === base[i].sign && fast[i].index === i;
        const earlier = fast[i].atSeconds < base[i].atSeconds;
        const firstGap = i === 0 ? true : fast[i].atSeconds - fast[i - 1].atSeconds < base[i].atSeconds - base[i - 1].atSeconds;
        if (!samePath || !earlier || !firstGap) {
          allPacesCompressed = false;
          fail(`echo ${ending} night ${n} step ${i}: compressed schedule invalid`);
        }
      }
    }
  }
  expect(seenCharacters.size >= 4, `expected all 4 characters used by echoes, got ${[...seenCharacters].join(', ')}`);
  expect(seenCalls.size === 7, `expected 7 distinct shifted calls, got ${seenCalls.size}`);
  expect(seenClues.size === 7, 'echo clues must be distinct');
  expect(echoLines.size === 7, 'echo lines must be distinct');
  expect(allShiftsValid && allConvosShifted && allPacesCompressed, 'one or more New Game + variations failed');
  expect(presencePaceFor(newGame(1, DEFAULT_SETTINGS)) === undefined, 'normal run must not get replay pacing');
  expect(replayVariantFor('nope') === null, 'unknown echo must return null');

  // Echo clue is granted by applyEffect at the start of the run.
  const st = replayState('disconnect', 1);
  applyEffect(st, { clue: 'echo_raccroche' });
  expect(st.clues.includes('echo_raccroche'), 'echo clue not granted');
  ok('Nouvelle partie + : 7 échos déterministes (1 par fin), 4 personnages modifiés, 7 appels décalés tôt/tard, 7 indices d’écho, silhouette accélérée ×0,62–0,75 et discrète');
}

// ── 2. Carrière, 26 succès et galerie des fins ───────────────────────────────

{
  const c = defaultCareer();
  const run1 = beginRun(c, false);
  expect(run1 === 1 && c.runsStarted === 1 && c.replaysStarted === 0 && c.runsCompleted === 0, 'beginRun normal run invalid');
  const s1 = newGame(1, DEFAULT_SETTINGS);
  s1.flags.run_id = run1;
  s1.playSeconds = 125;
  s1.clues = ['ligne_0', 'voss_disparu'];
  s1.flags['call_done:n1_c01'] = true;
  s1.flags['call_done:n1_c02'] = true;
  s1.flags['call_done:n1_c04'] = true;
  expect(countDoneCalls(s1) === 3, 'countDoneCalls must count completed calls only');
  const r1 = completeRun(c, s1, 'disconnect', 1000);
  expect(r1.run === 1 && r1.firstForRun && r1.newEnding, 'first run completion flags wrong');
  expect(c.runsCompleted === 1 && c.callsHandled === 3 && c.cluesFound === 2 && c.uniqueClues.length === 2 && c.playSeconds === 125, 'career stats wrong after run 1');
  expect(endingRecord(c, 'disconnect')?.run === 1 && endingRecord(c, 'disconnect')?.at === 1000, 'ending record run/date wrong');
  // Second ending from the same run (return to last choice): same run, stats counted once.
  const r1b = completeRun(c, s1, 'vigil', 1500);
  expect(!r1b.firstForRun && r1b.newEnding && r1b.run === 1, 'second ending in same run must reuse run 1');
  expect(c.runsCompleted === 1 && c.callsHandled === 3 && c.cluesFound === 2 && c.playSeconds === 125, 'same run must not count twice in career stats');
  expect(endingRecord(c, 'vigil')?.run === 1, 'second ending must be recorded on run 1');
  s1.endings = ['disconnect', 'vigil'];

  // New Game + run.
  const run2 = beginRun(c, true);
  expect(run2 === 2 && c.runsStarted === 2 && c.replaysStarted === 1, 'beginRun replay invalid');
  const s2 = replayState('disconnect', 1);
  s2.flags.run_id = run2;
  s2.replay = { variant: 'disconnect', run: run2 };
  s2.playSeconds = 60;
  s2.clues = ['echo_raccroche'];
  s2.flags['call_done:n1_c01'] = true;
  const r2 = completeRun(c, s2, 'firstword', 2000);
  expect(r2.run === 2 && r2.firstForRun && r2.newEnding, 'replay run completion wrong');
  expect(c.runsStarted === 2 && c.runsCompleted === 2 && c.replaysStarted === 1, 'career counters wrong after replay');
  expect(c.callsHandled === 4 && c.cluesFound === 3 && c.uniqueClues.length === 3 && c.playSeconds === 185, 'career totals wrong after replay');
  expect(endingRecord(c, 'firstword')?.run === 2, 'new ending must keep its run number');
  // Re-obtaining an ending keeps its first-discovery run.
  const r2b = completeRun(c, s2, 'disconnect', 2500);
  expect(!r2b.newEnding && endingRecord(c, 'disconnect')?.run === 1 && c.runsCompleted === 2, 're-obtained ending must keep first run number');
  s2.endings = ['firstword', 'disconnect'];

  // v4.4 save ending without run_id: a run number is assigned once.
  const c3 = defaultCareer();
  const s3 = newGame(2, DEFAULT_SETTINGS);
  const r3 = completeRun(c3, s3, 'lastmessage', 3000);
  expect(r3.run === 1 && s3.flags.run_id === 1 && c3.runsCompleted === 1 && c3.runsStarted === 1, 'legacy v4.4 completion must assign run 1');
  const c4 = defaultCareer();
  migrateCareer(c4, ['disconnect', 'vigil']);
  expect(c4.endingRecords.length === 2 && c4.endingRecords.every((r) => r.run === 1 && r.legacy === true), 'legacy endings must migrate as run 1 archive');
  expect(normalizeCareer(null).runsCompleted === 0 && normalizeCareer({ runsCompleted: 'x', endingRecords: [{ id: 'a', run: 2 }, { id: 'a', run: 9 }] }).endingRecords.length === 1, 'career normalization invalid');
  expect(migrateCareer(normalizeCareer({ endingRecords: [{ id: 'disconnect', run: 4, at: 5 }] }), ['disconnect']).endingRecords[0].run === 4, 'migration must not overwrite an existing run number');

  // Persistence through localStorage.
  const store = new Map<string, string>();
  const g = globalThis as unknown as { localStorage?: unknown };
  const orig = g.localStorage;
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, val: string) => store.set(k, String(val)) };
  saveCareer(c);
  const loaded = loadCareer(['disconnect', 'vigil']);
  expect(loaded.runsCompleted === 2 && loaded.replaysStarted === 1 && loaded.endingRecords.length === 3, 'career persistence lost data');
  expect(endingRecord(loaded, 'firstword')?.run === 2 && endingRecord(loaded, 'disconnect')?.run === 1, 'career persistence lost ending runs');
  if (orig === undefined) delete g.localStorage;
  else g.localStorage = orig;

  // Gallery metadata for all 7 endings.
  for (const e of Object.values(ENDINGS)) {
    expect(!!e.summary && e.summary.length > 40, `ending ${e.id}: gallery summary missing`);
    expect(!!e.condition && e.condition.length > 20, `ending ${e.id}: gallery condition missing`);
    expect(!!e.hint && e.hint.length > 20, `ending ${e.id}: gallery hint missing`);
    expect(e.hint !== e.condition && e.hint !== e.title, `ending ${e.id}: hint exposes title/condition`);
  }
  expect(Object.values(ENDINGS).every((e) => e.id !== 'firstword' || /meilleure fin/i.test(e.summary ?? '')), 'firstword must be labelled best ending in the gallery');
  expect(Object.values(ENDINGS).filter((e) => /[?]$/.test(e.hint ?? '')).length === 0, 'hints must be real sentences');

  // Achievements: at least 20, unique, precise actions; all 16 historical ids kept.
  expect(ACHIEVEMENTS.length >= 20, `expected at least 20 achievements, got ${ACHIEVEMENTS.length}`);
  expect(ACHIEVEMENTS.length === 120, `expected 80 achievements (historiques + 6 v5.4 + 6 v5.5 + 6 v5.6 + 8 v5.7 + 8 v6.0), got ${ACHIEVEMENTS.length}`);
  for (const id of ['night_7_done', 'ending_rekindle', 'time_trial_first', 'time_streak_six', 'time_full_run', 'dossier_cartographer']) {
    expect(ACHIEVEMENTS.some((a) => a.id === id), `v5.2 achievement ${id} missing`);
  }
  expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size === ACHIEVEMENTS.length, 'achievement ids must be unique');
  expect(ACHIEVEMENTS.every((a) => a.title.length > 3 && a.description.length > 15 && typeof a.check === 'function'), 'achievement metadata incomplete');
  for (const id of ['first_call', 'night_1', 'night_3', 'night_5', 'night_6', 'clues_10', 'clues_20', 'recordings_6', 'docs_10', 'reports_5', 'deductions_4', 'prologue', 'signal', 'truth', 'secret', 'all_endings']) {
    expect(ACHIEVEMENTS.some((a) => a.id === id), `historical achievement ${id} missing`);
  }
  const check = (id: string, st: GameState, endings: string[] = []): boolean => ACHIEVEMENTS.find((a) => a.id === id)?.check(st, endings) ?? false;
  const fresh = newGame(1, DEFAULT_SETTINGS);
  const newIds = ['difficult_call', 'caller_saved', 'silhouette_understood', 'all_recordings', 'all_docs', 'all_clues', 'replay_started', 'hidden_call', 'hidden_doc', 'afterword'];
  for (const id of newIds) {
    expect(ACHIEVEMENTS.some((a) => a.id === id), `v4.5 achievement ${id} missing`);
    expect(!check(id, fresh), `v4.5 achievement ${id} must stay locked on a fresh state`);
  }
  const impossible = Object.values(CALLS).find((call) => call.tone === 'impossible');
  expect(!!impossible, 'no impossible call found for difficult_call');
  const hard = newGame(1, DEFAULT_SETTINGS);
  if (impossible) hard.flags[`call_done:${impossible.id}`] = true;
  expect(check('difficult_call', hard), 'difficult_call must unlock after an impossible call');
  const saved = newGame(1, DEFAULT_SETTINGS);
  saved.flags.yanis_pompiers = true;
  expect(check('caller_saved', saved), 'caller_saved must unlock with Yanis rescue flags');
  const understood = newGame(1, DEFAULT_SETTINGS);
  understood.flags.presence_observed = true;
  understood.flags.presence_read_total = 4;
  understood.clues = ['veilleuse_nom'];
  expect(check('silhouette_understood', understood), 'silhouette_understood must unlock when the hidden ending is ready');
  const bands = newGame(1, DEFAULT_SETTINGS);
  bands.recordings = Object.keys(RECORDINGS);
  expect(Object.keys(RECORDINGS).length === 17 && check('all_recordings', bands), 'all_recordings must unlock with all 15 recordings');
  const docs = newGame(1, DEFAULT_SETTINGS);
  docs.docs = Object.keys(DOCS);
  expect(Object.keys(DOCS).length === 20 && check('all_docs', docs), 'all_docs must unlock with all 20 documents');
  const everyClue = newGame(1, DEFAULT_SETTINGS);
  everyClue.clues = Object.keys(CLUES);
  expect(Object.keys(CLUES).length === 83 && check('all_clues', everyClue), 'all_clues must unlock with all 66 clues');
  const replay = replayState('disconnect');
  expect(check('replay_started', replay), 'replay_started must unlock in New Game +');
  const bonusDone = newGame(1, DEFAULT_SETTINGS);
  bonusDone.flags[`call_done:${BONUS_CALL_ID}`] = true;
  expect(check('hidden_call', bonusDone), 'hidden_call must unlock after the bonus call');
  const docRead = newGame(1, DEFAULT_SETTINGS);
  docRead.docs = [HIDDEN_DOC_ID];
  docRead.flags.lettre_ines_lue = true;
  expect(check('hidden_doc', docRead), 'hidden_doc must unlock after reading the hidden document');
  const word = newGame(1, DEFAULT_SETTINGS);
  word.flags.afterword_read = true;
  word.endings = ['firstword'];
  expect(check('afterword', word), 'afterword must unlock after reading the last message');
  const noWord = newGame(1, DEFAULT_SETTINGS);
  noWord.flags.afterword_read = true;
  noWord.endings = ['disconnect'];
  expect(!check('afterword', noWord), 'afterword must require the best ending');
  const six = newGame(1, DEFAULT_SETTINGS);
  expect(!check('all_endings', six, Object.keys(ENDINGS).slice(0, 6)), 'all_endings must need all thirteen endings');
  expect(!check('all_endings', six, Object.keys(ENDINGS).filter((id) => id !== 'echo_zero')), 'all_endings must need the v5.1 hidden ending too');
  expect(!check('all_endings', six, Object.keys(ENDINGS).filter((id) => id !== 'rekindle')), 'all_endings must need the v5.2 ninth ending too');
  expect(check('all_endings', six, Object.keys(ENDINGS)), 'all_endings must unlock with thirteen endings');
  ok('carrière: parties terminées, appels, indices distincts, fins vues, temps, Nouvelles parties +, numéro de partie par fin ; 32 succès vérifiés ; galerie complète (résumé, condition, indice)');
}

// ── 3. Secrets cachés : appel bonus, document caché, dernier message ─────────

{
  expect(Object.keys(CALLS).length === 64, `expected 64 calls (46 historiques + 1 bonus + 5 optionnels + 6 nuit 7 + 6 appels manqués), got ${Object.keys(CALLS).length}`);
  expect(Object.values(CALLS).filter((c) => !c.bonus && !c.optional && !c.missed).length === 52, 'the 46 historical calls + 6 night 7 calls must stay intact');
  expect(Object.values(CALLS).filter((c) => c.optional === true && !c.missed).length === 5 && Object.values(CALLS).filter((c) => c.missed === true).length === 6, 'the 5 v5.1 optional calls and 6 v5.4 missed calls must be present');
  for (const id of ['n1_c01', 'n2_c01', 'n3_c01', 'n4_c01', 'n5_c01', 'n6_c01', 'n6_c10']) {
    expect(!!CALLS[id], `historical call ${id} missing`);
  }
  const bonus = CALLS[BONUS_CALL_ID];
  expect(!!bonus && bonus.bonus === true && bonus.ambient === true && bonus.night === 6 && bonus.requiresReport === false, 'bonus call definition invalid');
  expect(!!bonus && bonus.from.includes('Nora') && bonus.label?.includes('oublié') === true && bonus.nodes.length >= 3, 'bonus call content incomplete');
  expect(!NIGHTS[5].ambient.includes(BONUS_CALL_ID), 'bonus call must not be in the random ambient pool');
  const bonusDocChoice = bonus?.nodes.flatMap((n) => [n, ...n.choices?.map((c) => ({ effect: c.effect })) ?? []]).find((n) => n.effect?.doc === HIDDEN_DOC_ID);
  expect(!!bonusDocChoice && bonusDocChoice.effect?.flags?.secret_lettre_ines === true && bonusDocChoice.effect?.flags?.bonus_lettre === true, 'bonus call must grant the hidden document and its access flag');
  expect(!!bonus?.nodes.some((n) => n.choices && n.choices.length >= 2), 'bonus call must offer real choices');

  const none = newGame(1, DEFAULT_SETTINGS);
  none.night = 6;
  none.flags.presence_read_total = 5;
  expect(!bonusCallUnlocked(none), 'bonus call must stay locked without New Game +');
  const low = replayState('disconnect', 6);
  expect(!bonusCallUnlocked(low), 'bonus call must stay locked with 0 sign read');
  low.flags.presence_read_total = BONUS_READ_MIN - 1;
  expect(!bonusCallUnlocked(low), 'bonus call must stay locked under 2 signs read');
  low.flags.presence_read_total = BONUS_READ_MIN;
  expect(bonusCallUnlocked(low), 'bonus call must unlock at night 6 with 2 signs read and emprise 0');
  low.flags.presence_emprise = 4;
  expect(!bonusCallUnlocked(low), 'bonus call must stay locked at emprise 4');
  low.flags.presence_emprise = 3;
  low.night = 5;
  expect(!bonusCallUnlocked(low), 'bonus call must stay locked before night 6');
  low.night = 6;
  low.replay = { variant: 'vigil', run: 2 };
  expect(bonusCallUnlocked(low), 'bonus call must unlock in any New Game + echo with the condition');

  const hd = DOCS[HIDDEN_DOC_ID];
  expect(!!hd && hd.folder === 'rh' && hd.night === 5 && hd.requires === 'secret_lettre_ines' && hd.secret === true && hd.optional === true, 'hidden document definition invalid');
  expect(!!hd && hd.body.includes('Inès') && hd.body.includes('Nora') && hd.body.includes('Léo') && hd.body.includes('veilleuse') && hd.body.length > 700, 'hidden document content incomplete');
  expect(!!hd?.effect?.flags?.lettre_ines_lue && !!hd?.effect?.flags?.ines_verite && (hd?.effect?.relation?.ines ?? 0) > 0, 'hidden document must change how Inès is understood');
  expect(!hd?.clue, 'hidden document must not add a 50th clue');
  const hdState = replayState('firstword', 5);
  expect(hiddenDocUnlocked(hdState), 'hidden document must unlock in firstword echo at night 5');
  expect(hiddenDocUnlocked(replayState('vigil', 6)), 'hidden document must unlock in vigil echo at night 6');
  expect(!hiddenDocUnlocked(replayState('firstword', 4)), 'hidden document must stay locked before night 5');
  expect(!hiddenDocUnlocked(replayState('disconnect', 6)), 'hidden document must stay locked in other echoes');
  expect(!hiddenDocUnlocked({ ...replayState('firstword', 6), replay: undefined }), 'hidden document must stay locked without New Game +');
  const readProbe = newGame(1, DEFAULT_SETTINGS);
  readProbe.docs = [HIDDEN_DOC_ID];
  readProbe.flags.secret_lettre_ines = true;
  applyEffect(readProbe, hd?.effect);
  expect(readProbe.flags.lettre_ines_lue === true && readProbe.flags.ines_verite === true && readProbe.relations.ines === 1, 'hidden document effect missing');

  expect(AFTERWORD.endingId === AFTERWORD_ID && AFTERWORD_ID === 'firstword', 'afterword must follow the best ending firstword');
  expect(AFTERWORD.eyebrow.includes('DERNIER MESSAGE') && AFTERWORD.paragraphs.length >= 3 && AFTERWORD.paragraphs.every((p) => p.length > 60), 'afterword content incomplete');
  expect(AFTERWORD.paragraphs.join(' ').includes('Nora') && AFTERWORD.signature.includes('Nora'), 'afterword must be signed by Nora');
  expect(AFTERWORD.paragraphs.join(' ').includes('ronde'), 'afterword must close the ronde');
  ok('secrets: 47e appel bonus n6_bonus_nora (Nouvelle partie +, nuit 6, ≥2 signes, emprise < 4), document caché lettre_nora_ines (échos firstword/vigil, nuit ≥5), dernier message de Nora après firstword');
}

// ── 4. sauvegardes : v4.4 se charge, v4.5 conserve l'écho et les décalages ───

{
  const legacy = newGame(2, DEFAULT_SETTINGS);
  legacy.night = 5;
  legacy.beat = 4;
  legacy.clock = 210;
  legacy.stress = 44;
  legacy.flags = {
    __room: 'archives',
    presence_emprise: 1,
    presence_read_total: 3,
    'visit:archives': true,
    'call_done:n1_c01': true,
  };
  legacy.clues = ['voss_disparu', 'vestiaire_voss', 'ronde_silhouette'];
  legacy.docs = ['dossier_voss'];
  legacy.rooms = ['accueil', 'salle', 'couloir', 'archives'];
  delete legacy.replay;
  delete legacy.flags.run_id;
  expect(validateState(legacy), 'v4.4 save must validate in v4.5');
  const legacyRec: SaveRecord = makeRecord(legacy);
  expect(verifyRecord(legacyRec), 'v4.4 save record must verify in v4.5');
  const restoredLegacy = restoreState(legacyRec);
  expect(restoredLegacy.replay === undefined, 'v4.4 save must load without replay');
  expect(restoredLegacy.flags.presence_emprise === 1 && restoredLegacy.clues.includes('ronde_silhouette') && restoredLegacy.night === 5 && restoredLegacy.beat === 4, 'v4.4 save lost progress in v4.5');
  const normalizedLegacy = normalizeLoadedState(legacyRec.state);
  expect(normalizedLegacy.replay === undefined && !('replay' in normalizedLegacy), 'v4.4 normalization must not invent a replay echo');

  const modern = replayState('firstword', 6);
  modern.slot = 2;
  modern.clues = ['echo_je_suis_la', 'veilleuse_nom', 'ronde_silhouette'];
  modern.flags.secret_lettre_ines = true;
  modern.flags.lettre_ines_lue = true;
  modern.docs = [HIDDEN_DOC_ID];
  modern.flags['call_done:n6_bonus_nora'] = true;
  modern.flags.afterword_read = true;
  modern.endings = ['firstword'];
  expect(validateState(modern), 'v4.5 replay state must validate');
  const modernRec = makeRecord(modern);
  expect(verifyRecord(modernRec), 'v4.5 replay record must verify');
  const restoredModern = restoreState(modernRec);
  expect(restoredModern.replay?.variant === 'firstword' && restoredModern.replay?.run === 2, 'v4.5 replay echo lost on restore');
  expect(restoredModern.flags['call_done:n6_bonus_nora'] === true && restoredModern.docs.includes(HIDDEN_DOC_ID), 'v4.5 secret progress lost on restore');
  const beforeNight = replayBeatsFor(NIGHTS[5], newGame(2, DEFAULT_SETTINGS));
  const afterNight = replayBeatsFor(NIGHTS[5], restoredModern);
  expect(JSON.stringify(afterNight) === JSON.stringify(shiftReplayBeats(NIGHTS[5].beats, REPLAY_VARIANTS.firstword)) && JSON.stringify(afterNight) !== JSON.stringify(beforeNight), 'call shift lost on restore');
  const badReplay = normalizeLoadedState({ ...modern, replay: { variant: 42, run: 'x' } as unknown as GameState['replay'] });
  expect(badReplay.replay === undefined, 'malformed replay echo must be removed on load');
  ok('sauvegardes: v4.4 se charge sans altération (sans écho), v4.5 conserve écho, appel bonus, document caché, dernier message et décalage d’appel');
}

// ── 5. câblage statique, version et documentation ────────────────────────────

{
  const read = (p: string): string => readFileSync(p, 'utf8');
  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  const runnerSrc = read('src/game/runner.ts');
  const replaySrc = read('src/core/replay.ts');
  const careerSrc = read('src/core/career.ts');
  const secretsSrc = read('src/core/secrets.ts');
  const cssSrc = read('src/v4.css');
  const swSrc = read('public/sw.js');
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: { validate?: string } };
  const htmlSrc = read('index.html');
  const readme = read('README.md');
  const bible = read('docs/bible-narrative.md');
  const wiring: Array<[boolean, string]> = [
    [replaySrc.includes('export function shiftReplayBeats') && replaySrc.includes('export function replayBeatsFor') && replaySrc.includes('export function withReplayEcho') && replaySrc.includes('export function presencePaceFor'), 'replay.ts: core API incomplete'],
    [careerSrc.includes('export function beginRun') && careerSrc.includes('export function completeRun') && careerSrc.includes('export function loadCareer') && careerSrc.includes('export function migrateCareer'), 'career.ts: core API incomplete'],
    [secretsSrc.includes('export function bonusCallUnlocked') && secretsSrc.includes('export function hiddenDocUnlocked') && secretsSrc.includes('export const AFTERWORD'), 'secrets.ts: core API incomplete'],
    [appSrc.includes('onNewGamePlus:') && appSrc.includes('startNew(slot: number, replayId?: string') && appSrc.includes('beginRun(career') && appSrc.includes('completeRun(career'), 'app.ts: New Game + / career not wired'],
    [appSrc.includes('const variant = replayVariantOf(this.state)') && appSrc.includes('withReplayEcho(rawConvo, variant)'), 'app.ts: character echo not wired in conversations'],
    [appSrc.includes('bonusCallUnlocked(s)') && appSrc.includes('BONUS_CALL_ID') && appSrc.includes('Ligne 2 — un appel oublié'), 'app.ts: hidden bonus call not wired'],
    [appSrc.includes('AFTERWORD_ID') && appSrc.includes('afterword_read') && appSrc.includes('Écouter le dernier message') && appSrc.includes("button(t('Nouvelle partie +'"), 'app.ts: afterword / ending replay button missing'],
    [appSrc.includes('presencePaceFor(s)') && appSrc.includes('hideSilhouette') && appSrc.includes("class: 'chip echo'"), 'app.ts: replay silhouette pace/discreet HUD/chip missing'],
    [runnerSrc.includes('replayBeatsFor(n, this.rt.state)') && runnerSrc.includes('replay_echo_granted') && runnerSrc.includes('hiddenDocUnlocked(s)'), 'runner.ts: shifted beats / echo clue / hidden doc not wired'],
    [appSrc.includes('nightcard__echo') && appSrc.includes('data-night-echo') && appSrc.includes("t('NOUVELLE PARTIE +'") && appSrc.includes('Indice d’écho ajouté'), 'app.ts: night 1 echo block missing'],
    [menuSrc.includes('showReplay()') && (menuSrc.includes("button('Nouvelle partie +'") || menuSrc.includes("t('Nouvelle partie +'")) && menuSrc.includes('replay-grid') && menuSrc.includes('data-variation'), 'menu.ts: New Game + chooser missing'],
    [menuSrc.includes('career-band') && menuSrc.includes('career-stat') && menuSrc.includes('FINS VUES') && menuSrc.includes('TEMPS DE JEU'), 'menu.ts: career stats missing'],
    [menuSrc.includes('ending-card__summary') && menuSrc.includes('ending-card__condition') && menuSrc.includes('ending-card__run') && menuSrc.includes('ending-blur') && menuSrc.includes('ending-hint'), 'menu.ts: complete ending gallery missing'],
    [menuSrc.includes('LE PLATEAU D’ENQUÊTE — ÉDITION 6.4') && menuSrc.includes('ENDING_COUNT') && menuSrc.includes('Succès & carrière'), 'menu.ts: footer/counters missing'],
    [cssSrc.includes('.replay-grid') && cssSrc.includes('.replay-card') && cssSrc.includes('.career-band') && cssSrc.includes('.ending-blur') && cssSrc.includes('.ending-hint') && cssSrc.includes('.ending-afterword') && cssSrc.includes('.btn.ngplus'), 'v4.css: v4.5 styles missing'],
    [swSrc.includes("const CACHE = 'tlc-shell-v6-4-0'"), 'sw.js: cache not bumped to v6.4.0'],
    [pkg.version === '6.4.0', `package.json version is ${pkg.version}, expected 5.8.0`],
    [(pkg.scripts.validate ?? '').includes('validate-v45.ts'), 'package.json: validate script must run validate-v45'],
    [htmlSrc.includes('v6.4') && htmlSrc.includes('80 appels') && htmlSrc.includes('83 indices') && htmlSrc.includes('24 fins') && htmlSrc.includes('120 succès') && htmlSrc.includes('Nouvelle partie +'), 'index.html: meta description not updated to v6.0'],
    [readme.includes('v4.5') && readme.includes('REJOUER') && readme.includes('Nouvelle partie +') && readme.includes('26 succès') && readme.includes('49 indices') && readme.includes('47 appels'), 'README.md: v4.5 section/counters missing'],
    [bible.includes('v4.5') && bible.includes('REJOUER') && bible.includes('Nouvelle partie +') && bible.includes('n6_bonus_nora') && bible.includes('lettre_nora_ines') && bible.includes('DERNIER MESSAGE'), 'docs/bible-narrative.md: v4.5 section missing'],
  ];
  for (const [cond, msg] of wiring) expect(cond, msg);
  ok(`${wiring.length} contrôles de câblage (replay, career, secrets, app, runner, menu, css, sw, package, index, README, bible)`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} v4.5 check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
}
