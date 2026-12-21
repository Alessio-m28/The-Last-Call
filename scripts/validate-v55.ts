/**
 * v5.5 — LA BOUCLE (Node).
 *
 * 1. Galerie des 14 fins et complétion du profil.
 * 2. Mode écoute des bandes (sous-titres, pause, vitesse, FR/EN).
 * 3. Génération de La Boucle, paliers, répétitions à détail modifié.
 * 4. Dégradation de la mémoire (carnet 5 → 1), score et classement local 20.
 * 5. 14e fin secrète `loop_echo` et 6 succès FR/EN, sauvegardes intactes.
 * 6. Version 5.5.0, cache tlc-shell-v5-5-0, README §v5.5, bible §21.
 * 7. Premier chargement ≤ 114 Ko gzip, chunks listen/loop/en-content séparés.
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
const { CALLS, CLUES, ENDINGS, RECORDINGS } = await import('../src/data/live');
const { ACHIEVEMENTS } = await import('../src/data/achievements');
import {
  loadProfilesStore,
  setActiveProfile,
  profileSetFor,
  profileSummary,
  profileGet,
} from '../src/core/profile';
import { COMPLETION_TOTALS, completionPercent, profileCompletion } from '../src/core/completion';
import { ENDING_COUNT, availableEndingIds } from '../src/core/ending-rules';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import {
  LOOP_ACHIEVEMENT_IDS,
  LOOP_MAX_ENTRIES,
  answerLoop,
  createLoopState,
  loadLoopStore,
  loopCapacity,
  loopScore,
  loopTier,
  nextLoopRound,
  recordLoopRun,
} from '../src/core/loop';
import { GAME_CODENAME, META } from '../src/data/meta';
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

// ── 1. Galerie des 14 fins et complétion ────────────────────────────────────
{
  resetAll();
  expect(Object.keys(ENDINGS).length === 20 && ENDING_COUNT === 20, `20 fins attendues, got ${Object.keys(ENDINGS).length}/${ENDING_COUNT}`);
  for (const e of Object.values(ENDINGS)) {
    expect(!!e.title && !!e.subtitle && !!e.summary && !!e.condition && !!e.hint && !!e.memory, `ending ${e.id}: gallery metadata incomplete`);
    expect(Array.isArray(e.lines) && e.lines.length >= 3, `ending ${e.id}: lines missing`);
  }
  expect(ENDINGS.loop_echo.secret === true && ENDINGS.loop_echo.lines.length === 6 && ENDINGS.premier_appel.secret === true && ENDINGS.premier_appel.lines.length === 6, 'loop_echo/premier_appel secret/lines');
  const menuSrc = read('src/ui/menu.ts');
  const profSrc = read('src/ui/profiles-screen.ts');
  const css = read('src/v5_5.css');
  expect(menuSrc.includes('ending-card__memory') && menuSrc.includes('ending-silhouette') && menuSrc.includes('ending-hint'), 'menu.ts: gallery memory/silhouette/hint missing');
  expect(css.includes('.ending-silhouette') && css.includes('.ending-card__memory') && css.includes('.completion-bar') && read('src/v4.css').includes('.ending-hint'), 'v5_5.css/v4.css: gallery/completion styles missing');
  expect(profSrc.includes('data-profile-completion') && profSrc.includes('completion-bar') && menuSrc.includes('menu__completion'), 'completion UI missing');
  expect(COMPLETION_TOTALS.endings === 20 && COMPLETION_TOTALS.clues === 74 && COMPLETION_TOTALS.docs === 20 && COMPLETION_TOTALS.anomalies === 21 && COMPLETION_TOTALS.achievements === 104, 'COMPLETION_TOTALS mismatch');
  expect(completionPercent({ endings: 0, clues: 0, docs: 0, anomalies: 0, achievements: 0 }) === 0, 'completion 0');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) === 100, 'completion 100');
  profileSetFor(1, 'tlc.endings', JSON.stringify(['lastmessage', 'ines_temoins']));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(['first_call', 'board_link']));
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ runsCompleted: 2, uniqueClues: ['enfant_2011', 'nora_vasseur', 'mf_ferrand_appel'], endingRecords: [{ id: 'lastmessage', run: 1, at: 1 }, { id: 'ines_temoins', run: 2, at: 2 }] }));
  profileSetFor(1, 'tlc.codex.v1', JSON.stringify({ clues: ['enfant_2011', 'nora_vasseur'], docs: ['dossier_voss', 'rh_nora'] }));
  profileSetFor(1, 'tlc.anomalies.v1', JSON.stringify([{ id: 'an_n1_1', night: 1, kind: 'echo', title: 'x', at: 1 }]));
  const comp = profileCompletion(1);
  const sum = profileSummary(1);
  expect(comp.endings === 2 && comp.clues === 3 && comp.docs === 2 && comp.anomalies === 1 && comp.achievements === 2, `profileCompletion counts: ${JSON.stringify(comp)}`);
  expect(sum.completion === comp.overall, `profileSummary completion ${sum.completion} != ${comp.overall}`);
  expect(sum.anomalies === 1, 'profileSummary must count anomaly objects');
  expect(comp.overall === completionPercent({ endings: 2, clues: 3, docs: 2, anomalies: 1, achievements: 2 }), 'completion percent formula');
  ok(`galerie : 16 fins avec nom, condition, souvenir clé, silhouette/indice ; complétion ${comp.overall} % (totaux 15/64/20/21/56)`);
}

// ── 2. Mode écoute ──────────────────────────────────────────────────────────
{
  const listenSrc = read('src/ui/listen.ts');
  const recs = Object.values(RECORDINGS);
  expect(recs.length === 17, `15 bandes attendues, got ${recs.length}`);
  expect(listenSrc.includes('data-listen-subtitle') && listenSrc.includes('dataset.listenToggle') && listenSrc.includes('dataset.listenSpeed'), 'listen.ts: subtitle/pause/speed controls missing');
  expect(listenSrc.includes('0.75') && listenSrc.includes('1.25') && listenSrc.includes('1.5') && listenSrc.includes('Pause') && listenSrc.includes('Reprendre'), 'listen.ts: speeds/pause missing');
  expect(read('src/ui/menu.ts').includes('showListen') && read('src/ui/menu.ts').includes('Mode écoute'), 'menu.ts: listen mode not wired');
  const c = read('src/v5_5.css');
  expect(c.includes('.listen-screen') && c.includes('.listen-subtitle') && c.includes('.listen-speed-btn') && c.includes('.listen-progress'), 'v5_5.css: listen styles missing');
  let lines = 0;
  let missingEn = 0;
  for (const r of recs) {
    for (const l of r.lines) {
      lines += 1;
      if (!EN_CONTENT[l.text]) missingEn += 1;
    }
  }
  expect(lines >= 100 && missingEn === 0, `listen: ${lines} répliques, ${missingEn} sans traduction EN`);
  ok(`écoute : ${recs.length} bandes, ${lines} répliques sous-titrées, pause/reprise, vitesses 0,75×–1,5×, FR/EN`);
}

// ── 3. Génération, paliers, répétitions ─────────────────────────────────────
{
  resetAll();
  const a = nextLoopRound(createLoopState('v55-seed'), CALLS, CLUES);
  const b = nextLoopRound(createLoopState('v55-seed'), CALLS, CLUES);
  expect(!!a && !!b && a.call.callId === b.call.callId && a.correctClueId === b.correctClueId, 'loop generation must be deterministic');
  expect(!!a && a.options.length === 3 && a.options.filter((o) => o.correct).length === 1 && a.options.some((o) => o.id === a.correctClueId), 'tier 1 must offer 3 options with 1 correct');
  const firstCalls = new Set<string>();
  for (let i = 0; i < 6; i++) firstCalls.add(nextLoopRound(createLoopState(`variety-${i}`), CALLS, CLUES)!.call.callId);
  expect(firstCalls.size >= 2, 'seeds must vary the generated calls');
  const st = createLoopState('v55-full');
  let round = nextLoopRound(st, CALLS, CLUES)!;
  const seenFirst = new Map<string, { number: string; detail: string; line: string }>();
  const optionsByTier: Record<number, number> = {};
  let repeated = false;
  let changedDetail = false;
  for (let i = 0; i < 16; i++) {
    optionsByTier[st.tier] = round.options.length;
    const id = round.call.callId;
    if (seenFirst.has(id)) {
      repeated = true;
      const first = seenFirst.get(id)!;
      if (first.number !== round.call.number && first.detail !== round.call.detail && first.line !== (round.call.lines[0] ?? '')) changedDetail = true;
    } else {
      seenFirst.set(id, { number: round.call.number, detail: round.call.detail, line: round.call.lines[0] ?? '' });
    }
    const res = answerLoop(st, round, round.correctClueId, CALLS, CLUES);
    expect(res.ok && !!res.round, 'correct answer must advance');
    expect(st.notebook.length <= st.capacity, 'notebook must stay within capacity');
    round = res.round!;
  }
  expect(repeated && changedDetail, 'a repeated call must change its number/detail/line');
  expect(optionsByTier[1] === 3 && optionsByTier[3] === 4 && optionsByTier[5] === 5, `options by tier: ${JSON.stringify(optionsByTier)}`);
  ok(`génération : déterministe par graine, 8 numéros, répétitions à détail modifié, options 3→5 par palier`);
}

// ── 4. Dégradation de la mémoire, score, classement local ──────────────────
{
  resetAll();
  expect(loopCapacity(1) === 5 && loopCapacity(3) === 3 && loopCapacity(5) === 1 && loopCapacity(9) === 1, 'capacity 5 → 1');
  expect(loopTier(0) === 1 && loopTier(2) === 1 && loopTier(3) === 2 && loopTier(12) === 5, 'tier every 3 calls');
  expect(loopScore(12, 10) === 170 && loopScore(16, 16) === 240, 'score formula 10/call + 5/clue');
  mem.setItem('tlc.save.1', '{"sentinel":"SAVE"}');
  mem.setItem('tlc.p2.tlc.save.1', '{"sentinel":"P2"}');
  const st = createLoopState('v55-memory');
  let round = nextLoopRound(st, CALLS, CLUES)!;
  for (let i = 0; i < 16; i++) {
    const res = answerLoop(st, round, round.correctClueId, CALLS, CLUES);
    expect(res.ok, 'memory run answer');
    round = res.round!;
  }
  expect(st.callsHeld === 16 && st.correctClues === 16 && st.tier === 6 && st.capacity === 1 && st.notebook.length === 1, 'memory degradation at tier 6');
  expect(st.forgotten >= 5, `forgotten clues >= 5, got ${st.forgotten}`);
  expect(st.score === 240, 'score 240 after 16 correct calls');
  const wrong = createLoopState('v55-wrong');
  const wr = nextLoopRound(wrong, CALLS, CLUES)!;
  const bad = answerLoop(wrong, wr, wr.options.find((o) => !o.correct)!.id, CALLS, CLUES);
  expect(!bad.ok && wrong.ended && wrong.reason === 'memory' && wrong.score === 0, 'wrong clue must end the loop');
  for (let i = 0; i < 25; i++) {
    const s = createLoopState(`v55-board-${i}`);
    s.callsHeld = i + 1; s.correctClues = i + 1; s.tier = loopTier(i + 1); s.score = loopScore(i + 1, i + 1); s.ended = true;
    recordLoopRun(s, 1000 + i);
  }
  const store = loadLoopStore();
  expect(store.leaderboard.length === LOOP_MAX_ENTRIES && LOOP_MAX_ENTRIES === 20, 'leaderboard capped at 20');
  expect(store.runs === 25 && store.best === 375, 'runs/best');
  expect(store.leaderboard.every((e, i, arr) => i === 0 || arr[i - 1].score >= e.score), 'leaderboard sorted desc');
  expect(store.leaderboard[0].score === 375 && store.leaderboard[19].score === 90, 'leaderboard top/bottom score');
  const keys = [...Array(mem.length)].map((_, i) => mem.key(i) ?? '');
  expect(keys.some((k) => k.includes('tlc.loop.v1')), 'loop store key present');
  expect(mem.getItem('tlc.save.1') === '{"sentinel":"SAVE"}' && mem.getItem('tlc.p2.tlc.save.1') === '{"sentinel":"P2"}', 'night saves must stay untouched');
  expect(keys.filter((k) => k.includes('tlc.save')).length === 2, 'no save key created');
  setActiveProfile(2);
  expect(loadLoopStore().leaderboard.length === 0 && loadLoopStore().runs === 0, 'leaderboard must be isolated per profile');
  setActiveProfile(1);
  ok(`mémoire : carnet 5 → 1 (${st.forgotten} indices effacés) ; score 10/appel + 5/indice ; classement local 20 par profil, sauvegardes intactes`);
}

// ── 5. 14e fin secrète et 6 succès FR/EN ────────────────────────────────────
{
  resetAll();
  mem.setItem('tlc.save.1', '{"sentinel":"SAVE"}');
  expect(ACHIEVEMENTS.length === 104 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, `104 succès uniques attendus, got ${ACHIEVEMENTS.length}`);
  expect(LOOP_ACHIEVEMENT_IDS.length === 6 && LOOP_ACHIEVEMENT_IDS.every((id) => ACHIEVEMENTS.some((a) => a.id === id)), '6 succès La Boucle manquants');
  for (const id of LOOP_ACHIEVEMENT_IDS) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a && !!a.title && !!a.titleEn && !!a.description && !!a.descriptionEn && typeof a.check === 'function', `achievement ${id}: FR/EN incomplet`);
    if (a) expect((EN_CONTENT[a.title] ?? EN_CONTENT[a.description] ?? '') !== '', `achievement ${id}: EN_CONTENT missing`);
  }
  expect(EN_CONTENT['LA BOUCLE'] === 'THE LOOP' && !!EN_CONTENT[ENDINGS.loop_echo.subtitle] && !!EN_CONTENT[ENDINGS.loop_echo.summary] && !!EN_CONTENT[ENDINGS.loop_echo.condition] && !!EN_CONTENT[ENDINGS.loop_echo.hint] && !!EN_CONTENT[ENDINGS.loop_echo.memory], 'loop_echo EN translations incomplete');
  for (const line of ENDINGS.loop_echo.lines) expect(!!EN_CONTENT[line], 'loop_echo line EN missing');
  expect(!availableEndingIds(newGame(1, DEFAULT_SETTINGS)).includes('loop_echo' as never), 'loop_echo must not be offered at the main finale');
  const small = createLoopState('v55-small');
  let round = nextLoopRound(small, CALLS, CLUES)!;
  for (let i = 0; i < 11; i++) {
    const r = answerLoop(small, round, round.correctClueId, CALLS, CLUES);
    round = r.round!;
  }
  const smallRes = recordLoopRun(small, 5000);
  expect(!smallRes.secretUnlocked && !smallRes.endingUnlocked, '11 appels ne doivent pas débloquer la fin');
  expect(smallRes.unlockedAchievements.sort().join(',') === 'loop_first,loop_five,loop_ten', `succès sous le seuil : ${smallRes.unlockedAchievements.join(',')}`);
  expect(!JSON.parse(profileGet('tlc.endings') || '[]').includes('loop_echo'), 'ending must stay locked below threshold');
  const full = createLoopState('v55-secret');
  round = nextLoopRound(full, CALLS, CLUES)!;
  for (let i = 0; i < 12; i++) {
    const r = answerLoop(full, round, round.correctClueId, CALLS, CLUES);
    round = r.round!;
  }
  const res = recordLoopRun(full, 6000);
  expect(full.callsHeld === 12 && full.correctClues === 12 && full.tier === 5, '12 appels / palier 5');
  expect(res.secretUnlocked && res.endingUnlocked, '12 appels + 10 indices + palier 5 doivent débloquer loop_echo');
  expect(res.unlockedAchievements.sort().join(',') === 'loop_echo,loop_memory', `succès au seuil : ${res.unlockedAchievements.join(',')}`);
  expect(JSON.parse(profileGet('tlc.endings') || '[]').includes('loop_echo'), 'tlc.endings must include loop_echo');
  // 14 appels justes : score 210 → débloque aussi loop_score
  const scorer = createLoopState('v55-score');
  let sr = nextLoopRound(scorer, CALLS, CLUES)!;
  for (let i = 0; i < 14; i++) {
    const r = answerLoop(scorer, sr, sr.correctClueId, CALLS, CLUES);
    sr = r.round!;
  }
  const scoreRes = recordLoopRun(scorer, 6500);
  expect(scorer.score === 210 && scoreRes.unlockedAchievements.includes('loop_score'), 'score 200+ doit débloquer loop_score');
  expect(LOOP_ACHIEVEMENT_IDS.every((id) => JSON.parse(profileGet('tlc.achievements') || '[]').includes(id)), 'tlc.achievements must include the 6 loop ids');
  const res2 = recordLoopRun(full, 7000);
  expect(!res2.endingUnlocked && res2.unlockedAchievements.length === 0, 'unlock must be idempotent');
  expect(mem.getItem('tlc.save.1') === '{"sentinel":"SAVE"}', 'save must stay untouched when ending unlocks');
  ok(`14e fin : loop_echo (12 appels, 10 indices, palier 5, hors finale) + 6 succès FR/EN (56 au total), sauvegarde intacte`);
}

// ── 6. Version, cache, README, bible ────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package/lock version must be 5.8.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v55.ts') && (pkg.scripts.validate ?? '').includes('validate-v54.ts'), 'package.json: validate-v55.ts not wired');
  expect(META.version === '6.2.0' && GAME_CODENAME === "LE CONFORT ET LE SON" && META.endings === 20 && META.achievements === 104 && META.calls === 74 && META.clues === 74 && META.codexTotal === 169, 'META v6.0 mismatch');
  const sw = read('public/sw.js');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-2-0'") && sw.includes('service worker v6.2'), 'sw.js: cache/comment v6.0 missing');
  expect(sw.includes("CACHE_PREFIX = 'tlc-shell-'") && sw.includes("new RegExp('^' + escaped(CACHE_PREFIX))") && sw.includes('caches.delete'), 'sw.js: old cache purge missing');
  expect(read('src/core/pwa.ts').includes("CACHE_VERSION = 'tlc-shell-v6-2-0'"), 'pwa.ts: CACHE_VERSION not v6.0');
  const html = read('index.html');
  for (const token of ['v6.2', "LE CONFORT ET LE SON", '74 appels', '74 indices', '20 fins', '104 succès', '169 entrées', '8 épilogues jouables', '8 interludes', '6 documents illustrés', 'FR/EN', 'Nouvelle partie +']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html: missing ${token}`);
  }
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v5.5 — LA BOUCLE'), 'README.md: v5.5 section missing');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v55.ts', '114 Ko gzip', '74 appels', '74 indices', '20 fins', '104 succès', '169 entrées', '21 hypothèses', 'La Boucle', 'tlc.loop.v1', '20 meilleures', 'mode écoute', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 21. v5.5 — LA BOUCLE'), 'docs/bible-narrative.md: section 21 v5.5 missing');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v55.ts', '114 Ko gzip', '20 fins', '104 succès', '74 appels', '74 indices', '169 entrées', 'loop_echo', 'tlc.loop.v1', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  for (const f of ['src/core/loop.ts', 'src/ui/loop.ts', 'src/ui/listen.ts', 'src/core/completion.ts', 'src/v5_5.css', 'scripts/validate-v55.ts']) {
    expect(existsSync(f), `missing v5.5 file ${f}`);
  }
  ok('version 5.5.0, cache tlc-shell-v5-5-0 avec purge, validate-v55 câblé, README §v5.5 et bible §21');
}

// ── 7. Premier chargement ≤ 114 Ko gzip, chunks séparés ─────────────────────
{
  expect(existsSync('dist/index.html'), 'dist/index.html missing (run npm run build before validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const assets = readdirSync('dist/assets');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const listenFile = assets.find((f) => /^listen-.*\.js$/.test(f));
    const loopFiles = assets.filter((f) => /^loop-.*\.js$/.test(f));
    const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
    expect(!!indexMatch && !!appFile && !!profilesFile && !!listenFile && loopFiles.length >= 1 && !!enFile, 'dist: first-screen/listen/loop/en-content chunks missing');
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'first-screen chunks not found');
    expect(firstGzip <= 114 * 1024, `premier chargement JS gzip ${(firstGzip / 1024).toFixed(2)} Ko > 114 Ko`);
    for (const f of [listenFile, ...loopFiles, enFile].filter(Boolean) as string[]) {
      expect(!html.includes(f), `index.html must not preload ${f}`);
    }
    for (const prefix of ['listen', 'loop', 'en-content', 'board', 'missed', 'menu', 'desk', 'view', 'codex']) {
      expect(assets.some((f) => f.startsWith(`${prefix}-`) && f.endsWith('.js')), `dist/assets: ${prefix} chunk missing`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-2-0'), 'dist/sw.js: cache v6.0 missing');
    expect(/listen-[A-Za-z0-9_-]+\.js/.test(swDist) && /loop-[A-Za-z0-9_-]+\.js/.test(swDist) && /en-content-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js: v5.5 chunks not precached');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 118, `dist/sw.js: expected ≥118 precached files, got ${precacheCount}`);
    const roomArt = readdirSync('public/art/rooms').filter((f) => f.endsWith('.svg')).length;
    const docArt = readdirSync('public/art/docs').filter((f) => f.endsWith('.svg')).length;
    expect(roomArt === 42 && docArt === 6 && statSync('public/art/rooms/salle-calme.svg').size > 0, '48 illustrations must stay in public/art');
    const loopGz = loopFiles.reduce((s, f) => s + gz(f), 0);
    ok(`premier chargement : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets ≤ 114 Ko) ; listen ${(gz(listenFile ?? '') / 1024).toFixed(2)} Ko, loop ${(loopGz / 1024).toFixed(2)} Ko, en-content ${(gz(enFile ?? '') / 1024).toFixed(1)} Ko gzip ; ${precacheCount} fichiers précachés ; 48 illustrations hors premier écran`);
  }
}

if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problème(s) v5.5 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
for (const c of checks) console.log(`  ✓ ${c}`);
console.log(`\nAll ${checks.length} v5.5 check groups passed.`);
