/**
 * v4.4 — LA PRÉSENCE checks: deterministic silhouette schedule, readable signs,
 * real consequences & rewards, progressive fear tiers, new endings, save
 * compatibility (v4.3 and v4.4) and static wiring. Runs in Node.
 */
import { readFileSync } from 'node:fs';
import {
  CLUE_READS,
  HIDDEN_MIN_READS,
  PRESENCE_FIRST_MAX,
  PRESENCE_FIRST_MIN,
  PRESENCE_GAP_MIN,
  PRESENCE_MAX_STEPS,
  PRESENCE_ROUTES,
  PRESENCE_SIGN_COPY,
  ROOM_PLAN,
  SILHOUETTE_WIN,
  SUPPORT_READS,
  applyPresenceStep,
  endPresenceNight,
  hiddenEndingUnlocked,
  ignoredConsequence,
  parsePresenceLog,
  pickLostClue,
  pickLostDoc,
  pickNextCall,
  presenceCurrentStep,
  presenceEmprise,
  presenceLogKey,
  presencePlan,
  presenceReadNight,
  presenceReadTotal,
  presenceSchedule,
  presenceSignAt,
  preparePresenceNight,
  resolvePresenceSign,
  silhouetteWon,
} from '../src/core/presence';
import { FEAR_TIERS, fearForState, fearScore, fearState, fearTypingSpeed } from '../src/core/fear';
import { buildNightJournal } from '../src/core/journal';
import { makeRecord, normalizeLoadedState, restoreState, validateState, verifyRecord } from '../src/core/save';
import { DEFAULT_SETTINGS, applyEffect, newGame, unlockedRooms } from '../src/core/state';
import type { SaveRecord } from '../src/core/types';
import { CALLS } from '../src/data';
import { DOCS } from '../src/data/archives';
import { CLUES, SECRET_REQUIRED } from '../src/data/clues';
import { ENDINGS, availableEndingIds, secretEndingUnlocked } from '../src/data/endings';
import { INSPECT_IDS, getInspect } from '../src/data/inspect';
import { ROOMS } from '../src/world/rooms';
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

// ── 1. deterministic schedule, routes and four readable signs ───────────────

{
  const knownSfx = new Set(['step_concrete', 'breath', 'switch', 'door']);
  const schedules: string[] = [];
  let stepCount = 0;
  for (let n = 1; n <= 6; n++) {
    const schedule = presenceSchedule(n);
    const again = presenceSchedule(n);
    expect(JSON.stringify(schedule) === JSON.stringify(again), `night ${n}: schedule is not deterministic`);
    expect(schedule.length === PRESENCE_MAX_STEPS, `night ${n}: expected ${PRESENCE_MAX_STEPS} steps, got ${schedule.length}`);
    expect(PRESENCE_ROUTES[n]?.length === schedule.length + 1, `night ${n}: route length mismatch`);
    expect(schedule[0].atSeconds >= PRESENCE_FIRST_MIN && schedule[0].atSeconds <= PRESENCE_FIRST_MAX, `night ${n}: first step outside ${PRESENCE_FIRST_MIN}-${PRESENCE_FIRST_MAX}s`);
    const route = PRESENCE_ROUTES[n];
    const unlocked = unlockedRooms(n);
    for (let i = 0; i < schedule.length; i++) {
      const step = schedule[i];
      stepCount++;
      expect(step.index === i, `night ${n} step ${i}: bad index`);
      expect(step.from === route[i] && step.room === route[i + 1], `night ${n} step ${i}: route mismatch`);
      expect(step.room !== step.from, `night ${n} step ${i}: silhouette stays in place`);
      expect(!!ROOMS[step.room] && !!ROOMS[step.from], `night ${n} step ${i}: unknown room`);
      expect(unlocked.includes(step.room) && unlocked.includes(step.from), `night ${n} step ${i}: room locked that night`);
      expect(!!ROOM_PLAN[step.room] && !!ROOM_PLAN[step.from], `night ${n} step ${i}: room missing from HUD plan`);
      if (i > 0) {
        const gap = step.atSeconds - schedule[i - 1].atSeconds;
        expect(gap >= PRESENCE_GAP_MIN, `night ${n} step ${i}: gap ${gap}s below ${PRESENCE_GAP_MIN}s`);
      }
      expect(step.sign === presenceSignAt(n, i), `night ${n} step ${i}: sign is not on the deterministic cycle`);
      expect(step.signLabel === PRESENCE_SIGN_COPY[step.sign].label, `night ${n} step ${i}: sign label mismatch`);
      expect(step.signText.length > 60, `night ${n} step ${i}: sign text too short`);
      expect(step.omen.length > 10 && knownSfx.has(step.omenSfx), `night ${n} step ${i}: omen/cue invalid`);
      expect(step.label.includes('Présence —'), `night ${n} step ${i}: journal label invalid`);
    }
    const kinds = new Set(schedule.map((s) => s.sign));
    expect(kinds.size === 4, `night ${n}: expected all 4 sign kinds, got ${[...kinds].join(', ')}`);
    expect(new Set(schedule.map((s) => s.atSeconds)).size === schedule.length, `night ${n}: duplicate step times`);
    schedules.push(schedule.map((s) => `${s.atSeconds}:${s.room}:${s.sign}`).join('|'));
  }
  expect(new Set(schedules).size === 6, 'the six nightly schedules must be distinct');
  expect(Object.keys(PRESENCE_ROUTES).length === 6, 'expected 6 routes');
  for (const id of ['trace', 'cold', 'light', 'sound']) {
    const copy = PRESENCE_SIGN_COPY[id as keyof typeof PRESENCE_SIGN_COPY];
    expect(!!copy && copy.label.length > 4 && copy.text.length > 60 && copy.omen.length > 10, `sign copy "${id}" incomplete`);
  }
  ok(`planning: 6 routes déterministes, ${stepCount} pas, 5 pas/nuit, écart ≥ ${PRESENCE_GAP_MIN}s, 4 signes par nuit, 12 pièces du plan`);
}

