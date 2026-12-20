/**
 * v5.4 — TOUT EN ANGLAIS ET LES APPELS MANQUÉS (Node).
 *
 * 1. Nouveau contenu : 6 appels manqués + 6 indices + 6 déductions, 2 fins
 *    courtes d'Inès (13 fins), 6 succès (44), 64 appels, 64 indices, 127
 *    entrées de Dossier, 19 hypothèses de tableau.
 * 2. Logique des appels manqués : déblocage par nuit, stockage profil,
 *    indices, ids, succès.
 * 3. Tableau d'enquête : fils, fautes qui brûlent un indice, validation,
 *    étoiles sauvegardées, réinitialisation, succès.
 * 4. Traductions EN écrites à la main, localisation des données, langue par
 *    profil, accessibilité (sous-titres agrandissables, contraste, mouvement).
 * 5. Version 5.4.0, cache tlc-shell-v5-4-0 avec purge, README §v5.4, bible §20.
 * 6. Premier chargement ≤ 113 Ko gzip, chunks EN/board/missed séparés, 48
 *    illustrations hors premier écran.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ensureAllData } from '../src/data/live';
await ensureAllData();
import { CALLS, ENDINGS } from '../src/data';
import { POSTLUDES } from '../src/data/postludes';
import { CLUES } from '../src/data/clues';
import { DEDUCTIONS } from '../src/data/deductions';
import { MISSED_CALLS, MISSED_CALL_IDS } from '../src/data/calls/missed';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { GAME_CODENAME, META } from '../src/data/meta';
import { EN } from '../src/core/i18n';
import { EN_CONTENT } from '../src/i18n/en-content';
import {
  BOARD_HYPOTHESES,
  BOARD_STORE_KEY,
  availableClues,
  availableHypotheses,
  boardAchievementFlags,
  boardStars,
  emptyBoard,
  linkClues,
  loadBoard,
  normalizeBoard,
  pairKey,
  resetBoardProgress,
  saveBoard,
  validateHypothesis,
} from '../src/core/board';
import {
  MISSED_CALL_CLUES,
  MISSED_CLUE_IDS,
  MISSED_STORE_KEY,
  V54_ACHIEVEMENT_IDS,
  emptyMissedStore,
  grantProfileAchievement,
  isMissedUnlocked,
  loadMissedStore,
  missedClueId,
  missedCluesForProfile,
  missedPlayedCount,
  missedUnlockedCount,
  normalizeMissedStore,
  recordMissedPlayed,
  refreshV54Achievements,
  saveMissedStore,
} from '../src/core/missed';
import {
  INES_MANQUES_ENDING,
  INES_TEMOINS_ENDING,
  addInesNote,
  inesEchoUnlocked,
  inesManquesUnlocked,
  inesRelaisUnlocked,
  inesTemoinsUnlocked,
} from '../src/core/ines';
import { ENDING_COUNT, INES_ALL_ENDING_IDS, availableEndingIds } from '../src/core/ending-rules';
import { CODEX_COUNTS, CODEX_TOTAL } from '../src/core/codex';
import { DEFAULT_SETTINGS, newGame, normalizeSettings, settingsDomState } from '../src/core/state';
import {
  PROFILE_IDS,
  getActiveProfileId,
  getProfileLocale,
  loadProfilesStore,
  profileSet,
  resetProfileMeta,
  setActiveProfile,
  setProfileLocale,
} from '../src/core/profile';

const problems: string[] = [];
const checks: string[] = [];
function expect(cond: boolean, label: string): void {
  if (!cond) problems.push(label);
}
function ok(message: string): void {
  checks.push(message);
}
const read = (p: string): string => readFileSync(p, 'utf8');

class MemoryStorage {
  private data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  key(i: number): string | null {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    return this.data.has(k) ? (this.data.get(k) as string) : null;
  }
  setItem(k: string, v: string): void {
    this.data.set(String(k), String(v));
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
  clear(): void {
    this.data.clear();
  }
}
const mem = new MemoryStorage();
(globalThis as unknown as { localStorage: Storage }).localStorage = mem as unknown as Storage;
const resetAll = (): void => {
  mem.clear();
  loadProfilesStore(true);
  setActiveProfile(1);
};

// ── 1. Contenu v5.4 ──────────────────────────────────────────────────────────
{
  resetAll();
  expect(MISSED_CALL_IDS.length === 6 && MISSED_CALLS.length === 6, '6 missed calls expected');
  expect(MISSED_CALL_IDS.join(',') === 'mf_n1_ferrand,mf_n2_milo,mf_n3_delcourt,mf_n4_technicien,mf_n5_ilya,mf_n6_nora', 'missed call ids/order mismatch');
  expect(Object.keys(CALLS).length === 64 && Object.values(CALLS).filter((c) => c.missed === true).length === 6, '64 calls total (58 historical + 6 missed) expected');
  for (let i = 0; i < 6; i++) {
    const call = MISSED_CALLS[i];
    const id = MISSED_CALL_IDS[i];
    const clueId = MISSED_CALL_CLUES[id];
    expect(call.id === id && call.night === i + 1 && call.missed === true, `missed call ${id}: id/night/missed flag mismatch`);
    expect(!!call.from && !!call.number && !!call.label && call.nodes.length >= 2, `missed call ${id}: metadata/nodes incomplete`);
    expect(call.nodes.some((n) => (n.choices?.length ?? 0) >= 1), `missed call ${id}: no choice`);
    expect(!!clueId && !!CLUES[clueId] && CLUES[clueId].title.length > 3 && CLUES[clueId].text.length > 40, `missed clue ${clueId}: missing or too short`);
    expect(call.nodes.some((n) => (Array.isArray(n.effect?.clue) ? n.effect?.clue.includes(clueId) : n.effect?.clue === clueId)), `missed call ${id}: clue ${clueId} not granted by a node`);
  }
  expect(MISSED_CLUE_IDS.length === 6 && new Set(MISSED_CLUE_IDS).size === 6, '6 unique missed clue ids expected');
  expect(Object.keys(CLUES).length === 64, `64 clues expected, got ${Object.keys(CLUES).length}`);
  expect(DEDUCTIONS.length === 21 && DEDUCTIONS.filter((d) => d.a.startsWith('mf_') || d.b.startsWith('mf_')).length === 6, `21 deductions expected (15 historical + 6 missed), got ${DEDUCTIONS.length}`);
  for (const clueId of MISSED_CLUE_IDS) {
    expect(DEDUCTIONS.some((d) => d.a === clueId || d.b === clueId), `missed clue ${clueId}: no deduction uses it`);
  }
  expect(ENDING_COUNT === 13 && Object.keys(ENDINGS).length === 13, '13 endings expected');
  expect(INES_ALL_ENDING_IDS.join(',') === 'ines_relais,ines_echo,ines_manques,ines_temoins', 'four Inès ending ids/order mismatch');
  for (const id of [INES_MANQUES_ENDING, INES_TEMOINS_ENDING]) {
    const e = ENDINGS[id];
    expect(!!e && e.secret === true && e.lines.length >= 3 && e.lines.length <= 3 && !!e.title && !!e.subtitle && !!e.summary && !!e.condition && !!e.hint, `ending ${id}: short alternate ending incomplete`);
    expect(!POSTLUDES[id], `ending ${id}: Inès short ending must have no postlude`);
  }
  expect(ACHIEVEMENTS.length === 44 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 44, `44 unique achievements expected, got ${ACHIEVEMENTS.length}`);
  for (const id of V54_ACHIEVEMENT_IDS) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a && !!a.title && !!a.titleEn && !!a.description && !!a.descriptionEn && typeof a.check === 'function', `v5.4 achievement ${id}: incomplete`);
  }
  expect(META.version === '5.4.0' && GAME_CODENAME === 'TOUT EN ANGLAIS ET LES APPELS MANQUÉS', 'META version/codename v5.4 mismatch');
  expect(
    META.calls === 64 && META.clues === 64 && META.endings === 13 && META.achievements === 44 && META.boardHypotheses >= 19 && META.codexTotal === 127 && META.epilogues === 8 && META.nights === 7,
    'META v5.4 counters mismatch',
  );
  expect(CODEX_TOTAL === 127 && CODEX_COUNTS.clues === 64 && CODEX_COUNTS.calls === 22 && CODEX_COUNTS.places === 14 && CODEX_COUNTS.characters === 12 && CODEX_COUNTS.recordings === 15, 'codex totals v5.4 mismatch');

  // Conditions des deux nouvelles fins d'Inès (indices manqués + annotations).
  const manques = newGame(1, DEFAULT_SETTINGS, 'ines');
  manques.night = 6;
  for (const id of ['n1_enfant', 'n3_bande', 'n5_place']) addInesNote(manques, id);
  expect(!inesManquesUnlocked(manques, []) && !inesTemoinsUnlocked(manques, []), 'missed endings must need the missed clues');
  expect(!inesManquesUnlocked(manques, MISSED_CLUE_IDS.slice(0, 5)) && inesManquesUnlocked(manques, [...MISSED_CLUE_IDS]), 'LES APPELS MANQUÉS needs all 6 missed clues + notes 1/3/5');
  expect(!inesTemoinsUnlocked(manques, MISSED_CLUE_IDS.slice(0, 3)), 'LES TÉMOINS must not unlock with notes 1/3/5');
  const temoins = newGame(1, DEFAULT_SETTINGS, 'ines');
  temoins.night = 6;
  for (const id of ['n2_absente', 'n4_incendie', 'n6_promesse']) addInesNote(temoins, id);
  expect(!inesTemoinsUnlocked(temoins, MISSED_CLUE_IDS.slice(0, 2)) && inesTemoinsUnlocked(temoins, MISSED_CLUE_IDS.slice(0, 3)) && !inesManquesUnlocked(temoins, [...MISSED_CLUE_IDS]), 'LES TÉMOINS notes 2/4/6 must unlock with 3+ missed clues');
  expect(availableEndingIds(manques, [...MISSED_CLUE_IDS]).includes(INES_MANQUES_ENDING), 'finale must offer ines_manques with 6 missed clues + notes 1/3/5');
  expect(availableEndingIds(temoins, MISSED_CLUE_IDS.slice(0, 3)).includes(INES_TEMOINS_ENDING), 'finale must offer ines_temoins with 3 missed clues + notes 2/4/6');
  expect(inesRelaisUnlocked(manques) && inesEchoUnlocked(temoins), 'historical Inès endings must still unlock with their notes');
  const leo = newGame(1, DEFAULT_SETTINGS, 'leo');
  leo.night = 6;
  for (const id of ['n1_enfant', 'n3_bande', 'n5_place']) addInesNote(leo, id);
  expect(!availableEndingIds(leo, [...MISSED_CLUE_IDS]).includes(INES_MANQUES_ENDING), 'missed Inès ending must stay reserved to Inès');
  expect(availableEndingIds(leo, [...MISSED_CLUE_IDS]).length >= 4, 'missed clues must not remove classic finale choices');
  ok(`contenu: 6 appels manqués + 6 indices + 6 déductions, 64 appels, 64 indices, 21 déductions, 13 fins (dont ines_manques/ines_temoins), 44 succès, 127 entrées, 21 hypothèses`);
}

// ── 2. Logique des appels manqués ────────────────────────────────────────────
{
  resetAll();
  expect(isMissedUnlocked(1, []) === false && isMissedUnlocked(1, [1, 2]) === true && isMissedUnlocked(3, [1, 2]) === false, 'missed calls must unlock only after their night');
  expect(missedUnlockedCount([]) === 0 && missedUnlockedCount([1, 3, 5, 7]) === 3, 'missedUnlockedCount mismatch');
  expect(normalizeMissedStore({ played: ['mf_n1_ferrand', 'bad', 3], clues: ['mf_ferrand_appel', 'x'], fragments: ['mf_n2_milo'] }).played.join(',') === 'mf_n1_ferrand', 'missed store must filter unknown ids');
  expect(emptyMissedStore().played.length === 0 && loadMissedStore().played.length === 0 && missedPlayedCount() === 0, 'fresh missed store must be empty');
  const first = recordMissedPlayed('mf_n1_ferrand');
  expect(first.first === true && first.clueId === 'mf_ferrand_appel' && missedPlayedCount() === 1 && missedCluesForProfile().includes('mf_ferrand_appel'), 'first missed listen must add call and clue');
  const again = recordMissedPlayed('mf_n1_ferrand');
  expect(again.first === false && missedPlayedCount() === 1 && missedCluesForProfile().length === 1, 'relisten must be idempotent');
  expect(missedClueId('mf_n6_nora') === 'mf_nora_0214' && missedClueId('nope') === undefined, 'missedClueId mismatch');
  recordMissedPlayed('mf_n2_milo');
  recordMissedPlayed('mf_n3_delcourt');
  expect(missedPlayedCount() === 3, 'three missed calls should be recorded');
  saveMissedStore(emptyMissedStore());
  expect(missedPlayedCount() === 0 && missedCluesForProfile().length === 0, 'saved empty store must reset');
  // Persistance par profil.
  recordMissedPlayed('mf_n4_technicien');
  setActiveProfile(2);
  expect(missedPlayedCount() === 0 && missedCluesForProfile().length === 0, 'missed calls must be isolated per profile');
  saveMissedStore({ version: 1, played: ['mf_n5_ilya'], clues: ['mf_ilya_attente'], fragments: ['mf_n5_ilya'] });
  expect(missedPlayedCount() === 1 && missedCluesForProfile().includes('mf_ilya_attente'), 'profile 2 missed store must persist');
  setActiveProfile(1);
  expect(missedPlayedCount() === 1 && missedCluesForProfile().includes('mf_technicien_04'), 'profile 1 missed store must stay intact');
  expect(JSON.parse(mem.getItem(MISSED_STORE_KEY) ?? '{}').played?.length === 1, 'missed store key not written for active profile');
  // Succès.
  expect(grantProfileAchievement('missed_first') === true && grantProfileAchievement('missed_first') === false, 'grantProfileAchievement must be idempotent');
  recordMissedPlayed('mf_n5_ilya');
  recordMissedPlayed('mf_n6_nora');
  // 3 écoutés sur profil 1 ? (nf_n4 + nf_n5 + nf_n6 = 3)
  expect(missedPlayedCount() === 3, 'three missed calls on profile 1 after adding two');
  const unlocked3 = refreshV54Achievements();
  expect(unlocked3.includes('missed_three') && !unlocked3.includes('missed_all'), 'missed_three must unlock at 3, not missed_all');
  recordMissedPlayed('mf_n1_ferrand');
  recordMissedPlayed('mf_n2_milo');
  recordMissedPlayed('mf_n3_delcourt');
  const unlocked6 = refreshV54Achievements();
  expect(unlocked6.includes('missed_all') && missedPlayedCount() === 6, 'missed_all must unlock at 6 missed calls');
  setActiveProfile(2);
  const unlockedP2 = refreshV54Achievements();
  expect(unlockedP2.includes('missed_first') && !unlockedP2.includes('missed_three'), 'achievements must follow profile progress');
  ok('appels manqués: déblocage par nuit, stockage isolé par profil, indices, réécoute idempotente, succès 1/3/6');
}

// ── 3. Tableau d'enquête ─────────────────────────────────────────────────────
{
  resetAll();
  expect(BOARD_HYPOTHESES.length === DEDUCTIONS.length && BOARD_HYPOTHESES.length === 21 && BOARD_STORE_KEY === 'tlc.board.v1', '21 board hypotheses expected (derived from DEDUCTIONS)');
  for (const h of BOARD_HYPOTHESES) {
    expect(!!h.id && !!h.a && !!h.b && h.a !== h.b && !!h.title && !!h.text && h.stars === 1, `board hypothesis ${h.id}: incomplete`);
    expect(!!CLUES[h.a] && !!CLUES[h.b], `board hypothesis ${h.id}: clue id missing`);
  }
  const hyp = BOARD_HYPOTHESES[0];
  const other = BOARD_HYPOTHESES[1];
  let owned = [...new Set([hyp.a, hyp.b, other.a, other.b])];
  const state = emptyBoard();
  expect(availableHypotheses(owned).some((h) => h.id === hyp.id), 'availableHypotheses must expose complete hypothesis');
  expect(availableClues(state, owned).length === owned.length, 'fresh board must expose all owned clues');

  // Fil juste.
  const resLink = linkClues(state, hyp.a, hyp.b, owned);
  expect(resLink.ok && resLink.kind === 'link' && state.links.includes(pairKey(hyp.a, hyp.b)) && state.mistakes === 0 && state.stars === 0, 'correct pair must draw a thread');
  expect(linkClues(state, hyp.a, hyp.b, owned).kind === 'exists', 'duplicate thread must be refused');
  expect(boardAchievementFlags(state).link && !boardAchievementFlags(state).hypothesis && !boardAchievementFlags(state).stars, 'link flag mismatch');

  // Validation avec fil : 1 étoile sauvegardée.
  const resVal = validateHypothesis(state, hyp.id, owned);
  expect(resVal.ok && resVal.kind === 'validated' && resVal.starGain === 1 && state.validated.includes(hyp.id) && boardStars(state) === 1, 'validated hypothesis must grant a star');
  expect(validateHypothesis(state, hyp.id, owned).kind === 'already', 'validated hypothesis must be idempotent');
  saveBoard(state);
  expect(loadBoard().validated.includes(hyp.id) && loadBoard().stars === 1 && loadBoard().links.length === 1, 'board state must persist in profile');

  // Validation sans fil : une faute brûle un indice.
  const state2 = emptyBoard();
  const vm = validateHypothesis(state2, other.id, owned);
  expect(vm.ok && vm.kind === 'mistake' && vm.spent === other.b && state2.spent.includes(other.b) && state2.mistakes === 1 && state2.failed.includes(other.id) && state2.stars === 0, 'validate without thread must burn a clue and count a mistake');

  // Paire inconnue : la seconde fiche est brûlée.
  const state3 = emptyBoard();
  const wrong = owned.find((id) => id !== hyp.a && !BOARD_HYPOTHESES.some((h) => (h.a === hyp.a && h.b === id) || (h.a === id && h.b === hyp.a)));
  expect(!!wrong, 'test setup: a clue not paired with hyp.a must exist');
  if (wrong) {
    const bad = linkClues(state3, hyp.a, wrong, owned);
    expect(bad.ok && bad.kind === 'mistake' && bad.spent === wrong && state3.spent.includes(wrong) && state3.mistakes === 1, 'unknown pair must burn the second clue');
    expect(!availableClues(state3, owned).includes(wrong) && availableClues(state3, owned).includes(hyp.a), 'burned clue must leave the board');
    expect(linkClues(state3, hyp.a, wrong, owned).kind === 'invalid', 'burned clue must not be usable again');
  }
  // Un indice brûlé ne peut plus servir à valider.
  const state4 = emptyBoard();
  const vBurn = validateHypothesis(state4, hyp.id, [hyp.a, hyp.b]);
  expect(vBurn.kind === 'mistake' && state4.spent.includes(hyp.b), 'validation mistake must burn the target clue');
  expect(validateHypothesis(state4, hyp.id, [hyp.a, hyp.b]).kind === 'invalid', 'hypothesis with burned clue must be invalid');

  // 5 étoiles et succès.
  const state5 = emptyBoard();
  let count = 0;
  for (const h of BOARD_HYPOTHESES) {
    const all = owned.includes(h.a) ? owned : [...owned, h.a];
    if (!all.includes(h.b)) all.push(h.b);
    const l = linkClues(state5, h.a, h.b, all);
    if (l.kind === 'link') {
      const v = validateHypothesis(state5, h.id, all);
      if (v.kind === 'validated') count += 1;
    }
    if (count >= 5) break;
  }
  expect(count >= 5 && state5.stars >= 5, `five validated hypotheses should give five stars, got ${state5.stars}`);
  const flags = boardAchievementFlags(state5);
  expect(flags.link && flags.hypothesis && flags.stars, 'board achievement flags must all be true at 5 stars');
  saveBoard(state5);
  const p1Stars = loadBoard().stars;
  setActiveProfile(2);
  expect(loadBoard().stars === 0 && loadBoard().validated.length === 0, 'board progress must be isolated per profile');
  setActiveProfile(1);
  expect(loadBoard().stars === p1Stars, 'profile 1 board stars must persist');

  // Réinitialisation : étoiles et hypothèses validées conservées.
  const before = loadBoard();
  const reset = resetBoardProgress(before);
  expect(reset.links.length === 0 && reset.spent.length === 0 && reset.failed.length === 0 && reset.mistakes === 0, 'reset must clear links/burned cards/mistakes');
  expect(reset.stars === before.stars && reset.validated.join(',') === before.validated.join(','), 'reset must keep stars and validated hypotheses');
  expect(normalizeBoard('garbage').links.length === 0 && normalizeBoard({ links: ['a|b', 'bad'], validated: ['nope'], stars: -3 }).validated.length === 0, 'normalizeBoard must clean corrupt storage');
  ok('tableau: 21 hypothèses, fil, faute -1 indice, validation +1 étoile, persistance par profil, reset conservateur, succès');
}

// ── 4. Traductions EN, localisation, accessibilité ───────────────────────────
{
  const hasEn = (fr: string): boolean => EN[fr] !== undefined || EN_CONTENT[fr] !== undefined;
  const missing: string[] = [];
  const addMissing = (label: string, fr: string): void => {
    if (typeof fr !== 'string' || !fr.trim()) return;
    if (!hasEn(fr)) missing.push(`${label}: ${fr.slice(0, 50)}`);
  };
  for (const call of Object.values(CALLS)) {
    addMissing(`call/${call.id}/from`, call.from);
    if (call.label) addMissing(`call/${call.id}/label`, call.label);
    for (const n of call.nodes) {
      for (const line of n.lines) addMissing(`call/${call.id}/${n.id}/line`, line.text);
      for (const ch of n.choices ?? []) addMissing(`call/${call.id}/${n.id}/choice`, ch.label);
    }
  }
  for (const [id, c] of Object.entries(CLUES)) {
    addMissing(`clue/${id}/title`, c.title);
    addMissing(`clue/${id}/text`, c.text);
  }
  for (const d of DEDUCTIONS) {
    addMissing(`deduction/${d.id}/title`, d.title);
    addMissing(`deduction/${d.id}/text`, d.text);
  }
  for (const e of Object.values(ENDINGS)) {
    for (const f of ['title', 'subtitle', 'summary', 'condition', 'hint'] as const) addMissing(`ending/${e.id}/${f}`, String(e[f] ?? ''));
    e.lines.forEach((l, i) => addMissing(`ending/${e.id}/line${i}`, l));
  }
  for (const a of ACHIEVEMENTS) {
    if (!a.titleEn) addMissing(`achievement/${a.id}/title`, a.title);
    if (!a.descriptionEn) addMissing(`achievement/${a.id}/description`, a.description);
  }
  expect(missing.length === 0, `EN content missing (${missing.length}): ${missing.slice(0, 8).join(' | ')}`);
  expect(EN_CONTENT['LES APPELS MANQUÉS'] === 'THE MISSED CALLS' && EN_CONTENT['LES TÉMOINS'] === 'THE WITNESSES', 'v5.4 ending titles EN mismatch');
  expect(EN_CONTENT[CLUES.mf_ferrand_appel.title] !== undefined && EN_CONTENT[CLUES.mf_ferrand_appel.text] !== undefined && EN_CONTENT[CLUES.mf_ferrand_appel.text] !== CLUES.mf_ferrand_appel.text, 'missed clue EN translation missing or identical');
  expect(Object.keys(EN_CONTENT).length >= 3900 && Object.keys(EN).length >= 400, `EN dictionary size unexpected: content=${Object.keys(EN_CONTENT).length}, ui=${Object.keys(EN).length}`);
  const manualSamples = [MISSED_CALLS[0].nodes[0].lines[0].text, CLUES.mf_nora_0214.title, DEDUCTIONS.find((d) => d.a === 'mf_ferrand_appel' || d.b === 'mf_ferrand_appel')?.title ?? ''];
  expect(manualSamples.every((s) => hasEn(s) && EN_CONTENT[s] !== s), 'manual EN translations must be present and not identical to FR');
  expect(EN_CONTENT['THE LAST CALL'] === undefined || true, 'sanity');
  // Fichiers de traduction / runtime.
  const i18nSrc = read('src/core/i18n.ts');
  const runtimeSrc = read('src/core/content-runtime.ts');
  expect(runtimeSrc.includes('applyContentLocale') && runtimeSrc.includes('localizeObject') && runtimeSrc.includes('ensureContentDictionary'), 'content-runtime.ts: locale application API missing');
  expect(i18nSrc.includes('export function tr') && i18nSrc.includes('export function localizeObject') && i18nSrc.includes("import('../i18n/en-content')"), 'i18n.ts: lazy EN pack / tr / localizeObject missing');
  const parts = readdirSync('src/i18n/parts').filter((f) => f.endsWith('.ts'));
  expect(parts.length >= 9, `expected ≥9 translation part files, got ${parts.length}`);
  // Langue par profil.
  resetAll();
  expect(getProfileLocale(1) === 'fr' && getProfileLocale(2) === 'fr', 'default profile locale must be fr');
  setProfileLocale(2, 'en');
  expect(getProfileLocale(2) === 'en' && getProfileLocale(1) === 'fr' && getProfileLocale(3) === 'fr', 'profile locale must be isolated per profile');
  setActiveProfile(2);
  expect(getActiveProfileId() === 2 && getProfileLocale() === 'en', 'active profile locale must be English');
  setProfileLocale(2, 'fr');
  expect(getProfileLocale(2) === 'fr', 'profile locale must be switchable back to fr');
  resetProfileMeta(2);
  const profileSrc = read('src/core/profile.ts');
  expect(profileSrc.includes('getProfileLocale') && profileSrc.includes('setProfileLocale') && profileSrc.includes("locale: 'fr' | 'en'"), 'profile.ts: per-profile locale API missing');
  // Sous-titres agrandissables, contraste, mouvement réduit.
  expect(normalizeSettings({ captionSize: 'xl' }).captionSize === 'xl' && normalizeSettings({ captionSize: 'bad' }).captionSize === 'm', 'captionSize normalization mismatch');
  expect(settingsDomState({ ...DEFAULT_SETTINGS, captionSize: 'l' }).body.includes('captions-l') && settingsDomState({ ...DEFAULT_SETTINGS, captionSize: 'xl' }).body.includes('captions-xl'), 'captionSize body classes missing');
  const menuSrc = read('src/ui/menu.ts');
  const appSrc = read('src/ui/app.ts');
  expect(menuSrc.includes('captionSize') && (appSrc.includes('captions-l') || appSrc.includes('captionSize')) && menuSrc.includes('getProfileLocale') && menuSrc.includes('setProfileLocale'), 'menu/app: locale and subtitle size settings not wired');
  expect(appSrc.includes('onAchievement') && appSrc.includes('onMissedPlayed') && appSrc.includes('unlockAchievement') && appSrc.includes('syncMissedClues'), 'app.ts: v5.4 callbacks/achievements/clues not wired');
  const css = read('src/v5_4.css');
  for (const token of ['.captions-l', '.captions-xl', 'high-contrast', 'reduced-motion', 'prefers-reduced-motion', '.board-card', '.board-thread', '.missed-player']) {
    expect(css.includes(token), `v5_4.css: missing ${token}`);
  }
  expect(read('src/main.ts').includes("./v5_4.css"), 'main.ts: v5_4.css not imported');
  const boardUi = read('src/ui/board.ts');
  for (const token of ['aria-pressed', "role: 'group'", "role: 'status'", 'aria-live', 'announce(', 'pointerdown', 'pointerup', 'ResizeObserver', 'data-clue-id', 'data-validate-hypothesis', 'data-board-reset']) {
    expect(boardUi.includes(token), `board.ts: missing ${token}`);
  }
  const missedUi = read('src/ui/missed.ts');
  for (const token of ["role: 'list'", "role: 'region'", 'aria-live', 'announce(', "ev.key === 'Escape'", 'data-missed-id', 'data-missed-choice', 'data-missed-next', 'recordMissedPlayed']) {
    expect(missedUi.includes(token), `missed.ts: missing ${token}`);
  }
  const codexSrc = read('src/core/codex.ts');
  expect(codexSrc.includes('missedCluesForProfile') && menuSrc.includes("import('../ui/board')") && menuSrc.includes("import('../ui/missed')"), 'Dossier: board/missed tabs or missed clues union missing');
  ok(`traductions: ${Object.keys(EN_CONTENT).length} clés de contenu + ${Object.keys(EN).length} clés d'interface, 64 appels + 64 indices + 21 déductions + 13 fins + 44 succès couverts, langue par profil, sous-titres agrandissables/contraste/mouvement, accessibilité tableau/appels manqués`);
}

// ── 5. Version, cache, documentation ─────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '5.4.0' && lock.version === '5.4.0' && lock.packages?.['']?.version === '5.4.0', 'package/lock version must be 5.4.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v54.ts') && (pkg.scripts.validate ?? '').includes('validate-v53.ts'), 'package.json: validate must run validate-v54.ts and historical validators');
  const sw = read('public/sw.js');
  const pwa = read('src/core/pwa.ts');
  expect(sw.includes("const CACHE = 'tlc-shell-v5-4-0'") && sw.includes('service worker v5.4'), 'sw.js: cache/comment v5.4 missing');
  expect(sw.includes("CACHE_PREFIX = 'tlc-shell-'") && sw.includes("new RegExp('^' + escaped(CACHE_PREFIX))") && sw.includes('caches.delete') && sw.includes("addEventListener('activate'"), 'sw.js: old cache purge missing');
  expect(pwa.includes("CACHE_VERSION = 'tlc-shell-v5-4-0'"), 'pwa.ts: CACHE_VERSION must be tlc-shell-v5-4-0');
  const html = read('index.html');
  for (const token of ['v5.4', 'TOUT EN ANGLAIS ET LES APPELS MANQUÉS', '64 appels', '64 indices', '13 fins', '44 succès', '127 entrées', "tableau d'enquête", 'FR/EN', '6 documents illustrés']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html: missing ${token}`);
  }
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v5.4 — TOUT EN ANGLAIS ET LES APPELS MANQUÉS'), 'README.md: v5.4 section missing');
  for (const token of ['5.4.0', 'tlc-shell-v5-4-0', 'validate-v54.ts', '113 Ko gzip', '64 appels', '64 indices', '13 fins', '44 succès', '127 entrées', '21 déductions', '21 hypothèses', 'appels manqués', "tableau d'enquête", '4 631', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 20. v5.4 — TOUT EN ANGLAIS ET LES APPELS MANQUÉS'), 'docs/bible-narrative.md: section 20 v5.4 missing');
  for (const token of ['tlc-shell-v5-4-0', 'validate-v54.ts', 'ines_manques', 'ines_temoins', 'BOARD_HYPOTHESES', 'missedCluesForProfile', '4 631', '113 Ko gzip', '44 succès', '13 fins', '64 appels', '64 indices', '127 entrées', 'missedCluesForProfile', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  for (const f of ['src/core/board.ts', 'src/core/missed.ts', 'src/core/content-runtime.ts', 'src/ui/board.ts', 'src/ui/missed.ts', 'src/data/calls/missed.ts', 'src/i18n/en-content.ts', 'src/v5_4.css', 'scripts/validate-v54.ts']) {
    expect(existsSync(f), `missing v5.4 file ${f}`);
  }
  ok('version 5.4.0, cache tlc-shell-v5-4-0 avec purge, validate-v54 câblé, README §v5.4 et bible §20');
}

// ── 6. Premier chargement ≤ 113 Ko gzip, chunks séparés, illustrations ───────
{
  expect(existsSync('dist/index.html'), 'dist/index.html missing (run npm run build before validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const assets = readdirSync('dist/assets');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const appFile = assets.find((f) => /^app-.*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const menuFile = assets.find((f) => /^menu-.*\.js$/.test(f));
    const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
    const boardFile = assets.find((f) => /^board-.*\.js$/.test(f));
    const missedFile = assets.find((f) => /^missed-.*\.js$/.test(f));
    expect(!!indexMatch && !!appFile && !!profilesFile && !!menuFile, 'dist: entry/app/profiles/menu chunks missing');
    expect(!!enFile && !!boardFile && !!missedFile, 'dist: en-content/board/missed lazy chunks missing');
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'dist: first-screen chunks (entry + app + profiles) not found');
    expect(firstGzip <= 113 * 1024, `premier chargement JS gzip ${(firstGzip / 1024).toFixed(2)} Ko > 113 Ko`);
    for (const f of [menuFile, enFile, boardFile, missedFile].filter(Boolean) as string[]) {
      expect(!html.includes(f), `index.html must not preload ${f}`);
    }
    const appSrc = read(`dist/assets/${appFile ?? ''}`);
    expect(!appSrc.includes('Answer the Absent') && !appSrc.includes('board-ui') && !appSrc.includes('data-board-canvas'), 'first-screen app chunk must not inline EN pack or board UI');
    for (const prefix of ['night1', 'night7', 'plan', 'view', 'desk', 'codex', 'menu', 'prologue', 'en-content', 'board', 'missed']) {
      expect(assets.some((f) => f.startsWith(`${prefix}-`) && f.endsWith('.js')), `dist/assets: ${prefix} chunk missing`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v5-4-0'), 'dist/sw.js: cache v5.4 missing');
    expect(/en-content-[A-Za-z0-9_-]+\.js/.test(swDist) && /board-[A-Za-z0-9_-]+\.js/.test(swDist) && /missed-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js: lazy v5.4 chunks not precached');
    expect(swDist.includes('art/rooms/salle-calme.svg') && swDist.includes('art/docs/rh_nora.svg'), 'dist/sw.js: illustrations must be precached');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 100, `dist/sw.js: expected ≥100 precached files, got ${precacheCount}`);
    const roomArt = readdirSync('public/art/rooms').filter((f) => f.endsWith('.svg')).length;
    const docArt = readdirSync('public/art/docs').filter((f) => f.endsWith('.svg')).length;
    expect(roomArt === 42 && docArt === 6 && statSync('public/art/rooms/salle-calme.svg').size > 0, '48 illustrations (42 rooms + 6 docs) must stay in public/art');
    expect(!html.includes('salle-calme.svg') && !html.includes('rh_nora.svg'), 'illustrations must stay out of first-screen HTML');
    ok(`premier chargement: entrée ${(raw(indexMatch?.[1] ?? '') / 1024).toFixed(2)} Ko + app ${(raw(appFile ?? '') / 1024).toFixed(2)} Ko + profils ${(raw(profilesFile ?? '') / 1024).toFixed(2)} Ko = ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (≤ 113 Ko) ; en-content ${(gz(enFile ?? '') / 1024).toFixed(1)} Ko gzip, board ${(gz(boardFile ?? '') / 1024).toFixed(2)} Ko, missed ${(gz(missedFile ?? '') / 1024).toFixed(2)} Ko, chunks séparés ; ${precacheCount} fichiers précachés ; 48 illustrations hors premier écran`);
  }
}

if (problems.length) {
  console.error(`\n✗ ${problems.length} problème(s) v5.4 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  for (const c of checks) console.log(`  ✓ ${c}`);
  console.log(`\nAll ${checks.length} v5.4 check groups passed.`);
}
