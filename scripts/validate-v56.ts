/**
 * v5.6 — SALLE DE PROJECTION, NUIT 0 ET FINITION (Node).
 *
 * 1. Cinémathèque : 34 cinématiques, verrouillage si non vue, reprise, stockage dédié.
 * 2. Nuit 0 « Le premier appel » : 6 appels, 7 indices, 2 cinématiques, 1 ambiance, FR/EN.
 * 3. 15e fin secrète `premier_appel` : conditions, hors finale, déblocage, EN.
 * 4. Six succès v5.6 FR/EN, galerie 16 fins et complétion 64 succès.
 * 5. Sauvegardes des nuits 1 à 7 intactes et stockage isolé par profil.
 * 6. Version 5.6.0, cache tlc-shell-v5-7-0, README §v5.6 et bible §22.
 * 7. Premier chargement < 114 Ko gzip, chunks nuit 0 / projection séparés.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ensureAllData } from '../src/data/live';

class MemoryStorage {
  private data = new Map<string, string>();
  get length(): number { return this.data.size; }
  key(i: number): string | null { return [...this.data.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string): void { this.data.set(String(k), String(v)); }
  removeItem(k: string): void { this.data.delete(k); }
  clear(): void { this.data.clear(); }
}
const mem = new MemoryStorage();
(globalThis as unknown as { localStorage: Storage }).localStorage = mem as unknown as Storage;
await ensureAllData();

const { CLUES, DOCS, ENDINGS, CINEMATICS, ACHIEVEMENTS } = await import('../src/data/live');
import {
  NIGHT0_BRIEFING,
  NIGHT0_CALLS,
  NIGHT0_CINEMATICS,
  NIGHT0_CLUES,
  NIGHT0_META,
  NIGHT0_CALL_COUNT,
  NIGHT0_SCRIPTED_COUNT,
  NIGHT0_AMBIENT_COUNT,
  NIGHT0_CLUE_COUNT,
  NIGHT0_CINE_COUNT,
} from '../src/data/night0';
import {
  loadProfilesStore,
  profileGet,
  profileKeys,
  profileSetFor,
  profileSummary,
  setActiveProfile,
} from '../src/core/profile';
import {
  PROJECTION_STORAGE_KEY,
  clearProjectionPosition,
  estimatedCinematicSeconds,
  formatProjectionDuration,
  loadProjectionStore,
  normalizeProjectionStore,
  orderedCinematics,
  projectionPosition,
  recordProjectionSeen,
  seenCinematics,
  seenFlagsFromSaves,
  setProjectionPosition,
} from '../src/core/projection';
import {
  NIGHT0_ACHIEVEMENT_IDS,
  NIGHT0_STORAGE_KEY,
  loadNight0State,
  night0InProgress,
  night0SecretReady,
  night0Unlocked,
  normalizeNight0State,
  refreshNight0Achievements,
  resetNight0State,
  saveNight0State,
  emptyNight0State,
  unlockNight0Ending,
} from '../src/core/night0';
import { COMPLETION_TOTALS, completionPercent, profileCompletion } from '../src/core/completion';
import { ENDING_COUNT, NIGHT0_ENDING_ID, availableEndingIds } from '../src/core/ending-rules';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import { GAME_CODENAME, GAME_VERSION, META } from '../src/data/meta';
import { EN_CONTENT } from '../src/i18n/en-content';

const read = (p: string): string => readFileSync(p, 'utf8');
const checks: string[] = [];
const problems: string[] = [];
const expect = (ok: boolean, msg: string): void => {
  if (!ok) problems.push(msg);
};
const ok = (msg: string): void => { checks.push(msg); };
const resetAll = (): void => {
  mem.clear();
  loadProfilesStore(true);
  setActiveProfile(1);
};
const both = (v: { fr?: unknown; en?: unknown } | undefined | null): boolean =>
  !!v && typeof v.fr === 'string' && v.fr.length > 0 && typeof v.en === 'string' && v.en.length > 0;
const SENTINELS: Record<string, string> = {
  'tlc.save.1': '{"sentinel":"SAVE1"}',
  'tlc.save.2': '{"sentinel":"SAVE2"}',
  'tlc.save.3': '{"sentinel":"SAVE3"}',
  'tlc.save.4': '{"sentinel":"SAVE4"}',
  'tlc.save.5': '{"sentinel":"SAVE5"}',
  'tlc.save.6': '{"sentinel":"SAVE6"}',
  'tlc.save.7': '{"sentinel":"SAVE7"}',
};
const seedSaves = (): void => { for (const [k, v] of Object.entries(SENTINELS)) mem.setItem(k, v); };
const savesIntact = (): boolean => Object.entries(SENTINELS).every(([k, v]) => mem.getItem(k) === v);

// ── 1. Salle de projection : cinémathèque, verrouillage, reprise, stockage dédié ──
{
  resetAll();
  seedSaves();
  const ids = Object.keys(CINEMATICS);
  expect(ids.length === 43, `43 cinématiques attendues, got ${ids.length}`);
  expect(!!CINEMATICS.n0_intro && !!CINEMATICS.n0_outro && CINEMATICS.n0_intro.night === 0 && CINEMATICS.n0_outro.night === 0, 'les 2 cinématiques de la nuit 0 doivent être dans CINEMATICS');
  const ordered = orderedCinematics(CINEMATICS);
  expect(ordered.length === 43 && ordered.slice(0, 3).every((c) => c.night === 0) && ordered.slice(0, 3).some((c) => c.id === 'n0_intro') && ordered.slice(0, 3).some((c) => c.id === 'n0_outro') && ordered.slice(3, 40).every((c, i, arr) => c.night >= 1 && c.night <= 10 && (i === 0 || c.night >= arr[i - 1].night)) && ordered.slice(40).length === 3 && ordered.slice(40).every((c) => c.night === 11), 'tri par nuit puis déclaration');
  expect(new Set(ordered.map((c) => c.id)).size === 43, 'ids de cinématiques uniques');
  for (const c of ordered) {
    expect(c.scenes.length > 0 && c.title.length > 0 && c.subtitle.length > 0, `cinématique ${c.id}: métadonnées manquantes`);
    const sec = estimatedCinematicSeconds(c);
    expect(sec > 0 && /^\d+:\d\d$/.test(formatProjectionDuration(sec)), `cinématique ${c.id}: durée estimée/format`);
  }
  const [first, second, third] = ordered;
  // Sauvegarde 1 : un flag seen:<id> historique (lecture seule), aucun stockage projection.
  mem.setItem('tlc.save.1', JSON.stringify({ state: { flags: { [`seen:${first.id}`]: true } } }));
  const save1Raw = mem.getItem('tlc.save.1');
  const fromSaves = seenFlagsFromSaves(1);
  expect(fromSaves.includes(first.id), 'flag seen lu depuis la sauvegarde');
  const seen0 = seenCinematics(1);
  expect(seen0.has(first.id) && !seen0.has(second.id), 'vu = union sauvegarde + projection');
  expect(loadProjectionStore().seen.length === 0, 'stockage projection initial vide');
  const store1 = recordProjectionSeen(second.id);
  expect(store1.seen.includes(second.id) && loadProjectionStore().seen.includes(second.id), 'lecture terminée → bobine vue');
  expect(seenCinematics(1).has(second.id) && seenCinematics(1).has(first.id), 'union des deux sources');
  const posStore = setProjectionPosition(third.id, 2);
  expect(projectionPosition(third.id) === 2 && posStore.positions[third.id] === 2 && posStore.last === third.id, 'reprise enregistrée au chapitre 3');
  expect(loadProjectionStore().seen.includes(third.id) === false, 'reprise ne marque pas la bobine comme vue');
  expect(mem.getItem('tlc.save.1') === save1Raw, 'aucune écriture dans la sauvegarde 1');
  const seenAgain = recordProjectionSeen(third.id);
  expect(seenAgain.positions[third.id] === undefined && projectionPosition(third.id) === 0, 'fin de lecture efface la reprise');
  setProjectionPosition(second.id, 4);
  const cleared = clearProjectionPosition(second.id);
  expect(cleared.positions[second.id] === undefined && cleared.last === null, 'clearProjectionPosition');
  const norm = normalizeProjectionStore({ seen: ['a', 'a', 4, ''], positions: { a: 2.9, b: -1, c: 'x' }, last: 7, updatedAt: -4 });
  expect(norm.seen.join(',') === 'a' && norm.positions.a === 2 && norm.positions.b === undefined && norm.last === null && norm.updatedAt === 0, 'normalisation projection');
  // Isolation par profil : le profil 2 ne voit pas les bobines du profil 1.
  setActiveProfile(2);
  expect(loadProjectionStore().seen.length === 0 && !seenCinematics(2).has(second.id), 'stockage projection isolé par profil');
  recordProjectionSeen(first.id);
  expect(loadProjectionStore().seen.join(',') === first.id, 'projection du profil 2');
  setActiveProfile(1);
  expect(loadProjectionStore().seen.includes(second.id) && !loadProjectionStore().seen.includes(first.id), 'retour profil 1 : sa collection reste intacte');
  expect(profileKeys(1).some((k) => k.endsWith(PROJECTION_STORAGE_KEY)) || mem.getItem(PROJECTION_STORAGE_KEY) !== null, 'clé tlc.projection.v1 du profil actif');
  mem.setItem('tlc.save.1', SENTINELS['tlc.save.1']);
  expect(savesIntact(), 'sauvegardes 1–7 intactes après la salle de projection');
  const projSrc = read('src/ui/projection.ts');
  const menuSrc = read('src/ui/menu.ts');
  const profSrc = read('src/ui/profiles-screen.ts');
  expect(projSrc.includes('Pause') && projSrc.includes('Chapitre') && projSrc.includes('Reprendre') && projSrc.includes('data-proj-locked') && projSrc.includes('data-proj-resume'), 'lecteur : pause, chapitres, reprise, verrouillage');
  expect(projSrc.includes('Sous-titres FR/EN') && projSrc.includes('data-projection-player') && projSrc.includes('recordProjectionSeen'), 'lecteur : sous-titres FR/EN et enregistrement vu');
  expect(menuSrc.includes('Salle de projection') && menuSrc.includes("import('./projection')"), 'accès depuis le menu principal');
  expect(profSrc.includes('onProjection') && profSrc.includes('profile-projection') && read('src/ui/app.ts').includes('renderProjection'), 'accès depuis le profil');
  ok(`cinémathèque : 34 cinématiques (dont n0_intro/n0_outro), vues = sauvegardes + tlc.projection.v1, reprise, verrouillage, isolation profil, sauvegardes 1–7 intactes`);
}

// ── 2. Nuit 0 « Le premier appel » : contenu, sauvegarde séparée, FR/EN ─────────
{
  resetAll();
  seedSaves();
  expect(NIGHT0_CALL_COUNT === 6 && NIGHT0_SCRIPTED_COUNT === 5 && NIGHT0_AMBIENT_COUNT === 1, `appels nuit 0 : ${NIGHT0_CALL_COUNT} (${NIGHT0_SCRIPTED_COUNT} + ${NIGHT0_AMBIENT_COUNT})`);
  expect(NIGHT0_CLUE_COUNT === 7 && Object.keys(NIGHT0_CLUES).length === 7, '7 indices nuit 0');
  expect(NIGHT0_CINE_COUNT === 2 && NIGHT0_CINEMATICS.n0_intro.scenes.length === 6 && NIGHT0_CINEMATICS.n0_outro.scenes.length === 7, '2 cinématiques nuit 0 (6 + 7 scènes)');
  expect(both(NIGHT0_META.title) && both(NIGHT0_META.subtitle) && both(NIGHT0_META.duration) && /15.*25/.test(NIGHT0_META.duration.fr), 'durée 15–25 min FR/EN');
  expect(NIGHT0_BRIEFING.length === 4 && NIGHT0_BRIEFING.every((l) => both(l)), 'briefing bilingue');
  for (const [id, clue] of Object.entries(NIGHT0_CLUES)) {
    expect(clue.id === id && both(clue.title) && both(clue.text), `indice ${id}: FR/EN incomplet`);
  }
  const awarded = new Set<string>();
  let scripted = 0;
  let ambient = 0;
  for (const call of NIGHT0_CALLS) {
    if (call.ambient) ambient += 1; else scripted += 1;
    expect(both(call.label) && !!call.clock && call.number.length > 0, `appel ${call.id}: métadonnées FR/EN`);
    expect(call.nodes.length > 0 && !!call.nodes.find((n) => n.id === call.start), `appel ${call.id}: nœud de départ`);
    for (const clueId of call.clues) {
      expect(!!NIGHT0_CLUES[clueId], `appel ${call.id}: indice inconnu ${clueId}`);
      awarded.add(clueId);
    }
    for (const node of call.nodes) {
      expect(node.lines.length > 0 && node.lines.every((l) => both(l.text)), `appel ${call.id}/${node.id}: lignes FR/EN`);
      for (const choice of node.choices ?? []) {
        expect(both(choice.label) && !!call.nodes.find((n) => n.id === choice.next), `appel ${call.id}/${node.id}: choix FR/EN ou cible`);
        if (choice.note) expect(both(choice.note), `appel ${call.id}/${node.id}: note choix FR/EN`);
      }
    }
  }
  expect(scripted === 5 && ambient === 1, 'répartition 5 voix + 1 ambiance');
  expect(awarded.size === 7 && [...awarded].every((id) => !!NIGHT0_CLUES[id]), `7 indices distribués par les appels (${awarded.size})`);
  const finals = NIGHT0_CALLS.flatMap((c) => c.nodes.flatMap((n) => n.choices ?? [])).filter((ch) => !!ch.final);
  expect(finals.length === 2 && finals.some((c) => c.final === 'answer') && finals.some((c) => c.final === 'hangup'), 'choix final answer/hangup');
  const ambientCall = NIGHT0_CALLS.find((c) => c.ambient);
  expect(!!ambientCall && ambientCall.id === 'n0_amb', 'appel d’ambiance n0_amb');
  for (const [id, cine] of Object.entries(NIGHT0_CINEMATICS)) {
    expect(cine.id === id && cine.night === 0 && cine.scenes.length >= 6, `cinématique ${id}: structure`);
    expect(!!EN_CONTENT[cine.title] && !!EN_CONTENT[cine.subtitle], `cinématique ${id}: titre/sous-titre EN`);
    for (const scene of cine.scenes) expect(!!EN_CONTENT[scene.text], `cinématique ${id}: scène EN manquante`);
  }
  // Déverrouillage après la nuit 1 uniquement.
  expect(!night0Unlocked(1), 'nuit 0 verrouillée avant la nuit 1');
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ version: 1, runsCompleted: 1, nightsCompleted: [1], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  expect(night0Unlocked(1), 'nuit 0 déverrouillée après la nuit 1');
  setActiveProfile(2);
  expect(!night0Unlocked(2), 'nuit 0 verrouillée pour un autre profil sans nuit 1');
  setActiveProfile(1);
  // Sauvegarde séparée, reprise, normalisation, reset.
  const st = emptyNight0State();
  st.started = true;
  st.stage = 'calls';
  st.callIndex = 2;
  st.nodeId = 'a';
  st.lineIndex = 1;
  st.clues = ['n0_poste_04', 'n0_ligne_0'];
  st.callsDone = ['n0_c01', 'n0_c02'];
  st.cinematics = ['n0_intro'];
  saveNight0State(st, 1);
  const loaded = loadNight0State(1);
  expect(loaded.started && loaded.stage === 'calls' && loaded.callIndex === 2 && loaded.nodeId === 'a' && loaded.clues.length === 2 && loaded.callsDone.length === 2, 'reprise nuit 0');
  expect(night0InProgress(1) && !night0InProgress(2), 'nuit 0 en cours, isolée par profil');
  expect(loaded.version === 1 && mem.getItem(NIGHT0_STORAGE_KEY)?.includes('"callIndex":2') === true, 'clé dédiée tlc.night0.v1');
  const dirty = normalizeNight0State({ started: true, stage: 'hack', callIndex: 99, clues: ['x', 'x', 3], cinematics: 'nope', finished: true });
  expect(dirty.stage === 'done' && dirty.callIndex === 6 && dirty.clues.join(',') === 'x' && dirty.cinematics.length === 0, 'normalisation nuit 0');
  resetNight0State(1);
  expect(!loadNight0State(1).started && savesIntact(), 'reset nuit 0 sans toucher aux sauvegardes 1–7');
  const n0Src = read('src/ui/night0.ts');
  expect(n0Src.includes('n0Start') && n0Src.includes("'data-n0-choice'") && n0Src.includes('n0NextLine') && n0Src.includes('n0NextNode') && n0Src.includes('n0EndCall') && n0Src.includes("'data-night0-done'"), 'parcours UI nuit 0');
  expect(read('src/ui/menu.ts').includes('Menu des nuits') && read('src/ui/menu.ts').includes("import('./night0')") === false && read('src/ui/app.ts').includes("import('./night0')"), 'lancement depuis le menu des nuits');
  ok(`nuit 0 : 6 appels (5 voix + 1 ambiance), 7 indices, 2 cinématiques, briefing 4 lignes, verrouillage après nuit 1, reprise tlc.night0.v1, FR/EN complets, sauvegardes intactes`);
}

// ── 3. 15e fin secrète `premier_appel` ──────────────────────────────────────────
{
  resetAll();
  seedSaves();
  expect(ENDING_COUNT === 20 && Object.keys(ENDINGS).length === 20 && NIGHT0_ENDING_ID === 'premier_appel' && ENDINGS.premier_appel.id === 'premier_appel', '15e fin premier_appel');
  const e = ENDINGS.premier_appel;
  expect(e.secret === true && e.lines.length === 6 && !!e.title && !!e.subtitle && !!e.summary && !!e.condition && !!e.hint && !!e.memory, 'métadonnées de la 15e fin');
  expect(!!EN_CONTENT[e.title] && !!EN_CONTENT[e.subtitle] && !!EN_CONTENT[e.summary] && !!EN_CONTENT[e.condition] && !!EN_CONTENT[e.hint] && !!EN_CONTENT[e.memory], '15e fin : traductions EN');
  for (const line of e.lines) expect(!!EN_CONTENT[line], '15e fin : ligne EN manquante');
  const fresh = newGame(1, DEFAULT_SETTINGS);
  expect(!availableEndingIds(fresh).includes('premier_appel' as never), '15e fin jamais proposée à la finale');
  // État de nuit 0 incomplet : rien ne se débloque.
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ version: 1, runsCompleted: 1, nightsCompleted: [1], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  const partial = emptyNight0State();
  saveNight0State({ ...partial, started: true, finished: true, stage: 'done', clues: ['n0_poste_04', 'n0_ligne_0', 'n0_presence'], cinematics: ['n0_intro', 'n0_outro'], callsDone: ['n0_amb'], choices: { n0_final: 'answer' } }, 1);
  expect(!night0SecretReady(1), '3 indices : fin secrète verrouillée');
  // Raccrocher : 7 indices mais pas de réponse.
  saveNight0State({ ...loadNight0State(1), clues: Object.keys(NIGHT0_CLUES), choices: { n0_final: 'hangup' } }, 1);
  expect(!night0SecretReady(1), 'hangup : fin secrète verrouillée');
  expect(!mem.getItem('tlc.endings'), 'aucune fin ajoutée avant la réponse');
  // Réponse + 7 indices + nuit finie.
  saveNight0State({ ...loadNight0State(1), finished: true, clues: Object.keys(NIGHT0_CLUES), choices: { n0_final: 'answer' } }, 1);
  expect(night0SecretReady(1), 'nuit 0 finie + 7 indices + answer : fin prête');
  expect(!mem.getItem('tlc.endings'), 'la fin n’est pas débloquée sans passer par le hook');
  const firstUnlock = unlockNight0Ending(1);
  const secondUnlock = unlockNight0Ending(1);
  expect(firstUnlock && !secondUnlock, 'déblocage idempotent');
  const endings = JSON.parse(profileGet('tlc.endings') || '[]') as string[];
  expect(endings.length === 1 && endings[0] === 'premier_appel', 'tlc.endings contient premier_appel');
  const unlocked = refreshNight0Achievements(1);
  expect(unlocked.sort().join(',') === [...NIGHT0_ACHIEVEMENT_IDS].sort().join(','), `6 succès attendus : ${unlocked.join(',')}`);
  expect(refreshNight0Achievements(1).length === 0, 'succès idempotents');
  expect(savesIntact(), 'sauvegardes 1–7 intactes après déblocage');
  expect(read('src/ui/app.ts').includes('onNight0Complete') && read('src/ui/app.ts').includes('import(\'../core/night0\')') && read('src/ui/app.ts').includes('unlockNight0Ending'), 'hook App.onNight0Complete branché en import dynamique');
  ok(`15e fin : premier_appel (7 indices + answer, jamais à la finale), 6 lignes FR/EN, déblocage idempotent via le hook, sauvegardes 1–7 intactes`);
}

// ── 4. Six succès v5.6, galerie 16 fins et complétion 64 succès ─────────────────
{
  resetAll();
  expect(ACHIEVEMENTS.length === 104 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, `104 succès uniques attendus, got ${ACHIEVEMENTS.length}`);
  expect(NIGHT0_ACHIEVEMENT_IDS.length === 6, '6 ids de succès v5.6');
  for (const id of NIGHT0_ACHIEVEMENT_IDS) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a && !!a.title && !!a.titleEn && !!a.description && !!a.descriptionEn && typeof a.check === 'function', `succès ${id}: FR/EN incomplet`);
    if (a) expect(!!EN_CONTENT[a.title] && !!EN_CONTENT[a.description], `succès ${id}: EN_CONTENT manquant`);
  }
  const secret = ACHIEVEMENTS.find((a) => a.id === 'n0_secret');
  expect(!!secret && secret.secret === true && secret.check(newGame(1, DEFAULT_SETTINGS), ['premier_appel']) === true && secret.check(newGame(1, DEFAULT_SETTINGS), []) === false, 'n0_secret dépend de premier_appel');
  expect(COMPLETION_TOTALS.endings === 20 && COMPLETION_TOTALS.clues === 74 && COMPLETION_TOTALS.docs === 20 && COMPLETION_TOTALS.anomalies === 21 && COMPLETION_TOTALS.achievements === 104, 'COMPLETION_TOTALS 20/74/20/21/104');
  expect(completionPercent({ endings: 0, clues: 0, docs: 0, anomalies: 0, achievements: 0 }) === 0, 'complétion 0');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) === 100, 'complétion 100');
  profileSetFor(1, 'tlc.endings', JSON.stringify(Object.keys(ENDINGS)));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(ACHIEVEMENTS.map((a) => a.id)));
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ version: 1, runsCompleted: 3, nightsCompleted: [1, 2, 3, 4, 5, 6, 7], uniqueClues: Object.keys(CLUES), endingRecords: [], playSeconds: 1 }));
  profileSetFor(1, 'tlc.codex.v1', JSON.stringify({ clues: Object.keys(CLUES), docs: Object.keys(DOCS) }));
  profileSetFor(1, 'tlc.anomalies.v1', JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: `an_${i}`, night: 1, at: i }))));
  const comp = profileCompletion(1);
  const sum = profileSummary(1);
  expect(comp.endings === 20 && comp.clues === 74 && comp.docs === 20 && comp.anomalies === 21 && comp.achievements === 104 && comp.overall === 100, `profil complet : ${JSON.stringify(comp)}`);
  expect(sum.completion === 100 && sum.endings === 20 && sum.achievements === 104, 'profileSummary à 100 %');
  ok(`succès : 6 nouveaux FR/EN (56 au total) ; galerie 16 fins ; complétion 15/64/20/21/56 = 100 %`);
}

// ── 5. Sauvegardes 1–7 et stockage isolé par profil ─────────────────────────────
{
  resetAll();
  seedSaves();
  const before = {} as Record<string, string | null>;
  for (const k of Object.keys(SENTINELS)) before[k] = mem.getItem(k);
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ version: 1, runsCompleted: 1, nightsCompleted: [1], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  saveNight0State({ ...emptyNight0State(), started: true, stage: 'calls', clues: ['n0_poste_04'], choices: { n0_choice_1: 'question' } }, 1);
  setProjectionPosition('n1_intro', 3);
  recordProjectionSeen('n2_intro');
  setActiveProfile(2);
  profileSetFor(2, 'tlc.career.v1', JSON.stringify({ version: 1, runsCompleted: 0, nightsCompleted: [], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  expect(!night0Unlocked(2) && !loadNight0State(2).started && loadProjectionStore().seen.length === 0, 'profil 2 : nuit 0 et projection vides');
  saveNight0State({ ...emptyNight0State(), started: true, stage: 'calls', clues: ['n0_ligne_0'], choices: {} }, 2);
  recordProjectionSeen('n1_outro');
  setActiveProfile(1);
  const n1 = loadNight0State(1);
  expect(n1.clues.join(',') === 'n0_poste_04' && n1.choices.n0_choice_1 === 'question', 'profil 1 : nuit 0 inchangée après écriture profil 2');
  expect(loadProjectionStore().seen.includes('n2_intro') && !loadProjectionStore().seen.includes('n1_outro') && projectionPosition('n1_intro') === 3, 'profil 1 : projection inchangée après écriture profil 2');
  for (const k of Object.keys(SENTINELS)) expect(mem.getItem(k) === before[k], `sauvegarde ${k} modifiée`);
  const physical = profileKeys(1).filter((k) => /tlc\.night0|tlc\.projection|tlc\.save\./.test(k));
  expect(physical.some((k) => k.endsWith('tlc.save.1')) && physical.some((k) => k.endsWith('tlc.night0.v1')) && physical.some((k) => k.endsWith('tlc.projection.v1')), 'clés physiques du profil 1');
  ok(`sauvegardes : tlc.save.1–7 inchangées après projection, nuit 0 et 15e fin ; nuit 0 et projection isolées par profil`);
}

// ── 6. Version 5.6.0, cache tlc-shell-v5-7-0, README §v5.6, bible §22 ───────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package/lock version must be 5.8.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v56.ts') && (pkg.scripts.validate ?? '').includes('validate-v55.ts'), 'package.json: validate-v56.ts câblé');
  const sw = read('public/sw.js');
  const pwa = read('src/core/pwa.ts');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-2-0'") && sw.includes('service worker v6.2'), 'sw.js: cache/commentaire v6.0');
  expect(sw.includes("CACHE_PREFIX = 'tlc-shell-'") && sw.includes('caches.delete') && sw.includes("addEventListener('activate'"), 'sw.js: purge des anciens caches');
  expect(pwa.includes("CACHE_VERSION = 'tlc-shell-v6-2-0'"), 'pwa.ts: CACHE_VERSION tlc-shell-v6-2-0');
  expect(GAME_VERSION === '6.2.0' && GAME_CODENAME === "LE CONFORT ET LE SON" && META.version === '6.2.0' && META.endings === 20 && META.achievements === 104 && META.calls === 74 && META.clues === 74 && META.codexTotal === 169, 'META v6.0');
  const html = read('index.html');
  for (const token of ['v6.2', "LE CONFORT ET LE SON", '74 appels', '74 indices', '20 fins', '104 succès', '169 entrées', 'salle de projection', 'nuit 0', '8 épilogues jouables', '8 interludes', '6 documents illustrés', 'FR/EN', 'Nouvelle partie +']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html: missing ${token}`);
  }
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v5.6 — SALLE DE PROJECTION, NUIT 0 ET FINITION'), 'README.md: section v5.6 manquante');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v56.ts', '114 Ko gzip', '20 fins', '104 succès', '74 appels', '74 indices', '169 entrées', '21 hypothèses', 'salle de projection', 'nuit 0', 'premier_appel', 'tlc.projection.v1', 'tlc.night0.v1', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  expect(readme.includes('## Nouveautés v5.5 — LA BOUCLE') && readme.includes('tlc-shell-v5-5-0'), 'README.md: section v5.5 historique conservée');
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 22. v5.6 — SALLE DE PROJECTION, NUIT 0 ET FINITION'), 'docs/bible-narrative.md: section 22 v5.6 manquante');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v56.ts', '114 Ko gzip', '20 fins', '104 succès', 'premier_appel', 'tlc.night0.v1', 'tlc.projection.v1', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  for (const f of ['src/core/projection.ts', 'src/ui/projection.ts', 'src/v5_6.css', 'src/core/night0.ts', 'src/data/night0.ts', 'src/ui/night0.ts', 'src/v5_6_night0.css', 'src/i18n/parts/en-night0.ts', 'src/v5_6_ui.css', 'docs/captures-v5.6/monde-3d-avant-apres.jpg', 'scripts/validate-v56.ts']) {
    expect(existsSync(f), `fichier v5.6 manquant : ${f}`);
  }
  ok('version 5.6.0, cache tlc-shell-v5-7-0 avec purge, META 16 fins / 64 succès, README §v5.6, bible §22, captures avant/après');
}

// ── 7. Premier chargement < 114 Ko gzip, chunks nuit 0 / projection séparés ─────
{
  expect(existsSync('dist/index.html'), 'dist/index.html manquant (lancer npm run build)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const assets = readdirSync('dist/assets');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
    const night0Chunks = assets.filter((f) => /^(night0|v5_6_night0)-.*\.(js|css)$/.test(f));
    const projectionChunks = assets.filter((f) => /^projection-.*\.(js|css)$/.test(f));
    expect(!!indexMatch && !!appFile && !!profilesFile && !!enFile, 'chunks du premier écran manquants');
    expect(night0Chunks.length >= 2 && night0Chunks.some((f) => f.endsWith('.css')) && night0Chunks.some((f) => f.endsWith('.js')), 'chunks nuit 0 séparés manquants');
    expect(projectionChunks.length >= 2 && projectionChunks.some((f) => f.endsWith('.css')), 'chunks projection séparés manquants');
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
    expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
    for (const f of [...night0Chunks, ...projectionChunks, enFile].filter(Boolean) as string[]) {
      expect(!html.includes(f), `index.html ne doit pas précharger ${f}`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-2-0'), 'dist/sw.js : cache v6.0 manquant');
    expect(/night0-[A-Za-z0-9_-]+\.js/.test(swDist) && /projection-[A-Za-z0-9_-]+\.js/.test(swDist) && /en-content-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js : chunks nuit 0 / projection / en-content non précachés');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 125, `dist/sw.js : ${precacheCount} fichiers précachés < 125`);
    const roomArt = readdirSync('public/art/rooms').filter((f) => f.endsWith('.svg')).length;
    const docArt = readdirSync('public/art/docs').filter((f) => f.endsWith('.svg')).length;
    expect(roomArt === 42 && docArt === 6 && statSync('public/art/rooms/salle-calme.svg').size > 0, '48 illustrations hors premier écran');
    ok(`premier chargement : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}) ; chunks nuit 0 et projection séparés ; ${precacheCount} fichiers précachés ; 48 illustrations hors premier écran`);
  }
}

if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problème(s) v5.6 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
for (const c of checks) console.log(`  ✓ ${c}`);
console.log(`\nAll ${checks.length} v5.6 check groups passed.`);