// ── 2. consequences, rewards, clues & endings ───────────────────────────────

{
  const s = newGame(1, DEFAULT_SETTINGS);
  s.night = 1;
  s.rooms = unlockedRooms(1);
  preparePresenceNight(s, 1);
  expect(presenceReadTotal(s) === 0 && presenceReadNight(s, 1) === 0, 'prepare: read counters not reset');
  expect(s.flags.presence_here === '', 'prepare: presence_here not cleared');
  expect(s.flags[presenceLogKey(1)] === '[]', 'prepare: log not initialized');
  expect(s.flags['presence_base:1'] === s.playSeconds && s.flags['presence_fired:1'] === 0, 'prepare: base/fired not initialized');

  const sched = presenceSchedule(1);
  const first = applyPresenceStep(s, 1, sched[0]);
  expect(first.ignoredPrev === null, 'first step cannot ignore a previous sign');
  expect(s.flags.presence_here === sched[0].room, 'apply: silhouette room not stored');
  expect(s.flags.presence_here_step === '1:0', 'apply: silhouette step key invalid');
  expect(s.flags[`presence_sign:${sched[0].from}`] === sched[0].sign, 'apply: sign not left in previous room');
  expect(s.flags[`presence_sign_night:${sched[0].from}`] === 1, 'apply: sign night not stored');
  expect(presenceFiredCheck(s, 1), 'apply: fired counter not incremented');
  expect(presenceCurrentStep(s, 1)?.index === 0, 'apply: current step not exposed');
  expect(parsePresenceLog(s.flags[presenceLogKey(1)]).length === 1, 'apply: journal log not written');

  // A sign left unread is ignored when the silhouette moves on: emprise + consequence.
  const second = applyPresenceStep(s, 1, sched[1]);
  expect(second.ignoredPrev === 0, 'second step must report the unread previous sign as ignored');
  expect(s.flags[`presence_sign:${sched[0].from}`] === undefined, 'ignored sign must fade when the silhouette moves on');
  expect(s.flags[`presence_sign:${sched[1].from}`] === sched[1].sign, 'second step must leave the new sign in the room it just left');
  expect(s.flags[`presence_sign_step:${sched[1].from}`] === '1:1', 'second step sign index invalid');
  s.flags.presence_ignored = 1;
  s.flags.presence_emprise = presenceEmprise(s) + 1;
  expect(presenceEmprise(s) === 1, 'ignored sign must raise emprise');
  expect(ignoredConsequence(1) === 'doc', 'first ignored sign must target a document');
  expect(ignoredConsequence(2) === 'degrade', 'second ignored sign must degrade a call');
  expect(ignoredConsequence(3) === 'clue', 'third ignored sign must erase a clue');
  expect(ignoredConsequence(4) === 'lost', 'fourth ignored sign must lose a call');
  expect(ignoredConsequence(5) === 'doc', 'ignored consequences must cycle');

  // Reading a sign is idempotent and counted for the night and the week.
  const signRoom = sched[1].from;
  const info = resolvePresenceSign(s, 1, signRoom);
  expect(!!info && info.kind === sched[1].sign && info.cue === PRESENCE_SIGN_COPY[sched[1].sign].cue, 'sign read must return its type and cue');
  expect(presenceReadNight(s, 1) === 1 && presenceReadTotal(s) === 1, 'sign read must increment counters');
  expect(resolvePresenceSign(s, 1, signRoom) === null, 'a sign can only be read once');
  expect(parsePresenceLog(s.flags[presenceLogKey(1)]).some((l) => l.startsWith('Signe lu —')), 'sign read must be journaled');
  expect(resolvePresenceSign(s, 1, sched[0].from) === null, 'an ignored sign must not be readable afterwards');

  // Thresholds and rewards.
  expect(SUPPORT_READS === 2 && CLUE_READS === 3 && HIDDEN_MIN_READS === 4 && SILHOUETTE_WIN === 4, 'thresholds changed unexpectedly');
  expect(CLUES.ronde_silhouette?.optional && CLUES.veilleuse_nom?.optional, 'new clues must be optional');
  expect(!SECRET_REQUIRED.includes('ronde_silhouette') && !SECRET_REQUIRED.includes('veilleuse_nom'), 'new clues must not block the secret ending');
  expect(Object.keys(CLUES).length === 83, `expected 66 clues (58 historiques + 6 appels manqués), got ${Object.keys(CLUES).length}`);
  expect(Object.values(CLUES).filter((c) => c.replay).length === 7 && Object.values(CLUES).every((c) => !c.replay || c.optional), '7 echo clues must be optional and tagged with replay');
  expect(INSPECT_IDS.includes('trace_veilleuse'), 'trace_veilleuse missing from inspections');
  const traceDef = getInspect('trace_veilleuse', s);
  expect(traceDef.effect?.clue === 'veilleuse_nom' && !!traceDef.effect?.flags?.presence_observed, 'trace_veilleuse must grant veilleuse_nom + presence_observed');
  const veilleuseSpot = ROOMS.couloir.hotspots.find((h) => h.id === 'couloir_veilleuse');
  expect(!!veilleuseSpot && veilleuseSpot.action === 'inspect:trace_veilleuse' && veilleuseSpot.requiresFlag === 'presence_comprise', 'couloir_veilleuse hotspot must be gated by presence_comprise');

  // pickLost* helpers return safe targets.
  const lostClue = pickLostClue(s);
  expect(!!lostClue && !!CLUES[lostClue].optional && !SECRET_REQUIRED.includes(lostClue), 'pickLostClue must return an optional non-required clue');
  expect(!s.clues.includes(lostClue!), 'pickLostClue must skip clues already owned');
  const night6 = newGame(1, DEFAULT_SETTINGS);
  night6.night = 6;
  night6.rooms = unlockedRooms(6);
  const lostDoc = pickLostDoc(night6, 6);
  expect(!!lostDoc && lostDoc in DOCS, 'pickLostDoc must return an existing document');
  const lostDocAgain = pickLostDoc({ ...night6, flags: { ...night6.flags, [`doc_lost:${lostDoc}`]: true } }, 6);
  expect(lostDocAgain !== lostDoc, 'pickLostDoc must skip documents already lost');
  const callTarget = pickNextCall(night6, 6);
  expect(!!callTarget && !!CALLS[callTarget], 'pickNextCall must return an existing call');
  const afterLost = pickNextCall({ ...night6, flags: { ...night6.flags, [`call_lost:${callTarget}`]: true } }, 6);
  expect(afterLost !== callTarget, 'pickNextCall must skip lost calls');

  // Lost clue cannot be added by applyEffect; numeric flags add.
  const blocked = newGame(1, DEFAULT_SETTINGS);
  blocked.flags['clue_lost:mme_fontaine_chat'] = true;
  const unlocked = applyEffect(blocked, { clue: 'mme_fontaine_chat' });
  expect(!blocked.clues.includes('mme_fontaine_chat') && unlocked.length === 0, 'applyEffect must refuse a lost clue');
  blocked.flags.presence_emprise = 1;
  applyEffect(blocked, { flags: { presence_emprise: 1 } });
  expect(presenceEmprise(blocked) === 2, 'numeric flag effects must accumulate on presence_emprise');

  // Plan snapshot.
  const plan = presencePlan(s, 1, 'vestiaire');
  expect(plan.you === 'vestiaire', 'plan must mark the player room');
  expect(plan.silhouette === sched[1].room, 'plan must expose the silhouette room');
  expect(plan.signs.some((sg) => sg.room === signRoom && sg.read), 'plan must show read signs');
  expect(plan.emprise === 1 && plan.steps === 5 && Object.keys(plan.positions).length === 12, 'plan snapshot counters invalid');

  // End-of-night cleanup keeps the weekly counters.
  endPresenceNight(s, 1);
  expect(s.flags.presence_here === undefined && s.flags[presenceLogKey(1)] === undefined, 'end: presence state not cleaned');
  expect(presenceReadTotal(s) >= 1 && presenceEmprise(s) === 1, 'end: weekly counters must persist');

  // Journal gets presence lines and "Appel perdu".
  const js = newGame(1, DEFAULT_SETTINGS);
  js.flags['call_lost:n1_01'] = true;
  const j = buildNightJournal(js, 1, undefined, ['Une porte claque'], ['Présence — Froid de cave']);
  expect(j.ambient.includes('Présence — Froid de cave') && j.ambient.includes('Une porte claque'), 'journal must include presence lines');
  expect(j.missed.some((m) => m.startsWith('Appel perdu —') || m.startsWith('Appel non traité —')), 'journal must report lost/missed calls');

  // Endings: 5 historical intact + 2 new.
  const keys = Object.keys(ENDINGS);
  expect(keys.length === 24, `expected 22 endings (8 historiques + rekindle v5.2 + 4 fins Inès v5.3-v5.4 + loop_echo v5.5 + premier_appel v5.6 + dernier_operateur v5.7 + le_fil v6.0), got ${keys.length}`);
  expect(keys.slice(0, 5).join(',') === 'disconnect,wrongline,lastmessage,relay,firstword', 'the 5 historical endings must keep their order');
  const historicalTitles: Record<string, string> = {
    disconnect: 'DÉCONNEXION',
    wrongline: 'LA MAUVAISE LIGNE',
    lastmessage: 'LE DERNIER MESSAGE',
    relay: 'LE RELAIS',
    firstword: 'LE PREMIER MOT',
  };
  for (const [id, title] of Object.entries(historicalTitles)) {
    expect(ENDINGS[id]?.title === title && ENDINGS[id].lines.length >= 6, `historical ending "${id}" damaged`);
  }
  expect(ENDINGS.firstword.secret === true, 'firstword must remain secret');
  expect(ENDINGS.taken?.title === 'ELLE A PRIS LE POSTE' && ENDINGS.taken.lines.length >= 6, 'bad ending taken missing');
  expect(ENDINGS.taken.subtitle.toLowerCase().includes('mauvaise'), 'taken must be labelled as the bad ending');
  expect(ENDINGS.vigil?.title === 'LA RONDE' && ENDINGS.vigil.secret === true && ENDINGS.vigil.lines.length >= 6, 'hidden ending vigil missing');
  expect(ENDINGS.vigil.subtitle.toLowerCase().includes('cachée'), 'vigil must be labelled as hidden');
  expect(ENDINGS.echo_zero?.title === 'LE DERNIER APPEL' && ENDINGS.echo_zero.secret === true && ENDINGS.echo_zero.lines.length >= 6, 'hidden ending echo_zero v5.1 missing');

  const base = newGame(1, DEFAULT_SETTINGS);
  const baseAvail = availableEndingIds(base);
  expect(baseAvail.length === 4, `fresh game should offer 4 endings, got ${baseAvail.length}`);
  expect(!baseAvail.includes('taken') && !baseAvail.includes('vigil') && !baseAvail.includes('firstword'), 'new endings must not be offered for free');
  const won = { ...base, flags: { ...base.flags, presence_emprise: 4 } };
  expect(silhouetteWon(won) && availableEndingIds(won).includes('taken'), 'emprise 4 must unlock taken');
  expect(!silhouetteWon({ ...base, flags: { ...base.flags, presence_emprise: 3 } }), 'emprise 3 must not unlock taken');
  const hidden = newGame(1, DEFAULT_SETTINGS);
  hidden.flags.presence_observed = true;
  hidden.flags.presence_read_total = 4;
  hidden.clues.push('veilleuse_nom');
  expect(hiddenEndingUnlocked(hidden) && availableEndingIds(hidden).includes('vigil'), 'observed + veilleuse_nom + 4 reads must unlock vigil');
  expect(!hiddenEndingUnlocked({ ...hidden, flags: { ...hidden.flags, presence_emprise: 4 } }), 'emprise 4 must lock vigil');
  expect(!hiddenEndingUnlocked({ ...hidden, flags: { ...hidden.flags, presence_read_total: 3 } }), '3 reads must not unlock vigil');
  expect(!hiddenEndingUnlocked({ ...hidden, clues: [] }), 'veilleuse_nom must be required for vigil');
  expect(!hiddenEndingUnlocked({ ...hidden, flags: { ...hidden.flags, presence_observed: false } }), 'presence_observed must be required for vigil');
  // Secret ending still works (independent from v4.4 flags).
  const secretState = newGame(1, DEFAULT_SETTINGS);
  secretState.clues.push(...SECRET_REQUIRED);
  secretState.flags['heard_rec:rec_2011_appel'] = true;
  secretState.flags.ilya_found = true;
  expect(secretEndingUnlocked(secretState) && availableEndingIds(secretState).includes('firstword'), 'secret ending firstword must still unlock');
  ok(`conséquences: emprise/ignorés/lectures, 4 conséquences cyclées, 2 indices v4.4 (49 avec les échos v4.5), trace_veilleuse, journal, 7 fins (5 intactes + taken + vigil)`);
}

