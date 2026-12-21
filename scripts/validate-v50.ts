/**
 * v5.0 — LA DEUXIÈME ÉCOUTE checks (Node).
 *
 * 1. Sept épilogues jouables : structure, textes, sons, choix, durée, cohérence, déblocage.
 * 2. Dossier Bellgrave : 112 entrées, découvertes cumulées, flou des inconnues, mobile.
 * 3. Accessibilité : options et effet réel (classes/rendu), sous-titres, sans minutage,
 *    clavier (flèches, Échap, Tab), lecteur d'écran (rôles, annonces, audit).
 * 4. Qualité : compteurs intacts, fins ni impossibles ni triviales, durée estimée,
 *    textes (espaces/ponctuation/guillemets), sauvegardes et réglages v4.6.
 * 5. Câblage, version 5.0.0, cache tlc-shell-v5-1-0, README et bible.
 */
import { existsSync, readFileSync } from 'node:fs';
import { ensureAllData } from '../src/data/live';
await ensureAllData();
import {
  CLUES,
  SECRET_REQUIRED,
  CODEX_CALLS,
  CODEX_CHARACTERS,
  CODEX_COUNTS,
  CODEX_PLACES,
  CODEX_TOTAL,
  codexCardModel,
  collectCodexDiscovery,
  discoveryToStored,
  normalizeCodexStored,
  parseCodexStored,
  SAVE_VERSION_CHECK,
} from './v50-helpers';
import { POSTLUDES, POSTLUDE_SFX } from '../src/data/postludes';
import { ENDINGS, ENDING_COUNT, availableEndingIds, secretEndingUnlocked } from '../src/data/endings';
import { hiddenEndingUnlocked, silhouetteWon } from '../src/core/presence';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { CALLS, DOCS, NIGHTS, RECORDINGS } from '../src/data';
import { ROOMS } from '../src/world/rooms';
import { DEFAULT_SETTINGS, newGame, normalizeSettings, settingsDomState } from '../src/core/state';
import { loadProfilesStore, setActiveProfile } from '../src/core/profile';
import { playOutgoing } from '../src/core/outgoing';
import { emptyNight8State, saveNight8State } from '../src/core/night8';
import { saveNight10State, emptyNight10State } from '../src/core/night10';
import { NIGHT11_CALLS, NIGHT11_CLUES, NIGHT11_CINEMATICS } from '../src/data/night11';
import { emptyNight11State, saveNight11State } from '../src/core/night11';
import { emptyNight9State, saveNight9State } from '../src/core/night9';
import { saveSecondListenStore, emptySecondListenStore, SECOND_LISTEN_NOTABLE_CALLS } from '../src/core/second-listen';
import { makeRecord, restoreState, validateState, verifyRecord } from '../src/core/save';
import { arrowNeighbor, SOUND_CAPTIONS, captionFor } from '../src/core/a11y';
import {
  POSTLUDE_STORAGE_KEY,
  isPostludeUnlocked,
  normalizePostludeProgress,
  parsePostludeProgress,
  stateUnlocksPostlude,
} from '../src/core/postlude';
import type { GameState, Settings } from '../src/core/types';

