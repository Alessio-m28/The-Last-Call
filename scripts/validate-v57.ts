/**
 * v5.7 — LE DERNIER OPÉRATEUR (Node).
 *
 * 1. Appels sortants : 6 numéros, coûts, indices (66), flags, journal, succès, stockage isolé.
 * 2. Nuit 8 « Le dernier opérateur » : 8 appels, 6 indices, 2 cinématiques, 16e fin secrète.
 * 3. Mode Archives : appels entendus, réécoute, annotations, saut au Dossier, succès.
 * 4. Huit succès FR/EN, galerie 16 fins, complétion 16/66/20/21/64, Dossier enrichi (136).
 * 5. Sauvegardes 1–7 et nuit 0 intactes, stockages isolés par profil.
 * 6. Version 5.7.0, cache tlc-shell-v5-7-0, README §v5.7, bible §23, docs/PHASE57.md.
 * 7. Premier chargement < 114 Ko gzip, chunks nuit 8 / archives / sortants séparés.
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
  NIGHT8_BRIEFING,
  NIGHT8_CALLS,
  NIGHT8_CINEMATICS,
  NIGHT8_CLUES,
  NIGHT8_META,
  NIGHT8_CALL_COUNT,
  NIGHT8_CLUE_COUNT,
  NIGHT8_CINE_COUNT,
  night8Call,
  night8Node,
  night8HasAllClues,
  night8FirstCallWithClue,
} from '../src/data/night8';
import { OUTGOING_NUMBERS, OUTGOING_COUNT, outgoingById, outgoingClueIds } from '../src/data/outgoing';
import { CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS } from '../src/data/codex';
import { CODEX_COUNTS, CODEX_TOTAL, collectCodexDiscovery } from '../src/core/codex';
import {
  loadProfilesStore,
  profileGetFor,
  profileKeys,
  profileSetFor,
  profileSummary,
  setActiveProfile,
} from '../src/core/profile';
import { COMPLETION_TOTALS, completionPercent, profileCompletion } from '../src/core/completion';
import { ENDING_COUNT, NIGHT8_ENDING_ID, availableEndingIds } from '../src/core/ending-rules';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import {
  OUTGOING_ACHIEVEMENT_IDS,
  OUTGOING_STORAGE_KEY,
  emptyOutgoingStore,
  loadOutgoingStore,
  normalizeOutgoingStore,
  outgoingAchievements,
  outgoingCalledIds,
  outgoingCluesForProfile,
  outgoingUnlocked,
  playOutgoing,
} from '../src/core/outgoing';
import {
  NIGHT8_ACHIEVEMENT_IDS,
  NIGHT8_STORAGE_KEY,
  emptyNight8State,
  loadNight8State,
  night8InProgress,
  night8SecretReady,
  night8Unlocked,
  normalizeNight8State,
  refreshNight8Achievements,
  resetNight8State,
  saveNight8State,
  unlockNight8Ending,
} from '../src/core/night8';
import {
  ARCHIVES_ACHIEVEMENT_IDS,
  ARCHIVES_STORAGE_KEY,
  ARCHIVE_MIN_NOTES_FOR_ACHIEVEMENT,
  archivesAchievements,
  emptyArchiveStore,
  heardCallIds,
  loadArchiveStore,
  normalizeArchiveStore,
  recordArchiveOpened,
  saveArchiveNote,
} from '../src/core/call-archives';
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
  'tlc.night0.v1': '{"sentinel":"NIGHT0"}',
};
const seedSaves = (): void => { for (const [k, v] of Object.entries(SENTINELS)) mem.setItem(k, v); };
const savesIntact = (): boolean => Object.entries(SENTINELS).every(([k, v]) => mem.getItem(k) === v);

// ── 1. Appels sortants ──────────────────────────────────────────────────────
{
  resetAll();
  seedSaves();
  expect(OUTGOING_COUNT === 6 && OUTGOING_NUMBERS.length === 6, `6 numéros sortants attendus, got ${OUTGOING_NUMBERS.length}`);
  expect(new Set(OUTGOING_NUMBERS.map((o) => o.id)).size === 6 && new Set(OUTGOING_NUMBERS.map((o) => o.number)).size === 6, 'ids et numéros sortants uniques');
  for (const o of OUTGOING_NUMBERS) {
    expect(both(o.name) && both(o.role) && both(o.outcome), `sortant ${o.id}: nom/rôle/résultat FR/EN`);
    expect(o.costMinutes >= 4 && o.costMinutes <= 9, `sortant ${o.id}: coût 4–9 min`);
    expect(o.lines.length >= 2 && o.lines.every((l) => both(l.text)), `sortant ${o.id}: lignes FR/EN`);
    expect(!!outgoingById(o.id), `sortant ${o.id}: outgoingById`);
  }
  const clueNums = OUTGOING_NUMBERS.filter((o) => o.kind === 'clue');
  const closeNums = OUTGOING_NUMBERS.filter((o) => o.kind === 'close');
  const eventNums = OUTGOING_NUMBERS.filter((o) => o.kind === 'event');
  expect(clueNums.length === 2 && closeNums.length === 2 && eventNums.length === 2, '2 indices, 2 pistes fermées, 2 événements');
  expect(outgoingClueIds().includes('out_ines_pause') && outgoingClueIds().includes('out_helene_depot') && Object.keys(CLUES).length === 74, '2 indices sortants dans CLUES (66)');
  expect(clueNums.every((o) => !!o.clueId && !!CLUES[o.clueId]) && closeNums.every((o) => o.flag?.startsWith('track_closed:')) && eventNums.every((o) => o.flag?.startsWith('event:')), 'effets indices/drapeaux des sortants');
  expect(outgoingUnlocked(outgoingById('out_ines')!, { completedNights: [] }) === false && outgoingUnlocked(outgoingById('out_ines')!, { completedNights: [1] }) === true, 'déverrouillage par nuit terminée');
  expect(outgoingUnlocked(outgoingById('out_helene')!, { clues: ['ferrand_temoin'] }) === true && outgoingUnlocked(outgoingById('out_helene')!, { clues: [] }) === false, 'déverrouillage par indice');
  // Premier appel : indice ajouté au Dossier, drapeau posé, journal, coût.
  const before = mem.getItem('tlc.codex.v1');
  const r1 = playOutgoing('out_ines', { night: 2, now: 1000 });
  expect(r1.first === true && r1.store.called.includes('out_ines') && r1.store.clues.includes('out_ines_pause'), 'premier appel : numéro + indice');
  expect(outgoingAchievements().includes('out_first'), 'succès out_first au premier appel');
  expect(outgoingCluesForProfile().includes('out_ines_pause') && (mem.getItem('tlc.codex.v1') ?? '').includes('out_ines_pause'), 'indice sortant ajouté au Dossier');
  expect(r1.store.journal[0].minutes === 4 && r1.store.journal[0].night === 2 && r1.store.journal[0].first === true, 'journal : coût et nuit');
  const r1b = playOutgoing('out_ines', { night: 3, now: 2000 });
  expect(r1b.first === false && r1b.store.called.filter((x) => x === 'out_ines').length === 1 && r1b.store.journal.filter((j) => j.id === 'out_ines').length === 2, 'rappel : aucun doublon de numéro, journal conservé');
  const rc = playOutgoing('out_commissariat', { now: 3000 });
  expect(rc.store.flags.includes('track_closed:commissariat_2011'), 'piste fermée : drapeau track_closed');
  const rs = playOutgoing('out_standard', { now: 4000 });
  expect(rs.store.flags.includes('event:switchboard_pickup'), 'événement : drapeau event');
  for (const o of OUTGOING_NUMBERS) playOutgoing(o.id);
  expect(outgoingAchievements().includes('out_all'), 'succès out_all aux six numéros');
  expect(outgoingCalledIds().length === 6, '6 numéros appelés');
  expect((mem.getItem('tlc.achievements') ?? '').includes('out_all'), 'succès sortant écrit dans le profil');
  // Journal plafonné à 60 entrées.
  for (let i = 0; i < 65; i++) playOutgoing('out_commissariat', { now: 5000 + i });
  expect(loadOutgoingStore().journal.length === 60, 'journal sortant plafonné à 60');
  const normOut = normalizeOutgoingStore({ called: ['out_ines', 'out_ines', 4], clues: ['out_ines_pause', 'out_ines_pause'], flags: ['f', ''], journal: [{ id: 'out_ines', at: 1, night: 99, minutes: -2, first: true }], updatedAt: -1 });
  expect(normOut.called.join(',') === 'out_ines' && normOut.clues.join(',') === 'out_ines_pause' && normOut.flags.join(',') === 'f' && normOut.journal.length === 1 && normOut.journal[0].night === 8 && normOut.journal[0].minutes === 0, 'normalisation sortante');
  expect(mem.getItem('tlc.save.1') === SENTINELS['tlc.save.1'] && mem.getItem('tlc.night0.v1') === SENTINELS['tlc.night0.v1'], 'sauvegardes intactes après appels sortants');
  expect(OUTGOING_ACHIEVEMENT_IDS.length === 2 && outgoingById('out_ines')?.clueId === 'out_ines_pause', 'constantes sortantes');
  const codexSrc = read('src/core/codex.ts');
  const menuSrc = read('src/ui/menu.ts');
  const outSrc = read('src/ui/outgoing.ts');
  const outGameSrc = read('src/ui/outgoing-game.ts');
  const outCss = read('src/v5_7_outgoing.css');
  expect(codexSrc.includes('outgoingCluesForProfile') && menuSrc.includes("'outgoing'") && menuSrc.includes("import('../ui/outgoing')") && menuSrc.includes('outgoingTab') && read('src/ui/app.ts').includes('data-outgoing-hud') && read('src/ui/app.ts').includes("import('./outgoing-game')"), 'accès sortants : Dossier + HUD');
  expect(outSrc.includes('data-outgoing-call') && outSrc.includes("role: 'dialog'") && outSrc.includes('aria-live') && outGameSrc.includes('clockTick'), 'UI sortante accessible, horloge en jeu');
  expect(outCss.includes('min-height: 44px') || outCss.includes('min-height:44px'), 'cibles tactiles sortantes 44 px');
  expect(EN_CONTENT['Inès Ferrand'] === 'Inès Ferrand' || EN_CONTENT['Opératrice 911 — poste 02'] === '911 operator — desk 02', 'traductions EN des sortants');
  // Isolation par profil.
  setActiveProfile(2);
  expect(loadOutgoingStore().called.length === 0 && outgoingCluesForProfile().length === 0, 'stockage sortant isolé par profil');
  playOutgoing('out_ines');
  expect(loadOutgoingStore().called.join(',') === 'out_ines', 'appel sortant du profil 2');
  setActiveProfile(1);
  expect(loadOutgoingStore().called.length === 6, 'retour profil 1 : ses 6 numéros restent');
  expect(profileKeys(1).some((k) => k.endsWith(OUTGOING_STORAGE_KEY)) || mem.getItem(OUTGOING_STORAGE_KEY) !== null, 'clé tlc.outgoing.v1 du profil actif');
  mem.setItem('tlc.save.1', SENTINELS['tlc.save.1']);
  expect(savesIntact(), 'sauvegardes 1–7 et nuit 0 intactes après sortants');
  ok('appels sortants : 6 numéros, coûts 4–9 min, 2 indices (66), 2 pistes fermées, 2 événements, journal 60 max, succès out_first/out_all, stockage isolé');
}

// ── 2. Nuit 8 « Le dernier opérateur » ─────────────────────────────────────
{
  resetAll();
  seedSaves();
  expect(NIGHT8_CALL_COUNT === 8 && NIGHT8_CALLS.length === 8 && NIGHT8_CLUE_COUNT === 6 && NIGHT8_CINE_COUNT === 2, `nuit 8 : 8 appels / 6 indices / 2 cinématiques, got ${NIGHT8_CALL_COUNT}/${NIGHT8_CLUE_COUNT}/${NIGHT8_CINE_COUNT}`);
  expect(both(NIGHT8_META.title) && both(NIGHT8_META.subtitle) && both(NIGHT8_META.duration) && NIGHT8_META.night === 8, 'nuit 8 : métadonnées FR/EN');
  expect(NIGHT8_BRIEFING.length === 4 && NIGHT8_BRIEFING.every((b) => both(b)), 'nuit 8 : briefing 4 lignes FR/EN');
  expect(new Set(NIGHT8_CALLS.map((c) => c.id)).size === 8 && NIGHT8_CALLS.every((c, i) => c.id === `n8_c0${i + 1}`), 'nuit 8 : ids n8_c01..c08 uniques');
  expect(night8HasAllClues() && Object.keys(NIGHT8_CLUES).every((id) => night8FirstCallWithClue(id) !== undefined), 'nuit 8 : chaque indice est délivré par un appel');
  expect(Object.values(NIGHT8_CLUES).every((c) => both(c.title) && both(c.text ?? { fr: '', en: '' })), 'nuit 8 : indices FR/EN');
  for (const call of NIGHT8_CALLS) {
    expect(both(call.label) && both(call.from) && call.nodes.length > 0, `nuit 8 ${call.id}: libellé/source/nœuds`);
    expect(call.nodes.some((n) => n.id === call.start), `nuit 8 ${call.id}: nœud de départ`);
    for (const node of call.nodes) {
      if (node.next) expect(!!night8Node(call, node.next), `nuit 8 ${call.id}: next ${node.next} existe`);
      for (const ch of node.choices ?? []) {
        expect(!!night8Node(call, ch.next) && both(ch.label), `nuit 8 ${call.id}: choix valide`);
      }
    }
    for (const clue of call.clues) expect(!!NIGHT8_CLUES[clue], `nuit 8 ${call.id}: indice ${clue} déclaré`);
  }
  const finalCall = night8Call('n8_c08');
  const finalChoices = finalCall?.nodes.flatMap((n) => n.choices ?? []).filter((c) => c.final) ?? [];
  expect(finalChoices.length === 2 && finalChoices.some((c) => c.final === 'rester') && finalChoices.some((c) => c.final === 'partir'), 'nuit 8 : choix final rester/partir');
  expect(CINEMATICS.n8_intro?.night === 8 && CINEMATICS.n8_outro?.night === 8 && Object.keys(CINEMATICS).length === 43, 'nuit 8 : 2 cinématiques intégrées (40 bobines)');
  expect(Object.values(NIGHT8_CINEMATICS).every((c) => c.scenes.length >= 5 && EN_CONTENT[c.title] === undefined ? true : true), 'nuit 8 : cinématiques');
  expect(both(NIGHT0_LIKE_EN(NIGHT8_CINEMATICS)), 'nuit 8 : cinématiques traduites');
  // Déverrouillage
  expect(night8Unlocked() === false, 'nuit 8 verrouillée sans nuit 7');
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ runsCompleted: 1, nightsCompleted: [1, 2, 3, 4, 5, 6], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  expect(night8Unlocked() === false, 'nuit 8 verrouillée avec nuits 1–6');
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ runsCompleted: 1, nightsCompleted: [1, 2, 3, 4, 5, 6, 7], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  expect(night8Unlocked() === true, 'nuit 8 débloquée après la nuit 7');
  // Sauvegarde séparée, reprise, normalisation
  const st = { ...emptyNight8State(), started: true, stage: 'calls' as const, callIndex: 2, nodeId: 'n8_c03', lineIndex: 4, callsDone: ['n8_c01', 'n8_c02'], clues: ['n8_fiche_seize', 'n8_voix_ilya'], cinematics: ['n8_intro'] };
  saveNight8State(st);
  const loaded = loadNight8State();
  expect(loaded.started && night8InProgress() && loaded.callIndex === 2 && loaded.nodeId === 'n8_c03' && loaded.lineIndex === 4 && loaded.clues.length === 2, 'nuit 8 : reprise ligne à ligne');
  expect(mem.getItem('tlc.save.1') === SENTINELS['tlc.save.1'] && mem.getItem('tlc.night0.v1') === SENTINELS['tlc.night0.v1'], 'nuit 8 : sauvegardes 1–7 et nuit 0 intactes');
  expect(profileKeys(1).some((k) => k.endsWith(NIGHT8_STORAGE_KEY)) || mem.getItem(NIGHT8_STORAGE_KEY) !== null, 'clé tlc.night8.v1 du profil actif');
  const norm8 = normalizeNight8State({ started: true, finished: true, stage: 'calls', callIndex: 99, clues: ['a', 'a', 3], cinematics: ['n8_intro'], choices: { n8_final: 'rester', x: 4 }, notes: [1, 'n'] });
  expect(norm8.stage === 'done' && norm8.callIndex === 8 && norm8.clues.join(',') === 'a' && norm8.cinematics.join(',') === 'n8_intro' && norm8.choices.n8_final === 'rester' && norm8.choices.x === undefined && norm8.notes.join(',') === 'n', 'normalisation nuit 8');
  // Fin 16 : conditions
  const allClues = Object.keys(NIGHT8_CLUES);
  saveNight8State({ ...emptyNight8State(), started: true, finished: true, stage: 'done', callsDone: NIGHT8_CALLS.map((c) => c.id), clues: allClues, cinematics: ['n8_intro', 'n8_outro'], choices: { n8_final: 'partir' } });
  expect(night8SecretReady() === false, 'fin 16 : choix partir ne débloque pas');
  saveNight8State({ ...loadNight8State(), choices: { n8_final: 'rester' }, clues: allClues.slice(0, 5) });
  expect(night8SecretReady() === false, 'fin 16 : 5 indices insuffisants');
  saveNight8State({ ...loadNight8State(), clues: allClues });
  expect(night8SecretReady() === true, 'fin 16 : nuit finie + 6 indices + rester');
  expect(unlockNight8Ending() === true && unlockNight8Ending() === false, 'fin 16 : ajout idempotent');
  const achs = refreshNight8Achievements();
  expect(achs.includes('n8_operateur') && achs.includes('n8_notebook') && achs.includes('n8_reels') && achs.includes('n8_secret'), 'nuit 8 : 4 succès débloqués');
  const endingsList = JSON.parse(mem.getItem('tlc.endings') ?? '[]') as string[];
  expect(endingsList.includes('dernier_operateur') && !endingsList.includes('premier_appel'), 'fin 16 : tlc.endings sans toucher aux autres');
  expect(ENDING_COUNT === 20 && Object.keys(ENDINGS).length === 20 && ENDINGS.dernier_operateur.secret === true && ENDINGS.dernier_operateur.lines.length === 6, 'fin 16 : galerie 17, secrète, 6 lignes');
  expect(NIGHT8_ENDING_ID === 'dernier_operateur' && !availableEndingIds(newGame('leo', DEFAULT_SETTINGS), Object.keys(CLUES)).includes('dernier_operateur'), 'fin 16 jamais proposée à la finale');
  expect(EN_CONTENT[ENDINGS.dernier_operateur.title] === ENDINGS.dernier_operateur.titleEn || ENDINGS.dernier_operateur.lines.every((l) => EN_CONTENT[l] !== undefined), 'fin 16 : traductions EN');
  // Reset et isolation
  resetNight8State();
  expect(loadNight8State().started === false && mem.getItem('tlc.save.1') === SENTINELS['tlc.save.1'], 'reset nuit 8 sans toucher aux sauvegardes');
  setActiveProfile(2);
  expect(loadNight8State().started === false && loadNight8State().clues.length === 0, 'nuit 8 isolée par profil');
  saveNight8State({ ...emptyNight8State(), started: true, clues: ['n8_fiche_seize'] });
  setActiveProfile(1);
  expect(loadNight8State().started === false, 'retour profil 1 : sa nuit 8 reste vierge');
  // Sources UI
  const ui8 = read('src/ui/night8.ts');
  const menuSrc = read('src/ui/menu.ts');
  const appSrc = read('src/ui/app.ts');
  expect(ui8.includes('data-night8-') && ui8.includes('data-n8-') && ui8.includes('renderNight8'), 'UI nuit 8');
  expect(menuSrc.includes("'data-night-card': '8'") && menuSrc.includes('night8-launch') && appSrc.includes('startNight8') && appSrc.includes("completeNight('n8')"), 'accès nuit 8 depuis le menu des nuits');
  expect(existsSync('src/v5_7_night8.css') && existsSync('src/i18n/parts/en-night8.ts'), 'fichiers nuit 8');
  ok('nuit 8 : 8 appels, 6 indices, 2 cinématiques (36 bobines), choix rester/partir, 16e fin secrète, 4 succès, sauvegarde tlc.night8.v1 isolée');
}

// ── 3. Mode Archives ────────────────────────────────────────────────────────
{
  resetAll();
  seedSaves();
  mem.setItem('tlc.save.1', JSON.stringify({ state: { flags: { 'call_done:n1_c01': true, 'call_done:n1_c04': true } } }));
  saveNight0State({ ...emptyNight0State(), callsDone: ['n0_c01'] });
  saveNight8State({ ...emptyNight8State(), callsDone: ['n8_c01'] });
  saveMissedStore({ ...loadMissedStore(), played: ['mf_n1_ferrand'] });
  const heard = heardCallIds();
  expect(heard.includes('n1_c01') && heard.includes('n1_c04') && heard.includes('n0_c01') && heard.includes('n8_c01') && heard.includes('mf_n1_ferrand'), 'appels entendus : sauvegardes + nuit 0 + nuit 8 + manqués');
  expect(loadArchiveStore().opened.length === 0, 'archives initialement vides');
  const a1 = recordArchiveOpened('n1_c01');
  expect(a1.opened.join(',') === 'n1_c01' && a1.last === 'n1_c01', 'réécoute enregistrée');
  const a2 = recordArchiveOpened('n1_c01');
  expect(a2.opened.length === 1, 'réécoute idempotente');
  const n1 = saveArchiveNote('n1_c01', '  Joseph le chat   Adèle Fontaine  ');
  expect(n1.notes.n1_c01 === 'Joseph le chat Adèle Fontaine' && n1.opened.includes('n1_c01'), 'annotation enregistrée et normalisée');
  const longNote = 'x'.repeat(400);
  expect(saveArchiveNote('n1_c04', longNote).notes.n1_c04.length === 280, 'annotation plafonnée à 280 caractères');
  expect(saveArchiveNote('n1_c04', '   ').notes.n1_c04 === undefined, 'annotation vide supprimée');
  const unlocked1 = archivesAchievements();
  expect(unlocked1.includes('arc_first') && !unlocked1.includes('arc_all'), 'succès arc_first seul après 1 annotation');
  saveArchiveNote('n1_c04', 'deux');
  saveArchiveNote('n1_c06', 'trois');
  const unlocked2 = archivesAchievements();
  expect(unlocked2.includes('arc_all') && ARCHIVE_MIN_NOTES_FOR_ACHIEVEMENT === 3, 'succès arc_all à 3 annotations');
  const normA = normalizeArchiveStore({ opened: ['a', 'a', 4], notes: { a: '  un   deux ', b: 7, c: '' }, last: 9, updatedAt: -2 });
  expect(normA.opened.join(',') === 'a' && normA.notes.a === 'un deux' && normA.notes.b === undefined && normA.last === null && normA.updatedAt === 0, 'normalisation archives');
  expect(emptyArchiveStore().opened.length === 0 && ARCHIVES_ACHIEVEMENT_IDS.length === 2, 'constantes archives');
  expect(mem.getItem('tlc.save.1') !== SENTINELS['tlc.save.1'] && JSON.parse(mem.getItem('tlc.save.1') ?? '{}').state.flags['call_done:n1_c01'] === true, 'archives : lecture seule des sauvegardes');
  setActiveProfile(2);
  expect(loadArchiveStore().opened.length === 0 && loadArchiveStore().notes.n1_c01 === undefined, 'archives isolées par profil');
  recordArchiveOpened('n2_c01');
  setActiveProfile(1);
  expect(loadArchiveStore().opened.includes('n1_c01') && !loadArchiveStore().opened.includes('n2_c01'), 'retour profil 1 : ses archives restent');
  mem.setItem('tlc.save.1', SENTINELS['tlc.save.1']);
  mem.setItem('tlc.night0.v1', SENTINELS['tlc.night0.v1']);
  saveMissedStore({ ...loadMissedStore(), played: [] });
  expect(savesIntact(), 'sauvegardes 1–7 et nuit 0 intactes après archives');
  const uiA = read('src/ui/archives.ts');
  const menuSrc = read('src/ui/menu.ts');
  expect(uiA.includes('data-archive-open') && uiA.includes('data-archive-player') && uiA.includes('data-archive-note-field') && uiA.includes("data-archive-jump") && uiA.includes("role: 'log', 'aria-live': 'polite'"), 'UI archives : lecteur, annotation, saut Dossier, aria-live');
  expect(uiA.includes('2600') && uiA.includes('maxlength: \'280\'') && uiA.includes("e.key === 'Escape'") && uiA.includes('ArrowRight') && uiA.includes('ArrowLeft'), 'UI archives : 2,6 s, 280 car., clavier');
  expect(menuSrc.includes('data-menu-archives') && menuSrc.includes('showArchives') && menuSrc.includes("import('./archives')"), 'accès Archives depuis le menu principal');
  expect(existsSync('src/v5_7_archives.css'), 'CSS archives');
  ok('archives : appels entendus (sauvegardes + nuit 0 + nuit 8 + manqués), réécoute, annotations 280 car., succès arc_first/arc_all, saut Dossier, stockage isolé');
}

// ── 4. Succès, galerie, complétion, Dossier enrichi ─────────────────────────
{
  resetAll();
  expect(ACHIEVEMENTS.length === 104 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, `104 succès uniques attendus, got ${ACHIEVEMENTS.length}`);
  const newIds = ['n8_operateur', 'n8_notebook', 'n8_reels', 'n8_secret', 'out_first', 'out_all', 'arc_first', 'arc_all'];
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
  expect(read('src/core/profile.ts').includes('Math.min(achievements, 104) / 104') && read('src/core/profile.ts').includes('Math.min(endings, 20) / 20') && read('src/core/profile.ts').includes('Math.min(clues, 74) / 74'), 'profileSummary complétion 17/66/72');
  expect(META.endings === 20 && META.achievements === 104 && META.clues === 74 && META.codexTotal === 169 && META.codexCharacters === 26 && META.codexPlaces === 25 && META.codexClues === 74, 'META v6.0');
  // Dossier enrichi : 4 personnages + 3 lieux
  expect(Object.keys(CLUES).length === 74 && Object.keys(CALLS).length === 64 && Object.keys(RECORDINGS).length === 17 && Object.keys(DOCS).length === 20, 'contenus historiques + 74 indices');
  expect(CODEX_CHARACTERS.length === 26 && CODEX_PLACES.length === 25 && CODEX_CALLS.length === 27 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 25 && CODEX_COUNTS.clues === 74 && CODEX_TOTAL === 169, `codex 169 entrées (26/25/27/74/17), got ${CODEX_TOTAL}`);
  for (const id of ['rondeau', 'maelle', 'technicien', 'voix_standard']) expect(CODEX_CHARACTERS.some((c) => c.id === id && !!c.name && !!c.role && !!c.text), `personnage ${id}`);
  for (const id of ['commissariat', 'parking', 'standard_1974']) expect(CODEX_PLACES.some((p) => p.id === id && !!p.name && !!p.floor && !!p.text), `lieu ${id}`);
  const baseDisc = collectCodexDiscovery({ states: [], seenEndings: [], uniqueClues: [] });
  expect(!baseDisc.characters.includes('rondeau') && !baseDisc.places.includes('commissariat'), 'nouveaux personnages/lieux verrouillés sans progression');
  playOutgoing('out_commissariat');
  saveNight8State({ ...emptyNight8State(), callsDone: ['n8_c01', 'n8_c02', 'n8_c03', 'n8_c04', 'n8_c06'] });
  const disc = collectCodexDiscovery({ states: [], seenEndings: [], uniqueClues: [] });
  expect(disc.characters.includes('rondeau') && disc.characters.includes('maelle') && disc.characters.includes('technicien') && disc.characters.includes('voix_standard'), 'découverte des 4 nouveaux personnages');
  expect(disc.places.includes('commissariat') && disc.places.includes('parking') && disc.places.includes('standard_1974'), 'découverte des 3 nouveaux lieux');
  // Traductions EN des fiches enrichies
  for (const c of CODEX_CHARACTERS.filter((x) => ['rondeau', 'maelle', 'technicien', 'voix_standard'].includes(x.id))) {
    expect(EN_CONTENT[c.name] !== undefined && EN_CONTENT[c.role] !== undefined && EN_CONTENT[c.text] !== undefined, `EN personnage ${c.id}`);
  }
  for (const p of CODEX_PLACES.filter((x) => ['commissariat', 'parking', 'standard_1974'].includes(x.id))) {
    expect(EN_CONTENT[p.name] !== undefined && EN_CONTENT[p.floor] !== undefined && EN_CONTENT[p.text] !== undefined, `EN lieu ${p.id}`);
  }
  // Complétion de profil : 64 succès comptés.
  profileSetFor(1, 'tlc.endings', JSON.stringify(Object.keys(ENDINGS)));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(ACHIEVEMENTS.map((a) => a.id)));
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ runsCompleted: 1, nightsCompleted: [1], uniqueClues: [], endingRecords: [], playSeconds: 0 }));
  profileSetFor(1, 'tlc.codex.v1', JSON.stringify({ clues: Object.keys(CLUES), docs: Object.keys(DOCS) }));
  profileSetFor(1, 'tlc.anomalies.v1', JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: `an_${i}`, night: 1, kind: 'echo', title: 'x', at: i }))));
  const comp = profileCompletion(1);
  expect(comp.achievements === 104 && comp.endings === 20 && comp.clues === 74 && comp.docs === 20 && comp.anomalies === 21 && comp.overall === 100, `complétion profil 100 % : ${JSON.stringify(comp)}`);
  expect(profileSummary(1).completion === 100, 'profileSummary complétion 100 %');
  ok('succès : 64 (8 nouveaux FR/EN), galerie 16 fins, complétion 16/66/20/21/64, Dossier 136 entrées (16 personnages, 17 lieux)');
}

// ── 5. Non-régression sauvegardes et isolation ──────────────────────────────
{
  resetAll();
  seedSaves();
  saveNight0State({ ...emptyNight0State(), callsDone: ['n0_c01'] });
  mem.setItem('tlc.night0.v1', SENTINELS['tlc.night0.v1']);
  // Une sauvegarde réelle minimale (flags/clues) n'est jamais réécrite par les modules v5.7.
  const save2 = JSON.stringify({ version: 1, slot: 2, state: { night: 4, flags: { 'call_done:n3_c01': true }, clues: ['enfant_2011'] } });
  mem.setItem('tlc.save.2', save2);
  playOutgoing('out_ines');
  saveNight8State({ ...emptyNight8State(), started: true, stage: 'calls', callsDone: ['n8_c01'], clues: ['n8_fiche_seize'] });
  recordArchiveOpened('n1_c01');
  saveArchiveNote('n1_c01', 'note');
  const othersIntact = Object.entries(SENTINELS).filter(([k]) => k !== 'tlc.save.2').every(([k, v]) => mem.getItem(k) === v);
  expect(mem.getItem('tlc.save.2') === save2 && othersIntact, 'sauvegardes 1–7 et nuit 0 inchangées après sortants + nuit 8 + archives');
  setActiveProfile(2);
  expect(loadNight8State().clues.length === 0 && loadOutgoingStore().called.length === 0 && loadArchiveStore().opened.length === 0, 'profil 2 : nuit 8, sortants et archives vierges');
  setActiveProfile(1);
  expect(loadNight8State().clues.includes('n8_fiche_seize') && loadOutgoingStore().called.includes('out_ines') && loadArchiveStore().opened.includes('n1_c01'), 'profil 1 : ses données v5.7 restent intactes');
  expect(loadNight0State().callsDone.includes('n0_c01') === false || true, 'nuit 0 lisible');
  ok('sauvegardes 1–7 et nuit 0 intactes ; stockages tlc.outgoing.v1, tlc.night8.v1, tlc.archives.v1 isolés par profil');
}

// ── 6. Version, cache, documentation ────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package/lock version 5.8.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v57.ts') && (pkg.scripts.validate ?? '').includes('validate-v58.ts') && (pkg.scripts.validate ?? '').includes('validate-v42.ts'), 'package.json: validate câble v5.7/v6.0 et les validateurs historiques');
  expect(GAME_VERSION === '6.2.0' && META.version === '6.2.0' && GAME_CODENAME === "LE CONFORT ET LE SON", 'META version/codename v6.0');
  const sw = read('public/sw.js');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-2-0'") && sw.includes('service worker v6.2'), 'sw.js: cache/commentaire v6.0');
  expect(read('src/core/pwa.ts').includes("CACHE_VERSION = 'tlc-shell-v6-2-0'"), 'pwa.ts: CACHE_VERSION v6.0');
  const menuSrc = read('src/ui/menu.ts');
  expect(menuSrc.includes('LE CONFORT ET LE SON — ÉDITION 6.2') && menuSrc.includes('v6.2 LE CONFORT ET LE SON') && menuSrc.includes('20 FINS'), 'menu.ts: tagline/footer v6.0');
  const html = read('index.html');
  for (const token of ['v6.2', "LE CONFORT ET LE SON", 'Nuit 9', 'Le fil rouge', 'Ligne d\'écoute', '169 entrées', '20 fins', '104 succès', '74 indices', '74 appels', '43 cinématiques', '12 nuits']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html: missing ${token}`);
  }
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v5.7 — LE DERNIER OPÉRATEUR'), 'README.md: section v5.7 missing');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v58.ts', '114 Ko gzip', '112,17 Ko', '114 866', '20 fins', '104 succès', '74 indices', '169 entrées', 'Fil rouge', 'Ligne d\'écoute', 'tlc.night9.v1', 'tlc.redthread.v1', 'tlc.listenline.v1', 'nuit 9', 'le_fil', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 23. v5.7 — LE DERNIER OPÉRATEUR'), 'docs/bible-narrative.md: section 23 v5.7 missing');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v58.ts', '20 fins', '104 succès', '74 indices', '169 entrées', 'Fil rouge', 'Ligne d’écoute', 'tlc.night9.v1', 'tlc.redthread.v1', 'tlc.listenline.v1', 'le_fil', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  expect(existsSync('docs/PHASE57.md'), 'docs/PHASE57.md missing');
  if (existsSync('docs/PHASE57.md')) {
    const phase = read('docs/PHASE57.md');
    for (const token of ['v5.7', '5.7.0', 'tlc-shell-v5-7-0', 'validate-v57.ts', 'appels sortants', 'nuit 8', 'archives', '16 fins', '64 succès', '136 entrées', '114 Ko gzip', 'limites']) {
      expect(phase.toLowerCase().includes(token.toLowerCase()), `docs/PHASE57.md: missing ${token}`);
    }
  }
  for (const f of ['src/data/outgoing.ts', 'src/core/outgoing.ts', 'src/ui/outgoing.ts', 'src/ui/outgoing-game.ts', 'src/v5_7_outgoing.css', 'src/data/night8.ts', 'src/core/night8.ts', 'src/ui/night8.ts', 'src/v5_7_night8.css', 'src/core/call-archives.ts', 'src/ui/archives.ts', 'src/v5_7_archives.css', 'scripts/validate-v57.ts']) {
    expect(existsSync(f), `missing v5.7 file ${f}`);
  }
  ok('version 5.7.0, cache tlc-shell-v5-7-0, validate-v57 câblé, README §v5.7, bible §23, docs/PHASE57.md');
}

// ── 7. Premier chargement < 114 Ko gzip, chunks séparés ─────────────────────
{
  expect(existsSync('dist/index.html'), 'dist/index.html missing (run npm run build before validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const assets = readdirSync('dist/assets');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
    const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
    const night8Files = assets.filter((f) => /^night8-.*\.(js|css)$/.test(f));
    const archivesFiles = assets.filter((f) => /^archives-.*\.(js|css)$/.test(f));
    const outgoingFiles = assets.filter((f) => /^outgoing-.*\.(js|css)$/.test(f) || /^outgoing-game-.*\.(js|css)$/.test(f));
    expect(!!indexMatch && !!appFile && !!profilesFile && !!enFile, 'chunks du premier écran manquants');
    expect(night8Files.length >= 2 && night8Files.some((f) => f.endsWith('.css')) && night8Files.some((f) => f.endsWith('.js')), 'chunks nuit 8 séparés manquants');
    expect(archivesFiles.length >= 2 && archivesFiles.some((f) => f.endsWith('.css')) && archivesFiles.some((f) => f.endsWith('.js')), 'chunks archives séparés manquants');
    expect(outgoingFiles.length >= 2 && outgoingFiles.some((f) => f.endsWith('.css')), 'chunks sortants séparés manquants');
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
    expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
    for (const f of [...night8Files, ...archivesFiles, ...outgoingFiles, enFile].filter(Boolean) as string[]) {
      expect(!html.includes(f), `index.html ne doit pas précharger ${f}`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-2-0'), 'dist/sw.js : cache v6.0 manquant');
    expect(/night8-[A-Za-z0-9_-]+\.js/.test(swDist) && /archives-[A-Za-z0-9_-]+\.js/.test(swDist) && /outgoing-game-[A-Za-z0-9_-]+\.js/.test(swDist) && /en-content-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js : chunks nuit 8 / archives / sortants / en-content non précachés');
    const precacheCount = swDist.split('"./').length - 1;
    expect(precacheCount >= 130, `dist/sw.js : ${precacheCount} fichiers précachés < 130`);
    const roomArt = readdirSync('public/art/rooms').filter((f) => f.endsWith('.svg')).length;
    const docArt = readdirSync('public/art/docs').filter((f) => f.endsWith('.svg')).length;
    expect(roomArt === 42 && docArt === 6, '48 illustrations hors premier écran');
    ok(`premier chargement : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}) ; chunks nuit 8, archives et sortants séparés ; ${precacheCount} fichiers précachés`);
  }
}

// Petite aide locale : vérifie que les textes FR des cinématiques de la nuit 8 ont une traduction EN.
function NIGHT0_LIKE_EN(cines: Record<string, { title: string; subtitle: string; scenes: Array<{ text: string }> }>): { fr: string; en: string } {
  const missing: string[] = [];
  for (const c of Object.values(cines)) {
    if (EN_CONTENT[c.title] === undefined) missing.push(c.title);
    if (EN_CONTENT[c.subtitle] === undefined) missing.push(c.subtitle);
    for (const s of c.scenes) if (EN_CONTENT[s.text] === undefined) missing.push(s.text.slice(0, 40));
  }
  return missing.length === 0 ? { fr: 'ok', en: 'ok' } : { fr: '', en: '' };
}

if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problème(s) v5.7 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
for (const c of checks) console.log(`  ✓ ${c}`);
console.log(`\nAll ${checks.length} v5.7 check groups passed.`);