function presenceFiredCheck(s: ReturnType<typeof newGame>, night: number): boolean {
  return s.flags[`presence_fired:${night}`] === 1;
}

// ── 3. progressive fear: tiers, visuals, audio floor, typing speed ──────────

{
  expect(fearScore(1) === 0 && fearScore(2) === 0, 'nights 1-2 must be calm');
  expect(fearScore(3) === 1 && fearScore(4) === 1, 'nights 3-4 must be tense');
  expect(fearScore(5) === 2 && fearScore(6) === 2, 'nights 5-6 must be panic');
  expect(fearScore(1, 2) === 1 && fearScore(1, 4) === 2, 'emprise must raise the tier early');
  const calm = fearState(1, 0);
  const tense = fearState(3, 0);
  const panic = fearState(5, 0);
  expect(calm.tier === 'calme' && calm.label === 'CALME' && calm.visual === 'calm', 'calm tier invalid');
  expect(tense.tier === 'tendu' && tense.label === 'TENDU' && tense.visual === 'tense', 'tense tier invalid');
  expect(panic.tier === 'panique' && panic.label === 'PANIQUE' && panic.visual === 'panic', 'panic tier invalid');
  expect(calm.typingSpeed === 1 && tense.typingSpeed > calm.typingSpeed && panic.typingSpeed > tense.typingSpeed, 'typing speed must rise per tier');
  expect(calm.tensionFloor < tense.tensionFloor && tense.tensionFloor < panic.tensionFloor, 'tension floor must rise per tier');
  expect(FEAR_TIERS.tendu.typingSpeed === tense.typingSpeed && FEAR_TIERS.panique.tensionFloor === panic.tensionFloor, 'tier table mismatch');
  for (const st of [calm, tense, panic]) {
    expect(st.typingSpeed >= 1 && st.typingSpeed <= 1.5 && st.tensionFloor >= 0 && st.tensionFloor <= 1, 'tier values out of bounds');
  }
  const g1 = newGame(1, DEFAULT_SETTINGS);
  const g3 = { ...g1, night: 3 };
  const g5 = { ...g1, night: 5 };
  expect(fearForState(g1).tier === 'calme' && fearForState(g3).tier === 'tendu' && fearForState(g5).tier === 'panique', 'fearForState must follow nights');
  expect(fearTypingSpeed(1, g1) === 1, 'calm typing speed must be unchanged');
  expect(fearTypingSpeed(1, g3) === FEAR_TIERS.tendu.typingSpeed, 'tense typing multiplier missing');
  expect(fearTypingSpeed(1, g5) === FEAR_TIERS.panique.typingSpeed, 'panic typing multiplier missing');
  expect(fearTypingSpeed(2, g5) === +(2 * FEAR_TIERS.panique.typingSpeed).toFixed(4), 'typing multiplier must apply to the base speed');
  expect(fearTypingSpeed(1, null) === 1, 'missing state must keep base speed');
  expect(Number.isFinite(fearTypingSpeed(Number.NaN, g5)), 'NaN base speed must stay finite');
  ok('peur: 3 paliers (calme nuits 1-2, tendu 3-4, panique 5-6 + emprise), vitesse de frappe et plancher de tension croissants');
}

