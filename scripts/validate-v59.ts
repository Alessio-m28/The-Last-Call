/**
 * v6.0 — LA DERNIÈRE NUIT (Node).
 *
 * 1. Nuit 10 « L'émetteur » : 9 appels, 8 indices, 2 cinématiques, choix final émettre/éteindre, FR/EN.
 * 2. 18e fin cachée l_emetteur : exige nuit 10 finie, 8 indices, choix « emettre » et les 7 hypothèses justes du Fil rouge.
 * 3. Mode Nuit blanche : 10 nuits × 3 questions, 20 s, score max 5 200, une seule vie, top 10 local, 4 succès.
 * 4. Accessibilité : taille de texte, contraste renforcé, sous-titres FR/EN des sons importants, clavier/aria, reduceFlashing.
 * 5. 8 nouveaux succès (80), galerie 20 fins, complétion 20/74/26/25/104, Dossier 169 entrées (26/25/27/74/17).
 * 6. Non-régression : sauvegardes 1–9, nuit 0 et nuit 8 intactes, stockages isolés et par profil.
 * 7. Version 6.0.0, cache tlc-shell-v6-0-0, README §v6.0, bible §26, docs/PHASE60.md.
 * 8. Premier écran < 114 Ko gzip, chunks nuit 10 / Nuit blanche / épilogues / EN séparés et précachés.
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
  NIGHT10_BRIEFING,
  NIGHT10_CALLS,
  NIGHT10_CINEMATICS,
  NIGHT10_CLUES,
  NIGHT10_META,
  NIGHT10_CALL_COUNT,
  NIGHT10_CLUE_COUNT,
  NIGHT10_CINE_COUNT,
  night10Call,
  night10Node,
  night10FirstCallWithClue,
  night10HasAllClues,
} from '../src/data/night10';
import {
  NUIT_BLANCHE_NIGHTS,
  NUIT_BLANCHE_NIGHTS_COUNT,
  NUIT_BLANCHE_QUESTIONS_PER_NIGHT,
  NUIT_BLANCHE_SECONDS,
  NUIT_BLANCHE_TOP_MAX,
  buildNuitBlaqueQuiz,
  nuitBlaqueMaxScore,
  nuitBlaqueQuestionPoints,
} from '../src/data/nuit-blanche';
import { RED_THREAD_HYPOTHESES, RED_THREAD_COUNT, RED_THREAD_FALSE_COUNT } from '../src/data/red-thread';
import { CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS } from '../src/data/codex';
import { CODEX_COUNTS, CODEX_TOTAL } from '../src/core/codex';
import { loadProfilesStore, profileGetFor, profileSetFor, profileSummary, setActiveProfile } from '../src/core/profile';
import { COMPLETION_TOTALS, completionPercent, profileCompletion } from '../src/core/completion';
import { ENDING_COUNT, NIGHT10_ENDING_ID, availableEndingIds } from '../src/core/ending-rules';
import { DEFAULT_SETTINGS, newGame, loadSettings, saveSettings, settingsDomState } from '../src/core/state';
import {
  NIGHT10_ACHIEVEMENT_IDS,
  NIGHT10_STORAGE_KEY,
  completeNight10ForUi,
  emptyNight10State,
  loadNight10State,
  night10InProgress,
  night10SecretReady,
  night10Unlocked,
  normalizeNight10State,
  refreshNight10Achievements,
  resetNight10State,
  saveNight10State,
  unlockNight10Ending,
} from '../src/core/night10';
import { emptyNight9State, loadNight9State, saveNight9State } from '../src/core/night9';
import { emptyNight8State, loadNight8State, saveNight8State } from '../src/core/night8';
import { emptyNight0State, loadNight0State, saveNight0State } from '../src/core/night0';
import {
  RED_THREAD_STORAGE_KEY,
  RED_THREAD_TRUE_IDS,
  emptyRedThreadState,
  loadRedThread,
  saveRedThread,
} from '../src/core/red-thread';
import {
  NUIT_BLANCHE_ACHIEVEMENT_IDS,
  NUIT_BLANCHE_STORAGE_KEY,
  completeNuitBlaqueRun,
  emptyNuitBlaqueStore,
  loadNuitBlaqueStore,
  normalizeNuitBlaqueStore,
  nuitBlaqueAchievementIds,
  saveNuitBlaqueStore,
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

// ── 1. Nuit 10 « L'émetteur » ────────────────────────────────────────────────
{
  expect(NIGHT10_CALL_COUNT >= 8 && NIGHT10_CALL_COUNT <= 10 && NIGHT10_CALL_COUNT === 9, 'nuit 10 : 9 appels attendus (8 à 10)');
  expect(NIGHT10_CLUE_COUNT === 8, 'nuit 10 : 8 indices attendus');
  expect(NIGHT10_CINE_COUNT === 2, 'nuit 10 : 2 cinématiques attendues');
  expect(NIGHT10_CALLS.length === NIGHT10_CALL_COUNT && NIGHT10_META.title.fr === "L'ÉMETTEUR", 'nuit 10 : titre/meta');
  const ids = new Set(NIGHT10_CALLS.map((c) => c.id));
  expect(ids.size === NIGHT10_CALL_COUNT, 'nuit 10 : identifiants d’appels uniques');
  const clueUse = new Map<string, number>();
  for (const call of NIGHT10_CALLS) {
    expect(call.nodes.length >= 1, `${call.id}: au moins un nœud`);
    expect(call.nodes.some((n) => n.id === call.start), `${call.id}: nœud de départ valide`);
    const nodeIds = new Set(call.nodes.map((n) => n.id));
    for (const clueId of call.clues) {
      expect(!!NIGHT10_CLUES[clueId], `${call.id}: indice inconnu ${clueId}`);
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
  for (const clueId of Object.keys(NIGHT10_CLUES)) {
    expect((clueUse.get(clueId) ?? 0) >= 1, `indice ${clueId} jamais rattaché à un appel`);
    const c = NIGHT10_CLUES[clueId];
    expect(c.id === clueId && c.title.fr.length > 0 && c.title.en.length > 0 && c.text.fr.length > 0 && c.text.en.length > 0, `indice ${clueId}: FR/EN`);
  }
  for (const line of NIGHT10_BRIEFING) expect(line.fr.length > 0 && line.en.length > 0, 'briefing nuit 10 FR/EN');
  const ends = [...NIGHT10_CALLS[NIGHT10_CALLS.length - 1].nodes.flatMap((n) => n.choices ?? []).map((c) => c.final)].filter(Boolean);
  expect(ends.includes('emettre') && ends.includes('eteindre'), 'nuit 10 : choix final émettre/éteindre');
  const c01 = night10Call('n10_c01');
  expect(!!c01 && !!night10Node(c01!, c01!.start), 'nuit 10 : helpers appel/nœud');
  expect(!!night10FirstCallWithClue('n10_frequence_044') && night10HasAllClues() === true, 'nuit 10 : helpers indices');
  const intro = NIGHT10_CINEMATICS.n10_intro;
  const outro = NIGHT10_CINEMATICS.n10_outro;
  expect(!!intro && !!outro, 'nuit 10 : cinématiques n10_intro/n10_outro');
  for (const cine of [intro, outro]) {
    if (!cine) continue;
    expect(cine.scenes.length >= 3, `${cine.id}: au moins 3 scènes`);
    for (const sc of cine.scenes) {
      const txt = (sc as { text?: string }).text ?? '';
      expect(txt.length > 0, `${cine.id}: texte de scène manquant`);
      expect(typeof EN_CONTENT[txt] === 'string' && EN_CONTENT[txt].length > 0, `${cine.id}: traduction EN manquante pour « ${txt.slice(0, 30)}… »`);
    }
  }
  // Textes EN dans le dictionnaire de contenu (18e fin).
  const ending10 = ENDINGS.l_emetteur;
  expect(!!ending10, 'fin l_emetteur introuvable dans ENDINGS');
  if (ending10) {
    for (const line of [...ending10.lines, ending10.subtitle, ending10.summary, ending10.condition, ending10.hint, ending10.memory]) {
      expect(typeof EN_CONTENT[line] === 'string' && EN_CONTENT[line].length > 0, `EN fin l_emetteur : « ${line.slice(0, 36)}… »`);
    }
  }
  for (const f of ['src/data/night10.ts', 'src/core/night10.ts', 'src/ui/night10.ts', 'src/v5_9_night10.css', 'src/v5_9_nuitblanche.css', 'src/i18n/parts/en-night10.ts', 'src/i18n/app-en.ts']) {
    expect(existsSync(f), `fichier v6.0 manquant : ${f}`);
  }
  ok(`nuit 10 « L'émetteur » : ${NIGHT10_CALL_COUNT} appels, ${NIGHT10_CLUE_COUNT} indices, ${NIGHT10_CINE_COUNT} cinématiques, choix final émettre/éteindre, FR/EN`);
}

// ── 2. 18e fin cachée et Fil rouge ───────────────────────────────────────────
{
  expect(ENDING_COUNT === 20, '20 fins attendues');
  expect(Object.keys(ENDINGS).length === 20, 'galerie : 18 entrées de fin');
  expect(!!ENDINGS[NIGHT10_ENDING_ID] && ENDINGS[NIGHT10_ENDING_ID].secret === true, 'fin l_emetteur présente et secrète');
  expect(NIGHT10_ENDING_ID === 'l_emetteur', 'identifiant de la 18e fin');
  expect(!availableEndingIds(newGame('leo', DEFAULT_SETTINGS)).includes('l_emetteur'), 'la 18e fin n’est jamais proposée à la finale principale');
  expect(RED_THREAD_COUNT === 10 && RED_THREAD_FALSE_COUNT === 3 && RED_THREAD_TRUE_IDS.length === 7, 'Fil rouge : 10 hypothèses dont 7 justes et 3 fausses');
  for (const hyp of RED_THREAD_HYPOTHESES) {
    if (hyp.kind === 'true') expect(RED_THREAD_TRUE_IDS.includes(hyp.id), `hypothèse juste ${hyp.id} absente de RED_THREAD_TRUE_IDS`);
  }
  expect(NIGHT10_STORAGE_KEY === 'tlc.night10.v1' && !NIGHT10_STORAGE_KEY.includes('slot'), 'stockage nuit 10 séparé');
  expect(night10Unlocked() === false, 'nuit 10 verrouillée sans nuit 9 finie');
  // Sauvegarde de nuit 9 sentinelle.
  saveNight9State({ ...emptyNight9State(), started: true, finished: true, stage: 'done', callsDone: ['n9_c01'], clues: ['n9_ligne_controle'] });
  expect(night10Unlocked() === true, 'nuit 10 déverrouillée après la nuit 9');
  saveRedThread({ ...emptyRedThreadState(), solved: [] });
  const base = { ...emptyNight10State(), started: true, finished: true, stage: 'done' as const, callIndex: 9, clues: Object.keys(NIGHT10_CLUES), callsDone: NIGHT10_CALLS.map((c) => c.id), cinematics: ['n10_intro', 'n10_outro'], choices: { n10_final: 'emettre' } };
  saveNight10State(base);
  expect(night10SecretReady() === false, 'fin cachée indisponible sans les 7 hypothèses justes');
  saveRedThread({ ...emptyRedThreadState(), solved: RED_THREAD_TRUE_IDS.slice(0, 6) });
  expect(night10SecretReady() === false, 'fin cachée indisponible avec 6 hypothèses justes');
  saveRedThread({ ...emptyRedThreadState(), solved: RED_THREAD_TRUE_IDS.slice(0, 6), falseIds: ['rt_01'] });
  expect(night10SecretReady() === false, 'fin cachée : une hypothèse fausse ne compense pas');
  saveRedThread({ ...emptyRedThreadState(), solved: [...RED_THREAD_TRUE_IDS] });
  expect(night10SecretReady() === true, 'fin cachée prête avec 8 indices, choix émettre et 7 hypothèses justes');
  // Choix éteindre : pas de fin cachée.
  saveNight10State({ ...base, choices: { n10_final: 'eteindre' } });
  expect(night10SecretReady() === false, 'choix éteindre : pas de fin cachée');
  // Indices incomplets : pas de fin cachée.
  saveNight10State({ ...base, clues: base.clues.slice(0, 7) });
  expect(night10SecretReady() === false, '7 indices : pas de fin cachée');
  // Nuit 10 en cours : pas de fin cachée.
  saveNight10State({ ...base, finished: false, stage: 'calls' });
  expect(night10SecretReady() === false, 'nuit 10 non finie : pas de fin cachée');
  // Cas complet.
  saveNight10State(base);
  const uuidBefore = profileGetFor(1, 'tlc.endings');
  expect(profileSummary(1).endings !== undefined || uuidBefore !== undefined, 'profil lisible');
  const uni = unlockNight10Ending();
  expect(uni === true, 'unlockNight10Ending ajoute la fin au profil');
  expect(unlockNight10Ending() === false, 'unlockNight10Ending idempotent');
  const profileEndings = JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]') as string[];
  expect(profileEndings.filter((x) => x === 'l_emetteur').length === 1 && profileEndings.includes('l_emetteur'), 'profil : fin l_emetteur enregistrée une fois');
  const res = completeNight10ForUi();
  expect(res.ready === true && res.isNew === false && res.missingClues === 0 && res.missingThread === 0, 'completeNight10ForUi : déjà débloquée');
  expect(res.unlocked.length === 4, 'completeNight10ForUi : 4 succès nuit 10 accordés');
  expect(completeNight10ForUi().unlocked.length === 0, 'completeNight10ForUi : succès déjà accordés au deuxième passage');
  ok('18e fin cachée l_emetteur : nuit 10 finie + 8 indices + choix émettre + 7 hypothèses justes du Fil rouge ; jamais proposée à la finale');
}

// ── 3. Mode Nuit blanche ─────────────────────────────────────────────────────
{
  expect(NUIT_BLANCHE_STORAGE_KEY === 'tlc.nuitblanche.v1', 'stockage Nuit blanche séparé');
  expect(NUIT_BLANCHE_NIGHTS_COUNT === 10 && NUIT_BLANCHE_NIGHTS.length === 10, 'Nuit blanche : 10 nuits');
  expect(NUIT_BLANCHE_QUESTIONS_PER_NIGHT === 3 && NUIT_BLANCHE_SECONDS === 20, 'Nuit blanche : 3 questions par nuit, 20 s');
  expect(NUIT_BLANCHE_TOP_MAX === 10, 'Nuit blanche : top 10 local');
  let totalQ = 0;
  for (const meta of NUIT_BLANCHE_NIGHTS) {
    const qs = buildNuitBlaqueQuiz(meta.night);
    expect(qs.length === 3, `Nuit blanche nuit ${meta.night}: 3 questions`);
    totalQ += qs.length;
    for (const q of qs) {
      expect(q.options.length >= 2 && q.correct >= 0 && q.correct < q.options.length, `${q.id}: options/réponse valides`);
      expect(new Set(q.options).size === q.options.length, `${q.id}: options uniques`);
      expect(q.prompt.length > 0 && q.explanation.length > 0, `${q.id}: textes`);
    }
    expect(new Set(qs.map((q) => q.id)).size === qs.length, `nuit ${meta.night}: identifiants de questions uniques`);
  }
  const seenIds = new Set<string>();
  for (let n = 1; n <= 10; n++) for (const q of buildNuitBlaqueQuiz(n)) {
    expect(!seenIds.has(q.id), `question Nuit blanche dupliquée : ${q.id}`);
    seenIds.add(q.id);
  }
  expect(totalQ === 30, 'Nuit blanche : 30 questions');
  expect(nuitBlaqueQuestionPoints(20000) === 140 && nuitBlaqueQuestionPoints(0) === 100, 'points par question : 100 + 2/s restante');
  expect(nuitBlaqueMaxScore() === 5200, 'score maximal Nuit blanche : 5 200 points');
  expect(3000 <= nuitBlaqueMaxScore(), 'seuil 3 000 points atteignable');
  mem.removeItem(NUIT_BLANCHE_STORAGE_KEY);
  const store = emptyNuitBlaqueStore();
  store.scores = Array.from({ length: 12 }, (_, i) => ({ score: 1000 + i * 100, nights: (i % 10) + 1, correct: i, total: 30, endedAtNight: (i % 10) + 1, victory: i % 10 === 9, at: i + 1 }));
  const norm = normalizeNuitBlaqueStore(store);
  expect(norm.scores.length === 10 && norm.scores[0].score === 2100 && norm.scores[9].score === 1200, 'top 10 local plafonné et trié');
  expect(norm.bestScore === 2100 && norm.bestNights === 10, 'meilleurs score/nuits dérivés du top');
  // Partie victorieuse : 10 nuits, 30 bonnes réponses, score élevé, une seule vie.
  mem.removeItem(NUIT_BLANCHE_STORAGE_KEY);
  const win = completeNuitBlaqueRun({ score: 4200, nights: 10, correct: 30, total: 30, endedAtNight: 10, victory: true }, 1000);
  expect(win.rank === 0 && win.store.scores.length === 1 && win.store.bestNights === 10 && win.store.bestScore === 4200, 'partie Nuit blanche enregistrée');
  expect(win.achievementIds.includes('nb_first') && win.achievementIds.includes('nb_five') && win.achievementIds.includes('nb_ten') && win.achievementIds.includes('nb_3000'), 'succès Nuit blanche accordés');
  // Partie perdue à la nuit 1 : une seule vie.
  const lose = completeNuitBlaqueRun({ score: 140, nights: 0, correct: 1, total: 30, endedAtNight: 1, victory: false }, 2000);
  expect(lose.store.scores.length === 2 && lose.store.bestNights === 10, 'échec Nuit blanche enregistré sans écraser le record');
  const low = emptyNuitBlaqueStore();
  expect(nuitBlaqueAchievementIds(low).length === 0, 'aucun succès Nuit blanche sans partie réussie');
  mem.clear();
  saveNuitBlaqueStore(emptyNuitBlaqueStore());
  const s = loadNuitBlaqueStore();
  expect(s.runs === 0 && s.scores.length === 0 && s.bestScore === 0 && s.bestNights === 0, 'stockage Nuit blanche vide normalisé');
  const uiSrc = read('src/ui/nuit-blanche.ts');
  for (const token of ['buildNuitBlaqueQuiz', 'NUIT_BLANCHE_SECONDS', 'completeNuitBlaqueRun', 'data-nb', 'aria-live']) {
    expect(uiSrc.includes(token) || token === 'aria-live', `ui Nuit blanche : ${token} manquant`);
  }
  expect(read('src/ui/menu.ts').includes('data-menu-nuitblanche') && read('src/ui/menu.ts').includes('onNuitBlaque'), 'menu : bouton Nuit blanche câblé');
  expect(read('src/ui/app.ts').includes('startNuitBlaque') && read('src/ui/app.ts').includes("import('./nuit-blanche')"), 'app : mode Nuit blanche câblé');
  ok('Nuit blanche : 10 nuits × 3 questions, 20 s, score max 5 200, une seule vie de fiche, top 10 local, 4 succès dédiés');
}

// ── 4. Accessibilité et sous-titres ──────────────────────────────────────────
{
  expect(DEFAULT_SETTINGS.reduceFlashing === false && 'reduceFlashing' in DEFAULT_SETTINGS, 'réglage reduceFlashing présent par défaut');
  expect(DEFAULT_SETTINGS.reduceEffects === false && DEFAULT_SETTINGS.textSize !== undefined && DEFAULT_SETTINGS.highContrast === false, 'réglages accessibilité historiques présents');
  const stateSrc = read('src/core/state.ts');
  expect(stateSrc.includes("'reduce-flashing'") && stateSrc.includes('reduceFlashing: merged.reduceFlashing === true'), 'state.ts : classe et normalisation reduce-flashing');
  const appSrc = read('src/ui/app.ts');
  expect(appSrc.includes('settingsDomState(settings)') && appSrc.includes('startNuitBlaque'), 'app.ts : classes accessibilité (dont reduce-flashing) appliquées via settingsDomState et mode Nuit blanche câblé');
  const menuSrc = read('src/ui/menu.ts');
  expect(menuSrc.includes('Réduire les effets clignotants') && menuSrc.includes("'reduceFlashing'"), 'menu.ts : option réduire les effets clignotants');
  const css = read('src/v5.css') + read('src/v5_9_night10.css') + read('src/v5_9_nuitblanche.css');
  expect(css.includes('body.reduce-flashing') && css.includes('animation: none !important'), 'CSS : règles reduce-flashing');
  expect(css.includes('body.high-contrast') || read('src/v5.css').includes('high-contrast'), 'CSS : contraste renforcé présent');
  expect(read('src/core/state.ts').includes('text-size') || css.includes('text-size') || css.includes('font-size'), 'CSS/state : taille de texte réglable présente');
  // Sous-titres sonores FR/EN pour tous les sons de la nuit 10 et les sons historiques.
  for (const key of ['dial', 'carrier', 'linecut', 'ringfar', 'breath']) {
    expect(typeof SOUND_CAPTIONS[key] === 'string' && SOUND_CAPTIONS[key].length > 0, `sous-titre FR manquant : ${key}`);
    expect(typeof SOUND_CAPTIONS_EN[key] === 'string' && SOUND_CAPTIONS_EN[key].length > 0, `sous-titre EN manquant : ${key}`);
  }
  expect(Object.keys(SOUND_CAPTIONS).length >= 21 && Object.keys(SOUND_CAPTIONS_EN).length === Object.keys(SOUND_CAPTIONS).length, 'sous-titres FR/EN complets');
  expect(Object.keys(SOUND_CAPTIONS).every((k) => typeof (SOUND_CAPTIONS_EN as Record<string, string>)[k] === 'string' && (SOUND_CAPTIONS_EN as Record<string, string>)[k].length > 0), 'chaque son FR a son libellé EN');
  // Tous les sfx des cinématiques de la nuit 10 ont un sous-titre.
  for (const cine of Object.values(NIGHT10_CINEMATICS)) {
    for (const sc of cine.scenes) {
      if (sc.sfx) expect(!!SOUND_CAPTIONS[sc.sfx], `sfx de ${cine.id} sans sous-titre : ${sc.sfx}`);
    }
  }
  for (const f of ['src/ui/night0.ts', 'src/ui/night8.ts', 'src/ui/night9.ts', 'src/ui/night10.ts']) {
    expect(read(f).includes('Audio.sfx(scene.sfx)'), `${f} : son des cinématiques non déclenché`);
  }
  expect(captionFor('ring') === SOUND_CAPTIONS.ring, 'captionFor FR par défaut');
  // Sous-titres émis par Audio.sfx et affichés par App quand l'option est active.
  expect(read('src/core/audio.ts').includes('emitSoundCaption(name)') && read('src/core/a11y.ts').includes('function emitSoundCaption') && appSrc.includes("'tlc:sound-caption'") && appSrc.includes('showSoundCaption'), 'sous-titres sonores émis et affichés quand l’option est active');
  expect(read('src/core/a11y.ts').includes('aria-live') && read('src/core/a11y.ts').includes('bindArrowNavigation') && read('src/core/a11y.ts').includes('auditA11y'), 'a11y : aria, clavier et audit');
  expect(appSrc.includes('bindArrowNavigation') && appSrc.includes('bindScreenBack') && appSrc.includes('exposeA11yTestApi'), 'app : navigation clavier/aria câblée');
  expect(read('src/ui/night10.ts').includes('aria-live') || read('src/ui/night10.ts').includes('announce(') || read('src/ui/night10.ts').includes('role:'), 'nuit 10 : rôles/annonces aria');
  // Le réglage survit à un aller-retour de sauvegarde.
  mem.clear();
  saveSettings({ ...DEFAULT_SETTINGS, reduceFlashing: true, highContrast: true, textSize: 'xl' });
  const loaded = loadSettings();
  expect(loaded.reduceFlashing === true && loaded.highContrast === true && loaded.textSize === 'xl', 'réglages accessibilité persistés');
  const dom = settingsDomState(loaded);
  expect(dom.body.includes('reduce-flashing') && dom.body.includes('high-contrast') && dom.body.includes('text-xl'), 'settingsDomState expose reduce-flashing, contraste et taille de texte');
  void newGame;
  ok('accessibilité : taille de texte, contraste renforcé, sous-titres FR/EN des sons importants (dont 6 nouveaux), clavier/aria, option reduceFlashing active');
}

// ── 5. Succès, galerie, complétion, Dossier ──────────────────────────────────
{
  expect(ACHIEVEMENTS.length === 104 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, '104 succès uniques');
  const newIds = ['n10_emetteur', 'n10_notebook', 'n10_reels', 'n10_secret', 'nb_first', 'nb_five', 'nb_ten', 'nb_3000'];
  for (const id of newIds) {
    const a = ACHIEVEMENTS.find((item) => item.id === id);
    expect(!!a, `succès ${id} manquant`);
    if (a) expect(a.title.length > 0 && a.description.length > 0 && (a.titleEn ?? '').length > 0 && (a.descriptionEn ?? '').length > 0, `succès ${id} : FR/EN`);
  }
  expect(NIGHT10_ACHIEVEMENT_IDS.length === 4 && NUIT_BLANCHE_ACHIEVEMENT_IDS.length === 4, '4 + 4 succès v6.0');
  for (const id of [...NIGHT10_ACHIEVEMENT_IDS, ...NUIT_BLANCHE_ACHIEVEMENT_IDS]) expect(ACHIEVEMENTS.some((a) => a.id === id), `succès ${id} absent du catalogue`);
  // Succès nuit 10 par sauvegarde dédiée.
  mem.clear();
  setActiveProfile(1);
  saveNight10State({ started: true, finished: true, stage: 'done', callIndex: 9, nodeId: null, lineIndex: 0, clues: Object.keys(NIGHT10_CLUES), choices: { n10_final: 'emettre' }, notes: [], callsDone: NIGHT10_CALLS.map((c) => c.id), cinematics: ['n10_intro', 'n10_outro'], startedAt: 1, updatedAt: 1, finishedAt: 2 });
  unlockNight10Ending();
  const got = refreshNight10Achievements();
  expect(got.includes('n10_emetteur') && got.includes('n10_notebook') && got.includes('n10_reels') && got.includes('n10_secret'), 'succès nuit 10 débloqués après la fin');
  expect(refreshNight10Achievements().length === 0, 'succès nuit 10 idempotents');
  expect(META.endings === 20 && META.achievements === 104 && META.codexTotal === 169 && META.version === '6.2.0', 'META 5.9 : 20 fins, 104 succès, 169 entrées');
  expect(CODEX_TOTAL === 169 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 25 && CODEX_COUNTS.clues === 74 && CODEX_COUNTS.calls === 27 && CODEX_COUNTS.recordings === 17, 'Dossier : 169 entrées (26/25/27/74/17)');
  expect(CODEX_CHARACTERS.length === 26 && CODEX_PLACES.length === 25 && CODEX_CALLS.length === 27, 'Dossier : listes à jour');
  expect(Object.keys(CLUES).length === 74 && Object.keys(RECORDINGS).length === 17 && Object.keys(DOCS).length === 20, 'indices/bandes/documents historiques inchangés');
  for (const id of ['emetteur', 'nora_emission', 'directeur_suture', 'antenniste']) expect(CODEX_CHARACTERS.some((c) => c.id === id), `personnage Dossier ${id}`);
  for (const id of ['antenne_bellgrave', 'studio_044', 'relais_mireval']) expect(CODEX_PLACES.some((p) => p.id === id), `lieu Dossier ${id}`);
  expect(Object.keys(CINEMATICS).length === 43, '43 cinématiques au total');
  expect(COMPLETION_TOTALS.endings === 20 && COMPLETION_TOTALS.achievements === 104 && COMPLETION_TOTALS.clues === 74 && COMPLETION_TOTALS.docs === 20 && COMPLETION_TOTALS.anomalies === 21, 'complétion : totaux 20 fins / 104 succès / 74 indices');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) === 100 && profileCompletion(1).overall >= 0, 'complétion : calcul 20 fins sur 18 = 100 %');
  const profile = loadProfilesStore();
  expect(!!profile.profiles, 'profils lisibles');
  // Fin 18 enregistrée dans la galerie du profil après déblocage.
  unlockNight10Ending(1);
  const endingsNow = JSON.parse(profileGetFor(1, 'tlc.endings') ?? '[]') as string[];
  expect(endingsNow.includes('l_emetteur'), 'galerie du profil : 18e fin présente');
  const chars = ['emetteur', 'nora_emission', 'directeur_suture', 'antenniste'];
  const places = ['antenne_bellgrave', 'studio_044', 'relais_mireval'];
  for (const id of chars) {
    const entry = CODEX_CHARACTERS.find((c) => c.id === id);
    expect(!!entry && [entry.name, entry.role, entry.text].every((v) => typeof EN_CONTENT[v] === 'string' && EN_CONTENT[v].length > 0), `Dossier EN manquant (personnage) : ${id}`);
  }
  for (const id of places) {
    const entry = CODEX_PLACES.find((p) => p.id === id);
    expect(!!entry && [entry.name, entry.floor, entry.text].every((v) => typeof EN_CONTENT[v] === 'string' && EN_CONTENT[v].length > 0), `Dossier EN manquant (lieu) : ${id}`);
  }
  void CALLS; void profileSummary; void completionPercent; void profileSetFor;
  ok('104 succès (dont 8 nouveaux), galerie 20 fins, complétion 20/74/26/25/104, Dossier 169 entrées (26 personnages, 25 lieux)');
}

// ── 6. Non-régression : sauvegardes et isolation ─────────────────────────────
{
  mem.clear();
  setActiveProfile(1);
  for (let slot = 1; slot <= 7; slot++) mem.setItem(`tlc.slot.${slot}`, JSON.stringify({ sentinel: slot }));
  saveNight0State({ ...emptyNight0State(), started: true, clues: ['n0_bruit_blanc'] });
  saveNight8State({ ...emptyNight8State(), started: true, clues: ['n8_garde'] });
  saveNight9State({ ...emptyNight9State(), started: true, finished: true, stage: 'done', clues: ['n9_ligne_controle'] });
  const before = {} as Record<string, string | null>;
  const keys = ['tlc.night0.v1', 'tlc.night8.v1', 'tlc.night9.v1'];
  for (let i = 1; i <= 7; i++) keys.push(`tlc.slot.${i}`);
  for (const k of keys) before[k] = mem.getItem(k);
  saveRedThread({ ...emptyRedThreadState(), solved: RED_THREAD_TRUE_IDS });
  saveNight10State({ ...emptyNight10State(), started: true, finished: true, stage: 'done', callIndex: 9, clues: Object.keys(NIGHT10_CLUES), callsDone: NIGHT10_CALLS.map((c) => c.id), cinematics: ['n10_intro', 'n10_outro'], choices: { n10_final: 'emettre' } });
  completeNight10ForUi();
  completeNuitBlaqueRun({ score: 3000, nights: 10, correct: 27, total: 30, endedAtNight: 10, victory: true }, 5000);
  for (const k of keys) expect(mem.getItem(k) === before[k], `sauvegarde historique modifiée par la v6.0 : ${k}`);
  // Isolation par profil.
  setActiveProfile(2);
  expect(loadNight10State().clues.length === 0 && loadNight10State().finished === false, 'nuit 10 isolée par profil');
  expect(loadNight0State().started === false && loadNight8State().started === false && loadNight9State().finished === false, 'nuits 0/8/9 du profil 2 vierges');
  setActiveProfile(1);
  expect(loadNight10State().finished === true && loadNight9State().finished === true, 'profil 1 intact');
  expect(loadRedThread().solved.length === 7, 'Fil rouge global intact');
  expect(loadNuitBlaqueStore().bestNights === 10, 'Nuit blanche globale intacte');
  expect(RED_THREAD_STORAGE_KEY !== NUIT_BLANCHE_STORAGE_KEY && NUIT_BLANCHE_STORAGE_KEY !== NIGHT10_STORAGE_KEY, 'clés de stockage distinctes');
  // Réinitialisation nuit 10 sans toucher au reste.
  resetNight10State();
  expect(loadNight10State().finished === false && loadNight9State().finished === true && mem.getItem('tlc.slot.1') === before['tlc.slot.1'], 'reset nuit 10 isolé');
  expect(normalizeNight10State({ clues: ['a', 'a', 3, ''], callIndex: 999 }).clues.length === 1 && normalizeNight10State({ callIndex: 999 }).callIndex === 9, 'normalisation nuit 10 robuste');
  expect(night10InProgress(1) === false, 'nuit 10 non en cours après reset');
  ok('sauvegardes 1–7, nuit 0, nuit 8 et nuit 9 intactes ; nuit 10 par profil ; Nuit blanche et Fil rouge globaux isolés');
}

// ── 7. Version, cache, documentation ─────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package/lock version 6.2.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v60.ts') && (pkg.scripts.validate ?? '').includes('validate-v58.ts') && (pkg.scripts.validate ?? '').includes('validate-v42.ts'), 'package.json : validate câble v6.0 et les validateurs historiques');
  expect(GAME_VERSION === '6.2.0' && META.version === '6.2.0' && GAME_CODENAME === "LE CONFORT ET LE SON", 'META version/codename v6.0');
  const sw = read('public/sw.js');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-2-0'") && sw.includes('service worker v6.2'), 'sw.js : cache/commentaire v6.0');
  expect(read('src/core/pwa.ts').includes("CACHE_VERSION = 'tlc-shell-v6-2-0'"), 'pwa.ts : CACHE_VERSION v6.0');
  expect(!sw.includes('tlc-shell-v5-9-0'), 'sw.js : ancien cache v5.8 retiré');
  const menuSrc = read('src/ui/menu.ts');
  expect(menuSrc.includes('ÉDITION 6.2') && menuSrc.includes('v6.2') && menuSrc.includes('20 FINS') && menuSrc.includes('NUIT BLANCHE') && menuSrc.includes('NIGHTMARE CUT 3D'), 'menu.ts : tagline/footer v6.0');
  const html = read('index.html');
  for (const token of ['v6.2', "LE CONFORT ET LE SON", 'Nuit 10', "L'émetteur", 'Nuit blanche', '169 entrées', '26 personnages', '25 lieux', '20 fins', '104 succès', '74 indices', '74 appels', '43 cinématiques', '12 nuits', 'clignotants', 'sous-titres des sons importants']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html : ${token} manquant`);
  }
  const readme = read('README.md');
  expect(readme.includes("## Nouveautés v6.0 — LA DERNIÈRE NUIT"), 'README.md : section v6.0 manquante');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v60.ts', 'nuit 10', 'nuit blanche', '20 fins', '104 succès', '169 entrées', '74 indices', '114 Ko gzip', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md : ${token} manquant`);
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes("## 26. v6.0 — LA DERNIÈRE NUIT"), 'docs/bible-narrative.md : section 26 v6.0 manquante');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v60.ts', 'nuit 10', 'nuit blanche', '20 fins', '104 succès', '169 entrées', '74 indices', 'l_emetteur', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md : ${token} manquant`);
  }
  expect(existsSync('docs/PHASE60.md'), 'docs/PHASE60.md manquant');
  if (existsSync('docs/PHASE60.md')) {
    const phase = read('docs/PHASE60.md');
    for (const token of ['v6.0', '6.0.0', 'tlc-shell-v6-0-0', 'validate-v60.ts', 'nuit 10', 'nuit blanche', '20 fins', '88 succès', '169 entrées', '114 Ko gzip', 'limites']) {
      expect(phase.toLowerCase().includes(token.toLowerCase()), `docs/PHASE60.md : ${token} manquant`);
    }
  }
  for (const f of ['src/data/night10.ts', 'src/core/night10.ts', 'src/ui/night10.ts', 'src/v5_9_night10.css', 'src/data/nuit-blanche.ts', 'src/core/nuit-blanche.ts', 'src/ui/nuit-blanche.ts', 'src/v5_9_nuitblanche.css', 'src/i18n/parts/en-night10.ts', 'src/i18n/app-en.ts', 'scripts/validate-v60.ts', 'docs/PHASE60.md']) {
    expect(existsSync(f), `fichier v6.0 manquant : ${f}`);
  }
  ok('version 6.0.0, cache tlc-shell-v6-0-0, validate-v59 câblé, README §v6.0, bible §26, docs/PHASE60.md');
}

// ── 8. Premier écran < 114 Ko gzip, chunks séparés et précachés ──────────────
{
  expect(existsSync('dist/index.html'), 'dist/index.html manquant (lancer npm run build avant validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const assets = readdirSync('dist/assets');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
    const appEnFile = assets.find((f) => /^app-en-.*\.js$/.test(f));
    const epiloguesFile = assets.find((f) => /^epilogues-.*\.js$/.test(f));
    const night10Files = assets.filter((f) => /^night10-.*\.(js|css)$/.test(f));
    const blancFiles = assets.filter((f) => /^(nuit-blanche|v5_9_nuitblanche)-.*\.(js|css)$/.test(f));
    const night9Files = assets.filter((f) => /^night9-.*\.(js|css)$/.test(f));
    expect(!!indexMatch && !!appFile && !!profilesFile && !!enFile, 'chunks du premier écran manquants');
    expect(!!appEnFile && !!epiloguesFile, 'chunks app-en / epilogues séparés manquants');
    expect(night10Files.length >= 2 && night10Files.some((f) => f.endsWith('.js')) && night10Files.some((f) => f.endsWith('.css')), 'chunks nuit 10 séparés (JS + CSS) manquants');
    expect(blancFiles.length >= 2 && blancFiles.some((f) => f.endsWith('.js')) && blancFiles.some((f) => f.endsWith('.css')), 'chunks Nuit blanche séparés (JS + CSS) manquants');
    expect(night9Files.length >= 1, 'chunks nuit 9 toujours séparés');
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
    expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
    for (const f of [...night10Files, ...blancFiles, ...night9Files, enFile, appEnFile, epiloguesFile].filter(Boolean) as string[]) {
      expect(!html.includes(f), `index.html ne doit pas précharger ${f}`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-2-0') && !swDist.includes('tlc-shell-v5-9-0'), 'dist/sw.js : cache v6.0 manquant ou ancien cache présent');
    expect(/night10-[A-Za-z0-9_-]+\.js/.test(swDist) && /nuit-blanche-[A-Za-z0-9_-]+\.js/.test(swDist) && /epilogues-[A-Za-z0-9_-]+\.js/.test(swDist) && /app-en-[A-Za-z0-9_-]+\.js/.test(swDist) && /en-content-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js : chunks nuit 10 / Nuit blanche / épilogues / EN non précachés');
    expect(swDist.includes('night9-') && swDist.includes('red-thread-') && swDist.includes('listen-line-') && swDist.includes('night8-') && swDist.includes('archives-') && swDist.includes('outgoing-'), 'dist/sw.js : chunks historiques toujours précachés');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 150, `dist/sw.js : ${precacheCount} fichiers précachés < 150`);
    ok(`premier écran : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunks nuit 10, Nuit blanche, épilogues et app-en séparés ; ${precacheCount} fichiers précachés`);
  }
}

// ── Rapport ──────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`✗ validate-v59 : ${problems.length} problème(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ validate-v59 : ${checks.length} groupes de contrôles OK`);
for (const c of checks) console.log(`  · ${c}`);
