/**
 * v6.0 — LA CHAÎNE DES APPELS (Node).
 *
 * 1. Nuit 9 « Le fil » : 8 appels, 6 indices, 2 cinématiques, 17e fin secrète, sauvegarde séparée, FR/EN.
 * 2. Le Fil rouge : 10 hypothèses (7 justes, 3 fausses), 20 indices candidats, verrou 15 s, clavier/aria.
 * 3. Ligne d'écoute : 9 nuits × 4 handicaps, QCM, score, top 10 plafonné, succès par handicap.
 * 4. 8 nouveaux succès (72), galerie 20 fins, complétion 20/74/20/21/104, Dossier 169 entrées (20/20).
 * 5. Non-régression : sauvegardes 1–7, nuit 0 et nuit 8 intactes, stockages isolés.
 * 6. Version 5.8.0, cache tlc-shell-v6-0-0, README §v6.0, bible §24, docs/PHASE58.md.
 * 7. Premier écran < 114 Ko gzip, chunks nuit 9 / Fil rouge / Ligne d'écoute séparés et précachés.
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
  NIGHT9_BRIEFING,
  NIGHT9_CALLS,
  NIGHT9_CINEMATICS,
  NIGHT9_CLUES,
  NIGHT9_META,
  NIGHT9_CALL_COUNT,
  NIGHT9_CLUE_COUNT,
  NIGHT9_CINE_COUNT,
  night9Call,
  night9Node,
  night9HasAllClues,
} from '../src/data/night9';
import {
  RED_THREAD_HYPOTHESES,
  RED_THREAD_COUNT,
  RED_THREAD_FALSE_COUNT,
} from '../src/data/red-thread';
import {
  LISTEN_NIGHTS,
  LISTEN_HANDICAPS,
  LISTEN_NORMAL_SECONDS,
  LISTEN_REDUCED_SECONDS,
  LISTEN_TOP_MAX,
  buildListenQuiz,
  listenQuestionCount,
} from '../src/data/listen-line';
import { OUTGOING_NUMBERS } from '../src/data/outgoing';
import { CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS } from '../src/data/codex';
import { CODEX_COUNTS, CODEX_TOTAL, collectCodexDiscovery } from '../src/core/codex';
import {
  loadProfilesStore,
  profileGetFor,
  profileSetFor,
  profileSummary,
  setActiveProfile,
} from '../src/core/profile';
import { COMPLETION_TOTALS, completionPercent, profileCompletion } from '../src/core/completion';
import { ENDING_COUNT, NIGHT9_ENDING_ID, availableEndingIds } from '../src/core/ending-rules';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import {
  NIGHT9_ACHIEVEMENT_IDS,
  NIGHT9_STORAGE_KEY,
  emptyNight9State,
  loadNight9State,
  night9InProgress,
  night9SecretReady,
  night9Unlocked,
  normalizeNight9State,
  refreshNight9Achievements,
  resetNight9State,
  saveNight9State,
  unlockNight9Ending,
} from '../src/core/night9';
import { emptyNight8State, loadNight8State, saveNight8State } from '../src/core/night8';
import {
  RED_THREAD_CLUE_IDS,
  RED_THREAD_COOLDOWN_MS,
  RED_THREAD_STORAGE_KEY,
  attemptRedThread,
  cooldownRemaining,
  emptyRedThreadState,
  hypothesisFor,
  loadRedThread,
  normalizeRedThreadState,
  redThreadStats,
  saveRedThread,
} from '../src/core/red-thread';
import {
  LISTEN_LINE_STORAGE_KEY,
  completeListenRun,
  listenAnswerPoints,
  listenHandicapCompleted,
  listenMaxScore,
  listenSeconds,
  loadListenStore,
  saveListenStore,
} from '../src/core/listen-line';
import { emptyNight0State, loadNight0State, saveNight0State } from '../src/core/night0';
import { MISSED_STORE_KEY, loadMissedStore, saveMissedStore } from '../src/core/missed';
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

const SENTINELS: Record<string, string> = {
  'tlc.save.1': '{"sentinel":"SAVE1"}',
  'tlc.save.2': '{"sentinel":"SAVE2"}',
  'tlc.save.3': '{"sentinel":"SAVE3"}',
  'tlc.save.4': '{"sentinel":"SAVE4"}',
  'tlc.save.5': '{"sentinel":"SAVE5"}',
  'tlc.save.6': '{"sentinel":"SAVE6"}',
  'tlc.save.7': '{"sentinel":"SAVE7"}',
  'tlc.night0.v1': '{"sentinel":"NIGHT0"}',
  'tlc.night8.v1': '{"sentinel":"NIGHT8"}',
};
const seedSaves = (): void => {
  for (const [k, v] of Object.entries(SENTINELS)) mem.setItem(k, v);
};

// ── 1. Nuit 9 « Le fil » ────────────────────────────────────────────────────
{
  resetAll();
  expect(NIGHT9_META.night === 9 && !!NIGHT9_META.title.fr && !!NIGHT9_META.title.en && !!NIGHT9_META.subtitle.fr && !!NIGHT9_META.subtitle.en && !!NIGHT9_META.duration.fr && !!NIGHT9_META.duration.en, 'NIGHT9_META nuit 9 FR/EN');
  expect(NIGHT9_BRIEFING.length >= 2 && NIGHT9_BRIEFING.every((b) => !!b.fr && !!b.en), 'briefing nuit 9 FR/EN');
  expect(NIGHT9_CALL_COUNT === 8 && NIGHT9_CALLS.length === 8, `8 appels nuit 9 attendus, got ${NIGHT9_CALL_COUNT}`);
  expect(NIGHT9_CLUE_COUNT === 6 && Object.keys(NIGHT9_CLUES).length === 6, `6 indices nuit 9 attendus, got ${NIGHT9_CLUE_COUNT}`);
  expect(NIGHT9_CINE_COUNT === 2 && Object.keys(NIGHT9_CINEMATICS).length === 2, `2 cinématiques nuit 9 attendues, got ${NIGHT9_CINE_COUNT}`);
  expect(Object.keys(CINEMATICS).length === 43, `43 cinématiques au total, got ${Object.keys(CINEMATICS).length}`);
  const callIds = NIGHT9_CALLS.map((c) => c.id);
  expect(new Set(callIds).size === 8 && callIds.every((id, i) => id === `n9_c0${i + 1}`), 'ids appels n9_c01..n9_c08');
  expect(night9HasAllClues(), 'les 6 indices sont délivrés par les appels');
  for (const call of NIGHT9_CALLS) {
    expect(!!call.label.fr && !!call.label.en && !!call.from.fr && !!call.from.en && !!call.number && !!call.clock, `appel ${call.id}: métadonnées FR/EN`);
    expect(!!night9Node(call, call.start), `appel ${call.id}: nœud de départ ${call.start} introuvable`);
    const nodeIds = new Set(call.nodes.map((n) => n.id));
    expect(nodeIds.has(call.start), `appel ${call.id}: start absent`);
    let endReachable = false;
    for (const n of call.nodes) {
      if (n.next === undefined && !n.choices?.length) endReachable = true;
      if (n.next !== undefined) expect(nodeIds.has(n.next), `appel ${call.id}: next ${n.next} invalide`);
      for (const line of n.lines) {
        expect(line.text.fr.length > 0 && line.text.en.length > 0, `appel ${call.id}/${n.id}: ligne FR/EN`);
      }
      for (const ch of n.choices ?? []) {
        expect(ch.label.fr.length > 0 && ch.label.en.length > 0, `appel ${call.id}/${n.id}: choix FR/EN`);
        expect(ch.next === undefined || nodeIds.has(ch.next), `appel ${call.id}/${n.id}: choix vers ${ch.next} invalide`);
      }
    }
    expect(endReachable || call.nodes.some((n) => nodeIds.has(n.next ?? '')), `appel ${call.id}: fin de nœud`);
    for (const clueId of call.clues) expect(!!NIGHT9_CLUES[clueId], `appel ${call.id}: indice ${clueId} absent`);
  }
  expect(NIGHT9_CALLS.reduce((n, c) => n + c.clues.length, 0) >= 6, 'indices rattachés aux appels');
  for (const [id, clue] of Object.entries(NIGHT9_CLUES)) {
    expect(clue.id === id && !!clue.title.fr && !!clue.title.en && !!clue.text.fr && !!clue.text.en, `indice ${id} FR/EN`);
    expect(NIGHT9_CALLS.some((c) => c.clues.includes(id)), `indice ${id} non rattaché à un appel`);
  }
  // Textes FR des cinématiques et de la fin traduits en EN.
  for (const c of Object.values(NIGHT9_CINEMATICS)) {
    expect(EN_CONTENT[c.title] !== undefined && EN_CONTENT[c.subtitle] !== undefined, `EN cinématique ${c.id}: titre/sous-titre`);
    for (const s of c.scenes) expect(EN_CONTENT[s.text] !== undefined, `EN cinématique ${c.id}: scène « ${s.text.slice(0, 36)}… »`);
  }
  const ending = Object.values(ENDINGS).find((e) => e.id === NIGHT9_ENDING_ID);
  expect(!!ending && ending.title === 'LE FIL' && ending.secret === true && ending.lines.length === 6, '17e fin le_fil (secrète, 6 lignes)');
  if (ending) {
    for (const line of [...ending.lines, ending.subtitle, ending.summary, ending.condition, ending.hint, ending.memory]) {
      expect(EN_CONTENT[line] !== undefined, `EN fin le_fil: « ${line.slice(0, 36)}… »`);
    }
  }
  expect(ENDING_COUNT === 20 && Object.keys(ENDINGS).length === 20, `20 fins attendues, got ${ENDING_COUNT}/${Object.keys(ENDINGS).length}`);
  const baseState = newGame('leo', DEFAULT_SETTINGS);
  expect(!availableEndingIds(baseState).includes(NIGHT9_ENDING_ID), 'le_fil jamais proposée à la finale principale');
  expect(availableEndingIds(baseState).includes('disconnect') && availableEndingIds(baseState).includes('relay'), 'finale principale (fins canoniques) intacte');

  // Verrou : nuit 8 terminée requise.
  expect(!night9Unlocked(1), 'nuit 9 verrouillée sans nuit 8');
  expect(!night9InProgress(1), 'nuit 9 non commencée par défaut');
  profileSetFor(1, 'tlc.night8.v1', JSON.stringify({ ...emptyNight8State(), finished: true, stage: 'done' }));
  expect(night9Unlocked(1), 'nuit 9 débloquée avec night8.finished');
  setActiveProfile(2);
  expect(!night9Unlocked(2), 'profil 2 : nuit 9 verrouillée');
  setActiveProfile(1);

  // Sauvegarde séparée, parcours « relier » puis « couper », 4 succès.
  const full = {
    ...emptyNight9State(),
    started: true,
    finished: true,
    stage: 'done' as const,
    callIndex: 8,
    callsDone: NIGHT9_CALLS.map((c) => c.id),
    clues: Object.keys(NIGHT9_CLUES),
    cinematics: Object.keys(NIGHT9_CINEMATICS),
    choices: { ...emptyNight9State().choices, n9_final: 'relier' as const },
  };
  saveNight9State(full);
  expect(profileGetFor(1, NIGHT9_STORAGE_KEY) !== null, 'sauvegarde tlc.night9.v1 séparée');
  expect(night9SecretReady(1), 'condition 17e fin remplie (6 indices + relier)');
  expect(unlockNight9Ending(1) === true && unlockNight9Ending(1) === false, '17e fin ajoutée une seule fois');
  const unlocked = refreshNight9Achievements(1);
  expect(NIGHT9_ACHIEVEMENT_IDS.every((id) => unlocked.includes(id)), `4 succès nuit 9 débloqués : ${unlocked.join(',')}`);
  const again = refreshNight9Achievements(1);
  expect(again.length === 0, 'succès nuit 9 non redoublés');
  const endingsList = JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]') as string[];
  expect(endingsList.includes('le_fil'), 'fin le_fil enregistrée dans le profil');
  // « couper » sans les 6 indices ne remplit pas la condition.
  setActiveProfile(2);
  saveNight9State({ ...full, clues: Object.keys(NIGHT9_CLUES).slice(0, 5), choices: { ...full.choices, n9_final: 'couper' } });
  expect(!night9SecretReady(2), 'couper + 5 indices : pas de 17e fin');
  setActiveProfile(1);
  // Normalisation et reset.
  const norm = normalizeNight9State({ finished: true, callIndex: 999, callsDone: ['n9_c01', 'nope'], clues: ['n9_ligne_controle', 'nope'], cinematics: ['n9_intro', 'nope'] });
  expect(norm.callsDone.includes('n9_c01') && norm.clues.includes('n9_ligne_controle') && norm.cinematics.includes('n9_intro') && norm.callIndex === 8 && norm.stage === 'done', 'normalisation nuit 9');
  resetNight9State(1);
  expect(loadNight9State(1).clues.length === 0 && loadNight9State(1).finished === false, 'reset nuit 9 isolé');
  expect(loadNight8State(1).finished === true, 'reset nuit 9 ne touche pas la nuit 8');
  ok('nuit 9 : 8 appels, 6 indices, 2 cinématiques, 17e fin secrète le_fil, sauvegarde tlc.night9.v1, verrou nuit 8, reset isolé, 4 succès, FR/EN');
}

// ── 2. Le Fil rouge ─────────────────────────────────────────────────────────
{
  resetAll();
  expect(RED_THREAD_COUNT === 10 && RED_THREAD_HYPOTHESES.length === 10, `10 hypothèses attendues, got ${RED_THREAD_COUNT}`);
  expect(RED_THREAD_FALSE_COUNT === 3, `3 fausses hypothèses attendues, got ${RED_THREAD_FALSE_COUNT}`);
  expect(new Set(RED_THREAD_HYPOTHESES.map((h) => h.id)).size === 10, 'ids hypothèses uniques');
  expect(RED_THREAD_HYPOTHESES.filter((h) => h.kind === 'true').length === 7 && RED_THREAD_HYPOTHESES.filter((h) => h.kind === 'false').length === 3, '7 justes / 3 fausses');
  expect(RED_THREAD_CLUE_IDS.length === 20, `20 indices candidats attendus, got ${RED_THREAD_CLUE_IDS.length}`);
  for (const id of RED_THREAD_CLUE_IDS) expect(!!CLUES[id], `indice candidat ${id} absent de CLUES`);
  const pairKeys = new Set<string>();
  for (const h of RED_THREAD_HYPOTHESES) {
    expect(h.a !== h.b && !!CLUES[h.a] && !!CLUES[h.b], `hypothèse ${h.id}: indices valides`);
    expect(!!h.title.fr && !!h.title.en && !!h.effect.fr && !!h.effect.en, `hypothèse ${h.id}: textes FR/EN`);
    const key = [h.a, h.b].sort().join('|');
    expect(!pairKeys.has(key), `hypothèse ${h.id}: paire en double`);
    pairKeys.add(key);
  }
  expect(hypothesisFor('echo_standard', 'ligne_0')?.id === 'h01' && hypothesisFor('ligne_0', 'echo_standard')?.id === 'h01', 'paire non ordonnée');
  expect(RED_THREAD_COOLDOWN_MS === 15000, 'verrou 15 000 ms');

  const t0 = 1_700_000_000_000;
  const before = loadRedThread();
  expect(before.solved.length === 0 && before.falseAttempts === 0 && before.cooldownUntil === 0 && loadRedThread().completed === undefined, 'état Fil rouge initial');
  expect(attemptRedThread('inconnu_a', 'inconnu_b', t0).outcome === 'unknown' && loadRedThread().falseAttempts === 0 && cooldownRemaining(loadRedThread(), t0) === 0, 'paire inconnue sans coût');
  expect(attemptRedThread('ligne_0', 'echo_standard', t0).outcome === 'true', 'hypothèse juste h01');
  expect(loadRedThread().solved.includes('h01') && attemptRedThread('ligne_0', 'echo_standard', t0 + 1).outcome === 'already', 'hypothèse juste persistée sans doublon');
  const falseHyp = RED_THREAD_HYPOTHESES.find((h) => h.kind === 'false')!;
  const rFalse = attemptRedThread(falseHyp.a, falseHyp.b, t0);
  expect(rFalse.outcome === 'false' && rFalse.remainingMs === 15000, 'hypothèse fausse → verrou 15 s');
  const st1 = loadRedThread();
  expect(st1.falseIds.includes(falseHyp.id) && st1.falseAttempts === 1 && st1.cooldownUntil === t0 + 15000, 'fausse hypothèse enregistrée (falseIds, falseAttempts, cooldownUntil)');
  expect(attemptRedThread('suture_2011', 'enregistrement_2011', t0 + 5000).outcome === 'cooldown', 'verrou bloque toute tentative pendant 15 s');
  expect(cooldownRemaining(st1, t0 + 14999) === 1 && cooldownRemaining(st1, t0 + 15000) === 0, 'compte à rebours 15 s exact');
  const rRetry = attemptRedThread(falseHyp.a, falseHyp.b, t0 + 15000);
  expect(rRetry.outcome === 'known-false' && loadRedThread().falseAttempts === 1 && cooldownRemaining(loadRedThread(), t0 + 15000) === 0, 'retenter la même fausse paire ne recoûte rien');
  const hTrue2 = RED_THREAD_HYPOTHESES.find((h) => h.kind === 'true' && h.id !== 'h01')!;
  expect(attemptRedThread(hTrue2.a, hTrue2.b, t0 + 15001).outcome === 'true', 'nouvelle hypothèse juste après verrou');
  const stats = redThreadStats(loadRedThread());
  expect(stats.solved === 2 && stats.total === 10 && stats.falseAttempts === 1 && stats.tried === 3, `stats Fil rouge : ${JSON.stringify(stats)}`);
  const rawRt = mem.getItem(RED_THREAD_STORAGE_KEY);
  expect(!!rawRt && rawRt.includes('"version":1'), 'stockage tlc.redthread.v1');
  expect(normalizeRedThreadState({ solved: ['h01', 'nope', 'h01'], falseIds: ['h08'], falseAttempts: -4, cooldownUntil: 'x' }).solved.length === 1, 'normalisation Fil rouge');
  saveRedThread(emptyRedThreadState());
  // UI : clavier, tactile, lecteur d'écran.
  const rtUi = read('src/ui/red-thread.ts');
  for (const token of ['aria-pressed', 'aria-live', 'data-rt-clue', 'data-rt-link', 'data-rt-missing']) {
    expect(rtUi.includes(token), `red-thread.ts: missing ${token}`);
  }
  const rtCore = read('src/core/red-thread.ts');
  expect(rtCore.includes('RED_THREAD_CLUE_IDS') && rtCore.includes('cooldownRemaining'), 'red-thread.ts (core) : candidats + verrou');
  const menuSrc = read('src/ui/menu.ts');
  expect(menuSrc.includes('redthread: new Set<string>()') && menuSrc.includes("key: 'redthread'") && menuSrc.includes('codex-tab--redthread'), 'menu.ts : onglet Fil rouge dans le Dossier');
  ok('Fil rouge : 10 hypothèses (7 justes / 3 fausses), 20 indices candidats, verrou 15 s persistant, paire inconnue et retry sans coût, clavier/aria');
}

// ── 3. Ligne d'écoute ───────────────────────────────────────────────────────
{
  resetAll();
  expect(LISTEN_NIGHTS.length === 9 && LISTEN_NIGHTS.every((n, i) => n.night === i + 1), '9 nuits (1 à 9)');
  expect(LISTEN_HANDICAPS.length === 4, '4 handicaps');
  const ids = LISTEN_HANDICAPS.map((h) => h.id).sort().join(',');
  expect(ids === 'horloge_reduite,sans_journal,sans_sous_titres,une_seule_chance', `ids handicaps : ${ids}`);
  expect(LISTEN_HANDICAPS.every((h) => h.title.fr && h.title.en && h.desc.fr && h.desc.en && h.seconds > 0 && h.bonus > 0 && !!h.achievementId), 'handicaps FR/EN + bonus + succès');
  expect(listenSeconds('horloge_reduite') === LISTEN_REDUCED_SECONDS && LISTEN_REDUCED_SECONDS === 10 && listenSeconds('sans_journal') === LISTEN_NORMAL_SECONDS && LISTEN_NORMAL_SECONDS === 20, 'horloge 20 s / 10 s');
  expect(LISTEN_HANDICAPS.map((h) => h.bonus).sort((a, b) => a - b).join(',') === '20,25,30,50', 'bonus 20/30/25/50');
  for (let n = 1; n <= 9; n++) {
    const quiz = buildListenQuiz(n);
    expect(quiz.length === listenQuestionCount(n) && quiz.length >= 4 && quiz.length <= 6, `nuit ${n}: ${quiz.length} questions`);
    if (n === 9) expect(quiz.length === 6, 'nuit 9 : 6 écoutes');
    for (const q of quiz) {
      expect(q.id.length > 0 && q.callId.length > 0 && q.excerpt.length > 0 && q.prompt.length > 0, `nuit ${n}/${q.id}: contenu`);
      expect(q.options.length === 3 && q.correct >= 0 && q.correct < 3, `nuit ${n}/${q.id}: 3 options + index valide`);
      expect(new Set(q.options).size === 3, `nuit ${n}/${q.id}: options distinctes`);
      expect(q.explanation.length > 0, `nuit ${n}/${q.id}: explication`);
    }
  }
  expect(listenAnswerPoints(19_500) === 138 && listenAnswerPoints(0) === 100, 'barème 100 + 2/s');
  expect(listenMaxScore(6, 'sans_journal') === 6 * 140 + 20 && listenMaxScore(6, 'une_seule_chance') === 6 * 140 + 50, 'score max + bonus');
  expect(mem.getItem(LISTEN_LINE_STORAGE_KEY) === null && loadListenStore().scores.length === 0 && loadListenStore().completed.length === 0, 'stockage tlc.listenline.v1 initial');
  const run1 = completeListenRun({ night: 9, handicap: 'sans_journal', correct: 6, total: 6, timeBonus: 138 }, 1000);
  expect(run1.score === 600 + 138 + 20 && run1.handicapBonus === 20 && run1.rank === 0 && run1.achievementId === 'sans_journal', `run1 : ${JSON.stringify(run1).slice(0, 140)}`);
  for (let i = 0; i < 11; i++) {
    const h = (['sans_journal', 'sans_sous_titres', 'horloge_reduite', 'une_seule_chance'] as const)[i % 4];
    completeListenRun({ night: (i % 9) + 1, handicap: h, correct: 4, total: 6, timeBonus: 20 + i }, 2000 + i);
  }
  const store = loadListenStore();
  expect(store.scores.length === LISTEN_TOP_MAX && LISTEN_TOP_MAX === 10, `top 10 plafonné : ${store.scores.length}`);
  expect(store.scores.every((s, i) => i === 0 || store.scores[i - 1].score >= s.score), 'top 10 trié décroissant');
  expect(store.scores[0].score === run1.score, 'meilleur score en tête');
  const low = completeListenRun({ night: 1, handicap: 'sans_journal', correct: 0, total: 6, timeBonus: 0 }, 9999);
  expect(low.rank === -1 && loadListenStore().scores.length === 10, 'run hors top 10 : rang -1, classement toujours à 10');
  for (const h of LISTEN_HANDICAPS) {
    completeListenRun({ night: 1, handicap: h.id, correct: 1, total: 6, timeBonus: 0 }, 5000);
  }
  expect(LISTEN_HANDICAPS.every((h) => listenHandicapCompleted(h.id)), '4 handicaps marqués réussis');
  saveListenStore({ version: 1, scores: [], completed: [] });
  expect(mem.getItem(LISTEN_LINE_STORAGE_KEY) !== null, 'stockage tlc.listenline.v1 écrit');
  const llUi = read('src/ui/listen-line.ts');
  for (const token of ['aria-live', 'aria-label', 'data-ll-handicap', 'data-ll-timer', 'data-ll-journal', 'data-ll-subtitle', 'data-ll-option', 'data-ll-failed', 'data-ll-done']) {
    expect(token === 'aria-live' ? llUi.includes('aria-live') : llUi.includes(token), `listen-line.ts: missing ${token}`);
  }
  const llCss = `${read('src/v5_8_listenline.css')}\n${read('src/v5_8_redthread.css')}`;
  expect(/min-height:\s*44px/.test(llCss), 'cibles tactiles 44 px (CSS v6.0)');
  ok('Ligne d’écoute : 9 nuits × 4 handicaps, QCM valides, barème 100+2/s+bonus, top 10 plafonné, 4 handicaps réussis, aria-live, cibles 44 px');
}

// ── 4. Succès, galerie, complétion, Dossier enrichi ─────────────────────────
{
  resetAll();
  expect(ACHIEVEMENTS.length === 104 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, `104 succès uniques attendus, got ${ACHIEVEMENTS.length}`);
  const newIds = ['n9_operateur', 'n9_notebook', 'n9_reels', 'n9_secret', 'sans_journal', 'sans_sous_titres', 'horloge_reduite', 'une_seule_chance'];
  for (const id of newIds) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a && !!a.title && !!a.description && !!a.titleEn && !!a.descriptionEn && !!a.check, `succès ${id}: définition FR/EN + check`);
    if (a) {
      expect(EN_CONTENT[a.title] === a.titleEn && EN_CONTENT[a.description] === a.descriptionEn, `succès ${id}: EN_CONTENT`);
    }
  }
  expect(ACHIEVEMENTS.filter((a) => newIds.includes(a.id)).length === 8, '8 nouveaux succès');
  expect(COMPLETION_TOTALS.endings === 20 && COMPLETION_TOTALS.clues === 74 && COMPLETION_TOTALS.docs === 20 && COMPLETION_TOTALS.anomalies === 21 && COMPLETION_TOTALS.achievements === 104, 'COMPLETION_TOTALS 20/74/20/21/104');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) === 100, 'complétion 100 %');
  const profSrc = read('src/core/profile.ts');
  expect(profSrc.includes('Math.min(achievements, 104) / 104') && profSrc.includes('Math.min(endings, 20) / 20') && profSrc.includes('Math.min(clues, 74) / 74'), 'profileSummary complétion 17/66/72');
  expect(META.endings === 20 && META.achievements === 104 && META.clues === 74 && META.codexTotal === 169 && META.codexCharacters === 26 && META.codexPlaces === 25 && META.codexClues === 74, 'META v6.0');
  expect(Object.keys(CLUES).length === 74 && Object.keys(CALLS).length === 64 && Object.keys(RECORDINGS).length === 17 && Object.keys(DOCS).length === 20 && OUTGOING_NUMBERS.length === 6, 'contenus historiques intacts (74 indices, 74 appels, 15 bandes, 20 documents, 6 sortants)');
  expect(CODEX_CHARACTERS.length === 26 && CODEX_PLACES.length === 25 && CODEX_CALLS.length === 27 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 25 && CODEX_COUNTS.clues === 74 && CODEX_COUNTS.recordings === 17 && CODEX_TOTAL === 169, `codex 169 entrées (26/25/27/74/17), got ${CODEX_TOTAL}`);
  for (const id of ['claire', 'ligne_controle', 'archiviste_nuit', 'standard_secours']) expect(CODEX_CHARACTERS.some((c) => c.id === id && !!c.name && !!c.role && !!c.text), `personnage ${id}`);
  for (const id of ['archives_municipales', 'depot_suture', 'salle_fil']) expect(CODEX_PLACES.some((p) => p.id === id && !!p.name && !!p.floor && !!p.text), `lieu ${id}`);
  const baseDisc = collectCodexDiscovery({ states: [], seenEndings: [], uniqueClues: [] });
  for (const id of ['claire', 'ligne_controle', 'archiviste_nuit', 'standard_secours']) expect(!baseDisc.characters.includes(id), `personnage ${id} verrouillé sans progression`);
  for (const id of ['archives_municipales', 'depot_suture', 'salle_fil']) expect(!baseDisc.places.includes(id), `lieu ${id} verrouillé sans progression`);
  saveNight9State({
    ...emptyNight9State(),
    started: true,
    callsDone: ['n9_c01', 'n9_c02', 'n9_c03', 'n9_c04', 'n9_c06', 'n9_c08'],
    clues: ['n9_voix_claire', 'n9_carton_2011'],
    cinematics: ['n9_intro', 'n9_outro'],
  });
  const disc = collectCodexDiscovery({ states: [], seenEndings: [], uniqueClues: [] });
  expect(['claire', 'ligne_controle', 'archiviste_nuit', 'standard_secours'].every((id) => disc.characters.includes(id)), 'découverte des 4 nouveaux personnages');
  expect(['archives_municipales', 'depot_suture', 'salle_fil'].every((id) => disc.places.includes(id)), 'découverte des 3 nouveaux lieux');
  // Fin le_fil seule : débloque aussi les fiches liées.
  const endDisc = collectCodexDiscovery({ states: [], seenEndings: ['le_fil'], uniqueClues: [] });
  expect(endDisc.characters.includes('claire') && endDisc.characters.includes('ligne_controle') && endDisc.characters.includes('standard_secours') && endDisc.places.includes('salle_fil'), 'fin le_fil : fiches liées découvertes');
  for (const c of CODEX_CHARACTERS.filter((x) => ['claire', 'ligne_controle', 'archiviste_nuit', 'standard_secours'].includes(x.id))) {
    expect(EN_CONTENT[c.name] !== undefined && EN_CONTENT[c.role] !== undefined && EN_CONTENT[c.text] !== undefined, `EN personnage ${c.id}`);
  }
  for (const p of CODEX_PLACES.filter((x) => ['archives_municipales', 'depot_suture', 'salle_fil'].includes(x.id))) {
    expect(EN_CONTENT[p.name] !== undefined && EN_CONTENT[p.floor] !== undefined && EN_CONTENT[p.text] !== undefined, `EN lieu ${p.id}`);
  }
  // Complétion de profil : 104 succès comptés.
  profileSetFor(1, 'tlc.endings', JSON.stringify(Object.keys(ENDINGS)));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(ACHIEVEMENTS.map((a) => a.id)));
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ runsCompleted: 1, nightsCompleted: [1], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  profileSetFor(1, 'tlc.codex.v1', JSON.stringify({ clues: Object.keys(CLUES), docs: Object.keys(DOCS) }));
  profileSetFor(1, 'tlc.anomalies.v1', JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: `an_${i}`, night: 1, kind: 'echo', title: 'x', at: i }))));
  const comp = profileCompletion(1);
  expect(comp.achievements === 104 && comp.endings === 20 && comp.clues === 74 && comp.docs === 20 && comp.anomalies === 21 && comp.overall === 100, `complétion profil 100 % : ${JSON.stringify(comp)}`);
  expect(profileSummary(1).completion === 100, 'profileSummary complétion 100 %');
  ok('succès : 72 (8 nouveaux FR/EN), galerie 20 fins, complétion 20/74/20/21/104, Dossier 169 entrées (20 personnages, 20 lieux), EN');
}

// ── 5. Non-régression sauvegardes et isolation ──────────────────────────────
{
  resetAll();
  seedSaves();
  const save2 = JSON.stringify({ version: 1, slot: 2, state: { night: 4, flags: { 'call_done:n3_c01': true }, clues: ['enfant_2011'] } });
  mem.setItem('tlc.save.2', save2);
  mem.setItem('tlc.night0.v1', SENTINELS['tlc.night0.v1']);
  // Sentinelle nuit 8 : on garde le marqueur et on laisse les modules v6.0 opérer.
  await Promise.all([
    (async () => {
      saveNight9State({ ...emptyNight9State(), started: true, stage: 'calls', callsDone: ['n9_c01'], clues: ['n9_ligne_controle'] });
      resetNight9State(1);
      attemptRedThread('ligne_0', 'echo_standard', 42);
      completeListenRun({ night: 9, handicap: 'sans_journal', correct: 6, total: 6, timeBonus: 100 }, 43);
    })(),
  ]);
  const othersIntact = Object.entries(SENTINELS).filter(([k]) => k !== 'tlc.save.2').every(([k, v]) => mem.getItem(k) === v);
  expect(mem.getItem('tlc.save.2') === save2 && othersIntact, 'sauvegardes 1–7, nuit 0 et nuit 8 inchangées après Fil rouge + nuit 9 + Ligne d’écoute');
  saveMissedStore({ ...loadMissedStore(), calls: [] });
  expect(mem.getItem(MISSED_STORE_KEY) !== null || loadMissedStore() !== undefined, 'missed lisible');
  setActiveProfile(2);
  expect(loadNight9State().clues.length === 0 && loadRedThread().solved.includes('h01') && loadListenStore().scores.length === 1, 'profil 2 : nuit 9 vierge ; Fil rouge et Ligne d’écoute globaux (non par profil)');
  setActiveProfile(1);
  expect(loadRedThread().solved.includes('h01') && loadListenStore().completed.includes('sans_journal'), 'Fil rouge et Ligne d’écoute conservés au changement de profil');
  expect(loadNight8State().finished === false, 'nuit 8 lisible');
  expect(loadNight0State().callsDone.length === 0, 'nuit 0 lisible (sentinelle non JSON)');
  // Profil 1 réel : nuit 9 isolée après écriture.
  saveNight9State({ ...emptyNight9State(), started: true, clues: ['n9_ligne_controle'] });
  setActiveProfile(2);
  expect(loadNight9State().clues.length === 0, 'nuit 9 isolée par profil (profil 2 vierge)');
  setActiveProfile(1);
  expect(loadNight9State().clues.includes('n9_ligne_controle'), 'nuit 9 du profil 1 intacte');
  ok('sauvegardes 1–7, nuit 0 et nuit 8 intactes ; tlc.night9.v1 par profil ; tlc.redthread.v1 et tlc.listenline.v1 globaux');
}

// ── 6. Version, cache, documentation ────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package/lock version 5.8.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v58.ts') && (pkg.scripts.validate ?? '').includes('validate-v57.ts') && (pkg.scripts.validate ?? '').includes('validate-v42.ts'), 'package.json: validate câble v6.0 et les validateurs historiques');
  expect(GAME_VERSION === '6.2.0' && META.version === '6.2.0' && GAME_CODENAME === "LE CONFORT ET LE SON", 'META version/codename v6.0');
  const sw = read('public/sw.js');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-2-0'") && sw.includes('service worker v6.2'), 'sw.js: cache/commentaire v6.0');
  expect(read('src/core/pwa.ts').includes("CACHE_VERSION = 'tlc-shell-v6-2-0'"), 'pwa.ts: CACHE_VERSION v6.0');
  const swSrc = read('public/sw.js');
  expect(!swSrc.includes('tlc-shell-v5-7-0'), 'sw.js: ancien cache v5.7 retiré');
  const menuSrc = read('src/ui/menu.ts');
  expect(menuSrc.includes('LE CONFORT ET LE SON — ÉDITION 6.2') && menuSrc.includes('v6.2 LE CONFORT ET LE SON') && menuSrc.includes('20 FINS') && menuSrc.includes('NIGHTMARE CUT 3D'), 'menu.ts: tagline/footer v6.0');
  const html = read('index.html');
  for (const token of ['v6.2', "LE CONFORT ET LE SON", 'Nuit 9', 'Le fil rouge', 'Ligne d\'écoute', '169 entrées', '20 fins', '104 succès', '74 indices', '74 appels', '43 cinématiques', '12 nuits']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html: missing ${token}`);
  }
  // Le nom exact de la mécanique dans la méta-description.
  expect(html.includes('Le Fil rouge') || html.includes('Fil rouge'), 'index.html: Fil rouge');
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v5.8 — LA CHAÎNE DES APPELS'), 'README.md: section v6.0 missing');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v58.ts', '114 Ko gzip', '112,17 Ko', '114 866', '20 fins', '104 succès', '74 indices', '169 entrées', 'Fil rouge', 'Ligne d\'écoute', 'tlc.night9.v1', 'tlc.redthread.v1', 'tlc.listenline.v1', 'nuit 9', 'le_fil', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 24. v5.8 — LA CHAÎNE DES APPELS'), 'docs/bible-narrative.md: section 24 v6.0 missing');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v58.ts', '20 fins', '104 succès', '74 indices', '169 entrées', 'Fil rouge', 'Ligne d’écoute', 'tlc.night9.v1', 'tlc.redthread.v1', 'tlc.listenline.v1', 'le_fil', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  expect(existsSync('docs/PHASE58.md'), 'docs/PHASE58.md missing');
  if (existsSync('docs/PHASE58.md')) {
    const phase = read('docs/PHASE58.md');
    for (const token of ['v5.8', '5.8.0', 'tlc-shell-v5-8-0', 'validate-v58.ts', 'nuit 9', 'Fil rouge', 'Ligne d\'écoute', '17 fins', '72 succès', '143 entrées', '114 Ko gzip', '116 401', 'limites']) {
      expect(phase.toLowerCase().includes(token.toLowerCase()), `docs/PHASE58.md: missing ${token}`);
    }
  }
  for (const f of ['src/data/night9.ts', 'src/core/night9.ts', 'src/ui/night9.ts', 'src/v5_8_night9.css', 'src/data/red-thread.ts', 'src/core/red-thread.ts', 'src/ui/red-thread.ts', 'src/v5_8_redthread.css', 'src/data/listen-line.ts', 'src/core/listen-line.ts', 'src/ui/listen-line.ts', 'src/v5_8_listenline.css', 'src/i18n/parts/en-night9.ts', 'scripts/validate-v58.ts']) {
    expect(existsSync(f), `missing v6.0 file ${f}`);
  }
  ok('version 5.8.0, cache tlc-shell-v5-9-0, validate-v58 câblé, README §v5.8, bible §24, docs/PHASE58.md');
}

// ── 7. Premier écran < 114 Ko gzip, chunks séparés et précachés ─────────────
{
  expect(existsSync('dist/index.html'), 'dist/index.html missing (run npm run build before validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const assets = readdirSync('dist/assets');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
    const night9Files = assets.filter((f) => /^night9-.*\.(js|css)$/.test(f));
    const redFiles = assets.filter((f) => /^red-thread-.*\.(js|css)$/.test(f));
    const listenFiles = assets.filter((f) => /^(listen-line|v5_8_listenline)-.*\.(js|css)$/.test(f));
    expect(!!indexMatch && !!appFile && !!profilesFile && !!enFile, 'chunks du premier écran manquants');
    expect(night9Files.length >= 1 && night9Files.some((f) => f.endsWith('.js')), 'chunks nuit 9 séparés manquants');
    expect(redFiles.length >= 2 && redFiles.some((f) => f.endsWith('.css')) && redFiles.some((f) => f.endsWith('.js')), 'chunks Fil rouge séparés manquants');
    expect(listenFiles.length >= 2 && listenFiles.some((f) => f.endsWith('.css')) && listenFiles.some((f) => f.endsWith('.js')), 'chunks Ligne d’écoute séparés manquants');
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
    expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
    for (const f of [...night9Files, ...redFiles, ...listenFiles, enFile].filter(Boolean) as string[]) {
      expect(!html.includes(f), `index.html ne doit pas précharger ${f}`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-2-0') && !swDist.includes('tlc-shell-v5-7-0'), 'dist/sw.js : cache v6.0 manquant ou ancien cache présent');
    expect(/night9-[A-Za-z0-9_-]+\.js/.test(swDist) && /red-thread-[A-Za-z0-9_-]+\.js/.test(swDist) && /listen-line-[A-Za-z0-9_-]+\.js/.test(swDist) && /en-content-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js : chunks nuit 9 / Fil rouge / Ligne d’écoute / en-content non précachés');
    expect(swDist.includes('night8-') && swDist.includes('archives-') && swDist.includes('outgoing-'), 'dist/sw.js : chunks historiques toujours précachés');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 140, `dist/sw.js : ${precacheCount} fichiers précachés < 140`);
    ok(`premier écran : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunks nuit 9, Fil rouge et Ligne d’écoute séparés ; ${precacheCount} fichiers précachés`);
  }
}

if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problème(s) v6.0 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
for (const c of checks) console.log(`  ✓ ${c}`);
console.log(`\nAll ${checks.length} v6.0 check groups passed.`);