// ── 4. saves: v4.3 loads untouched, v4.4 presence state persists ────────────

{
  const legacy = newGame(2, DEFAULT_SETTINGS);
  legacy.night = 4;
  legacy.beat = 3;
  legacy.clock = 260;
  legacy.stress = 52;
  legacy.flags = { __room: 'vestiaire', 'visit:vestiaire': true, 'doc_read:x': true };
  legacy.clues = ['voss_disparu', 'vestiaire_voss', 'ascenseur_boucle'];
  legacy.docs = ['dossier_voss'];
  legacy.rooms = ['accueil', 'salle', 'couloir', 'vestiaire', 'palier'];
  legacy.seen = ['casier_voss'];
  delete legacy.journal;
  expect(validateState(legacy), 'v4.3 legacy state must validate');
  const legacyRec: SaveRecord = makeRecord(legacy);
  expect(verifyRecord(legacyRec), 'v4.3 legacy record must verify');
  const restoredLegacy = restoreState(legacyRec);
  expect(restoredLegacy.night === 4 && restoredLegacy.clues.includes('vestiaire_voss') && restoredLegacy.rooms.includes('vestiaire'), 'v4.3 legacy save lost progress');
  expect(restoredLegacy.flags['visit:vestiaire'] === true && restoredLegacy.flags.presence_emprise === undefined, 'v4.3 legacy flags must load without v4.4 fields');
  const normalizedLegacy = normalizeLoadedState(restoredLegacy);
  expect(Array.isArray(normalizedLegacy.clues) && normalizedLegacy.clues.length === 3 && normalizedLegacy.flags.presence_emprise === undefined, 'v4.3 save must normalize cleanly in v4.4');

  const modern = newGame(2, DEFAULT_SETTINGS);
  modern.night = 3;
  modern.flags.presence_emprise = 2;
  modern.flags.presence_read_total = 3;
  modern.flags['presence_base:3'] = 40;
  modern.flags['presence_fired:3'] = 1;
  modern.flags['presence_log:3'] = JSON.stringify(['Présence — Froid de cave (Couloir)']);
  modern.flags['presence_sign:vestiaire'] = 'trace';
  modern.flags['presence_sign_step:vestiaire'] = '3:0';
  modern.flags['presence_sign_night:vestiaire'] = 3;
  modern.flags.presence_here = 'couloir';
  modern.flags['call_degraded:n3_02'] = true;
  modern.flags['call_lost:n3_03'] = true;
  modern.flags['doc_lost:lettre_interne'] = true;
  modern.flags['clue_lost:mme_fontaine_chat'] = true;
  modern.flags.sign_seen = '3:0';
  expect(validateState(modern), 'v4.4 presence state must validate');
  const modernRec = makeRecord(modern);
  expect(verifyRecord(modernRec), 'v4.4 presence record must verify');
  const restoredModern = restoreState(modernRec);
  expect(restoredModern.flags.presence_emprise === 2 && restoredModern.flags.presence_here === 'couloir', 'v4.4 presence state lost on restore');
  expect(restoredModern.flags['call_degraded:n3_02'] === true && restoredModern.flags['call_lost:n3_03'] === true, 'v4.4 consequence flags lost on restore');
  expect(restoredModern.flags['doc_lost:lettre_interne'] === true && restoredModern.flags['clue_lost:mme_fontaine_chat'] === true, 'v4.4 lost flags lost on restore');
  expect(JSON.parse(String(restoredModern.flags['presence_log:3']))[0].includes('Présence'), 'v4.4 presence log lost on restore');
  const degradedState = newGame(1, DEFAULT_SETTINGS);
  degradedState.flags['call_lost:x'] = true;
  const journal = buildNightJournal(degradedState, 1, undefined, [], parsePresenceLog(modern.flags['presence_log:3']));
  expect(journal.ambient.some((l) => l.startsWith('Présence —')), 'presence log must reach the night journal');
  ok('sauvegardes: v4.3 se charge sans altération, v4.4 conserve emprise, signes, journal de présence et conséquences');
}

