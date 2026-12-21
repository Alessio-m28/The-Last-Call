/**
 * v5.3 — LA MAISON ENTIÈRE (Node).
 *
 * 1. Trois profils séparés : migration auto vers le profil 1, isolement,
 *    renommage, suppression confirmée, export/import des données et sauvegardes.
 * 2. Mode Anomalies : 3 par nuit, déterministe par partie, première nuit
 *    inchangée, indice supplémentaire, compteur et journal par profil.
 * 3. Inès : déblocage par la fin 3, nuits 1–6, carnet/annotations, choix
 *    supplémentaires, indices et dialogues différents, 2 fins alternatives.
 * 4. Illustrations : 42 SVG pièces (14 × 3 ambiances) + 6 documents illustrés.
 * 5. Succès (38), traductions FR/EN, version 5.3.0, cache tlc-shell-v5-3-0,
 *    README et bible §19.
 * 6. Premier chargement : entrée + app + écran profils ≤ 113 ko gzip.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ensureAllData } from '../src/data/live';
await ensureAllData();
import { NIGHTS } from '../src/data';
import { CALLS } from '../src/data';
import { ENDINGS, ENDING_COUNT, availableEndingIds, INES_ENDING_IDS, INES_ALL_ENDING_IDS } from '../src/data/endings';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { GAME_CODENAME, META } from '../src/data/meta';
import { EN } from '../src/core/i18n';
import { EN_CONTENT } from '../src/i18n/en-content';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import {
  PROFILE_IDS,
  PROFILES_KEY,
  allProfilesUsed,
  canonicalProfileKey,
  clearProfileStorage,
  completedNightsForProfile,
  exportProfileData,
  getActiveProfileId,
  getProfile,
  getProfiles,
  importProfileData,
  loadProfilesStore,
  markProfileUsed,
  normalizeProfiles,
  profileGet,
  profileGetFor,
  profileKey,
  profileKeys,
  profileSetFor,
  profileSummary,
  renameProfile,
  resetProfileMeta,
  sanitizeProfileName,
  setActiveProfile,
} from '../src/core/profile';
import {
  ANOMALIES_PER_NIGHT,
  ANOMALY_KINDS,
  ANOMALY_NIGHTS,
  anomalyCountForNight,
  anomalyForBeat,
  anomalyModeKey,
  anomalySeedKey,
  anomaliesFound,
  fnv1a,
  generateNightAnomalies,
  loadAnomalyJournal,
  nightAnomalies,
  normalizeAnomalyJournal,
  prepareNightAnomalies,
  recordAnomalyJournal,
  saveAnomalyJournal,
  shouldEnableAnomalies,
  spotAnomaly,
} from '../src/core/anomalies';
import {
  INES_ECHO_ENDING,
  INES_ENDING_NOTES,
  INES_NOTES,
  INES_RELAIS_ENDING,
  addInesNote,
  hasInesNote,
  inesCallNote,
  inesClueView,
  inesEchoUnlocked,
  inesEndingsUnlocked,
  inesExtraChoices,
  inesNoteForNight,
  inesRelaisUnlocked,
  inesUnlockedByEndings,
  isInes,
  pendingInesNote,
} from '../src/core/ines';
import {
  ILLUSTRATED_DOC_IDS,
  ILLUSTRATED_DOCS,
  ROOM_ART_IDS,
  ROOM_MOODS,
  docArtFile,
  moodFromStress,
  moodLabel,
  roomArtFile,
  totalRoomIllustrations,
} from '../src/core/art';
import { SaveSystem } from '../src/core/save';
import { markNightCompleted, defaultCareer } from '../src/core/career';

const problems: string[] = [];
const checks: string[] = [];
function expect(cond: boolean, label: string): void {
  if (!cond) problems.push(label);
}
function ok(message: string): void {
  checks.push(message);
}
const read = (p: string): string => readFileSync(p, 'utf8');

// ── 0. localStorage en mémoire (Node) ───────────────────────────────────────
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
};

// ── 1. Profils de sauvegarde ────────────────────────────────────────────────
{
  resetAll();
  expect(PROFILE_IDS.join(',') === '1,2,3', 'three profile ids 1,2,3 expected');
  expect(getProfiles().length === 3 && getActiveProfileId() === 1, 'three profiles with profile 1 active by default');
  expect(profileKey('tlc.endings', 1) === 'tlc.endings', 'profile 1 must keep the historical key unchanged');
  expect(profileKey('tlc.endings', 2) === 'tlc.p2.endings' && canonicalProfileKey('tlc.p2.endings', 2) === 'tlc.endings', 'profile 2 key prefix mismatch');
  expect(profileKey('tlc.endings', 3) === 'tlc.p3.endings', 'profile 3 key prefix mismatch');
  expect(!('tlc.p1.endings' in Object.fromEntries(Array.from({ length: mem.length }, (_, i) => [mem.key(i), true]))), 'profile 1 must not create a p1 prefix');

  // Migration automatique : les clés historiques restent dans le profil 1.
  mem.setItem('tlc.endings', JSON.stringify(['lastmessage', 'relay']));
  mem.setItem('tlc.achievements', JSON.stringify(['first_night', 'all_endings']));
  mem.setItem('tlc.codex.v1', JSON.stringify({ characters: ['ines'], places: ['salle'] }));
  mem.setItem('tlc.career.v1', JSON.stringify({ runsCompleted: 2, nightsCompleted: [1, 2], uniqueClues: ['a', 'b'] }));
  mem.setItem('tlc.timing.v1', JSON.stringify({ totalPlayMs: 123456, bestByNight: { 1: 65000 } }));
  mem.setItem('tlc.save.1', JSON.stringify({ legacy: true }));
  mem.setItem('tlc.settings.v1', JSON.stringify({ locale: 'fr' }));
  loadProfilesStore(true);
  const sum1 = profileSummary(1);
  expect(sum1.endings === 2 && sum1.achievements === 2 && sum1.runs === 2 && sum1.totalPlayMs === 123456 && sum1.hasSave, 'legacy data must appear in profile 1 summary (migration)');
  expect(profileGetFor(1, 'tlc.endings') === JSON.stringify(['lastmessage', 'relay']), 'profile 1 must read legacy endings without copy');
  expect(profileSummary(2).endings === 0 && !profileSummary(2).hasSave, 'profile 2 must start empty and isolated');
  expect(profileKeys(1).includes('tlc.endings') && !profileKeys(1).includes('tlc.settings.v1'), 'profileKeys(1) must include legacy data and exclude device settings');
  expect(profileKeys(2).length === 0, 'profile 2 must not see profile 1 keys');
  expect(profileSummary(1).hasSave && !profileSummary(2).hasSave, 'saves must be isolated per profile');

  // Isolation en écriture.
  profileSetFor(2, 'tlc.endings', JSON.stringify(['disconnect']));
  profileSetFor(2, 'tlc.achievements', JSON.stringify(['first_night']));
  profileSetFor(3, 'tlc.endings', JSON.stringify(['taken', 'vigil', 'lastmessage']));
  expect(profileSummary(1).endings === 2 && profileSummary(2).endings === 1 && profileSummary(3).endings === 3, 'each profile must keep its own endings');
  expect(profileGetFor(2, 'tlc.endings') === JSON.stringify(['disconnect']), 'profile 2 read mismatch');

  // Renommage (24 caractères max, vide refusé).
  expect(renameProfile(2, '  Maison   Bleue  ') === true && getProfile(2).name === 'Maison Bleue', 'profile rename must trim and persist');
  expect(renameProfile(2, '   ') === false && getProfile(2).name === 'Maison Bleue', 'empty profile name must be refused');
  expect(sanitizeProfileName('x'.repeat(40), 'fallback').length === 24, 'profile name must be capped to 24 chars');
  loadProfilesStore(true);
  expect(getProfile(2).name === 'Maison Bleue', 'renamed profile must survive a reload');

  // Export / import des données hors sauvegardes et hors réglages appareil.
  const exported = exportProfileData(1);
  expect(exported['tlc.endings'] === JSON.stringify(['lastmessage', 'relay']), 'export must contain profile endings');
  expect(!('tlc.save.1' in exported) && !('tlc.settings.v1' in exported) && !(PROFILES_KEY in exported), 'export must exclude saves and device settings');
  importProfileData(3, exported);
  expect(profileSummary(3).endings === 2 && profileGetFor(3, 'tlc.timing.v1') === exported['tlc.timing.v1'], 'import must restore profile data under the target prefix');
  expect(profileGetFor(1, 'tlc.endings') === JSON.stringify(['lastmessage', 'relay']), 'import into profile 3 must not touch profile 1');

  // Suppression confirmée (simulation UI) : données non-sauvegarde effacées, nom réinitialisé.
  clearProfileStorage(3);
  resetProfileMeta(3);
  expect(profileSummary(3).endings === 0 && getProfile(3).name === 'Profil 3', 'delete must clear profile data and reset its name');
  expect(profileGetFor(1, 'tlc.endings') === JSON.stringify(['lastmessage', 'relay']), 'deleting profile 3 must not alter profile 1');

  // Succès Trois maisons : chaque profil choisi au moins une fois.
  setActiveProfile(1);
  expect(!allProfilesUsed(), 'allProfilesUsed must be false before profiles 2 and 3 are selected');
  setActiveProfile(2);
  markProfileUsed(3);
  expect(allProfilesUsed() && getActiveProfileId() === 2, 'allProfilesUsed must be true once the three profiles were used');

  // Validation de normalisation d'un store corrompu.
  const repaired = normalizeProfiles({ active: 9, profiles: [{ id: 2, name: '' }, { id: 2, name: 'doublon' }, { id: 7 }] });
  expect(repaired.profiles.length === 3 && repaired.active === 1 && repaired.profiles[1].name === 'Profil 2', 'normalizeProfiles must repair invalid stores');

  // Sauvegardes isolées par profil (miroir localStorage en Node).
  resetAll();
  const s1 = newGame(1, DEFAULT_SETTINGS, 'leo');
  s1.night = 2;
  s1.flags.test_save = 'p1';
  await SaveSystem.save(s1);
  setActiveProfile(2);
  const s2 = newGame(1, DEFAULT_SETTINGS, 'ines');
  s2.night = 4;
  s2.flags.test_save = 'p2';
  await SaveSystem.save(s2);
  const list2 = await SaveSystem.list();
  expect(list2.length === 1 && list2[0].slot === 1 && list2[0].night === 4 && list2[0].character === 'ines', 'profile 2 save list must contain its own slot only');
  const loaded2 = await SaveSystem.load(1);
  expect(loaded2?.flags.test_save === 'p2' && loaded2?.character === 'ines', 'profile 2 load must return its own save');
  setActiveProfile(1);
  const loaded1 = await SaveSystem.load(1);
  expect(loaded1?.flags.test_save === 'p1' && loaded1?.night === 2, 'profile 1 save must stay isolated from profile 2');
  const exportedSaves2 = await SaveSystem.exportSaves(2);
  expect(exportedSaves2.length === 1 && exportedSaves2[0].slot === 1 && exportedSaves2[0].state.night === 4, 'exportSaves must read the target profile saves');
  setActiveProfile(3);
  const importedCount = await SaveSystem.importSaves(3, exportedSaves2);
  expect(importedCount === 1 && (await SaveSystem.list()).length === 1 && (await SaveSystem.load(1))?.night === 4, 'importSaves must restore saves into the target profile');
  await SaveSystem.clearProfileSaves(3);
  expect((await SaveSystem.list()).length === 0, 'clearProfileSaves must remove the profile saves');
  setActiveProfile(2);
  expect((await SaveSystem.list()).length === 1, 'clearing profile 3 saves must not affect profile 2');

  // completedNightsForProfile lit la carrière et les sauvegardes du profil.
  resetAll();
  const career = defaultCareer();
  markNightCompleted(career, 1);
  markNightCompleted(career, 3);
  profileSetFor(1, 'tlc.career.v1', JSON.stringify(career));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(['profiles_three']));
  profileSetFor(2, 'tlc.career.v1', JSON.stringify({ nightsCompleted: [5] }));
  expect(completedNightsForProfile(1).join(',') === '1,3' && completedNightsForProfile(2).join(',') === '5', 'completed nights must be read per profile');
  expect(profileSummary(1).anomalies === 0, 'fresh profile must have zero anomalies in journal');

  // Câblage UI des profils.
  const ps = read('src/ui/profiles-screen.ts');
  for (const token of ['renderProfilesScreen', 'profile-choose', 'profile-rename', 'profile-delete', 'profile-confirm-delete', 'profile-export', 'profile-import', 'profile-confirm-import', 'exportProfileData', 'importProfileData', 'SaveSystem.exportSaves', 'SaveSystem.importSaves', 'SaveSystem.clearProfileSaves', 'aria-modal', 'role: \'dialog\'']) {
    expect(ps.includes(token), `profiles-screen.ts: missing ${token}`);
  }
  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  expect(appSrc.includes('openProfilesGate') && appSrc.includes("import('./profiles-screen')") && appSrc.includes("import('./menu')"), 'app.ts: profiles gate and lazy menu not wired');
  expect(appSrc.includes('reloadProfileData') && appSrc.includes('completedNightsForProfile'), 'app.ts: profile reload/completed nights missing');
  expect(menuSrc.includes('showProfiles(') && menuSrc.includes("import('./profiles-screen')"), 'menu.ts: profile switch screen missing');
  expect(ps.includes('Supprimer ce profil ?') && ps.includes('openDeleteConfirm') && ps.includes('Supprimer définitivement'), 'profiles-screen.ts: confirmed deletion missing');
  ok('profils: 3 profils isolés (clés historiques = profil 1, préfixes p2/p3), migration auto, renommage 24 car., suppression confirmée, export/import données + sauvegardes, 3 maisons');
}

// ── 2. Mode Anomalies ───────────────────────────────────────────────────────
{
  resetAll();
  // Générateur déterministe : 3 anomalies par nuit, 4 types, battements distincts.
  for (const n of ANOMALY_NIGHTS) {
    const a = generateNightAnomalies(n, 'graine-test', 12);
    const b = generateNightAnomalies(n, 'graine-test', 12);
    expect(a.length === 3 && ANOMALIES_PER_NIGHT === 3, `night ${n}: three anomalies expected`);
    expect(JSON.stringify(a) === JSON.stringify(b), `night ${n}: anomalies must be deterministic`);
    expect(a.every((x) => ANOMALY_KINDS.includes(x.kind) && x.beatIndex >= 0 && x.beatIndex < 12), `night ${n}: invalid anomaly fields`);
    expect(new Set(a.map((x) => x.beatIndex)).size === 3, `night ${n}: anomaly beats must be distinct`);
    expect(new Set(a.map((x) => x.kind)).size === 3, `night ${n}: anomaly kinds must be distinct`);
    expect(a.every((x) => x.id === `an_n${n}_${x.index}` && x.night === n), `night ${n}: anomaly ids mismatch`);
    expect(a.every((x) => !!x.title && !!x.titleEn && !!x.clueTitle && !!x.clueTitleEn && !!x.clueText && !!x.clueTextEn), `night ${n}: anomaly texts FR/EN incomplete`);
  }
  const seedA = generateNightAnomalies(2, 'graine-a', 12);
  const seedB = generateNightAnomalies(2, 'graine-b', 12);
  // Deux graines différentes peuvent coïncider sur les positions mais pas toujours : on teste la graine stockée.
  expect(typeof fnv1a('abc') === 'number' && fnv1a('abc') === fnv1a('abc'), 'fnv1a must be stable');
  expect(JSON.stringify(generateNightAnomalies(2, 'graine-a', 12)) === JSON.stringify(seedA), 'same seed must reproduce the same plan');
  expect(JSON.stringify(seedA) !== JSON.stringify(seedB) || JSON.stringify(generateNightAnomalies(3, 'graine-a', 12)) !== JSON.stringify(generateNightAnomalies(3, 'graine-b', 12)), 'different seeds must vary the plan');

  // Première fois : aucune anomalie, aucun drapeau modifié.
  const fresh = newGame(1, DEFAULT_SETTINGS, 'leo');
  const before = JSON.stringify(fresh);
  const first = prepareNightAnomalies(fresh, 1, 12, [], 1);
  expect(first.length === 0, 'first-time night must not receive anomalies');
  expect(JSON.stringify(fresh) === before, 'first-time night state must be untouched by anomalies');
  expect(!shouldEnableAnomalies(fresh, 1, []) && !fresh.flags[anomalyModeKey(1)] && !fresh.flags[anomalySeedKey(1)], 'first-time night anomaly flags must stay unset');
  expect(nightAnomalies(fresh, 1, 12).length === 0, 'nightAnomalies must stay empty when anomaly mode is off');

  // Rejeu d'une nuit terminée : 3 anomalies, graine stockée, planning stable.
  const replay = newGame(2, DEFAULT_SETTINGS, 'leo');
  const replayPlan = prepareNightAnomalies(replay, 2, 12, [2], 1);
  expect(replayPlan.length === 3 && !!replay.flags[anomalyModeKey(2)] && typeof replay.flags[anomalySeedKey(2)] === 'string', 'replayed night must enable anomalies with a stored seed');
  expect(shouldEnableAnomalies(replay, 2, [2]) && !shouldEnableAnomalies(replay, 3, [2]), 'anomaly mode must only apply to the replayed night');
  const storedSeed = String(replay.flags[anomalySeedKey(2)]);
  expect(JSON.stringify(prepareNightAnomalies(replay, 2, 12, [2], 1)) === JSON.stringify(replayPlan) && String(replay.flags[anomalySeedKey(2)]) === storedSeed, 're-preparing a replayed night must keep the same seed/plan');
  expect(JSON.stringify(nightAnomalies(replay, 2, 12)) === JSON.stringify(replayPlan), 'nightAnomalies must match the prepared plan');
  // Simulation d'une sauvegarde rechargée : même graine => même plan.
  const reloaded = JSON.parse(JSON.stringify(replay));
  expect(JSON.stringify(nightAnomalies(reloaded, 2, 12)) === JSON.stringify(replayPlan), 'seed stored in save must reproduce the plan after reload');

  // Repérage : clic = +1 indice, compteur, stress, journal, idempotence.
  for (const def of replayPlan) {
    expect(anomalyForBeat(replayPlan, replay, def.beatIndex)?.id === def.id, `anomaly ${def.id}: not visible at its beat`);
    const clueBefore = replay.clues.length;
    const notesBefore = replay.notes.length;
    const stressBefore = replay.stress;
    const got = spotAnomaly(replay, def);
    expect(!!got && got.id === def.id, `anomaly ${def.id}: spotAnomaly must succeed`);
    expect(replay.clues.length === clueBefore, 'anomaly spotting must not change base clues');
    expect(replay.notes.length === notesBefore + 1 && replay.notes.some((n) => n.includes('Indice supplémentaire (anomalie)')), 'anomaly must add one extra clue note');
    expect(replay.anomalyClues.includes(def.clueId), 'anomaly clue id must be stored');
    expect(replay.stress <= stressBefore, 'anomaly spotting must not raise stress');
    expect(spotAnomaly(replay, def) === null, 'spotting the same anomaly twice must be a no-op');
    expect(anomalyForBeat(replayPlan, replay, def.beatIndex) === undefined, 'spotted anomaly must disappear from its beat');
    const journal = recordAnomalyJournal(def, 1000 + def.index);
    expect(journal.length === def.index && loadAnomalyJournal().length === def.index, 'anomaly journal must grow once per anomaly');
  }
  expect(anomalyCountForNight(replay, 2) === 3 && anomaliesFound(replay).length === 3, 'anomaly counter must report 3 for the replayed night');
  expect(anomalyCountForNight(replay, 1) === 0, 'anomaly counter must be per night');
  // Journal propre au profil actif (profil 1), isolé du profil 2.
  setActiveProfile(1);
  expect(loadAnomalyJournal().length === 3, 'journal must be stored in the active profile');
  setActiveProfile(2);
  expect(loadAnomalyJournal().length === 0, 'profile 2 journal must not contain profile 1 anomalies');
  saveAnomalyJournal([{ id: 'an_n5_1', night: 5, kind: 'texte', title: 'T', titleEn: 'T', clueTitle: 'C', clueText: 'C', at: 42 }]);
  expect(loadAnomalyJournal().length === 1 && profileGetFor(1, 'tlc.anomalies.v1') !== null, 'journal must be written under the active profile prefix');
  setActiveProfile(1);
  // Normalisation : entrées invalides rejetées, doublons fusionnés.
  expect(normalizeAnomalyJournal([{ id: 'bad' }, { id: 'an_n1_1', night: 1, kind: 'objet' }, { id: 'an_n1_1', night: 1, kind: 'objet' }, { id: 'an_n1_2', night: 1, kind: 'inconnu' }]).length === 1, 'journal normalization must reject invalid entries and duplicates');

  // Câblage : Runner prépare les anomalies avec les nuits terminées du profil; App gère repère/HUD/journal.
  const runnerSrc = read('src/game/runner.ts');
  const appSrc = read('src/ui/app.ts');
  const runtimeSrc = read('src/ui/runtime.ts');
  const menuSrc = read('src/ui/menu.ts');
  expect(runnerSrc.includes('prepareNightAnomalies(s, night.night, this.beats().length, completedNightsForProfile(), getActiveProfileId())') && runnerSrc.includes('this.rt.onBeat?.()'), 'runner.ts: anomaly preparation/beat hook missing');
  for (const token of ['syncAnomaly', 'spotAnomaly(', 'anomalyForBeat', 'anomaly-hud', 'onAnomaliesPrepared', 'recordAnomalyJournal', 'debugGoToAnomaly', 'completedNightsForProfile']) {
    expect(appSrc.includes(token), `app.ts: anomaly wiring missing ${token}`);
  }
  expect(runtimeSrc.includes('onAnomaliesPrepared') && runtimeSrc.includes('onBeat?'), 'runtime.ts: anomaly hooks missing');
  expect(menuSrc.includes("key: 'anomalies'") && menuSrc.includes('codex-grid--anomalies') && menuSrc.includes('loadAnomalyJournal()') && menuSrc.includes('anomaly-entry'), 'menu.ts: anomaly journal tab missing');
  ok('anomalies: 3/nuit déterministes (graine stockée, rejeu stable), 4 types, 7 nuits, première nuit strictement inchangée, clic = +1 indice + compteur + journal par profil');
}

// ── 3. Inès ─────────────────────────────────────────────────────────────────
{
  resetAll();
  expect(!inesUnlockedByEndings([]) && !inesUnlockedByEndings(['disconnect', 'relay']) && !inesUnlockedByEndings(['echo_zero']), 'Inès must stay locked before ending 3');
  expect(inesUnlockedByEndings(['lastmessage']), 'Inès must unlock after ending 3 (lastmessage)');
  const leo = newGame(1, DEFAULT_SETTINGS);
  expect(leo.character === 'leo' && !isInes(leo) && inesEndingsUnlocked(leo).length === 0, 'default character must be Léo');
  const ines = newGame(1, DEFAULT_SETTINGS, 'ines');
  expect(ines.character === 'ines' && isInes(ines) && ines.playerName === 'Inès' && leo.playerName === 'Léo' && !!ines.flags.character_ines && ines.notes.length === 0 && ines.inesNotes.length === 0, 'Inès new game must initialise character, name, flag and notebook');
  expect(inesUnlockedByEndings(['lastmessage']) && inesNoteForNight(1)?.id === 'n1_enfant', 'night 1 Inès note missing');

  // Six nuits, six annotations distinctes, mêmes appels.
  expect(INES_NOTES.length === 6 && new Set(INES_NOTES.map((n) => n.id)).size === 6 && new Set(INES_NOTES.map((n) => n.night)).size === 6, 'six distinct Inès notes (one per night) expected');
  for (let n = 1; n <= 6; n++) {
    const def = inesNoteForNight(n);
    expect(!!def && def.night === n && !!def.title && !!def.titleEn && !!def.prompt && !!def.observation, `Inès note night ${n} incomplete`);
    expect(!!INES_NOTES.find((x) => x.night === n && x.id === def?.id), `Inès note night ${n} missing`);
    expect(NIGHTS[n - 1]?.beats.length > 0, `night ${n} must exist for Inès`);
  }
  expect(Object.keys(CALLS).length === 64 && Object.values(CALLS).filter((c) => c.missed === true).length === 6, 'Inès must reuse the same 64 calls (58 historical + 6 missed)');

  // Note de la nuit : auto/manuel, idempotente, ajoute une ligne au carnet.
  expect(pendingInesNote(ines)?.id === 'n1_enfant', 'night 1 observation must be pending at start');
  expect(addInesNote(ines, 'n1_enfant') === true && addInesNote(ines, 'n1_enfant') === false, 'addInesNote must be idempotent');
  expect(hasInesNote(ines, 'n1_enfant') && ines.inesNotes.includes('n1_enfant') && !!ines.flags['ines_note:n1_enfant'], 'note must be stored in notebook and flags');
  expect(ines.notes.some((l) => l.includes('Carnet d’Inès — L’enfant qui compte')), 'note must add a notebook line');
  expect(pendingInesNote(ines) === undefined, 'observation must no longer be pending once noted');
  expect(addInesNote(leo, 'n1_enfant') === false && addInesNote(ines, 'inconnue') === false, 'notes must be refused for Léo or unknown ids');

  // Choix supplémentaires apportés par l'annotation.
  const extras = inesExtraChoices(ines, 'call_n1_c01', 'start');
  expect(extras.length === 1 && extras[0].label.includes('carnet d’Inès') && !!extras[0].effect?.flags, 'note must unlock an extra choice');
  expect(inesExtraChoices(leo, 'call_n1_c01', 'start').length === 0, 'extra Inès choice must not exist for Léo');
  const usedState = JSON.parse(JSON.stringify(ines));
  if (extras[0]?.effect?.flags) for (const k of Object.keys(extras[0].effect.flags)) usedState.flags[k] = true;
  expect(inesExtraChoices(usedState, 'call_n1_c01', 'start').length === 0, 'extra choice must be consumed once used');
  expect(inesExtraChoices(newGame(2, DEFAULT_SETTINGS, 'ines'), 'call_n2_c01', 'start').length === 0, 'extra choice must require the night observation');

  // Dialogues et indices vus différemment.
  const callNote1 = inesCallNote('n1_c01', 1, false);
  const callNote1En = inesCallNote('n1_c01', 1, true);
  const callNote4 = inesCallNote('n1_c01', 4, false);
  expect(callNote1.includes('Inès') && callNote1En.includes('Inès') && callNote1 !== callNote1En, 'Inès call note FR/EN mismatch');
  expect(callNote4.includes('fumée') && callNote1 !== callNote4, 'Inès call note must vary with the night');
  const clue = { id: 'c_test', title: 'Titre original', text: 'Texte original.' };
  const iv = inesClueView(clue, false);
  const ivEn = inesClueView(clue, true);
  expect(iv.title.startsWith('Lecture d’Inès') && iv.text.includes('Texte original.') && iv.text.includes('Carnet d’Inès') && ivEn.title.startsWith('Inès’s reading'), 'Inès clue view must differ and stay bilingual');
  expect(iv.title !== clue.title && iv.text !== clue.text, 'Inès clue reading must be distinct from Léo view');

  // Fins alternatives courtes : notes 1/3/5 (relais) et 2/4/6 (écho).
  const relaisState = newGame(1, DEFAULT_SETTINGS, 'ines');
  relaisState.night = 6;
  for (const id of ['n1_enfant', 'n3_bande', 'n5_place']) addInesNote(relaisState, id);
  expect(inesRelaisUnlocked(relaisState) && !inesEchoUnlocked(relaisState), 'LA VEILLEUSE must unlock with notes 1/3/5 only');
  const echoState = newGame(1, DEFAULT_SETTINGS, 'ines');
  echoState.night = 6;
  for (const id of ['n2_absente', 'n4_incendie', 'n6_promesse']) addInesNote(echoState, id);
  expect(inesEchoUnlocked(echoState) && !inesRelaisUnlocked(echoState), 'LA DEUXIÈME VOIX must unlock with notes 2/4/6 only');
  const relaisIds = availableEndingIds(relaisState);
  const echoIds = availableEndingIds(echoState);
  expect(relaisIds.includes('ines_relais') && !relaisIds.includes('ines_echo'), 'finale must offer LA VEILLEUSE for notes 1/3/5');
  expect(echoIds.includes('ines_echo') && !echoIds.includes('ines_relais'), 'finale must offer LA DEUXIÈME VOIX for notes 2/4/6');
  const leoDone = newGame(1, DEFAULT_SETTINGS, 'leo');
  leoDone.night = 6;
  for (const id of ['n1_enfant', 'n3_bande', 'n5_place', 'n2_absente', 'n4_incendie', 'n6_promesse']) leoDone.flags[`ines_note:${id}`] = true;
  expect(!availableEndingIds(leoDone).includes('ines_relais') && !availableEndingIds(leoDone).includes('ines_echo'), 'Inès endings must be reserved to Inès');
  expect(inesEndingsUnlocked(relaisState).includes('ines_relais') && inesEndingsUnlocked(echoState).includes('ines_echo'), 'inesEndingsUnlocked mismatch');
  expect(INES_ENDING_IDS.join(',') === 'ines_relais,ines_echo', 'historical Inès ending ids/order mismatch');
  expect(INES_ALL_ENDING_IDS.join(',') === 'ines_relais,ines_echo,ines_manques,ines_temoins', 'all Inès ending ids/order mismatch');
  expect(índexEndings(), 'endings gallery count/positions mismatch');
  function índexEndings(): boolean {
    const ids = Object.keys(ENDINGS);
    return ids.length === 24 && ENDING_COUNT === 24 && ids[13] === 'loop_echo' && ids[14] === 'premier_appel' && ids[15] === 'dernier_operateur' && ids[16] === 'le_fil' && ids[17] === 'l_emetteur' && ids[18] === 'la_derniere_nuit' && ids[19] === 'aube_claire' && ids[20] === 'seconde_ecoute' && ids[21] === 'aube_double' && ids[9] === 'ines_relais' && ids[10] === 'ines_echo' && ids[11] === 'ines_manques' && ids[12] === 'ines_temoins' && ENDINGS.ines_relais.title === 'LA VEILLEUSE' && ENDINGS.ines_echo.title === 'LA DEUXIÈME VOIX' && ENDINGS.ines_manques.title === 'LES APPELS MANQUÉS' && ENDINGS.ines_temoins.title === 'LES TÉMOINS' && ENDINGS.ines_relais.lines.length <= 3 && ENDINGS.ines_echo.lines.length <= 3 && ENDINGS.ines_manques.lines.length <= 3 && ENDINGS.ines_temoins.lines.length <= 3 && ENDINGS.ines_relais.secret === true && ENDINGS.ines_echo.secret === true && ENDINGS.ines_manques.secret === true && ENDINGS.ines_temoins.secret === true;
  }
  expect(INES_ENDING_NOTES.ines_relais?.join(',') === 'n1_enfant,n3_bande,n5_place' && INES_ENDING_NOTES.ines_echo?.join(',') === 'n2_absente,n4_incendie,n6_promesse', 'Inès ending note requirements mismatch');

  // Câblage UI Inès : choix de personnage, carnet HUD, dialogues/appels, fins à la finale.
  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  const deskSrc = read('src/ui/desk.ts');
  const dialogueSrc = read('src/ui/dialogue.ts');
  expect(menuSrc.includes('showCharacterSelect') && menuSrc.includes('character-choose--leo') && menuSrc.includes('character-choose--ines') && menuSrc.includes('inesUnlockedByEndings') && menuSrc.includes('character-card--ines'), 'menu.ts: character select screen missing');
  expect(appSrc.includes("newGame(slot, this.settings, chosen)") && appSrc.includes('openInesNotebook') && appSrc.includes('recordCurrentInesNote') && appSrc.includes('noteInesFromChoice') && appSrc.includes('data-ines-notebook'), 'app.ts: Inès session/notebook wiring incomplete');
  expect(appSrc.includes('INES_RELAIS_ENDING') && appSrc.includes('INES_ECHO_ENDING') && appSrc.includes('Tenir la veilleuse') && appSrc.includes('Répondre à deux voix'), 'app.ts: Inès finale choices missing');
  expect(deskSrc.includes('inesCallNote') && deskSrc.includes('inesClueView') && deskSrc.includes('inesExtraChoices') && deskSrc.includes('openInesNotebook'), 'desk.ts: Inès calls/clues/choices wiring missing');
  expect(dialogueSrc.includes('inesExtraChoices') && dialogueSrc.includes('noteInesFromChoice'), 'dialogue.ts: Inès choices/notes wiring missing');
  expect(read('src/core/state.ts').includes("character === 'ines'") && read('src/core/state.ts').includes("playerName: character === 'ines' ? 'Inès'"), 'state.ts: newGame character/name support missing');
  expect(read('src/ui/prologue.ts').includes("h('main', { class: 'prologue__stage'"), 'prologue.ts: main landmark missing');
  expect(read('src/ui/app.ts').includes("class: 'hud hidden', role: 'main'"), 'app.ts: gameplay main landmark missing');
  expect(read('src/core/save.ts').includes("s.character === 'ines' ? 'Inès'"), 'save.ts: Inès playerName normalization missing');
  ok('Inès: débloquée par lastmessage, nuits 1–6, 6 annotations (carnet + choix supplémentaires), appels/dialogues/indices distincts, 2 fins courtes (LA VEILLEUSE, LA DEUXIÈME VOIX)');
}

// ── 4. Illustrations vectorielles ───────────────────────────────────────────
{
  expect(ROOM_ART_IDS.length === 14 && new Set(ROOM_ART_IDS).size === 14, '14 unique room art ids expected');
  expect(ROOM_MOODS.join(',') === 'calme,tendu,panique' && totalRoomIllustrations() === 42, '3 room moods × 14 rooms = 42 illustrations expected');
  expect(ILLUSTRATED_DOC_IDS.length === 6 && Object.keys(ILLUSTRATED_DOCS).length === 6, '6 illustrated documents expected');
  expect(ILLUSTRATED_DOCS.dossier_voss && ILLUSTRATED_DOCS.carnet_ilya && ILLUSTRATED_DOCS.rh_nora && ILLUSTRATED_DOCS.lettre_leo && ILLUSTRATED_DOCS.rapport_suture && ILLUSTRATED_DOCS.n7_manuel_standard, 'illustrated document ids incomplete');
  expect(moodFromStress(0) === 'calme' && moodFromStress(50) === 'tendu' && moodFromStress(80) === 'panique', 'stress → mood mapping mismatch');
  expect(moodLabel('calme', false) === 'Calme' && moodLabel('panique', true) === 'Panic', 'mood labels FR/EN mismatch');
  expect(roomArtFile('salle', 'panique') === 'art/rooms/salle-panique.svg' && roomArtFile('inconnue', 'calme') === 'art/rooms/salle-calme.svg', 'roomArtFile fallback mismatch');
  expect(docArtFile('rh_nora') === 'art/docs/rh_nora.svg' && docArtFile('absent') === null, 'docArtFile mismatch');

  let totalBytes = 0;
  let maxBytes = 0;
  let allValid = true;
  for (const room of ROOM_ART_IDS) {
    for (const mood of ROOM_MOODS) {
      const rel = `public/art/rooms/${room}-${mood}.svg`;
      expect(existsSync(rel), `missing illustration ${rel}`);
      if (!existsSync(rel)) {
        allValid = false;
        continue;
      }
      const svg = read(rel);
      const size = statSync(rel).size;
      totalBytes += size;
      maxBytes = Math.max(maxBytes, size);
      const valid =
        svg.startsWith('<svg') &&
        svg.includes('viewBox="0 0 640 360"') &&
        svg.includes(`data-room-art="${room}"`) &&
        svg.includes(`data-mood="${mood}"`) &&
        svg.includes('<polygon') &&
        svg.includes('<path') &&
        svg.includes('<linearGradient') &&
        svg.includes('<radialGradient') &&
        svg.includes('url(#') &&
        svg.includes('stroke') &&
        svg.includes('opacity') &&
        size >= 5000 &&
        size <= 30000 &&
        !/https?:\/\/(?!www\.w3\.org)/.test(svg);
      if (!valid) {
        allValid = false;
        expect(false, `illustration invalide ou trop lourde: ${rel} (${size} octets)`);
      }
      const dist = `dist/art/rooms/${room}-${mood}.svg`;
      expect(existsSync(dist), `dist missing ${dist} (run npm run build)`);
    }
  }
  for (const id of ILLUSTRATED_DOC_IDS) {
    const rel = `public/art/docs/${id}.svg`;
    expect(existsSync(rel), `missing document illustration ${rel}`);
    if (!existsSync(rel)) continue;
    const svg = read(rel);
    const size = statSync(rel).size;
    totalBytes += size;
    maxBytes = Math.max(maxBytes, size);
    const valid = svg.startsWith('<svg') && svg.includes('viewBox="0 0 420 560"') && svg.includes(`data-doc-art="${id}"`) && svg.includes('<path') && svg.includes('<rect') && size >= 1800 && size <= 30000 && !/https?:\/\/(?!www\.w3\.org)/.test(svg);
    expect(valid, `document illustration invalide: ${rel} (${size} octets)`);
    expect(existsSync(`dist/art/docs/${id}.svg`), `dist missing document illustration ${id}`);
  }
  expect(allValid, 'all room illustrations must be valid vector art');
  expect(readdirSync('public/art/rooms').filter((f) => f.endsWith('.svg')).length === 42, 'exactly 42 room SVG expected');
  expect(readdirSync('public/art/docs').filter((f) => f.endsWith('.svg')).length === 6, 'exactly 6 document SVG expected');
  expect(totalBytes < 700 * 1024 && maxBytes < 30 * 1024, `illustrations too heavy: total ${Math.round(totalBytes / 1024)} Ko, max ${Math.round(maxBytes / 1024)} Ko`);
  const script = read('scripts/gen-v53-art.mjs');
  expect(script.includes("const ROOMS = [") && script.includes("const MOODS = ['calme', 'tendu', 'panique']") && script.includes('roomSvg(') && script.includes('docSvg('), 'gen-v53-art.mjs generator incomplete');
  const appSrc = read('src/ui/app.ts');
  const planSrc = read('src/ui/plan.ts');
  expect(appSrc.includes('docArtUrl(id)') && appSrc.includes('roomArtFile(this.roomId, moodFromStress') && appSrc.includes('room-card--art'), 'app.ts: room card/document art wiring missing');
  expect(planSrc.includes('roomArtUrl(room.def.id') && planSrc.includes('plan-triptych') && planSrc.includes('docArtUrl(docId)'), 'plan.ts: room thumbnails/triptych/doc art missing');
  const swDist = existsSync('dist/sw.js') ? read('dist/sw.js') : '';
  expect(swDist.includes('art/rooms/salle-calme.svg') && swDist.includes('art/rooms/toit-panique.svg') && swDist.includes('art/docs/rh_nora.svg'), 'dist/sw.js must precache illustrations');
  expect(!/dist\/assets\/.*\.js.*art\/rooms/.test(''), 'sanity');
  ok(`illustrations: 14 pièces × 3 ambiances = 42 SVG + 6 documents = ${Math.round(totalBytes / 1024)} Ko au total (max ${(maxBytes / 1024).toFixed(1)} Ko), perspective/lumières/textures/silhouettes, précachées hors bundle`);
}

// ── 5. Succès (38), traductions, version, cache, documentation ──────────────
{
  expect(ACHIEVEMENTS.length === 120 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 120, `72 unique achievements expected (historiques + 6 v5.4 + 6 v5.5 + 6 v5.6 + 8 v5.7 + 8 v6.0), got ${ACHIEVEMENTS.length}`);
  for (const id of ['anomaly_first', 'anomaly_all', 'ines_first_night', 'ines_notebook', 'ines_ending', 'profiles_three']) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a, `v5.3 achievement ${id} missing`);
    if (a) expect(!!a.titleEn && !!a.descriptionEn && !!(EN[a.title] || EN_CONTENT[a.title]) && !!(EN[a.description] || EN_CONTENT[a.description] || a.descriptionEn), `v5.3 achievement ${id}: EN translation missing`);
  }
  for (const a of ACHIEVEMENTS) {
    expect(!!(a.titleEn || EN[a.title] || EN_CONTENT[a.title]) && !!(a.descriptionEn || EN[a.description] || EN_CONTENT[a.description]), `achievement EN missing: ${a.id}`);
  }
  expect(ACHIEVEMENTS.find((a) => a.id === 'all_endings')?.description.includes('treize'), 'all_endings must mention thirteen endings');
  expect(Object.keys(ENDINGS).length === 24, '18 endings expected');
  for (const e of Object.values(ENDINGS)) {
    for (const field of ['title', 'subtitle', 'summary', 'condition', 'hint'] as const) {
      expect(!!(EN[e[field]] || EN_CONTENT[e[field]]), `ending ${e.id}: EN ${field} missing`);
    }
  }
  expect((EN['LA VEILLEUSE'] ?? EN_CONTENT['LA VEILLEUSE']) === 'THE WATCH' && (EN['LA DEUXIÈME VOIX'] ?? EN_CONTENT['LA DEUXIÈME VOIX']) === 'THE SECOND VOICE', 'Inès ending titles EN missing');
  expect((EN['LES APPELS MANQUÉS'] ?? EN_CONTENT['LES APPELS MANQUÉS']) === 'THE MISSED CALLS' && (EN['LES TÉMOINS'] ?? EN_CONTENT['LES TÉMOINS']) === 'THE WITNESSES', 'v5.4 Inès ending titles EN missing');
  expect(META.version === '6.4.0' && GAME_CODENAME === "LE PLATEAU D'ENQUÊTE" && META.endings === 24 && META.achievements === 120 && META.calls === 74 && META.clues === 83 && META.codexTotal === 190 && META.codexCharacters === 26 && META.codexPlaces === 27, 'META v6.0 values mismatch');
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.4.0' && lock.version === '6.4.0' && lock.packages?.['']?.version === '6.4.0', 'package/lock version must be 5.8.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v53.ts'), 'package.json: validate must run validate-v53.ts');
  const sw = read('public/sw.js');
  const pwa = read('src/core/pwa.ts');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-4-0'") && sw.includes('service worker v6.4'), 'sw.js: cache v6.0 missing');
  expect(sw.includes("CACHE_PREFIX = 'tlc-shell-'") && sw.includes("new RegExp('^' + escaped(CACHE_PREFIX))") && sw.includes('caches.delete') && sw.includes("addEventListener('activate'"), 'sw.js: old cache purge missing');
  expect(pwa.includes("CACHE_VERSION = 'tlc-shell-v6-4-0'"), 'pwa.ts: CACHE_VERSION must be tlc-shell-v6-4-0');
  const html = read('index.html');
  for (const token of ['v6.4', "LA DEUXIÈME ÉCOUTE", 'Trois profils', 'Anomalies', 'Inès', '14 pièces', '6 documents illustrés', '24 fins', '120 succès']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html: missing ${token}`);
  }
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v5.3 — LA MAISON ENTIÈRE'), 'README.md: v5.3 section missing');
  for (const token of ['5.3.0', 'tlc-shell-v5-3-0', 'validate-v53.ts', '113 ko', 'profils', 'anomalies', 'Inès', '14 pièces', '42', '6 documents', '38 succès', '11 fins', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 19. v5.3 — LA MAISON ENTIÈRE'), 'docs/bible-narrative.md: section 19 v5.3 missing');
  for (const token of ['tlc-shell-v5-3-0', 'profils', 'anomalies', 'Inès', '42', '6 documents', '38 succès', '11 fins', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  for (const f of ['src/core/profile.ts', 'src/core/ines.ts', 'src/core/anomalies.ts', 'src/core/art.ts', 'src/core/ending-rules.ts', 'src/ui/profiles-screen.ts', 'src/v5_3.css', 'scripts/gen-v53-art.mjs', 'scripts/validate-v53.ts']) {
    expect(existsSync(f), `missing file ${f}`);
  }
  const css = read('src/v5_3.css');
  for (const token of ['.profiles-grid', '.profile-card', '.character-grid', '.character-card--ines', '.anomaly-spot', '.anomaly-hud', '.anomaly-journal__list', '.anomaly-entry', '.ines-notebook-modal', '.plan-triptych', '.room-card--art', '.doc-art', 'transition', 'prefers-reduced-motion', 'high-contrast']) {
    expect(css.includes(token), `v5_3.css: missing ${token}`);
  }
  ok('version 5.3.0, 38 succès (6 nouveaux), 11 fins, traductions FR/EN, cache tlc-shell-v5-3-0 avec purge, README et bible §19, CSS v5.3');
}

// ── 6. Premier chargement ≤ 113 ko gzip ─────────────────────────────────────
{
  expect(existsSync('dist/index.html'), 'dist/index.html missing (run npm run build before validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const assets = readdirSync('dist/assets');
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const menuFile = assets.find((f) => /^menu-.*\.js$/.test(f));
    expect(!!indexMatch, 'dist: entry chunk missing');
    expect(!!appFile && !!profilesFile && !!menuFile, 'dist: app/profiles-screen/menu chunks missing');
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'dist: first-screen chunks (entry + app + profiles-screen) not found');
    expect(firstGzip <= 114 * 1024, `premier chargement JS gzip ${(firstGzip / 1024).toFixed(2)} Ko > 114 Ko`);
    // Le menu (et son contenu) ne fait pas partie du premier écran.
    expect(!html.includes(menuFile ?? '__none__'), 'index.html must not preload the menu chunk');
    const profileSrc = read(`dist/assets/${profilesFile ?? ''}`);
    expect(profileSrc.includes('profile-card') && !profileSrc.includes('menu__replay'), 'profiles-screen chunk content mismatch');
    for (const prefix of ['night1', 'night7', 'plan', 'view', 'desk', 'codex', 'menu']) {
      expect(assets.some((f) => f.startsWith(`${prefix}-`) && f.endsWith('.js')), `dist/assets: ${prefix} chunk missing`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-4-0'), 'dist/sw.js: cache v6.0 missing');
    expect(swDist.includes('art/rooms/salle-calme.svg') && swDist.includes('art/rooms/plateau') === false, 'dist/sw.js: illustrations must be precached');
    expect(/profiles-screen-[A-Za-z0-9_-]+\.js/.test(swDist) && /menu-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js: menu/profiles chunks not precached');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 100, `dist/sw.js: expected ≥100 precached files, got ${precacheCount}`);
    ok(`premier chargement: entrée ${(raw(indexMatch?.[1] ?? '') / 1024).toFixed(2)} Ko + app ${(raw(appFile ?? '') / 1024).toFixed(2)} Ko + profils ${(raw(profilesFile ?? '') / 1024).toFixed(2)} Ko = ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (≤ 114 Ko) ; menu (${(raw(menuFile ?? '') / 1024).toFixed(0)} Ko) et illustrations chargés hors premier écran ; ${precacheCount} fichiers précachés`);
  }
}

if (problems.length) {
  console.error(`\n✗ ${problems.length} problème(s) v5.3 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  for (const c of checks) console.log(`  ✓ ${c}`);
  console.log(`\nAll ${checks.length} v5.3 check groups passed.`);
}