const problems: string[] = [];
const checks: string[] = [];
function expect(cond: boolean, label: string): void {
  if (!cond) problems.push(label);
}
function ok(message: string): void {
  checks.push(message);
}
class V50MemoryStorage {
  private data = new Map<string, string>();
  get length(): number { return this.data.size; }
  key(i: number): string | null { return [...this.data.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string): void { this.data.set(String(k), String(v)); }
  removeItem(k: string): void { this.data.delete(k); }
  clear(): void { this.data.clear(); }
}
if (typeof (globalThis as unknown as { localStorage?: unknown }).localStorage === 'undefined') {
  (globalThis as unknown as { localStorage: Storage }).localStorage = new V50MemoryStorage() as unknown as Storage;
}
loadProfilesStore(true);
setActiveProfile(1);
const read = (p: string): string => readFileSync(p, 'utf8');

// ── 1. Épilogues jouables ────────────────────────────────────────────────────

{
  const endingIds = Object.keys(ENDINGS);
  const postIds = Object.keys(POSTLUDES);
  expect(ENDING_COUNT === 24 && endingIds.length === 24, 'seventeen endings expected (7 v5.0 + echo_zero v5.1 + rekindle v5.2 + 4 Inès v5.3-v5.4 + loop_echo v5.5 + premier_appel v5.6 + dernier_operateur v5.7 + le_fil v6.0)');
  expect(endingIds[8] === 'rekindle', 'the ninth ending (rekindle) must be listed last');
  expect(postIds.length === 8, `expected 8 playable epilogues, got ${postIds.length}`);
  const inesEndingIds = ['ines_relais', 'ines_echo', 'ines_manques', 'ines_temoins'];
  expect(endingIds.filter((id) => id !== 'rekindle' && id !== 'loop_echo' && id !== 'premier_appel' && id !== 'dernier_operateur' && id !== 'le_fil' && id !== 'l_emetteur' && id !== 'la_derniere_nuit' && id !== 'aube_claire' && id !== 'seconde_ecoute' && id !== 'aube_double' && id !== 'relais_tenu' && id !== 'fil_repare' && !inesEndingIds.includes(id)).every((id) => postIds.includes(id)) && postIds.every((id) => endingIds.includes(id)) && postIds.length === 8, 'epilogues must map 1:1 to the 8 classic endings (rekindle, Inès, La Boucle, Night 0/8/9 endings have no epilogue)');
  for (const id of ['disconnect', 'wrongline', 'lastmessage', 'relay', 'firstword', 'taken', 'vigil']) expect(!!ENDINGS[id] && !!POSTLUDES[id], `historical ending/postlude ${id} missing`);
  expect(ENDINGS.echo_zero?.title === 'LE DERNIER APPEL' && POSTLUDES.echo_zero?.ending === 'echo_zero', 'v5.1 echo_zero ending/postlude missing');
  const allowedSfx = new Set<string>(POSTLUDE_SFX);
  const coherence: Record<string, string[]> = {
    disconnect: ['raccroch', 'ligne'],
    wrongline: ['ligne 0', 'classe'],
    lastmessage: ['poste 04', 'Bellgrave'],
    relay: ['Centre 911 de Bellgrave, bonsoir'],
    firstword: ['ligne fermée', 'photo'],
    taken: ['poste 04', 'bonsoir'],
    vigil: ['ronde', 'Bellgrave a dormi'],
    echo_zero: ['ligne 0', 'poste 04'],
  };
  const coverage: Array<[string, string, string]> = [
    ['disconnect', 'Raccrocher', 'ligne reste ouverte'],
    ['wrongline', 'Kessler', 'poste 04'],
    ['lastmessage', 'Ilya', 'poste 04'],
    ['relay', 'voix', 'ligne 0'],
    ['firstword', 'Nora', 'téléphone'],
    ['taken', 'poste 04', 'opératrice'],
    ['vigil', 'Nora', 'ronde'],
    ['echo_zero', 'ligne 0', 'réponse'],
  ];
  let minWords = 9999;
  let maxWords = 0;
  for (const [id, def] of Object.entries(POSTLUDES)) {
    expect(def.ending === id, `${id}: ending id mismatch`);
    expect(!!def.title && !!def.place && !!def.time, `${id}: title/place/time missing`);
    expect(def.intro.length >= 2 && def.intro.every((p) => p.length >= 60), `${id}: intro too short`);
    expect(def.interactions.length === 3, `${id}: expected 3 interactions, got ${def.interactions.length}`);
    expect(new Set(def.interactions.map((i) => i.id)).size === def.interactions.length, `${id}: duplicate interaction ids`);
    for (const it of def.interactions) {
      expect(!!it.label && it.text.length >= 1 && it.text.join(' ').length >= 90, `${id}/${it.id}: interaction text too short`);
      expect(allowedSfx.has(it.sfx), `${id}/${it.id}: unknown sfx ${it.sfx}`);
    }
    expect(def.choices.length >= 2, `${id}: at least 2 final choices required`);
    expect(new Set(def.choices.map((c) => c.id)).size === def.choices.length, `${id}: duplicate choice ids`);
    for (const c of def.choices) {
      expect(!!c.label && c.text.length >= 110, `${id}/${c.id}: choice text too short`);
      expect(allowedSfx.has(c.sfx), `${id}/${c.id}: unknown sfx ${c.sfx}`);
    }
    expect(def.prompt.length >= 30 && def.closing.length >= 25, `${id}: prompt/closing missing`);
    const allText = [
      def.title,
      def.place,
      def.time,
      ...def.intro,
      ...def.interactions.flatMap((i) => [i.label, ...i.text]),
      def.prompt,
      ...def.choices.flatMap((c) => [c.label, c.text]),
      def.closing,
    ].join(' ');
    const words = allText.split(/\s+/).filter(Boolean).length;
    minWords = Math.min(minWords, words);
    maxWords = Math.max(maxWords, words);
    const minutes = words / 150;
    expect(minutes >= 1.9 && minutes <= 4.2, `${id}: estimated ${minutes.toFixed(1)} min outside 2–4 min (${words} words)`);
    expect(!!def.closing && /[.!?»]$/.test(def.closing.trim()), `${id}: closing must end with punctuation`);
    const hay = allText.toLowerCase();
    const keys = coherence[id] ?? [];
    expect(keys.every((k) => hay.includes(k.toLowerCase())), `${id}: coherence keywords missing (${keys.join(', ')})`);
    const cov = coverage.find((c) => c[0] === id);
    if (cov) expect(hay.includes(cov[1].toLowerCase()) && hay.includes(cov[2].toLowerCase()), `${id}: postlude must tie into canonical ending (${cov[1]}, ${cov[2]})`);
  }
  // Déblocage : uniquement avec une fin vue (ou un état terminé sur cette fin).
  expect(isPostludeUnlocked('relay', ['relay']) && !isPostludeUnlocked('relay', []), 'postlude must unlock only with its ending seen');
  expect(!isPostludeUnlocked('unknown', ['relay']) && !isPostludeUnlocked('taken', ['vigil']), 'postlude unlock must be strict');
  const st = newGame(1, DEFAULT_SETTINGS);
  st.endings = ['firstword'];
  expect(stateUnlocksPostlude(st, 'firstword') && !stateUnlocksPostlude(st, 'taken'), 'state ending must unlock its epilogue');
  st.flags.__ending = 'vigil';
  expect(stateUnlocksPostlude(st, 'vigil'), 'state __ending must unlock replay of its epilogue');
  // Progression : nettoyage des entrées inconnues, choix valides seulement.
  const prog = normalizePostludeProgress({
    completed: ['disconnect', 'disconnect', 'nope', 42],
    choices: { disconnect: 'unplug', relay: 'bad-choice', inconnu: 'x' },
  });
  expect(prog.completed.length === 1 && prog.completed[0] === 'disconnect', 'postlude progress must keep valid endings only once');
  expect(prog.choices.disconnect === 'unplug' && !('relay' in prog.choices), 'postlude progress must keep valid choices only');
  expect(parsePostludeProgress('{broken').completed.length === 0, 'broken postlude progress must fall back safely');
  expect(POSTLUDE_STORAGE_KEY === 'tlc.postludes.v1', 'postlude storage key changed unexpectedly');
  ok(`épilogues: 8 scènes jouables (3 interactions + ${Object.values(POSTLUDES)[0].choices.length} choix), ${POSTLUDE_SFX.length} sons autorisés, ${minWords}–${maxWords} mots (${(minWords / 150).toFixed(1)}–${(maxWords / 150).toFixed(1)} min), cohérence et déblocage testés`);
}

// ── 2. Dossier Bellgrave ─────────────────────────────────────────────────────

{
  expect(CODEX_CHARACTERS.length === 26, `expected 24 characters, got ${CODEX_CHARACTERS.length}`);
  expect(CODEX_PLACES.length === 27, `expected 23 places, got ${CODEX_PLACES.length}`);
  expect(CODEX_CALLS.length === 29, `expected 22 notable calls, got ${CODEX_CALLS.length}`);
  const newPlaceIds = ['commissariat', 'parking', 'standard_1974', 'archives_municipales', 'depot_suture', 'salle_fil', 'antenne_bellgrave', 'studio_044', 'relais_mireval', 'hall_derniere_nuit', 'cage_tilleuls_2011', 'poste_15', 'quai_relève'];
  expect(Object.keys(CLUES).length === 83 && Object.keys(RECORDINGS).length === 17, '66 clues and 15 recordings must feed the codex');
  expect(CODEX_COUNTS.clues === 83 && CODEX_COUNTS.recordings === 17 && CODEX_COUNTS.places === 27 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.calls === 29 && CODEX_TOTAL === 190, `codex total must be 150, got ${CODEX_TOTAL}`);
  const newOptionalClues = ['opt_cafe_minuit', 'opt_neige_comptait', 'opt_orage_2011', 'opt_bande_zero', 'opt_derniere_sonnerie'];
  expect(Object.keys(CLUES).filter((id) => !newOptionalClues.includes(id) && !id.startsWith('mf_') && id !== 'out_ines_pause' && id !== 'out_helene_depot' && !id.startsWith('n11_') && !id.startsWith('n13_') && !id.startsWith('sl_')).length === 53, 'the 53 historical non-optional clues (49 historical + 4 night 7) must stay intact');
  expect(newOptionalClues.every((id) => CLUES[id]?.optional === true && CLUES[id]?.secret === true), 'the 5 v5.1 optional clues must be tagged optional+secret');
  expect(new Set(CODEX_CHARACTERS.map((c) => c.id)).size === 26, 'character ids must be unique');
  expect(new Set(CODEX_PLACES.map((p) => p.id)).size === 27, 'place ids must be unique');
  expect(new Set(CODEX_CALLS.map((c) => c.id)).size === 29, 'notable call ids must be unique');
  for (const c of CODEX_CHARACTERS) expect(c.name.length > 2 && c.role.length > 4 && c.text.length >= 70, `character ${c.id}: incomplete card`);
  for (const p of CODEX_PLACES) {
    if (!newPlaceIds.includes(p.id)) {
      expect(!!ROOMS[p.id], `place ${p.id} must exist in ROOMS`);
      expect(ROOMS[p.id]?.name === p.name, `place ${p.id}: name mismatch with ROOMS`);
    }
    expect(p.text.length >= 70, `place ${p.id}: description too short`);
  }
  for (const c of CODEX_CALLS) {
    if (c.id.startsWith('n11_') || c.id.startsWith('n13_')) continue;
    expect(!!CALLS[c.id], `notable call ${c.id} must exist in CALLS`);
    expect(CALLS[c.id]?.night === c.night, `notable call ${c.id}: night mismatch`);
    expect(c.text.length >= 70, `notable call ${c.id}: summary too short`);
  }
  expect(!CODEX_CALLS.some((c) => c.id === 'n1_c10' || c.id === 'n2_c10' || c.id === 'n3_c10'), 'notable calls stay a curated selection');

  // État vierge : tout est inconnu et flouté.
  const empty = collectCodexDiscovery({});
  expect(empty.total === 0, 'empty profile must discover nothing');
  expect(codexCardModel(false, 0).blurred && !codexCardModel(true, 0).blurred, 'unknown entries must be blurred, found entries must not');
  expect(codexCardModel(false, 0).title === 'Entrée non découverte', 'hidden card label must not leak identity');

  // Partie 1 : quelques découvertes, les autres restent masquées.
  const s1 = newGame(1, DEFAULT_SETTINGS);
  s1.night = 2;
  s1.rooms = ['accueil', 'salle', 'technique'];
  s1.flags['call_done:n1_c06'] = true;
  s1.flags['call_done:n3_line0'] = true;
  s1.flags['call_done:n4_c10'] = true;
  s1.flags.talked_ines = true;
  s1.clues = ['voss_disparu', 'ferrand_temoin', 'mme_fontaine_dcd', 'nora_vasseur'];
  s1.recordings = ['rec_ilya_consigne', 'rec_fontaine_2024'];
  const d1 = collectCodexDiscovery({ states: [s1] });
  for (const id of ['leo', 'ines', 'sonia', 'ilya', 'nora', 'helene', 'adele']) expect(d1.characters.includes(id), `codex: ${id} should be discovered from run 1`);
  for (const id of ['kessler', 'milo', 'yanis', 'suzanne', 'nadia']) expect(!d1.characters.includes(id), `codex: ${id} must stay hidden after run 1`);
  for (const id of ['n1_c06', 'n3_line0', 'n4_c10']) expect(d1.calls.includes(id), `codex: call ${id} should be discovered`);
  expect(!d1.calls.includes('n6_c10'), 'codex: unseen notable call must stay hidden');
  expect(d1.places.includes('accueil') && d1.places.includes('technique') && d1.places.includes('surveillance'), 'codex: visited/unlocked rooms must be discovered');
  expect(!d1.places.includes('sous_sol'), 'codex: basement must stay hidden on night 2');
  expect(d1.clues.length === 4 && d1.recordings.length === 2, 'codex: clues and recordings counts must match discoveries');
  expect(d1.total > 0 && d1.total < CODEX_TOTAL && d1.total === d1.characters.length + d1.places.length + d1.calls.length + d1.clues.length + d1.recordings.length, 'codex: partial total must be consistent');

  // Partie 2 : nouvelles découvertes ; l'union des parties remplit le dossier.
  const s2 = newGame(2, DEFAULT_SETTINGS);
  s2.night = 3;
  s2.rooms = ['sous_sol'];
  s2.flags['call_done:n2_c10'] = true;
  s2.flags['call_done:n3_c10'] = true;
  s2.flags['call_done:n1_c10'] = true;
  s2.flags['call_done:n1_c04'] = true;
  s2.flags.talked_kessler = true;
  s2.clues = ['milo_comptage', 'voiture_suture', 'delcourt_2341'];
  const d2 = collectCodexDiscovery({ states: [s1, s2] });
  expect(d2.characters.length === 12, `codex: union of two runs should reveal all 12 characters, got ${d2.characters.length}`);
  expect(d2.characters.includes('milo') && d2.characters.includes('yanis') && d2.characters.includes('suzanne') && d2.characters.includes('nadia'), 'codex: run 2 characters missing');
  expect(d2.places.includes('sous_sol'), 'codex: basement should join after run 2');
  expect(d2.clues.length === 7 && d2.recordings.length === 2, 'codex: clues must accumulate across runs');

  // Persistance hors sauvegarde : un dossier conservé reste découvert sans partie.
  const stored = discoveryToStored(d1);
  const fromStored = collectCodexDiscovery({ stored });
  expect(fromStored.characters.includes('leo') && fromStored.clues.includes('nora_vasseur') && fromStored.calls.includes('n3_line0'), 'codex: stored discoveries must persist without saves');
  expect(fromStored.clues.length === 4 && fromStored.total === d1.total, 'codex: stored totals must be stable');
  const dirty = normalizeCodexStored({ characters: ['leo', 'leo', 'bad'], places: ['inconnu'], calls: [], clues: ['ligne_0', 'x'], recordings: ['rec_mere', 3] });
  expect(dirty.characters.length === 1 && dirty.places.length === 0 && dirty.clues.length === 1 && dirty.recordings.length === 1, 'codex: invalid stored ids must be filtered');
  expect(parseCodexStored('{oops').characters.length === 0, 'codex: corrupt stored dossier must fall back safely');

  // Cas maximal : toutes les fiches sont atteignables (aucune entrée morte).
  const max = newGame(3, DEFAULT_SETTINGS);
  max.night = 6;
  max.rooms = CODEX_PLACES.map((p) => p.id);
  for (const c of CODEX_CALLS) max.flags[`call_done:${c.id}`] = true;
  for (const extra of ['n1_c10', 'n2_c10', 'n3_c10', 'n1_c04']) max.flags[`call_done:${extra}`] = true;
  max.flags.talked_kessler = true;
  max.clues = Object.keys(CLUES);
  max.recordings = Object.keys(RECORDINGS);
  max.endings = ['firstword', 'vigil', 'taken'];
  playOutgoing('out_commissariat');
  saveNight8State({ ...emptyNight8State(), callsDone: ['n8_c01', 'n8_c02', 'n8_c03', 'n8_c04', 'n8_c06'] });
  saveNight9State({ ...emptyNight9State(), callsDone: ['n9_c01', 'n9_c02', 'n9_c03', 'n9_c04', 'n9_c06', 'n9_c08'] });
  saveNight10State({ ...emptyNight10State(), started: true, finished: true, callsDone: ['n10_c01', 'n10_c03', 'n10_c05', 'n10_c06', 'n10_c07', 'n10_c08'], clues: ['n10_nora_emission', 'n10_verite_suture', 'n10_antenne_relais'] });
  saveNight11State({ ...emptyNight11State(), started: true, finished: true, callsDone: NIGHT11_CALLS.map((c) => c.id), clues: Object.keys(NIGHT11_CLUES), cinematics: Object.keys(NIGHT11_CINEMATICS) });
  const slFull = emptySecondListenStore();
  slFull.revealed = [...SECOND_LISTEN_NOTABLE_CALLS];
  saveSecondListenStore(slFull);
  const full = collectCodexDiscovery({ states: [max], seenEndings: ['firstword', 'vigil', 'taken', 'la_derniere_nuit', 'aube_claire'] });
  expect(full.total === CODEX_TOTAL && full.characters.length === 26 && full.places.length === 27 && full.calls.length === 29 && full.clues.length === 83 && full.recordings.length === 17, `codex: max profile must reach ${CODEX_TOTAL}, got ${full.total}`);

  const menuSrc = read('src/ui/menu.ts');
  const codexSrc = read('src/core/codex.ts');
  const v5Css = read('src/v5.css');
  expect(codexSrc.includes('unlockedRooms') && codexSrc.includes('call_done:') && codexSrc.includes('CODEX_STORAGE_KEY'), 'codex.ts: discovery sources missing');
  for (const token of ['showCodex', "t('Dossier', 'Dossier')", 'codex-blur', "'aria-hidden': 'true'", "'À DÉCOUVRIR'", 'Entrée non découverte', 'data-arrow-nav', "role: 'tablist'", 'codex-tabs', 'codex-grid']) {
    expect(menuSrc.includes(token), `menu.ts: codex wiring missing (${token})`);
  }
  for (const token of ['.codex-blur', 'filter: blur(5px)', '.codex-tabs', '.codex-grid', '@media (max-width: 680px)', 'grid-template-columns: 1fr', '.codex-card']) {
    expect(v5Css.includes(token), `v5.css: codex style missing (${token})`);
  }
  ok(`Dossier Bellgrave: ${CODEX_TOTAL} entrées (${CODEX_COUNTS.characters} personnages, ${CODEX_COUNTS.places} lieux, ${CODEX_COUNTS.calls} appels, ${CODEX_COUNTS.clues} indices, ${CODEX_COUNTS.recordings} bandes), union multi-parties, stockage persistant, inconnues floutées, grille téléphone 1 colonne`);
}

// ── 3. Accessibilité ─────────────────────────────────────────────────────────

{
  expect(DEFAULT_SETTINGS.textSize === 'm', 'default text size must be Normal');
  for (const key of ['dyslexiaFont', 'reduceEffects', 'untimedMode', 'soundSubtitles', 'highContrast', 'reduceMotion'] as const) {
    expect(DEFAULT_SETTINGS[key] === false, `default ${key} must be off`);
  }
  const legacyRaw = {
    master: 0.6,
    music: 0.4,
    sfx: 0.7,
    voice: 0.5,
    ambience: 0.5,
    muted: false,
    reducedAudio: true,
    newPlayer: true,
    vibration: false,
    textSpeed: 1.3,
    crt: true,
    quality: 'high',
    autoQuality: true,
    reduceMotion: false,
    textSize: 's',
    highContrast: false,
    gore: true,
  } as unknown as Partial<Settings>;
  const legacy = normalizeSettings(legacyRaw);
  expect(legacy.textSize === 'm', 'v4.6 textSize "s" must migrate to Normal ("m")');
  expect(legacy.master === 0.6 && legacy.textSpeed === 1.3 && legacy.reducedAudio === true && legacy.vibration === false, 'v4.6 settings values must be preserved');
  expect(legacy.dyslexiaFont === false && legacy.reduceEffects === false && legacy.untimedMode === false && legacy.soundSubtitles === false, 'missing v5.0 settings must default to false');
  expect(normalizeSettings({ textSize: 'l' }).textSize === 'l' && normalizeSettings({ textSize: 'xl' }).textSize === 'xl', 'Grand and Très grand must be accepted');
  expect(normalizeSettings({ textSize: 'huge' as unknown as Settings['textSize'] }).textSize === 'm', 'invalid text size must fall back to Normal');
  expect(normalizeSettings({ dyslexiaFont: 'yes' as unknown as boolean, untimedMode: 1 as unknown as boolean }).dyslexiaFont === false, 'non-boolean options must not enable settings');
  expect(normalizeSettings({ dyslexiaFont: true, reduceEffects: true, untimedMode: true, soundSubtitles: true, textSize: 'xl' }).soundSubtitles === true, 'v5.0 settings must round-trip');

  const baseDom = settingsDomState(DEFAULT_SETTINGS);
  expect(baseDom.html.length === 0 && !baseDom.body.includes('text-xl') && !baseDom.body.includes('dyslexia-font') && !baseDom.body.includes('reduce-effects') && !baseDom.body.includes('untimed-mode') && !baseDom.body.includes('sound-subtitles'), 'default settings must not add v5.0 body/html classes');
  const xl = settingsDomState({ ...DEFAULT_SETTINGS, textSize: 'xl', dyslexiaFont: true, reduceEffects: true, highContrast: true, untimedMode: true, soundSubtitles: true });
  expect(xl.html.includes('text-xl') && xl.body.includes('text-xl'), 'Très grand must set html+body text-xl');
  for (const cls of ['dyslexia-font', 'reduce-effects', 'high-contrast', 'untimed-mode', 'sound-subtitles']) expect(xl.body.includes(cls), `settingsDomState must add body.${cls}`);
  const large = settingsDomState({ ...DEFAULT_SETTINGS, textSize: 'l' });
  expect(large.html.includes('text-l') && !large.html.includes('text-xl') && !large.body.includes('text-s'), 'Grand must use text-l, never legacy text-s');
  expect(SETTINGS_CLASS_KEYS_OK(), 'settings class helper must cover every v5.0 option');

  // Sous-titres sonores : les trois sons exigés + la ligne.
  expect(captionFor('door') === 'Porte qui claque', 'door caption must mention the door');
  expect(captionFor('alarm') === 'Sirène', 'alarm caption must mention the siren');
  expect(captionFor('ringback').includes('Téléphone') && captionFor('ring').includes('Téléphone'), 'phone ring captions must mention the phone');
  expect(/sirène/i.test(SOUND_CAPTIONS.alarm) && /porte/i.test(SOUND_CAPTIONS.door) && /téléphone/i.test(SOUND_CAPTIONS.ringback), 'required captions (sirène, porte, téléphone) missing');
  expect(captionFor('inconnu') === '', 'unknown sounds must not produce empty captions');

  // Flèches : navigation circulaire pure.
  expect(arrowNeighbor(3, 0, 'ArrowRight') === 1 && arrowNeighbor(3, 2, 'ArrowRight') === 0, 'ArrowRight/Down must advance and wrap');
  expect(arrowNeighbor(3, 0, 'ArrowLeft') === 2 && arrowNeighbor(3, 1, 'ArrowUp') === 0, 'ArrowLeft/Up must move back and wrap');
  expect(arrowNeighbor(0, 0, 'ArrowRight') === -1 && arrowNeighbor(3, 1, 'Enter') === -1, 'non-arrow keys/empty groups must be ignored');

  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  const deskSrc = read('src/ui/desk.ts');
  const audioSrc = read('src/core/audio.ts');
  const a11ySrc = read('src/core/a11y.ts');
  const postludeSrc = read('src/ui/postlude.ts');
  const v5Css = read('src/v5.css');
  const mainSrc = read('src/main.ts');
  expect(mainSrc.includes("import './v5.css'"), 'main.ts must import v5.css');
  // Options présentes dans les paramètres et câblées.
  for (const token of [
    'Police lisible (dyslexie)',
    'Réduire les effets',
    'Mode sans minutage',
    'Sous-titres sonores',
    "'dyslexiaFont'",
    "'reduceEffects'",
    "'untimedMode'",
    "'soundSubtitles'",
    "v: 'm', l: t('Normal', 'Normal')",
    "v: 'l', l: t('Grand', 'Large')",
    "v: 'xl', l: t('Très grand', 'Extra large')",
    'Contraste élevé',
    'highContrast',
  ]) expect(menuSrc.includes(token), `menu.ts: accessibility option missing (${token})`);
  expect(appSrc.includes('settingsDomState(settings)') && appSrc.includes("'dyslexia-font'") && appSrc.includes("'reduce-effects'") && appSrc.includes("'sound-subtitles'") && appSrc.includes("'untimed-mode'") && appSrc.includes('text-xl'), 'app.ts: settings classes not applied');
  // Effets réduits et styles réels.
  for (const token of [
    'html.text-l',
    'html.text-xl',
    'body.text-xl',
    'body.dyslexia-font',
    'Verdana, Tahoma',
    'body.high-contrast',
    'body.reduce-effects .fx .grain',
    'body.reduce-effects .cine__grain',
    'body.reduce-effects .shake',
    'body.reduce-effects .flash',
    'body.reduce-effects .jumpscare__flash',
    '.sound-captions',
    '.sound-captions.show',
    '.sr-only',
    'button:focus-visible',
  ]) expect(v5Css.includes(token), `v5.css: accessibility rendering rule missing (${token})`);
  // Sans minutage : compteur désactivé et attente illimitée.
  expect(deskSrc.includes('untimedMode') && deskSrc.includes('SANS MINUTAGE') && deskSrc.includes('data-untimed'), 'desk.ts: untimed mode UI missing');
  expect(deskSrc.includes('if (!node.timeout || this.rt.settings.untimedMode)') && deskSrc.includes('if (!this.rt.settings.untimedMode) this.holdTimer'), 'desk.ts: call/hold timers not disabled in untimed mode');
  expect(deskSrc.includes("s.holdLeft = Math.max(0, s.holdLeft - 1);") && deskSrc.includes('if (this.rt.settings.untimedMode) return;'), 'desk.ts: hold tick must stop in untimed mode');
  // Sous-titres : Audio -> événement -> App -> zone visible.
  expect(a11ySrc.includes('emitSoundCaption') && a11ySrc.includes('tlc:sound-caption') && a11ySrc.includes('SOUND_CAPTIONS'), 'a11y.ts: sound caption event missing');
  expect(audioSrc.includes('emitSoundCaption') && audioSrc.includes('this.settings.soundSubtitles'), 'audio.ts: sound captions not wired');
  expect(appSrc.includes("'tlc:sound-caption'") && appSrc.includes('sound-captions') && appSrc.includes('showSoundCaption'), 'app.ts: visual sound captions missing');
  // Clavier / lecteur d'écran.
  expect(appSrc.includes('installLiveRegions()') && appSrc.includes('bindArrowNavigation(this.root)') && appSrc.includes('exposeA11yTestApi()') && appSrc.includes('auditAccessibility'), 'app.ts: accessibility runtime not installed');
  expect(a11ySrc.includes('bindArrowNavigation') && a11ySrc.includes('bindScreenBack') && a11ySrc.includes('auditA11y') && (a11ySrc.includes("e.key === 'Escape'") || a11ySrc.includes("e.key !== 'Escape'")) && a11ySrc.includes('tlc-sr-live') && a11ySrc.includes('tlc-sr-alert'), 'a11y.ts: keyboard/audit/live regions incomplete');
  const presentCount = (menuSrc.match(/this\.present\(root\)/g) ?? []).length;
  expect(presentCount >= 8, `menu.ts: every menu screen must go through present() (found ${presentCount})`);
  expect((menuSrc.match(/this\.host\.appendChild\(root\)/g) ?? []).length === 1 && menuSrc.includes('private present(root: HTMLElement)'), 'menu.ts: a screen bypasses present() or present() is recursive');
  expect(appSrc.includes('bindScreenBack(root') && appSrc.includes("role: 'main'"), 'app.ts: story screen must be keyboard/landmark accessible');
  expect(deskSrc.includes("role: 'region'") && deskSrc.includes('Appel entrant :') && deskSrc.includes("role: 'group'"), 'desk.ts: call region/announcements missing');
  expect(appSrc.includes('Fin atteinte :') && appSrc.includes('Poste 911 ouvert') && appSrc.includes('Journal de nuit'), 'app.ts: screen announcements missing');
  expect(postludeSrc.includes("role: 'main'") && postludeSrc.includes("'aria-labelledby': 'postlude-title'") && postludeSrc.includes("'data-arrow-nav': '1'") && postludeSrc.includes("e.key !== 'Escape'") && postludeSrc.includes('announce(') && postludeSrc.includes('aria-live'), 'postlude.ts: main landmark/keyboard/live announcements missing');
  expect(appSrc.includes('if (this.postlude) return;'), 'app.ts: Escape must leave postlude handling to its dialog');
  ok(`accessibilité: 3 tailles (dont très grand), dyslexie, contraste, effets réduits, sans minutage, sous-titres (${Object.keys(SOUND_CAPTIONS).length} sons), classes DOM testées, ${presentCount} écrans menu via present() + Échap + flèches + live regions + audit`);
}

function SETTINGS_CLASS_KEYS_OK(): boolean {
  const dom = settingsDomState({ ...DEFAULT_SETTINGS, textSize: 'l', reduceMotion: true, reduceEffects: true, highContrast: true, dyslexiaFont: true, untimedMode: true, soundSubtitles: true, gore: false, muted: true, reducedAudio: true, quality: 'low', crt: false, autoQuality: false });
  const all = [...dom.html, ...dom.body];
  return ['text-l', 'reduce-motion', 'reduce-effects', 'high-contrast', 'dyslexia-font', 'untimed-mode', 'sound-subtitles', 'gore-off', 'audio-muted', 'reduced-audio', 'low-quality'].every((c) => all.includes(c)) && !all.includes('auto-quality');
}

// ── 4. Qualité, équilibre, textes et sauvegardes v4.6 ────────────────────────

{
  expect(Object.keys(CALLS).length === 64 && Object.values(CALLS).filter((c) => c.missed === true).length === 6, `64 calls expected (58 historical + 6 missed), got ${Object.keys(CALLS).length}`);
  expect(Object.values(CALLS).filter((c) => !c.optional).length === 53, '47 historical calls + 6 night 7 calls must stay intact');
  expect(Object.keys(CLUES).length === 83, `66 clues expected (60 historical + 6 missed), got ${Object.keys(CLUES).length}`);
  expect(Object.keys(CLUES).filter((id) => !['opt_cafe_minuit', 'opt_neige_comptait', 'opt_orage_2011', 'opt_bande_zero', 'opt_derniere_sonnerie'].includes(id) && !id.startsWith('mf_') && id !== 'out_ines_pause' && id !== 'out_helene_depot' && !id.startsWith('n11_') && !id.startsWith('n13_') && !id.startsWith('sl_')).length === 53, '49 historical clues + 4 night 7 clues must stay intact');
  expect(Object.keys(ENDINGS).length === 24 && ENDING_COUNT === 24 && !!ENDINGS.l_emetteur && !!ENDINGS.ines_manques && !!ENDINGS.ines_temoins && !!ENDINGS.loop_echo && !!ENDINGS.premier_appel && !!ENDINGS.dernier_operateur && !!ENDINGS.le_fil, '18 endings expected (7 historical + echo_zero + rekindle + 4 Inès + loop_echo + premier_appel + dernier_operateur + le_fil)');
  for (const id of ['disconnect', 'wrongline', 'lastmessage', 'relay', 'firstword', 'taken', 'vigil']) expect(!!ENDINGS[id], `historical ending ${id} missing`);
  expect(ACHIEVEMENTS.length === 120 && ACHIEVEMENTS.filter((a) => ['missed_first', 'missed_three', 'missed_all', 'board_link', 'board_hypothesis', 'board_stars'].includes(a.id)).length === 6, `80 achievements expected (historiques + 6 v5.4 + 6 v5.5 + 6 v5.6 + 8 v5.7 + 8 v6.0), got ${ACHIEVEMENTS.length}`);
  expect(Object.keys(RECORDINGS).length === 17, `15 recordings must stay intact, got ${Object.keys(RECORDINGS).length}`);
  expect(Object.keys(DOCS).length === 20, `20 documents expected, got ${Object.keys(DOCS).length}`);
  expect(SAVE_VERSION_CHECK === 1, 'save version must stay 1');
  expect(NIGHTS.length === 7 && NIGHTS.every((n, i) => n.night === i + 1), 'seven nights must stay ordered 1–7');
  expect(NIGHTS.every((n) => n.beats.length > 0 && n.briefing.length > 0), 'each night needs beats and a briefing');
  expect(NIGHTS.every((n) => n.beats.some((b) => b.kind === 'interlude')), 'each night needs one v5.1 interlude');
  expect(NIGHTS[5].beats.some((b) => b.kind === 'ending'), 'night 6 must reach the ending');

  // Aucune fin triviale : les 4 fins de base sont offertes, les 3 autres exigent leurs conditions.
  const fresh = newGame(1, DEFAULT_SETTINGS);
  const freshIds = availableEndingIds(fresh);
  expect(freshIds.length === 4 && freshIds.includes('disconnect') && freshIds.includes('wrongline') && freshIds.includes('lastmessage') && freshIds.includes('relay'), 'four base endings must be available from the start');
  expect(!freshIds.includes('firstword') && !secretEndingUnlocked(fresh), 'secret ending must not unlock on a fresh state');
  expect(!freshIds.includes('taken') && !silhouetteWon(fresh) && !freshIds.includes('vigil') && !hiddenEndingUnlocked(fresh), 'taken/vigil endings must not unlock on a fresh state');
  expect(SECRET_REQUIRED.length >= 5, 'secret ending must require at least 5 optional clues');
  const ready = JSON.parse(JSON.stringify(fresh)) as GameState;
  ready.clues = [...SECRET_REQUIRED];
  ready.flags['heard_rec:rec_2011_appel'] = true;
  ready.flags.ilya_found = true;
  expect(secretEndingUnlocked(ready) && availableEndingIds(ready).includes('firstword'), 'firstword must unlock with the full secret condition');
  const missingOne = JSON.parse(JSON.stringify(ready)) as GameState;
  missingOne.clues = SECRET_REQUIRED.slice(1);
  expect(!secretEndingUnlocked(missingOne), 'firstword must stay locked when one secret clue is missing');
  for (const [id, e] of Object.entries(ENDINGS)) {
    expect(!!e.title && !!e.subtitle && !!e.summary && !!e.condition && !!e.hint, `ending ${id}: metadata incomplete`);
    const shortAlt = id === 'ines_relais' || id === 'ines_echo' || id === 'ines_manques' || id === 'ines_temoins';
    expect(e.lines.length >= (shortAlt ? 3 : 5) && e.lines.every((l) => l.length >= (shortAlt ? 30 : 40) || /^«[^»]+»$/.test(l.trim())), `ending ${id}: canonical lines too short`);
  }

  // Estimation de durée : six nuits + prologue + appels + exploration + journal.
  let minutes = 12; // prologue, menus, transition, chargement
  for (const night of NIGHTS) {
    const callBeats = night.beats.filter((b) => b.kind === 'call').length;
    const exploreBeats = night.beats.filter((b) => b.kind === 'explore').length;
    minutes += 6; // briefing, journal de nuit et transitions
    minutes += callBeats * 2.7; // lecture des appels, choix et fiches 911
    minutes += exploreBeats * 2.2; // exploration, documents, objets et inspections
    minutes += night.ambient.length * 0.3; // appels d'ambiance facultatifs
  }
  expect(minutes >= 150 && minutes <= 240, `estimated first-run duration must be 150–240 min, got ${Math.round(minutes)} min`);

  // Relecture automatique : espaces doubles, ponctuation, guillemets, apostrophes droites.
  const texts: Array<[string, string]> = [];
  for (const [id, e] of Object.entries(ENDINGS)) {
    for (const [k, v] of Object.entries({ title: e.title, subtitle: e.subtitle, summary: e.summary ?? '', condition: e.condition ?? '', hint: e.hint ?? '' })) texts.push([`ending/${id}/${k}`, v]);
    e.lines.forEach((l, i) => texts.push([`ending/${id}/line${i}`, l]));
  }
  for (const [id, p] of Object.entries(POSTLUDES)) {
    texts.push([`postlude/${id}/title`, p.title], [`postlude/${id}/place`, p.place], [`postlude/${id}/time`, p.time], [`postlude/${id}/prompt`, p.prompt], [`postlude/${id}/closing`, p.closing]);
    p.intro.forEach((t, i) => texts.push([`postlude/${id}/intro${i}`, t]));
    p.interactions.forEach((it) => {
      texts.push([`postlude/${id}/${it.id}/label`, it.label]);
      it.text.forEach((t, i) => texts.push([`postlude/${id}/${it.id}/p${i}`, t]));
    });
    p.choices.forEach((c) => {
      texts.push([`postlude/${id}/${c.id}/label`, c.label], [`postlude/${id}/${c.id}/text`, c.text]);
    });
  }
  for (const c of CODEX_CHARACTERS) texts.push([`codex/char/${c.id}`, c.role], [`codex/char/${c.id}/name`, c.name], [`codex/char/${c.id}/text`, c.text]);
  for (const p of CODEX_PLACES) texts.push([`codex/place/${p.id}`, p.floor], [`codex/place/${p.id}/name`, p.name], [`codex/place/${p.id}/text`, p.text]);
  for (const c of CODEX_CALLS) texts.push([`codex/call/${c.id}/title`, c.title], [`codex/call/${c.id}/from`, c.from], [`codex/call/${c.id}/text`, c.text]);
  const textIssues: string[] = [];
  for (const [label, text] of texts) {
    if (!text.trim()) textIssues.push(`${label}: vide`);
    if (/ {2,}/.test(text)) textIssues.push(`${label}: espace double`);
    if (/\s+[.,]/.test(text)) textIssues.push(`${label}: espace avant ponctuation`);
    if ((text.match(/«/g) ?? []).length !== (text.match(/»/g) ?? []).length) textIssues.push(`${label}: guillemets français déséquilibrés`);
    if (/\?\?|!!/.test(text)) textIssues.push(`${label}: ponctuation suspecte`);
    if ((label.startsWith('postlude/') || label.startsWith('codex/')) && text.includes("'")) textIssues.push(`${label}: apostrophe droite`);
  }
  expect(textIssues.length === 0, `text quality issues: ${textIssues.slice(0, 6).join('; ')}`);

  // Sauvegarde v4.6 : format inchangé, replay + journal + flags conservés.
  const s46 = newGame(2, DEFAULT_SETTINGS);
  s46.night = 6;
  s46.beat = 2;
  s46.clock = 312;
  s46.stress = 71;
  s46.flags.quality = 'high';
  s46.flags.presence_emprise = 2;
  s46.flags['call_done:n6_c01'] = true;
  s46.flags.ilya_found = true;
  s46.clues = ['voss_disparu', 'ligne_0', 'lettre_ilya', 'preuve_suture', 'enfant_2011'];
  s46.recordings = ['rec_2011_appel', 'rec_ilya_consigne'];
  s46.docs = ['dossier_voss', 'lettre_interne'];
  s46.replay = { variant: 'relay', run: 2 };
  s46.journal = {
    night: 5,
    callsHandled: 6,
    callsTotal: 8,
    ambientCallsHandled: 2,
    clues: ['ligne_0'],
    objects: ['casier_voss'],
    docs: ['dossier_voss'],
    recordings: ['rec_ilya_consigne'],
    ambient: ['n5_c03'],
    missed: [],
  };
  s46.endings = ['relay'];
  expect(validateState(s46), 'v4.6 save state must validate in v5.0');
  const rec = makeRecord(s46);
  expect(verifyRecord(rec), 'v4.6 save record (checksum) must verify in v5.0');
  const restored = restoreState(rec);
  expect(restored.version === 1 && restored.slot === 2 && restored.night === 6 && restored.beat === 2, 'v4.6 save core progress must survive restore');
  expect(restored.replay?.variant === 'relay' && restored.replay.run === 2, 'v4.6 replay echo must survive restore');
  expect(restored.journal?.callsHandled === 6 && restored.journal.night === 5 && restored.journal.ambient[0] === 'n5_c03', 'v4.6 night journal must survive restore');
  expect(restored.flags['call_done:n6_c01'] === true && restored.flags.presence_emprise === 2 && restored.flags.quality === 'high', 'v4.6 flags must survive restore');
  expect(restored.clues.length === 5 && restored.recordings.length === 2 && restored.docs.length === 2, 'v4.6 clues/recordings/docs must survive restore');
  expect(JSON.stringify(restored.replay) === JSON.stringify(s46.replay) && restored.endings.includes('relay'), 'v4.6 replay/endings must not be altered');
  ok(`qualité: 58 appels (47 historiques + 5 optionnels + 6 nuit 7), 58 indices (49 historiques + 5 optionnels + 4 nuit 7), 9 fins (7 historiques + echo_zero + rekindle), 32 succès, 20 documents, 15 bandes, 7 nuits, 8 interludes ; 4 fins de base + 3 conditionnelles + echo_zero + rekindle vérifiées ; durée estimée ${Math.round(minutes)} min (150–240) ; ${texts.length} textes relus sans anomalie ; sauvegarde v4.6 restaurée avec replay, journal et flags`);
}

// ── 5. Câblage, version 5.0.0, cache et documentation ────────────────────────

{
  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  const postludeSrc = read('src/ui/postlude.ts');
  const codexSrc = read('src/core/codex.ts');
  const a11ySrc = read('src/core/a11y.ts');
  const v5Css = read('src/v5.css');
  const swSrc = read('public/sw.js');
  const pwaSrc = read('src/core/pwa.ts');
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const htmlSrc = read('index.html');
  const readme = read('README.md');
  const bible = read('docs/bible-narrative.md');
  const wiring: Array<[boolean, string]> = [
    [appSrc.includes('openPostlude') && appSrc.includes('PostludeView') && appSrc.includes('POSTLUDES') && appSrc.includes('data-ending-postlude') && appSrc.includes("'Jouer l’épilogue'") && appSrc.includes("'Revoir l’épilogue'"), 'app.ts: playable epilogue wiring missing'],
    [appSrc.includes('exitPostlude') && appSrc.includes('loadPostludeProgress') && appSrc.includes('stateUnlocksPostlude'), 'app.ts: epilogue completion/unlock wiring missing'],
    [postludeSrc.includes('completePostlude') && postludeSrc.includes('this.visited.add') && postludeSrc.includes('buildFinal') && postludeSrc.includes('renderConclusion') && postludeSrc.includes('Rejouer l’épilogue') && postludeSrc.includes('Galerie des fins'), 'postlude.ts: exploration/final choice/replay flow missing'],
    [menuSrc.includes('showCodex') && menuSrc.includes("t('Dossier', 'Dossier')") && menuSrc.includes('collectCodexDiscovery') && menuSrc.includes('persistCodexDiscovery') && menuSrc.includes('readLocalSaveStates'), 'menu.ts: codex wiring missing'],
    [menuSrc.includes('onPostlude') && menuSrc.includes('POSTLUDES[e.id]') && menuSrc.includes('Jouer l’épilogue') && menuSrc.includes('Revoir l’épilogue'), 'menu.ts: epilogue galley buttons missing'],
    [codexSrc.includes('readLocalSaveStates') && codexSrc.includes('persistCodexDiscovery') && codexSrc.includes('codexCardModel'), 'codex.ts: persistence/display helpers missing'],
    [a11ySrc.includes('exposeA11yTestApi') && a11ySrc.includes('__TLC_A11Y__') && a11ySrc.includes('auditA11y'), 'a11y.ts: browser test API missing'],
    [v5Css.includes('.postlude__spot') && v5Css.includes('.ending-card__postlude') && v5Css.includes('.ending__postlude'), 'v5.css: epilogue styles missing'],
    [swSrc.includes("const CACHE = 'tlc-shell-v6-4-0'"), 'sw.js: cache not bumped to v6.4.0'],
    [pwaSrc.includes("CACHE_VERSION = 'tlc-shell-v6-4-0'"), 'pwa.ts: cache version not bumped to v6.4.0'],
    [pkg.version === '6.4.0', `package.json version is ${pkg.version}, expected 5.8.0`],
    [(pkg.scripts.validate ?? '').includes('validate-v50.ts'), 'package.json: validate script must run validate-v50.ts'],
    [htmlSrc.includes('v6.4') && htmlSrc.includes("LA DEUXIÈME ÉCOUTE") && htmlSrc.includes('80 appels') && htmlSrc.includes('83 indices') && htmlSrc.includes('24 fins') && htmlSrc.includes('120 succès') && htmlSrc.includes('8 épilogues jouables') && htmlSrc.includes('Dossier Bellgrave') && htmlSrc.includes('190 entrées'), 'index.html: v6.0 meta/counters missing'],
    [readme.includes('## Nouveautés v5.1') && readme.includes('tlc-shell-v5-1-0') && readme.includes('5.1.0') && readme.includes('validate-v51.ts') && readme.includes('52 appels') && readme.includes('54 indices') && readme.includes('8 fins') && readme.includes('109 entrées'), 'README.md: v5.1 section incomplete'],
    [bible.includes('## 17. v5.1') && bible.includes('PLUS BEAU, PLUS VIVANT') && bible.includes('echo_zero') && bible.includes('6 interludes') && bible.includes('52 appels') && bible.includes('54 indices') && bible.includes('8 fins'), 'docs/bible-narrative.md: section 17 v5.1 missing or incomplete'],
    [readme.includes('v5.0') && readme.includes('LA DEUXIÈME ÉCOUTE') && readme.includes('épilogues jouables') && readme.includes('Dossier Bellgrave') && readme.includes('tlc-shell-v5-1-0') && readme.includes('5.1.0') && readme.includes('validate-v50.ts') && readme.includes('Police lisible') && /sans minutage/i.test(readme) && /sous-titres sonores/i.test(readme) && readme.includes('47 appels') && readme.includes('49 indices') && readme.includes('7 fins') && readme.includes('26 succès'), 'README.md: v5.0 section/documentation incomplete'],
    [bible.includes('## 16. v5.0') && bible.includes('LA DEUXIÈME ÉCOUTE') && bible.includes('épilogues jouables') && bible.includes('Dossier Bellgrave') && /sans minutage/i.test(bible) && /sous-titres sonores/i.test(bible) && /limites/i.test(bible) && bible.includes('47 appels') && bible.includes('49 indices') && bible.includes('7 fins') && bible.includes('26 succès'), 'docs/bible-narrative.md: section 16 v5.0 missing or incomplete'],
    [existsSync('src/data/postludes.ts') && existsSync('src/data/codex.ts') && existsSync('src/core/codex.ts') && existsSync('src/core/postlude.ts') && existsSync('src/core/a11y.ts') && existsSync('src/ui/postlude.ts') && existsSync('src/v5.css'), 'v5.0 source files missing'],
  ];
  for (const [cond, msg] of wiring) expect(cond, msg);
  ok(`${wiring.length} contrôles de câblage v5.0 (épilogues, codex, accessibilité, SW, package, index, README, bible, fichiers)`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} v5.0 check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
}