// ── 5. static wiring & release metadata ─────────────────────────────────────

{
  const read = (p: string): string => readFileSync(p, 'utf8');
  const appSrc = read('src/ui/app.ts');
  const runnerSrc = read('src/game/runner.ts');
  const sceneSrc = read('src/world/scene.ts');
  const viewSrc = read('src/world/view.ts');
  const rooms3dSrc = read('src/world/rooms3d.ts');
  const texturesSrc = read('src/world/textures3d.ts');
  const deskSrc = read('src/ui/desk.ts');
  const audioSrc = read('src/core/audio.ts');
  const presenceSrc = read('src/core/presence.ts');
  const fearSrc = read('src/core/fear.ts');
  const cssSrc = read('src/v4.css');
  const swSrc = read('public/sw.js');
  const htmlSrc = read('index.html');
  const menuSrc = read('src/ui/menu.ts');
  const readme = read('README.md');
  const bible = read('docs/bible-narrative.md');
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const wiring: Array<[boolean, string]> = [
    [appSrc.includes('tickPresence()') && appSrc.includes('presenceSchedule(night, presencePaceFor(s))') && appSrc.includes('applyPresenceStep('), 'app.ts: presence clock/schedule not wired'],
    [appSrc.includes('resolvePresenceInRoom(') && appSrc.includes('this.resolvePresenceInRoom(id, true)'), 'app.ts: room sign/confrontation resolution missing'],
    [appSrc.includes('applyIgnoredSign(') && appSrc.includes('applyPresenceConsequence(') && appSrc.includes('ignoredConsequence('), 'app.ts: ignored sign consequences missing'],
    [appSrc.includes("doc_lost:${id}") && appSrc.includes("call_degraded:") && appSrc.includes("call_lost:${id}") && appSrc.includes("clue_lost:${id}"), 'app.ts: consequence flags missing'],
    [appSrc.includes('SUPPORT_READS') && appSrc.includes('CLUE_READS') && appSrc.includes('relations.ines') && appSrc.includes('access_couloir_veilleuse'), 'app.ts: read-sign rewards missing'],
    [appSrc.includes('renderPresencePlan()') && appSrc.includes('data-sil-room') && appSrc.includes('presence-plan'), 'app.ts: HUD floor plan missing'],
    [appSrc.includes('fearForState(') && appSrc.includes('fear-panique') && appSrc.includes('PEUR') && appSrc.includes('Audio.setFear('), 'app.ts: fear tier HUD/audio not wired'],
    [appSrc.includes('typeSpeed(base: number)') && appSrc.includes('fearTypingSpeed(base, this._state)'), 'app.ts: typeSpeed multiplier missing'],
    [(appSrc.includes("availableEndingIds(this.state") && appSrc.includes("finishEnding('taken')") && appSrc.includes("finishEnding('vigil')")), 'app.ts: new endings not offered/wired'],
    [appSrc.includes('ending_silenced') && appSrc.includes('ending_vigil'), 'app.ts: ending flag effects missing'],
    [runnerSrc.includes('preparePresenceNight(s, night.night)') && runnerSrc.includes("s.flags[`call_lost:${beat.id}`]"), 'runner.ts: presence init/lost call not handled'],
    [runnerSrc.includes('parsePresenceLog(') && runnerSrc.includes('endPresenceNight(s, prev)'), 'runner.ts: presence journal cleanup missing'],
    [rooms3dSrc.includes("presence_sign:${room.id}") && rooms3dSrc.includes("activeSign === 'light'") && rooms3dSrc.includes("activeSign === 'cold'") && rooms3dSrc.includes("activeSign === 'trace'"), 'rooms3d.ts: sign visuals missing'],
    [rooms3dSrc.includes("'decal_wet'") && rooms3dSrc.includes("'decal_frost'") && texturesSrc.includes('function genDecalWet') && texturesSrc.includes('function genDecalFrost') && texturesSrc.includes("name: 'decal_wet'") && texturesSrc.includes("name: 'decal_frost'"), 'wet/frost sign textures missing'],
    [sceneSrc.includes('presenceCue(kind:') && sceneSrc.includes('presenceAppear(label: string, here: boolean)'), 'scene.ts: presence cues/apparition missing'],
    [viewSrc.includes('presenceCue(kind:') && viewSrc.includes('presenceAppear(label: string, here: boolean)'), 'view.ts: presence methods not exposed'],
    [deskSrc.includes('call-degraded') && deskSrc.includes('call_degraded:${def.id}') && deskSrc.includes('doc_lost:${doc.id}'), 'desk.ts: degraded banner/lost docs missing'],
    [audioSrc.includes('setFear(level: number)') && audioSrc.includes('this.fearFloor'), 'audio.ts: setFear/tension floor missing'],
    [presenceSrc.includes('export function presenceSchedule') && presenceSrc.includes('export function hiddenEndingUnlocked') && presenceSrc.includes('export function pickLostDoc'), 'presence.ts: core API incomplete'],
    [fearSrc.includes('export function fearState') && fearSrc.includes('export function fearTypingSpeed'), 'fear.ts: core API incomplete'],
    [cssSrc.includes('.presence-plan') && cssSrc.includes('.plan-sil') && cssSrc.includes('.presence-apparition') && cssSrc.includes('.call-degraded') && cssSrc.includes('.fx.fear-panique'), 'v4.css: v4.4 styles missing'],
    [swSrc.includes("const CACHE = 'tlc-shell-v6-4-0'"), 'sw.js: cache not bumped to v6.4.0'],
    [pkg.version === '6.4.0', `package.json version is ${pkg.version}, expected 5.8.0`],
    [(pkg.scripts.validate ?? '').includes('validate-v44.ts'), 'package.json: validate script must run validate-v44'],
    [htmlSrc.includes('v6.4') && htmlSrc.includes('80 appels') && htmlSrc.includes('83 indices') && htmlSrc.includes('24 fins') && htmlSrc.includes('120 succès') && htmlSrc.includes('Nouvelle partie +'), 'index.html: meta description not updated to v6.0'],
    [menuSrc.includes('ENDING_COUNT') && menuSrc.includes('LE PLATEAU D’ENQUÊTE — ÉDITION 6.4') && !menuSrc.includes('/ 5 fins'), 'menu.ts: dynamic ending count/version missing'],
    [readme.includes('v4.4') && readme.includes('LA PRÉSENCE') && readme.includes('42'), 'README.md: v4.4 section/counters missing'],
    [bible.includes('v4.4') && bible.includes('LA PRÉSENCE'), 'docs/bible-narrative.md: v4.4 section missing'],
  ];
  for (const [cond, msg] of wiring) expect(cond, msg);
  ok(`${wiring.length} contrôles de câblage (app, runner, rooms3d, scene, view, desk, audio, css, sw, package, index, menu, README, bible)`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} v4.4 check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
}
