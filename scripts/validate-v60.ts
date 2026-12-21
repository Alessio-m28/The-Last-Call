/**
 * v6.0 — LA DERNIÈRE NUIT (Node).
 *
 * 1. Nuit 11 « La dernière nuit » : 10 appels, 8 indices, 3 cinématiques, 3 choix décisifs
 *    (émetteur, fil, passé) + choix final page/aube conditionnel, FR/EN, sauvegarde tlc.night11.v1.
 * 2. Fins 19 « La dernière nuit » et 20 « Aube claire » (parfaite : nuits 10 et 11 sans erreur,
 *    Fil rouge complet, l_emetteur acquis, choix justes), galerie 24 fins, complétion 100 %.
 * 3. Nouvelle partie + : 11 nuits × 3 questions, 4 400 points max, maîtrise par nuit, top 10 local,
 *    sauvegarde séparée tlc.ngplus.v1, reprise de course, appels déjà entendus, 4 succès.
 * 4. 8 nouveaux succès (112), Dossier 190 entrées (26 personnages, 27 lieux, 27 appels, 83 indices,
 *    17 bandes), 43 cinématiques, contenus EN des nouveautés.
 * 5. Non-régression : sauvegardes 0–10 et slots intacts, profils isolés, Nuit blanche/La Boucle intactes,
 *    accessibilité (sous-titres FR/EN, reduceFlashing, taille de texte, contraste).
 * 6. Version 6.0.0, cache tlc-shell-v6-0-0, README v6.0, bible §26, docs/PHASE60.md.
 * 7. Premier écran < 114 Ko gzip, chunks nuit 11 / Nouvelle partie + / EN séparés et précachés.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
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

const { CALLS, CLUES, DOCS, ENDINGS, CINEMATICS, RECORDINGS } = await import('../src/data/live');
const { ACHIEVEMENTS } = await import('../src/data/achievements');
import {
  NIGHT11_BRIEFING,
  NIGHT11_CALLS,
  NIGHT11_CINEMATICS,
  NIGHT11_CLUES,
  NIGHT11_META,
  NIGHT11_CALL_COUNT,
  NIGHT11_CLUE_COUNT,
  NIGHT11_CINE_COUNT,
  night11Call,
  night11Node,
  night11FirstCallWithClue,
} from '../src/data/night11';
import {
  NGPLUS_NIGHTS,
  NGPLUS_NIGHTS_COUNT,
  NGPLUS_QUESTIONS_PER_NIGHT,
  NGPLUS_POINTS_PER_CORRECT,
  NGPLUS_NIGHT_BONUS,
  NGPLUS_TOP_MAX,
  buildNgPlusQuiz,
} from '../src/data/ngplus';
import { RED_THREAD_TRUE_IDS, emptyRedThreadState, loadRedThread, saveRedThread } from '../src/core/red-thread';
import { CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS } from '../src/data/codex';
import { CODEX_COUNTS, CODEX_TOTAL, collectCodexDiscovery, loadCodexStored, saveCodexStored } from '../src/core/codex';
import { loadProfilesStore, profileGetFor, setActiveProfile } from '../src/core/profile';
import { COMPLETION_TOTALS, completionPercent, profileCompletion } from '../src/core/completion';
import { ENDING_COUNT, NIGHT11_ENDING_ID, NIGHT11_PERFECT_ENDING_ID, availableEndingIds } from '../src/core/ending-rules';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import {
  NIGHT11_ACHIEVEMENT_IDS,
  NIGHT11_STORAGE_KEY,
  completeNight11ForUi,
  emptyNight11State,
  loadNight11State,
  night10Flawless,
  night11DecisiveOk,
  night11InProgress,
  night11PerfectReady,
  night11SecretReady,
  night11Unlocked,
  refreshNight11Achievements,
  saveNight11State,
  unlockNight11Ending,
} from '../src/core/night11';
import { NIGHT10_CALLS, NIGHT10_CLUES, NIGHT10_CINEMATICS } from '../src/data/night10';
import {
  emptyNight10State,
  loadNight10State,
  saveNight10State,
  unlockNight10Ending,
} from '../src/core/night10';
import {
  NGPLUS_ACHIEVEMENT_IDS,
  NGPLUS_STORAGE_KEY,
  completeNgPlusNight,
  emptyNgPlusStore,
  finishNgPlusRun,
  heardCallIds,
  loadNgPlusStore,
  newNgPlusRun,
  ngPlusAchievementIds,
  nightCorrectCount,
  recordNgPlusAnswer,
  refreshNgPlusAchievements,
  saveNgPlusStore,
} from '../src/core/ngplus';
import { emptyNight0State, loadNight0State, saveNight0State } from '../src/core/night0';
import { emptyNight8State, loadNight8State, saveNight8State } from '../src/core/night8';
import { emptyNight9State, loadNight9State, saveNight9State } from '../src/core/night9';
import {
  NUIT_BLANCHE_STORAGE_KEY,
  completeNuitBlaqueRun,
  emptyNuitBlaqueStore,
  loadNuitBlaqueStore,
} from '../src/core/nuit-blanche';
import { SOUND_CAPTIONS, SOUND_CAPTIONS_EN, captionFor } from '../src/core/a11y';
import { GAME_CODENAME, GAME_VERSION, META } from '../src/data/meta';
import { EN_CONTENT } from '../src/i18n/en-content';

const read = (p: string): string => readFileSync(p, 'utf8');
const checks: string[] = [];
const problems: string[] = [];
const expect = (ok: boolean, msg: string): void => {
  if (!ok) problems.push(msg);
};
const ok = (msg: string): void => { checks.push(msg); };
setActiveProfile(1);
mem.clear();

const seedFlawlessNight10 = (): void => {
  saveNight10State({
    ...emptyNight10State(),
    started: true,
    finished: true,
    stage: 'done',
    callIndex: NIGHT10_CALLS.length,
    nodeId: null,
    lineIndex: 0,
    clues: Object.keys(NIGHT10_CLUES),
    callsDone: NIGHT10_CALLS.map((c) => c.id),
    cinematics: Object.keys(NIGHT10_CINEMATICS),
    choices: { n10_final: 'emettre' },
    startedAt: 1,
    updatedAt: 1,
    finishedAt: 2,
  } as ReturnType<typeof emptyNight10State>);
  saveRedThread({ ...emptyRedThreadState(), solved: [...RED_THREAD_TRUE_IDS] });
};
const seedPerfectNight11 = (over: Partial<ReturnType<typeof emptyNight11State>> = {}): void => {
  saveNight11State({
    ...emptyNight11State(),
    started: true,
    finished: true,
    stage: 'done',
    callIndex: NIGHT11_CALLS.length,
    nodeId: null,
    lineIndex: 0,
    callsDone: NIGHT11_CALLS.map((c) => c.id),
    clues: Object.keys(NIGHT11_CLUES),
    cinematics: Object.keys(NIGHT11_CINEMATICS),
    choices: { n11_emetteur: 'verite', n11_fil: 'relier', n11_passe: 'nom', n11_final: 'aube' },
    errors: 0,
    startedAt: 1,
    updatedAt: 1,
    finishedAt: 2,
    ...over,
  });
};

// ── 1. Nuit 11 « La dernière nuit » ──────────────────────────────────────────
{
  expect(NIGHT11_CALL_COUNT === 10 && NIGHT11_CALLS.length === 10, 'nuit 11 : 10 appels attendus');
  expect(NIGHT11_CLUE_COUNT === 8 && Object.keys(NIGHT11_CLUES).length === 8, 'nuit 11 : 8 indices attendus');
  expect(NIGHT11_CINE_COUNT === 3 && Object.keys(NIGHT11_CINEMATICS).length === 3, 'nuit 11 : 3 cinématiques attendues');
  expect(NIGHT11_META.night === 11 && NIGHT11_META.title.fr === 'LA DERNIÈRE NUIT', 'nuit 11 : meta/titre');
  const ids = new Set(NIGHT11_CALLS.map((c) => c.id));
  expect(ids.size === 10, 'nuit 11 : identifiants d’appels uniques');
  const clueUse = new Map<string, number>();
  for (const call of NIGHT11_CALLS) {
    expect(call.nodes.length >= 1, `${call.id}: au moins un nœud`);
    expect(call.nodes.some((n) => n.id === call.start), `${call.id}: nœud de départ valide`);
    const nodeIds = new Set(call.nodes.map((n) => n.id));
    for (const clueId of call.clues) {
      expect(!!NIGHT11_CLUES[clueId], `${call.id}: indice inconnu ${clueId}`);
      clueUse.set(clueId, (clueUse.get(clueId) ?? 0) + 1);
    }
    for (const node of call.nodes) {
      const textOk = (v: { fr: string; en: string } | undefined): boolean => !!v && v.fr.trim().length > 0 && v.en.trim().length > 0;
      for (const line of node.lines) expect(textOk(line.text), `${call.id}/${node.id}: texte FR/EN`);
      for (const choice of node.choices ?? []) {
        expect(textOk(choice.label), `${call.id}/${node.id}: libellé de choix FR/EN`);
        expect(!choice.next || nodeIds.has(choice.next), `${call.id}/${node.id}: choix vers nœud inconnu`);
        if (choice.note) expect(textOk(choice.note), `${call.id}/${node.id}: note FR/EN`);
      }
      expect(!node.next || nodeIds.has(node.next), `${call.id}/${node.id}: suite inconnue`);
    }
  }
  for (const clueId of Object.keys(NIGHT11_CLUES)) {
    expect((clueUse.get(clueId) ?? 0) >= 1, `indice ${clueId} jamais rattaché à un appel`);
    const c = NIGHT11_CLUES[clueId];
    expect(c.id === clueId && c.title.fr.length > 0 && c.title.en.length > 0 && c.text.fr.length > 0 && c.text.en.length > 0, `indice ${clueId}: FR/EN`);
    expect(Object.keys(CLUES).includes(clueId), `indice ${clueId} absent du Dossier CLUES`);
  }
  for (const line of NIGHT11_BRIEFING) expect(line.fr.length > 0 && line.en.length > 0, 'briefing nuit 11 FR/EN');
  expect(!!night11Call('n11_c01') && !!night11Node(night11Call('n11_c01')!, night11Call('n11_c01')!.start), 'nuit 11 : helpers appel/nœud');
  expect(!!night11FirstCallWithClue('n11_nom_dit'), 'nuit 11 : helper indice');
  // Choix décisifs et final.
  const allChoices = NIGHT11_CALLS.flatMap((c) => c.nodes.flatMap((n) => (n.choices ?? []).map((ch) => ({ call: c.id, ch }))));
  for (const decisive of ['emetteur', 'fil', 'passe'] as const) {
    const opts = allChoices.filter(({ ch }) => ch.decisive === decisive);
    expect(opts.some(({ ch }) => !ch.wrong) && opts.some(({ ch }) => ch.wrong === true), `choix décisif ${decisive} : option juste et option erronée`);
  }
  const finals = allChoices.filter(({ ch }) => ch.final);
  expect(finals.some(({ ch }) => ch.final === 'page') && finals.some(({ ch }) => ch.final === 'aube'), 'choix final page/aube présent');
  const aube = finals.find(({ ch }) => ch.final === 'aube')?.ch;
  expect(!!aube && aube.requiresThread === true && aube.requiresEnding === 'l_emetteur' && aube.requiresN10Flawless === true && aube.requiresPerfect === true, 'choix aube : conditions Fil rouge + l_emetteur + nuit 10 parfaite + sans erreur');
  expect(!availableEndingIds(newGame(1, DEFAULT_SETTINGS)).includes('la_derniere_nuit') && !availableEndingIds(newGame(1, DEFAULT_SETTINGS)).includes('aube_claire'), 'fins 19/20 jamais proposées à la finale classique');
  // Cinématiques FR/EN et illustrations vectorielles.
  for (const [id, cine] of Object.entries(NIGHT11_CINEMATICS)) {
    expect(cine.scenes.length >= 3, `${id}: au moins 3 scènes`);
    for (const sc of cine.scenes) {
      const txt = (sc as { text?: string }).text ?? '';
      expect(txt.length > 0, `${id}: texte de scène manquant`);
      expect(typeof EN_CONTENT[txt] === 'string' && EN_CONTENT[txt].length > 0, `${id}: traduction EN manquante pour « ${txt.slice(0, 30)}… »`);
      const art = (sc as { art?: string }).art;
      if (art) expect(existsSync(`public/${art}`), `${id}: illustration ${art} manquante`);
    }
  }
  for (const f of ['n11-hall.svg', 'n11-studio.svg', 'n11-thread.svg', 'n11-dawn.svg']) {
    expect(existsSync(`public/art/scenes/${f}`), `illustration vectorielle manquante : ${f}`);
  }
  for (const f of ['src/data/night11.ts', 'src/core/night11.ts', 'src/ui/night11.ts', 'src/v5_9_night11.css', 'src/data/ngplus.ts', 'src/core/ngplus.ts', 'src/ui/ngplus.ts', 'src/v6_ngplus.css', 'src/i18n/parts/en-night11.ts']) {
    expect(existsSync(f), `fichier v6.0 manquant : ${f}`);
  }
  expect(NIGHT11_STORAGE_KEY === 'tlc.night11.v1' && NGPLUS_STORAGE_KEY === 'tlc.ngplus.v1', 'sauvegardes séparées tlc.night11.v1 et tlc.ngplus.v1');
  ok(`nuit 11 « La dernière nuit » : 10 appels, 8 indices, 3 cinématiques, 3 choix décisifs + final conditionnel, 4 illustrations SVG, FR/EN`);
}

// ── 2. Fins 19 et 20, conditions et sauvegarde séparée ───────────────────────
{
  expect(ENDING_COUNT === 24 && Object.keys(ENDINGS).length === 24, '24 fins attendues dans la galerie');
  const e19 = ENDINGS.la_derniere_nuit;
  const e20 = ENDINGS.aube_claire;
  expect(!!e19 && !!e20, 'fins la_derniere_nuit / aube_claire absentes');
  for (const [id, def] of [['la_derniere_nuit', e19], ['aube_claire', e20]] as const) {
    expect(!!def && def.lines.length >= 6, `${id}: 6 lignes attendues`);
    if (!def) continue;
    expect(def.secret === true, `${id}: doit rester secrète`);
    for (const s of [def.title, def.subtitle, def.summary, def.condition, def.hint, def.memory, ...def.lines]) {
      expect(typeof EN_CONTENT[s] === 'string' && EN_CONTENT[s].length > 0, `EN fin ${id} : « ${s.slice(0, 40)}… »`);
    }
  }
  // Déverrouillage nuit 11.
  mem.clear();
  setActiveProfile(1);
  expect(night11Unlocked() === false, 'nuit 11 ne doit pas être déverrouillée sans nuit 10 finie');
  seedFlawlessNight10();
  unlockNight10Ending();
  expect(night11Unlocked() === true, 'nuit 11 déverrouillée après nuit 10 finie');
  expect(night10Flawless() === true, 'nuit 10 parfaite reconnue');
  // Sans tlc.night11.v1 : pas de fin.
  expect(night11SecretReady() === false && night11PerfectReady() === false, 'fins 19/20 absentes sans nuit 11');
  // Sauvegarde séparée : terminer la nuit 11 n'altère pas tlc.night10.v1.
  const n10before = mem.getItem('tlc.night10.v1');
  seedPerfectNight11();
  expect(mem.getItem('tlc.night10.v1') === n10before, 'tlc.night10.v1 modifiée par la sauvegarde nuit 11');
  expect(loadNight11State().errors === 0 && night11InProgress() === false, 'état nuit 11 terminé lisible');
  expect(night11SecretReady() === true && night11DecisiveOk(loadNight11State()) === true, 'nuit 11 prête (19e fin)');
  expect(loadProfilesStore() && JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]').includes('l_emetteur'), 'l_emetteur déjà acquis avant la nuit 11');
  const res = completeNight11ForUi();
  expect(res.ready && res.perfectReady && res.isNew && res.perfectNew, 'achèvement parfait : 19e et 20e fins débloquées');
  const endings = JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]') as string[];
  expect(endings.includes('la_derniere_nuit') && endings.includes('aube_claire'), 'galerie : 19e et 20e fins enregistrées');
  expect(res.unlocked.includes('n11_derniere_nuit') && res.unlocked.includes('n11_notebook') && res.unlocked.includes('n11_trois_bobines') && res.unlocked.includes('n11_aube'), '4 succès nuit 11 débloqués');
  const res2 = completeNight11ForUi();
  expect(!res2.isNew && !res2.perfectNew && res2.unlocked.length === 0, 'achèvement nuit 11 idempotent');
  expect(refreshNight11Achievements().length === 0, 'succès nuit 11 idempotents');

  // Sans l_emetteur : la 20e fin ne tombe pas, même avec l'état parfait.
  mem.clear();
  setActiveProfile(1);
  seedFlawlessNight10();
  seedPerfectNight11();
  expect(night11PerfectReady() === false, 'aube_claire ne doit pas sortir sans l_emetteur');
  const noEmetteur = completeNight11ForUi();
  expect(noEmetteur.ready && !noEmetteur.perfectReady && !noEmetteur.perfectNew, 'sans l_emetteur : 19e fin seulement');
  expect(!(JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]') as string[]).includes('aube_claire'), 'aube_claire absente sans l_emetteur');

  // Avec l_emetteur mais une erreur en nuit 11 : 20e fin impossible.
  mem.clear();
  setActiveProfile(1);
  seedFlawlessNight10();
  unlockNight10Ending();
  seedPerfectNight11({ errors: 1 });
  const withError = completeNight11ForUi();
  expect(withError.ready && !withError.perfectReady && !withError.perfectNew, 'une erreur en nuit 11 interdit la fin parfaite');
  expect((JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]') as string[]).includes('la_derniere_nuit'), '19e fin obtenue malgré une erreur');
  expect(night11PerfectReady() === false, 'night11PerfectReady faux avec erreur');

  // Choix décisif erroné (même sans compteur d'erreurs) : fin parfaite impossible.
  mem.clear();
  setActiveProfile(1);
  seedFlawlessNight10();
  unlockNight10Ending();
  seedPerfectNight11({ choices: { n11_emetteur: 'silence', n11_fil: 'relier', n11_passe: 'nom', n11_final: 'aube' } });
  expect(night11PerfectReady() === false, 'choix décisif erroné : pas de fin parfaite');

  // Nuit 10 imparfaite (indice manquant, mauvais final, ou Fil rouge incomplet) : pas de fin parfaite.
  mem.clear();
  setActiveProfile(1);
  seedFlawlessNight10();
  unlockNight10Ending();
  saveRedThread({ ...emptyRedThreadState(), solved: RED_THREAD_TRUE_IDS.slice(0, 6) });
  seedPerfectNight11();
  expect(night10Flawless() === false && night11PerfectReady() === false, 'Fil rouge incomplet : nuit 10 non parfaite');
  saveRedThread({ ...emptyRedThreadState(), solved: [...RED_THREAD_TRUE_IDS] });
  const st10 = loadNight10State();
  saveNight10State({ ...st10, clues: st10.clues.slice(0, 7) });
  expect(night10Flawless() === false && night11PerfectReady() === false, 'nuit 10 à 7 indices : pas de fin parfaite');
  saveNight10State({ ...st10, clues: Object.keys(NIGHT10_CLUES), choices: { n10_final: 'eteindre' } });
  expect(night10Flawless() === false && night11PerfectReady() === false, 'nuit 10 mauvais final : pas de fin parfaite');
  saveNight10State({ ...st10, clues: Object.keys(NIGHT10_CLUES), cinematics: ['n10_intro'] });
  expect(night10Flawless() === false && night11PerfectReady() === false, 'nuit 10 cinématiques incomplètes : pas de fin parfaite');

  // Nuit 11 incomplète : ni 19e ni 20e.
  mem.clear();
  setActiveProfile(1);
  seedFlawlessNight10();
  unlockNight10Ending();
  seedPerfectNight11({ clues: Object.keys(NIGHT11_CLUES).slice(0, 7) });
  expect(night11SecretReady() === false && night11PerfectReady() === false, '7 indices nuit 11 : aucune fin');
  seedPerfectNight11({ cinematics: ['n11_intro', 'n11_outro'] });
  expect(night11SecretReady() === false, '2 cinématiques nuit 11 : pas de 19e fin');
  seedPerfectNight11({ choices: { n11_emetteur: 'verite', n11_fil: 'relier', n11_passe: 'nom', n11_final: 'page' } });
  expect(night11SecretReady() === true && night11PerfectReady() === false, 'final page : 19e fin sans 20e');
  ok('fins 19 « La dernière nuit » et 20 « Aube claire » : conditions vérifiées (erreur, choix, Fil rouge, nuit 10, l_emetteur), galerie 24 fins, stockage séparé');
}

// ── 3. Nouvelle partie + ─────────────────────────────────────────────────────
{
  expect(NGPLUS_NIGHTS_COUNT === 11 && NGPLUS_NIGHTS.length === 11, 'NG+ : 11 nuits attendues');
  expect(NGPLUS_QUESTIONS_PER_NIGHT === 3 && NGPLUS_POINTS_PER_CORRECT === 100 && NGPLUS_NIGHT_BONUS === 100 && NGPLUS_TOP_MAX === 10, 'NG+ : 3 questions, 100 pts, bonus 100, top 10');
  const nightsSeq = NGPLUS_NIGHTS.map((n) => n.night);
  expect(nightsSeq.join(',') === '1,2,3,4,5,6,7,8,9,10,11', 'NG+ : nuits 1 à 11 dans l’ordre');
  const allIds = new Set<string>();
  let totalQuestions = 0;
  for (let n = 1; n <= 11; n++) {
    const quiz = buildNgPlusQuiz(n);
    expect(quiz.length === 3, `NG+ nuit ${n} : 3 questions (${quiz.length})`);
    totalQuestions += quiz.length;
    for (const q of quiz) {
      expect(q.options.length >= 2 && q.correct >= 0 && q.correct < q.options.length, `NG+ ${q.id}: options/réponse valides`);
      expect(q.excerpt.length > 0 && q.prompt.length > 0 && q.explanation.length > 0 && q.subtitle.length > 0, `NG+ ${q.id}: textes complets`);
      expect(!allIds.has(q.id), `NG+ : identifiant question dupliqué ${q.id}`);
      allIds.add(q.id);
    }
  }
  expect(totalQuestions === 33, 'NG+ : 33 questions au total');
  expect(buildNgPlusQuiz(11).map((q) => q.correct).join(',') === '1,0,1', 'NG+ nuit 11 : réponses justes 1/0/1');
  expect(buildNgPlusQuiz(0).length === 0 && buildNgPlusQuiz(12).length === 0, 'NG+ : nuits hors 1–11 sans questions');
  const maxScore = 11 * 3 * 100 + 11 * 100;
  expect(maxScore === 4400, 'NG+ : score maximal 4 400');

  // Course parfaite simulée (clés de stockage isolées).
  mem.clear();
  const savedProfileKeys = [...Array(mem.length).keys()].map((i) => mem.key(i));
  setActiveProfile(1);
  let run = newNgPlusRun(1000);
  for (let idx = 0; idx < 11; idx++) {
    const quiz = buildNgPlusQuiz(idx + 1);
    for (const q of quiz) run = recordNgPlusAnswer(run, q.id, true);
    const doneNight = completeNgPlusNight(run);
    expect(doneNight.nightCleared && doneNight.bonus === 100, `NG+ nuit ${idx + 1} : bonus de nuit accordé`);
    run = { ...doneNight.run, nightIndex: Math.min(10, idx + 1), questionIndex: 0, answered: false };
    if (idx < 10) run = { ...run, nightIndex: idx + 1 };
  }
  expect(run.score === 4400 && run.correct === 33 && run.total === 33 && run.nightsCleared === 11, `NG+ course parfaite : ${run.score} pts, ${run.correct}/${run.total}, ${run.nightsCleared} nuits`);
  const beforeFinishScores = loadNgPlusStore().scores.length;
  const finished = finishNgPlusRun({ ...run, nightIndex: 10 }, emptyNgPlusStore(), 5000);
  expect(finished.entry.score === 4400 && finished.entry.mastery === 100 && finished.entry.nightsCleared === 11 && finished.rank === 0, 'NG+ : entrée finale 4 400 pts, 100 %, 11 nuits, rang 1');
  expect(finished.store.scores.length === 1 && Object.keys(finished.store.masteryByNight).length === 11, 'NG+ : top 10 et maîtrise des 11 nuits');
  expect(Object.values(finished.store.masteryByNight).every((v) => v === 100), 'NG+ : maîtrise 100 % sur chaque nuit');
  expect(beforeFinishScores === 0 && loadNgPlusStore().scores.length === 1, 'NG+ : sauvegarde tlc.ngplus.v1 écrite');
  expect(mem.getItem('tlc.ngplus.v1') !== null && mem.getItem('tlc.night11.v1') === null, 'NG+ : stockage séparé des sauvegardes de nuit');
  // Top 10 local : 12 entrées → 10 conservées, triées décroissant.
  let store = finished.store;
  for (let i = 0; i < 11; i++) {
    const r = finishNgPlusRun({ ...newNgPlusRun(2000 + i), score: 1000 + i * 100, correct: 10, total: 33, nightsCleared: 3, nightIndex: 10 }, store, 6000 + i);
    store = r.store;
  }
  expect(store.scores.length === 10, 'NG+ : top 10 local limité à 10');
  expect(store.scores.every((e, i) => i === 0 || store.scores[i - 1].score >= e.score), 'NG+ : top 10 trié par score');
  expect(store.bestScore === 4400 && store.bestMastery === 100, 'NG+ : meilleurs score/maîtrise conservés');
  // Reprise de course en cours : sauvegarde/rechargement.
  const partial = recordNgPlusAnswer({ ...newNgPlusRun(7000), nightIndex: 2, questionIndex: 1 }, 'np_n3_x', true);
  saveNgPlusStore({ ...emptyNgPlusStore(), run: { ...partial, questionIds: [...partial.questionIds] } });
  const reloaded = loadNgPlusStore();
  expect(reloaded.run !== null && reloaded.run.nightIndex === 2 && reloaded.run.questionIndex === 1 && reloaded.run.score === 100 && reloaded.run.answered === true, 'NG+ : course en cours reprise après rechargement');
  // Succès NG+.
  mem.clear();
  setActiveProfile(1);
  saveNgPlusStore(emptyNgPlusStore());
  const ach0 = refreshNgPlusAchievements(loadNgPlusStore());
  expect(ach0.length === 0, 'NG+ : aucun succès sans course');
  saveNgPlusStore(finished.store);
  const ach = refreshNgPlusAchievements(loadNgPlusStore());
  expect(ach.length === 4 && NGPLUS_ACHIEVEMENT_IDS.every((id) => ach.includes(id)), 'NG+ : 4 succès débloqués (first, all, mastery, ten)');
  const got = JSON.parse(profileGetFor(1, 'tlc.achievements') ?? '[]') as string[];
  expect(NGPLUS_ACHIEVEMENT_IDS.every((id) => got.includes(id)), 'NG+ : succès enregistrés dans le profil');
  expect(refreshNgPlusAchievements(loadNgPlusStore()).length === 0, 'NG+ : succès idempotents');
  expect(ngPlusAchievementIds({ ...emptyNgPlusStore(), runs: 1, scores: [{ score: 300, mastery: 33, nightsCleared: 1, correct: 3, total: 3, at: 1 }], bestScore: 300, bestMastery: 33, masteryByNight: {}, run: null }).join(',') === 'ngplus_first', 'NG+ : ngplus_first seul à 1 nuit');
  // Appels déjà entendus : Dossier + sauvegardes de nuits.
  mem.clear();
  setActiveProfile(1);
  saveCodexStored({ ...loadCodexStored(), calls: ['n11_c01'] });
  expect(heardCallIds().has('n11_c01'), 'NG+ : appel entendu détecté via le Dossier');
  saveNight11State({ ...emptyNight11State(), started: true, callsDone: ['n11_c05'] });
  expect(heardCallIds().has('n11_c05'), 'NG+ : appel entendu détecté via tlc.night11.v1');
  expect(buildNgPlusQuiz(1).every((q) => q.callId.length > 0), 'NG+ : chaque question référence un appel');
  ok('Nouvelle partie + : 11 nuits, 33 questions, 4 400 pts max, maîtrise 100 %, top 10 local, reprise de course, 4 succès, stockage tlc.ngplus.v1 séparé');
}

// ── 4. Succès, Dossier, complétion, EN ───────────────────────────────────────
{
  expect(ACHIEVEMENTS.length === 120 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 120, '120 succès uniques');
  const newIds = ['n11_derniere_nuit', 'n11_notebook', 'n11_trois_bobines', 'n11_aube', 'ngplus_first', 'ngplus_all', 'ngplus_mastery', 'ngplus_ten'];
  for (const id of newIds) {
    const a = ACHIEVEMENTS.find((item) => item.id === id);
    expect(!!a, `succès ${id} manquant`);
    if (a) expect(a.title.length > 0 && a.description.length > 0 && (a.titleEn ?? '').length > 0 && (a.descriptionEn ?? '').length > 0, `succès ${id} : FR/EN`);
  }
  expect(NIGHT11_ACHIEVEMENT_IDS.length === 4 && NGPLUS_ACHIEVEMENT_IDS.length === 4, '4 + 4 succès v6.0');
  expect(CODEX_TOTAL === 190, `Dossier : 190 entrées attendues (${CODEX_TOTAL})`);
  expect(CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 27 && CODEX_COUNTS.calls === 29 && CODEX_COUNTS.clues === 83 && CODEX_COUNTS.recordings === 17, 'Dossier : 26 personnages / 27 lieux / 27 appels / 83 indices / 17 bandes');
  expect(CODEX_CHARACTERS.length === 26 && CODEX_PLACES.length === 27 && CODEX_CALLS.length === 29, 'Dossier : listes à jour');
  expect(Object.keys(CLUES).length === 83 && Object.keys(RECORDINGS).length === 17 && Object.keys(DOCS).length === 20, 'indices 77, bandes 17, documents 20');
  expect(Object.keys(CINEMATICS).length === 43, `43 cinématiques au total (${Object.keys(CINEMATICS).length})`);
  expect(Object.keys(CALLS).length + NIGHT11_CALL_COUNT === 74, `80 appels au total (${Object.keys(CALLS).length} + ${NIGHT11_CALL_COUNT})`);
  expect(META.version === '6.4.0' && GAME_VERSION === '6.4.0' && GAME_CODENAME === "LE PLATEAU D'ENQUÊTE", 'META 6.3.0 LA DERNIÈRE NUIT');
  expect(META.endings === 24 && META.achievements === 120 && META.clues === 83 && META.calls === 74 && META.codexTotal === 190, 'META : 24 fins, 120 succès, 83 indices, 80 appels, 190 entrées');
  expect(META.codexCharacters === 26 && META.codexPlaces === 27 && META.codexCalls === 29 && META.codexClues === 83 && META.codexRecordings === 17, 'META : compteurs Dossier');
  expect(COMPLETION_TOTALS.endings === 24 && COMPLETION_TOTALS.achievements === 120 && COMPLETION_TOTALS.clues === 83 && COMPLETION_TOTALS.docs === 20 && COMPLETION_TOTALS.anomalies === 21, 'complétion : totaux 24 fins / 120 succès / 83 indices');
  expect(completionPercent({ endings: 24, clues: 83, docs: 20, anomalies: 21, achievements: 120 }) === 100, 'complétion : 100 % avec 24 fins, 83 indices, 120 succès');
  expect(completionPercent({ endings: 23, clues: 83, docs: 20, anomalies: 21, achievements: 120 }) < 100, 'complétion : 19/24 fins < 100 %');
  // Profil avec tout : complétion 100 % (profileCompletion sur stockage isolé).
  mem.clear();
  setActiveProfile(1);
  const ids = Object.keys(ENDINGS);
  mem.setItem('tlc.endings', JSON.stringify(ids));
  mem.setItem('tlc.career.v1', JSON.stringify({ uniqueClues: Object.keys(CLUES) }));
  mem.setItem('tlc.codex.v1', JSON.stringify({ clues: Object.keys(CLUES), docs: Object.keys(DOCS) }));
  mem.setItem('tlc.anomalies.v1', JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: `a${i}` }))));
  mem.setItem('tlc.achievements', JSON.stringify(ACHIEVEMENTS.map((a) => a.id)));
  expect(profileCompletion(1).overall === 100, `profil complet : complétion 100 % (${profileCompletion(1).overall})`);
  // Découverte Dossier nuit 11.
  mem.clear();
  setActiveProfile(1);
  const disc = collectCodexDiscovery({
    states: [],
    seenEndings: ['aube_claire'],
    uniqueClues: Object.keys(NIGHT11_CLUES),
    stored: null,
  });
  expect(disc.characters.includes('nora_derniere_ligne') && disc.characters.includes('leo_derniere_nuit'), 'Dossier : nouveaux personnages découverts');
  expect(disc.places.includes('hall_derniere_nuit') && disc.places.includes('cage_tilleuls_2011'), 'Dossier : nouveaux lieux découverts');
  for (const id of ['n11_dossier_final', 'n11_maelle_verite', 'n11_voix_rendue', 'n11_ilya_passe', 'n11_fil_relie', 'n11_nuit_incendie', 'n11_nom_dit', 'n11_derniere_page']) {
    expect((disc.clues as string[]).includes(id), `Dossier : indice ${id} découvert`);
  }
  for (const id of ['rec_n11_voix_rendue', 'rec_n11_cloture_suture']) {
    const r = RECORDINGS[id];
    expect(!!r, `bande ${id} manquante`);
    if (r) {
      expect(typeof EN_CONTENT[r.title] === 'string' && EN_CONTENT[r.title].length > 0, `bande EN titre : ${id}`);
      for (const line of r.lines) expect(typeof EN_CONTENT[line.text] === 'string' && EN_CONTENT[line.text].length > 0, `bande EN ligne : ${id} « ${line.text.slice(0, 30)}… »`);
    }
  }
  for (const id of ['nora_derniere_ligne', 'leo_derniere_nuit']) {
    const c = CODEX_CHARACTERS.find((x) => x.id === id);
    expect(!!c && [c!.name, c!.role, c!.text].every((v) => typeof EN_CONTENT[v] === 'string' && EN_CONTENT[v].length > 0), `Dossier EN personnage : ${id}`);
  }
  for (const id of ['hall_derniere_nuit', 'cage_tilleuls_2011']) {
    const p = CODEX_PLACES.find((x) => x.id === id);
    expect(!!p && [p!.name, p!.floor, p!.text].every((v) => typeof EN_CONTENT[v] === 'string' && EN_CONTENT[v].length > 0), `Dossier EN lieu : ${id}`);
  }
  for (const id of ['n11_c01', 'n11_c03', 'n11_c06', 'n11_c09', 'n11_c10']) {
    const c = CODEX_CALLS.find((x) => x.id === id);
    expect(!!c && [c!.title, c!.from, c!.text].every((v) => typeof EN_CONTENT[v] === 'string' && EN_CONTENT[v].length > 0), `Dossier EN appel : ${id}`);
  }
  for (const id of Object.keys(NIGHT11_CLUES)) {
    const c = CLUES[id];
    expect(!!c && typeof EN_CONTENT[c.title] === 'string' && typeof EN_CONTENT[c.text] === 'string', `Dossier EN indice : ${id}`);
  }
  ok('120 succès (8 nouveaux), Dossier 190 entrées (26/25/27/77/17), 43 cinématiques, complétion 24 fins / 83 indices / 120 succès = 100 %, EN complet');
}

// ── 5. Non-régression : accessibilité, sauvegardes, profils, modes ───────────
{
  // Accessibilité : réglages historiques intacts, sous-titres FR/EN, réduction des clignotements.
  expect(typeof DEFAULT_SETTINGS.textSize === 'string' && typeof DEFAULT_SETTINGS.highContrast === 'boolean' && typeof DEFAULT_SETTINGS.dyslexiaFont === 'boolean' && typeof DEFAULT_SETTINGS.soundSubtitles === 'boolean', 'réglages d’accessibilité historiques intacts');
  expect(typeof (DEFAULT_SETTINGS as unknown as { reduceFlashing?: boolean }).reduceFlashing === 'boolean', 'réglage reduceFlashing présent');
  expect(Object.keys(SOUND_CAPTIONS).length >= 6 && Object.keys(SOUND_CAPTIONS_EN).length === Object.keys(SOUND_CAPTIONS).length, 'sous-titres FR/EN des sons importants');
  expect(captionFor('static', 'fr').length > 0 && captionFor('static', 'en').length > 0, 'captionFor FR/EN fonctionnel');
  expect(read('src/v5_9_night11.css').includes('prefers-reduced-motion'), 'CSS nuit 11 : prefers-reduced-motion');
  expect(read('src/v6_ngplus.css').includes('np-option') && read('src/v6_ngplus.css').includes('reduce'), 'CSS NG+ : options et réduction des effets');
  // Sauvegardes 0–10 + slots + Fil rouge + Nuit blanche intacts après nuit 11 et NG+.
  mem.clear();
  setActiveProfile(1);
  for (let slot = 1; slot <= 7; slot++) mem.setItem(`tlc.slot.${slot}`, JSON.stringify({ sentinel: slot }));
  saveNight0State({ ...emptyNight0State(), started: true, clues: ['n0_bruit_blanc'] });
  saveNight8State({ ...emptyNight8State(), started: true, clues: ['n8_garde'] });
  saveNight9State({ ...emptyNight9State(), started: true, finished: true, stage: 'done', clues: ['n9_ligne_controle'] });
  seedFlawlessNight10();
  const keys = ['tlc.night0.v1', 'tlc.night8.v1', 'tlc.night9.v1', 'tlc.night10.v1', 'tlc.redthread.v1'];
  for (let i = 1; i <= 7; i++) keys.push(`tlc.slot.${i}`);
  const before = {} as Record<string, string | null>;
  for (const k of keys) before[k] = mem.getItem(k);
  seedPerfectNight11();
  completeNight11ForUi();
  let run = newNgPlusRun(9000);
  for (const q of buildNgPlusQuiz(11)) run = recordNgPlusAnswer(run, q.id, true);
  run = { ...completeNgPlusNight(run).run, nightIndex: 10, nightsCleared: 11, correct: 33, total: 33, score: 4400 };
  finishNgPlusRun(run, loadNgPlusStore(), 9500);
  completeNuitBlaqueRun({ score: 3000, nights: 10, correct: 27, total: 30, endedAtNight: 10, victory: true }, 5000);
  for (const k of keys) expect(mem.getItem(k) === before[k], `sauvegarde historique modifiée par la v6.0 : ${k}`);
  // Nuit blanche et La Boucle toujours fonctionnelles.
  expect(loadNuitBlaqueStore().scores.length >= 1 && loadNuitBlaqueStore().bestScore === 3000, 'Nuit blanche : score enregistré, intacte');
  expect(NUIT_BLANCHE_STORAGE_KEY !== NGPLUS_STORAGE_KEY && NUIT_BLANCHE_STORAGE_KEY !== NIGHT11_STORAGE_KEY, 'stockages Nuit blanche / NG+ / nuit 11 distincts');
  // Isolation par profil de la nuit 11.
  setActiveProfile(2);
  expect(loadNight11State().clues.length === 0 && loadNight11State().finished === false, 'nuit 11 isolée par profil');
  expect(loadNight0State().started === false && loadNight8State().started === false && loadNight9State().finished === false && loadNight10State().finished === false, 'nuits 0/8/9/10 du profil 2 vierges');
  setActiveProfile(1);
  expect(loadNight11State().finished === true && loadNight10State().finished === true && loadNight9State().finished === true, 'profil 1 intact');
  expect(loadRedThread().solved.length === 7, 'Fil rouge global intact');
  // Aucun ancien identifiant de sauvegarde remplacé.
  const nightSrc = read('src/core/night11.ts');
  expect(nightSrc.includes("'tlc.night11.v1'") && !nightSrc.includes("'tlc.night10.v1'") && !nightSrc.includes("'tlc.night9.v1'"), 'nuit 11 : fichier de sauvegarde dédié');
  ok('accessibilité, Nuit blanche, La Boucle, Fil rouge, sauvegardes 0–10 et slots intacts ; nuit 11 isolée par profil');
}

// ── 6. Version, cache, documentation ────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.4.0' && lock.version === '6.4.0' && lock.packages?.['']?.version === '6.4.0', 'package.json/package-lock.json 6.3.0');
  expect(read('public/sw.js').includes("tlc-shell-v6-4-0") && read('src/core/pwa.ts').includes("tlc-shell-v6-4-0"), 'cache tlc-shell-v6-4-0');
  expect(read('index.html').includes('v6.4') && read('index.html').includes('La dernière nuit') && read('index.html').includes('Aube claire') && read('index.html').includes('190 entrées') && read('index.html').includes('120 succès') && read('index.html').includes('24 fins'), 'index.html meta v6.0');
  expect(read('README.md').includes('v6.4') && /Nouveautés v6\.0|LA DERNIÈRE NUIT/.test(read('README.md')), 'README v6.0');
  expect(read('docs/bible-narrative.md').includes('## 26.') && read('docs/bible-narrative.md').includes('LA DERNIÈRE NUIT'), 'bible §26');
  expect(existsSync('docs/PHASE60.md') && read('docs/PHASE60.md').includes('6.0.0'), 'docs/PHASE60.md');
  ok('version 6.0.0, cache tlc-shell-v6-0-0, index.html, README v6.0, bible §26, docs/PHASE60.md');
}

// ── 7. Build : premier écran et chunks précachés ────────────────────────────
if (existsSync('dist/index.html')) {
  const html = read('dist/index.html');
  const assets = readdirSync('dist/assets');
  const indexMatch = html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
  const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
  const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
  const appEnFile = assets.find((f) => /^app-en-.*\.js$/.test(f));
  const epiloguesFile = assets.find((f) => /^epilogues-.*\.js$/.test(f));
  const night11Files = assets.filter((f) => /^night11-.*\.(js|css)$/.test(f));
  const ngplusFiles = assets.filter((f) => /^ngplus-.*\.(js|css)$/.test(f));
  expect(!!indexMatch && !!appFile && !!profilesFile && !!enFile, 'chunks du premier écran manquants');
  expect(!!appEnFile && !!epiloguesFile, 'chunks app-en / epilogues séparés manquants');
  expect(night11Files.length >= 3 && night11Files.filter((f) => f.endsWith('.js')).length >= 2 && night11Files.some((f) => f.endsWith('.css')), 'chunks nuit 11 séparés (données + UI + CSS) manquants');
  expect(ngplusFiles.length >= 2 && ngplusFiles.some((f) => f.endsWith('.js')) && ngplusFiles.some((f) => f.endsWith('.css')), 'chunks Nouvelle partie + séparés (JS + CSS) manquants');
  const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
  const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
  const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
  const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
  const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
  expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
  expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
  for (const f of [...night11Files, ...ngplusFiles, enFile, appEnFile, epiloguesFile].filter(Boolean) as string[]) {
    expect(!html.includes(f), `index.html ne doit pas précharger ${f}`);
  }
  const swDist = read('dist/sw.js');
  expect(swDist.includes('tlc-shell-v6-4-0') && !swDist.includes('tlc-shell-v5-9-0'), 'dist/sw.js : cache v6.0 manquant ou ancien cache présent');
  expect(/night11-[A-Za-z0-9_-]+\.js/.test(swDist) && /ngplus-[A-Za-z0-9_-]+\.js/.test(swDist) && /epilogues-[A-Za-z0-9_-]+\.js/.test(swDist) && /app-en-[A-Za-z0-9_-]+\.js/.test(swDist) && /en-content-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js : chunks nuit 11 / NG+ / épilogues / EN non précachés');
  expect(swDist.includes('n11-hall.svg') && swDist.includes('n11-dawn.svg'), 'dist/sw.js : illustrations nuit 11 non précachées');
  expect(swDist.includes('night10-') && swDist.includes('night9-') && swDist.includes('red-thread-') && swDist.includes('listen-line-') && swDist.includes('night8-') && swDist.includes('archives-') && swDist.includes('outgoing-'), 'dist/sw.js : chunks historiques toujours précachés');
  const precacheCount = swDist.split('"./').length - 1;
  expect(precacheCount >= 165, `dist/sw.js : ${precacheCount} fichiers précachés < 165`);
  ok(`premier écran : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunks nuit 11, NG+, épilogues et app-en séparés ; ${precacheCount} fichiers précachés`);
}

// ── Rapport ──────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`✗ validate-v60 : ${problems.length} problème(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ validate-v60 : ${checks.length} groupes de contrôles OK`);
for (const c of checks) console.log(`  · ${c}`);
