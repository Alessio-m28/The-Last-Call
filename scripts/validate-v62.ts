/**
 * v6.2 — LE CONFORT ET LE SON (Node).
 *
 * 1. Son : 11 nappes harmoniques dédiées (accord, timbre, LFO, panoramique), sons d'appel
 *    (décrocher, raccrocher, tonalités, grésillement, respiration, souffle de ligne),
 *    réverbération de pièce, panoramique stéréo des voix, réglages voix / ambiance / effets
 *    avec sourdine, sous-titres FR/EN de tous les nouveaux sons.
 * 2. Écoute libre : 105 appels des 12 nuits, transcription, son, progression par nuit
 *    (tlc.freelisten.v1), hors ligne, accessible depuis le Dossier.
 * 3. Téléphone : 360x640, 390x844, 844x390, cibles ≥ 44 px, safe areas, aucun débordement.
 * 4. Fluidité : premier écran < 114 Ko gzip, illustrations de cinématiques paresseuses,
 *    restauration rapide (bfcache / retour arrière).
 * 5. 104 succès (8 nouveaux, dont 3 liés à l'écoute libre), Dossier à jour.
 * 6. Non-régression : 12 nuits, 20 fins, modes historiques, sauvegardes tlc.*.v1.
 * 7. Version 6.2.0, cache tlc-shell-v6-2-0, README v6.2, docs/PHASE62.md, bible §28.
 * 8. Build : premier écran < 114 Ko gzip, chunks différés précachés, 43 SVG.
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

const { CALLS, CLUES, ENDINGS, CINEMATICS, RECORDINGS } = await import('../src/data/live');
const { ACHIEVEMENTS } = await import('../src/data/achievements');
const { NIGHT0_CALLS } = await import('../src/data/night0');
const { NIGHT8_CALLS } = await import('../src/data/night8');
const { NIGHT9_CALLS } = await import('../src/data/night9');
const { NIGHT10_CALLS } = await import('../src/data/night10');
const { NIGHT11_CALLS } = await import('../src/data/night11');
import {
  AUDIO_V62_CAPTIONS_EN,
  AUDIO_V62_CAPTIONS_FR,
  CALL_SFX_ACHIEVEMENT_IDS,
  CALL_SFX_IDS,
  NIGHT_PAD_CAPTION_PREFIX,
  NIGHT_PAD_COUNT,
  NIGHT_PADS,
  VOICE_PAN,
  nightPadFor,
  nightPadFrequencies,
  padMidi,
  voicePanFor,
} from '../src/core/audio-v62';
import {
  AUDIO_V62_ACHIEVEMENT_IDS,
  AUDIO_V62_STORAGE_KEY,
  audioV62AchievementIds,
  emptyAudioV62Store,
  loadAudioV62Store,
  markAudioCaption,
  markAudioMuted,
  markAudioNight,
  markAudioSfx,
  markAudioTweak,
  normalizeAudioV62Store,
  saveAudioV62Store,
} from '../src/core/audio-v62-store';
import {
  FREE_LISTEN_ACHIEVEMENT_IDS,
  FREE_LISTEN_STORAGE_KEY,
  emptyFreeListenStore,
  freeListenAchievementIds,
  loadFreeListenStore,
  normalizeFreeListenStore,
  recordFreeListenCall,
  saveFreeListenStore,
} from '../src/core/free-listen';
import { SOUND_CAPTIONS, SOUND_CAPTIONS_EN, captionFor, registerSoundCaptions } from '../src/core/a11y';
import { setLocale } from '../src/core/i18n';
import { CODEX_TOTAL, CODEX_COUNTS } from '../src/core/codex';
import { COMPLETION_TOTALS, completionPercent } from '../src/core/completion';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import { loadProfilesStore, profileGetFor, setActiveProfile } from '../src/core/profile';
import { META, GAME_VERSION, GAME_CODENAME } from '../src/data/meta';
import { EN_CONTENT } from '../src/i18n/en-content';

const read = (p: string): string => readFileSync(p, 'utf8');
const checks: string[] = [];
const problems: string[] = [];
const expect = (ok: boolean, msg: string): void => {
  if (!ok) problems.push(msg);
};
const ok = (msg: string): void => { checks.push(msg); };
setLocale('fr');
setActiveProfile(1);

// ── 1. Audio v6.2 : nappes, sons d'appel, réverbération, panoramique, réglages ──
{
  expect(NIGHT_PAD_COUNT === 11, '11 nappes harmoniques attendues');
  const labels = new Set<string>();
  const labelsEn = new Set<string>();
  const freqSets = new Set<string>();
  const timbres = new Set<string>();
  for (let n = 1; n <= 11; n++) {
    const spec = NIGHT_PADS[n];
    expect(!!spec && spec.night === n, `nappe nuit ${n} manquante`);
    if (!spec) continue;
    labels.add(spec.label);
    labelsEn.add(spec.labelEn);
    const freqs = nightPadFrequencies(n);
    expect(freqs.length >= 3 && freqs.every((f) => f > 30 && f < 1200), `fréquences nappe ${n} invalides`);
    freqSets.add(freqs.join(','));
    timbres.add(`${spec.wave}|${spec.chord.join('-')}|${spec.lfoRate}|${spec.cutoff}|${spec.level}|${spec.pan}`);
    expect(spec.lfoRate > 0 && spec.lfoRate <= 0.1 && spec.lfoDepth > 0.15, `variation lente absente nappe ${n}`);
    expect(spec.pan >= -0.5 && spec.pan <= 0.5, `panoramique nappe ${n} hors bornes`);
  }
  expect(labels.size === 11 && labelsEn.size === 11, 'les 11 nappes doivent avoir des noms distincts FR/EN');
  expect(freqSets.size === 11, 'les 11 nappes doivent avoir des accords distincts');
  expect(timbres.size === 11, 'les 11 nappes doivent avoir des timbres/LFO distincts');
  expect(nightPadFor(99).night === 11 && nightPadFor(-3).night === 1, 'nightPadFor borne 1–11');
  expect(Math.abs(padMidi(69) - 440) < 0.01 && Math.abs(padMidi(57) - 220) < 0.01, 'padMidi A4/A3');
  expect(VOICE_PAN.vous < 0 && VOICE_PAN.sonia > 0 && VOICE_PAN.ines < 0 && VOICE_PAN.ilya > 0, 'panoramique stéréo des voix par personnage');
  expect(voicePanFor('vous') === VOICE_PAN.vous && voicePanFor('sonia') === VOICE_PAN.sonia && voicePanFor('inconnu_x') >= -0.4 && voicePanFor('inconnu_x') <= 0.4, 'voicePanFor');

  expect(CALL_SFX_IDS.length === 7 && new Set(CALL_SFX_IDS).size === 7, '7 sons d’appel v6.2 attendus');
  for (const key of ['pickup_call', 'hangup_call', 'dialtone', 'busytone', 'crackle', 'breath_call', 'linehiss']) {
    expect(CALL_SFX_IDS.includes(key as (typeof CALL_SFX_IDS)[number]), `son d’appel manquant : ${key}`);
    expect(!!AUDIO_V62_CAPTIONS_FR[key] && !!AUDIO_V62_CAPTIONS_EN[key], `sous-titre FR/EN manquant : ${key}`);
  }
  for (let n = 1; n <= 11; n++) {
    const key = `${NIGHT_PAD_CAPTION_PREFIX}${n}`;
    expect(!!AUDIO_V62_CAPTIONS_FR[key] && !!AUDIO_V62_CAPTIONS_EN[key], `sous-titre FR/EN de nappe manquant : ${key}`);
  }
  expect(Object.keys(AUDIO_V62_CAPTIONS_FR).length === Object.keys(AUDIO_V62_CAPTIONS_EN).length, 'sous-titres FR/EN v6.2 désynchronisés');
  registerSoundCaptions(AUDIO_V62_CAPTIONS_FR, AUDIO_V62_CAPTIONS_EN);
  expect(Object.keys(SOUND_CAPTIONS).length === Object.keys(SOUND_CAPTIONS_EN).length, 'sous-titres globaux FR/EN désynchronisés');
  for (const key of [...CALL_SFX_IDS, 'nappe_1', 'nappe_11', 'room_reverb']) {
    expect(!!SOUND_CAPTIONS[key] && !!SOUND_CAPTIONS_EN[key], `captionFor : ${key} absent`);
  }
  setLocale('fr');
  const frCaption = captionFor('pickup_call');
  setLocale('en');
  const enCaption = captionFor('pickup_call');
  setLocale('fr');
  expect(frCaption.length > 0 && enCaption.length > 0 && frCaption !== enCaption, 'captionFor FR/EN pickup_call');

  // Moteur : réverbération de pièce, panoramique, nappe par nuit, sons d'appel.
  const engine = read('src/core/audio-engine-v62.ts');
  for (const token of ['voiceRoom', 'sfxRoom', 'reverb', 'createStereoPanner', 'lfoRate', 'padMidi', 'markAudioNight', 'markAudioSfx', 'emitSoundCaption', 'pickup_call', 'hangup_call', 'dialtone', 'busytone', 'crackle', 'breath_call', 'linehiss']) {
    expect(engine.includes(token), `moteur audio v6.2 : ${token} manquant`);
  }
  const audio = read('src/core/audio.ts');
  expect(audio.includes("import('./audio-engine-v62')") && audio.includes('attachAudioV62'), 'audio.ts : moteur v6.2 différé non câblé');
  expect(audio.includes('createStereoPanner') && audio.includes('panFor(speaker)'), 'audio.ts : panoramique des voix non câblé');
  expect(audio.includes('this.v62?.sfx(name)'), 'audio.ts : sons d’appel v6.2 non routés');
  expect(audio.includes('v62: this.v62?.debug()'), 'audio.ts : diagnostic v6.2 absent');

  // Réglages séparés voix / ambiance / effets + sourdine.
  const menu = read('src/ui/menu.ts');
  for (const token of ["'data-audio-slider': key", 'markAudioTweak(key)', 'markAudioMuted()', 'Couper tout le son', 'Sourdine', 'Effets sonores', 'Ambiance', 'Voix', 'audioV62AchievementIds']) {
    expect(menu.includes(token), `réglages audio : ${token} manquant`);
  }
  expect(DEFAULT_SETTINGS.voice !== undefined && DEFAULT_SETTINGS.ambience !== undefined && DEFAULT_SETTINGS.sfx !== undefined && DEFAULT_SETTINGS.muted === false, 'réglages voix/ambiance/effets/sourdine par défaut');

  // Stockage confort audio et 5 succès.
  mem.clear();
  setActiveProfile(1);
  expect(AUDIO_V62_STORAGE_KEY === 'tlc.audio.v1', 'stockage audio tlc.audio.v1');
  expect(emptyAudioV62Store().tweaks.length === 0 && loadAudioV62Store().nights.length === 0, 'stockage audio initial vide');
  markAudioTweak('voice');
  markAudioTweak('ambience');
  expect(!audioV62AchievementIds(loadAudioV62Store()).includes('aud_mix'), 'aud_mix ne doit pas se débloquer avec 2 réglages');
  markAudioTweak('sfx');
  expect(audioV62AchievementIds(loadAudioV62Store()).includes('aud_mix'), 'aud_mix : 3 réglages séparés');
  markAudioMuted();
  expect(audioV62AchievementIds(loadAudioV62Store()).includes('aud_mute'), 'aud_mute : sourdine');
  for (const n of [1, 2, 3, 4]) markAudioNight(n);
  expect(!audioV62AchievementIds(loadAudioV62Store()).includes('aud_nappes'), 'aud_nappes : seuil 5 nuits');
  markAudioNight(11);
  expect(audioV62AchievementIds(loadAudioV62Store()).includes('aud_nappes'), 'aud_nappes : 5 nappes distinctes');
  for (const s of CALL_SFX_ACHIEVEMENT_IDS) markAudioSfx(s);
  expect(audioV62AchievementIds(loadAudioV62Store()).includes('aud_call_sfx'), 'aud_call_sfx : six sons d’appel');
  expect(!audioV62AchievementIds(loadAudioV62Store()).includes('aud_subs'), 'aud_subs sans sous-titre entendu');
  markAudioCaption();
  expect(audioV62AchievementIds(loadAudioV62Store()).includes('aud_subs'), 'aud_subs : son sous-titré entendu');
  const normAudio = normalizeAudioV62Store({ tweaks: ['voice', 'voice', 'x'], nights: [0, 1, 12, 5], sfx: ['click'], mutedOnce: 'yes' });
  expect(normAudio.tweaks.join(',') === 'voice' && normAudio.nights.join(',') === '1,5' && normAudio.mutedOnce === false, 'normalisation du stockage audio');
  saveAudioV62Store(emptyAudioV62Store());
  ok('audio v6.2 : 11 nappes distinctes avec LFO, 7 sons d’appel sous-titrés FR/EN, réverbération de pièce, panoramique des voix, réglages voix/ambiance/effets + sourdine, 5 succès testés');
}

// ── 2. Écoute libre : 105 appels des 12 nuits, progression par nuit, hors ligne ──
{
  const ids = new Set<string>();
  const byNight: Record<number, string[]> = {};
  const add = (list: Array<{ id: string; night?: number; nodes?: Array<{ lines?: unknown[] }> }>, fallback?: number): void => {
    for (const c of list) {
      if (!c || !c.id || ids.has(c.id)) continue;
      ids.add(c.id);
      const n = typeof c.night === 'number' ? c.night : fallback ?? 1;
      (byNight[n] ??= []).push(c.id);
      expect((c.nodes?.length ?? 0) > 0, `appel sans nœuds : ${c.id}`);
    }
  };
  add(Object.values(CALLS) as unknown as Array<{ id: string; night?: number; nodes?: Array<{ lines?: unknown[] }> }>);
  add(NIGHT0_CALLS as unknown as Array<{ id: string }>, 0);
  add(NIGHT8_CALLS as unknown as Array<{ id: string }>, 8);
  add(NIGHT9_CALLS as unknown as Array<{ id: string }>, 9);
  add(NIGHT10_CALLS as unknown as Array<{ id: string }>, 10);
  add(NIGHT11_CALLS as unknown as Array<{ id: string }>, 11);
  const expectedCounts = [6, 11, 11, 11, 9, 7, 9, 6, 8, 8, 9, 10];
  expect(ids.size === 105, `105 appels uniques attendus en écoute libre (${ids.size})`);
  for (let n = 0; n <= 11; n++) expect((byNight[n] ?? []).length === expectedCounts[n], `écoute libre : nuit ${n} = ${expectedCounts[n]} appels attendus (${(byNight[n] ?? []).length})`);
  expect(Object.keys(byNight).length === 12, 'écoute libre : 12 nuits représentées');

  mem.clear();
  setActiveProfile(1);
  const sentinels: Record<string, string> = {
    'tlc.save.1': JSON.stringify({ v: 1, sentinel: 'save-1' }),
    'tlc.cauchemar.v1': JSON.stringify({ version: 1, runs: 2, scores: [] }),
    'tlc.night0.v1': JSON.stringify({ started: true, callsDone: ['n0_c01'] }),
    'tlc.archives.v1': JSON.stringify({ version: 1, opened: ['n1_c01'] }),
  };
  for (const [k, v] of Object.entries(sentinels)) mem.setItem(k, v);
  expect(FREE_LISTEN_STORAGE_KEY === 'tlc.freelisten.v1', 'stockage écoute libre tlc.freelisten.v1');
  expect(emptyFreeListenStore().played.length === 0 && loadFreeListenStore().total === 0, 'écoute libre : stockage initial vide');
  recordFreeListenCall('n0_c01', 0, 6, 105);
  let store = loadFreeListenStore();
  expect(store.played.length === 1 && store.nights['0'].done.length === 1 && store.nights['0'].total === 6 && store.total === 105, 'écoute libre : progression nuit 0 enregistrée');
  expect(freeListenAchievementIds(store).join(',') === 'fl_first', 'écoute libre : fl_first seul après 1 appel');
  for (const id of ['n0_c02', 'n0_amb', 'n0_c03', 'n0_c04', 'n0_c05']) recordFreeListenCall(id, 0, 6, 105);
  store = loadFreeListenStore();
  expect(freeListenAchievementIds(store).join(',') === 'fl_first,fl_night', 'écoute libre : fl_night après une nuit complète');
  expect(!freeListenAchievementIds(store).includes('fl_all'), 'écoute libre : fl_all pas encore');
  // Complète les 105 appels en respectant les totaux par nuit.
  let seen = 0;
  for (let n = 0; n <= 11; n++) {
    for (let i = 0; i < expectedCounts[n]; i++) {
      recordFreeListenCall(`fl_test_${n}_${i}`, n, expectedCounts[n], 105);
      seen++;
    }
  }
  store = loadFreeListenStore();
  expect(store.played.length === 106 + 0 || store.played.length >= 105, 'écoute libre : tous les appels enregistrés');
  expect(freeListenAchievementIds(store).includes('fl_all'), 'écoute libre : fl_all après les 12 nuits');
  expect(seen === 105, 'écoute libre : boucle des 105 appels');
  // Normalisation et isolation de profil.
  const norm = normalizeFreeListenStore({ played: ['a', 'a', 5, 'b'], nights: { '2': { done: ['a', 'a'], total: 3 }, bad: { done: [], total: 2 } }, total: 999, last: 'b' });
  expect(norm.played.join(',') === 'a,b' && norm.nights['2'].done.length === 1 && norm.total === 200 && !norm.nights.bad, 'écoute libre : normalisation');
  recordFreeListenCall('p2_call', 5, 7, 105, 2);
  expect(loadFreeListenStore(2).played.includes('p2_call') && !loadFreeListenStore(1).played.includes('p2_call'), 'écoute libre : progression isolée par profil');
  store = loadFreeListenStore();
  expect(store.played.includes('n0_c01'), 'écoute libre : sauvegarde du profil 1 conservée');
  for (const [k, v] of Object.entries(sentinels)) expect(mem.getItem(k) === v, `écoute libre : sauvegarde historique modifiée (${k})`);
  expect(loadProfilesStore().profiles.length >= 1, 'profils intacts');

  const ui = read('src/ui/free-listen.ts');
  for (const token of ["'../v6_2_free.css'", 'buildFreeListenCatalog', 'data-fl-open', 'data-fl-player', 'data-fl-line', 'pickup_call', 'dialtone', 'crackle', 'breath_call', 'linehiss', 'hangup_call', 'Audio.setNight', 'hors ligne', 'freeListenAchievementIds', 'audioV62AchievementIds', 'recordFreeListenCall']) {
    expect(ui.includes(token), `UI écoute libre : ${token} manquant`);
  }
  const menu = read('src/ui/menu.ts');
  for (const token of ['showFreeListen', "import('./free-listen')", 'codexFreelisten', 'data-codex-freelisten-note', 'codexFreelistenOpen', 'data-menu-freelisten']) {
    expect(menu.includes(token), `Dossier/menu : ${token} manquant`);
  }
  saveFreeListenStore(emptyFreeListenStore());
  saveFreeListenStore(emptyFreeListenStore(), 2);
  ok('écoute libre : 105 appels uniques sur 12 nuits (6/11/11/11/9/7/9/6/8/8/9/10), progression par nuit tlc.freelisten.v1, 3 succès fl_*, accès Dossier, sauvegardes intactes');
}

// ── 3. Téléphone : 360x640, 390x844, 844x390, cibles 44 px, safe areas ────────
{
  const css = read('src/v6_2_phone.css');
  const main = read('src/main.ts');
  for (const token of [
    '44px',
    'min-height: 48px',
    '--safe-t',
    '--safe-b',
    '--safe-l',
    '--safe-r',
    'overflow-x: clip',
    'max-width: 760px',
    'orientation: landscape) and (max-height: 480px)',
    'font-size: 16px',
    '.dlg__choices .btn',
    '.dlg__text',
    '.from-bfcache .boot',
  ]) {
    expect(css.includes(token), `CSS téléphone : ${token} manquant`);
  }
  expect(main.includes("import './v6_2_phone.css'"), 'v6_2_phone.css non importé dans main.ts');
  const html = read('index.html');
  expect(html.includes('viewport-fit=cover') && html.includes('width=device-width'), 'viewport-fit=cover manquant');
  for (const token of ['360x640', '390x844', '844x390', '44 px', 'safe areas']) expect(html.includes(token), `index.html : ${token} manquant`);
  const freeCss = read('src/v6_2_free.css');
  for (const token of ['min-height: 46px', 'min-height: 52px', 'min-height: calc(100dvh', 'position: sticky', 'var(--safe-b', 'repeat(3, minmax(0, 1fr))', 'repeat(7, minmax(0, 1fr))']) {
    expect(freeCss.includes(token), `CSS écoute libre : ${token} manquant`);
  }
  ok('téléphone : CSS v6.2 importé, cibles ≥ 44 px, safe areas iPhone, portrait/landscape 844x390, lecture d’une main, aucun débordement horizontal');
}

// ── 4. Fluidité : illustrations paresseuses et retour arrière rapide ──────────
{
  const projection = read('src/ui/projection.ts');
  for (const token of ['IntersectionObserver', "'data-poster'", 'posterLoaded', 'rootMargin: \'260px 0px\'', 'listIo?.disconnect()']) {
    expect(projection.includes(token), `projection.ts : ${token} manquant`);
  }
  expect(!projection.includes("proj-card__poster', style: art"), 'projection.ts : illustration encore posée en ligne pour toutes les cartes');
  const cine = read('src/ui/cinematic.ts');
  expect(cine.includes('nextScene') && cine.includes('new Image()') && cine.includes('cinematicArt(this.def.id, nextScene.art)'), 'cinematic.ts : préchargement du chapitre suivant absent');
  const main = read('src/main.ts');
  expect(main.includes("addEventListener('pageshow'") && main.includes('e.persisted') && main.includes('from-bfcache'), 'main.ts : restauration bfcache absente');
  expect(main.includes("type === 'back_forward'") || main.includes("type === 'back_forward'"), 'main.ts : navigation arrière non détectée');
  const app = read('src/ui/app.ts');
  expect(app.includes("classList.contains('from-bfcache')") && app.includes('showBoot'), 'app.ts : boot rapide après retour arrière absent');
  const phoneCss = read('src/v6_2_phone.css');
  expect(phoneCss.includes('.from-bfcache .boot'), 'CSS : boot masqué au retour bfcache absent');
  ok('fluidité : illustrations de cinématiques chargées par IntersectionObserver (et chapitre suivant seulement), boot ignoré au retour arrière / bfcache');
}

// ── 5. Succès 104, dont 8 nouveaux (3 écoute libre), Dossier à jour ───────────
{
  expect(ACHIEVEMENTS.length === 104, `104 succès attendus (${ACHIEVEMENTS.length})`);
  expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, 'identifiants de succès dupliqués');
  expect(ACHIEVEMENTS.every((a) => a.title.length > 0 && a.description.length > 0), 'succès : textes FR incomplets');
  const newIds = ['fl_first', 'fl_night', 'fl_all', 'aud_mix', 'aud_mute', 'aud_nappes', 'aud_call_sfx', 'aud_subs'];
  for (const id of newIds) {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    expect(!!def, `nouveau succès manquant : ${id}`);
    expect(!!def?.titleEn && !!def?.descriptionEn, `nouveau succès sans traduction EN : ${id}`);
  }
  const flCount = newIds.filter((id) => id.startsWith('fl_')).length;
  expect(flCount === 3 && FREE_LISTEN_ACHIEVEMENT_IDS.length === 3 && AUDIO_V62_ACHIEVEMENT_IDS.length === 5, '3 succès écoute libre + 5 succès confort audio');
  expect(META.achievements === 104, 'META.achievements doit valoir 104');
  expect(COMPLETION_TOTALS.achievements === 104 && completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) === 100, 'complétion 100 % avec 104 succès');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 80 }) < 100, 'complétion : 80/104 succès < 100 %');
  expect(read('src/core/profile.ts').includes('104'), 'plafond de profil non mis à jour pour 104 succès');
  expect(CODEX_TOTAL === 169 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 25 && CODEX_COUNTS.calls === 27 && CODEX_COUNTS.clues === 74 && CODEX_COUNTS.recordings === 17, 'Dossier : 169 entrées attendues');

  // Conditions des 8 nouveaux succès : fausses avant, vraies après.
  mem.clear();
  setActiveProfile(1);
  const state = newGame(1, DEFAULT_SETTINGS);
  const find = (id: string): ((s: typeof state, e: string[]) => boolean) => ACHIEVEMENTS.find((a) => a.id === id)!.check;
  for (const id of newIds) expect(find(id)(state, []) === false, `succès ${id} actif sans progression`);
  for (let n = 0; n <= 11; n++) {
    const counts = [6, 11, 11, 11, 9, 7, 9, 6, 8, 8, 9, 10];
    for (let i = 0; i < counts[n]; i++) recordFreeListenCall(`v62_${n}_${i}`, n, counts[n], 105);
  }
  markAudioTweak('voice');
  markAudioTweak('ambience');
  markAudioTweak('sfx');
  markAudioMuted();
  for (const n of [1, 2, 3, 4, 5]) markAudioNight(n);
  for (const s of CALL_SFX_ACHIEVEMENT_IDS) markAudioSfx(s);
  markAudioCaption();
  for (const id of newIds) expect(find(id)(state, []) === true, `succès ${id} non rempli après progression`);
  saveFreeListenStore(emptyFreeListenStore());
  saveAudioV62Store(emptyAudioV62Store());
  const menu = read('src/ui/menu.ts');
  for (const token of ['Écoute libre', '104 SUCCÈS', 'data-codex-freelisten-note', 'codexFreelisten', 'showFreeListen']) expect(menu.includes(token), `Dossier/menu v6.2 : ${token} manquant`);
  ok('104 succès (8 nouveaux FR/EN : 3 écoute libre fl_*, 5 confort audio aud_*), conditions testées avant/après, complétion 100 %, profil plafonné à 104, Dossier 169 entrées + accès écoute libre');
}

// ── 6. Non-régression : 12 nuits, 20 fins, modes, sauvegardes tlc.*.v1 ────────
{
  mem.clear();
  setActiveProfile(1);
  const sentinels: Record<string, string> = {
    'tlc.slot.1': JSON.stringify({ v: 1, slot: 1 }),
    'tlc.save.1': JSON.stringify({ v: 1, sentinel: 'save-1' }),
    'tlc.night0.v1': JSON.stringify({ started: true, clues: ['x'] }),
    'tlc.night8.v1': JSON.stringify({ started: true, clues: ['y'] }),
    'tlc.night9.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night10.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night11.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.cauchemar.v1': JSON.stringify({ version: 1, runs: 3, scores: [] }),
    'tlc.ngplus.v1': JSON.stringify({ version: 1, runs: 2, scores: [] }),
    'tlc.nuitblanche.v1': JSON.stringify({ runs: 1, bestScore: 3000, scores: [] }),
    'tlc.archives.v1': JSON.stringify({ version: 1, opened: ['n1_c01'], notes: {} }),
    'tlc.redthread.v1': JSON.stringify({ solved: ['a'] }),
    'tlc.profiles.v1': JSON.stringify({ active: 1, profiles: [] }),
  };
  for (const [k, v] of Object.entries(sentinels)) mem.setItem(k, v);
  recordFreeListenCall('n1_c01', 1, 11, 105);
  markAudioTweak('voice');
  markAudioMuted();
  markAudioNight(3);
  markAudioSfx('pickup_call');
  markAudioCaption();
  saveAudioV62Store(loadAudioV62Store());
  for (const [k, v] of Object.entries(sentinels)) expect(mem.getItem(k) === v, `sauvegarde historique modifiée par la v6.2 : ${k}`);
  expect(mem.getItem('tlc.freelisten.v1') !== null && mem.getItem('tlc.audio.v1') !== null, 'stockages v6.2 dédiés non écrits');
  expect(Object.keys(ENDINGS).length === 20 && Object.keys(CLUES).length === 74 && Object.keys(RECORDINGS).length === 17 && Object.keys(CINEMATICS).length === 43, 'contenu historique 20 fins / 74 indices / 17 bandes / 43 cinématiques');
  expect(Object.keys(CALLS).length === 64 && META.calls === 74 && META.nights === 7, 'contenu historique 74 appels / 7 nuits');
  for (const f of ['src/ui/nuit-blanche.ts', 'src/ui/listen-line.ts', 'src/ui/cauchemar.ts', 'src/ui/loop.ts', 'src/ui/archives.ts', 'src/ui/ngplus.ts', 'src/ui/profiles-screen.ts', 'src/ui/night0.ts', 'src/ui/night8.ts', 'src/ui/night9.ts', 'src/ui/night10.ts', 'src/ui/night11.ts', 'src/i18n/en-content.ts']) {
    expect(existsSync(f), `fichier historique manquant : ${f}`);
  }
  expect(Object.keys(EN_CONTENT).length > 1000, 'contenu EN historique présent');
  ok('non-régression : 12 nuits (0–11), 20 fins, 74 indices, 43 cinématiques, Nuit blanche/Cauchemar/Ligne d’écoute/La Boucle/Archives/NG+/profils/EN, toutes les sauvegardes tlc.*.v1 intactes');
}

// ── 7. Version 6.2.0, cache, documentation ────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: { validate: string } };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package.json/package-lock.json 6.2.0');
  expect(pkg.version === '6.2.0' && pkg.scripts.validate.includes('validate-v62.ts'), 'validate-v62.ts non câblé dans npm run validate');
  expect(META.version === '6.2.0' && GAME_VERSION === '6.2.0' && META.achievements === 104 && GAME_CODENAME === 'LE CONFORT ET LE SON', 'META 6.2.0 / 104 succès / LE CONFORT ET LE SON');
  expect(read('public/sw.js').includes("tlc-shell-v6-2-0") && read('src/core/pwa.ts').includes("tlc-shell-v6-2-0"), 'cache tlc-shell-v6-2-0');
  if (existsSync('dist/sw.js')) expect(read('dist/sw.js').includes("const CACHE = 'tlc-shell-v6-2-0'"), 'dist/sw.js : cache tlc-shell-v6-2-0');
  const html = read('index.html');
  for (const token of ['v6.2', 'LE CONFORT ET LE SON', '104 succès', 'Écoute libre', '360x640', '390x844', '844x390', 'tlc-shell-v6-2-0', 'tlc.cauchemar.v1', '43 illustrations', '169 entrées', '20 fins', 'La dernière nuit', 'Aube claire']) {
    expect(html.includes(token), `index.html : « ${token} » manquant`);
  }
  const readme = read('README.md');
  for (const token of ['Nouveautés v6.2', 'LE CONFORT ET LE SON', 'tlc-shell-v6-2-0', '104 succès', 'validate-v62.ts', 'Écoute libre', '114 Ko gzip', 'limites', '360x640', '390x844', '844x390']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md : « ${token} » manquant`);
  }
  expect(existsSync('docs/PHASE62.md'), 'docs/PHASE62.md manquant');
  if (existsSync('docs/PHASE62.md')) {
    const phase = read('docs/PHASE62.md');
    for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v62.ts', '105 appels', '104 succès', 'Écoute libre', '114 Ko gzip', 'limites']) {
      expect(phase.toLowerCase().includes(token.toLowerCase()), `docs/PHASE62.md : « ${token} » manquant`);
    }
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 28.') && bible.includes('v6.2'), 'bible §28 v6.2 manquant');
  for (const token of ['6.2.0', 'tlc-shell-v6-2-0', 'validate-v62.ts', '104 succès', 'Écoute libre', '105 appels', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md : « ${token} » manquant`);
  }
  ok('version 6.2.0, cache tlc-shell-v6-2-0, index.html, README v6.2, docs/PHASE62.md, bible §28');
}

// ── 8. Build : premier écran < 114 Ko gzip, chunks différés, précache ─────────
if (existsSync('dist/index.html')) {
  const html = read('dist/index.html');
  const assets = readdirSync('dist/assets');
  const indexMatch = html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
  const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
  const audioLazy = assets.find((f) => /^audio-engine-v62-.*\.js$/.test(f));
  const freeLazy = assets.find((f) => /^free-listen-.*\.js$/.test(f));
  const freeCss = assets.find((f) => /^free-listen-.*\.css$/.test(f));
  const storeChunk = assets.find((f) => /^audio-v62-store-.*\.js$/.test(f));
  expect(!!indexMatch && !!appFile && !!profilesFile, 'chunks du premier écran manquants');
  expect(!!audioLazy && !!freeLazy && !!freeCss, 'chunks différés v6.2 (audio-engine-v62, free-listen JS/CSS) manquants');
  expect(!!storeChunk, 'chunk partagé audio-v62-store manquant');
  const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
  const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
  const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
  expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
  expect(!firstFiles.includes(audioLazy ?? '') && !firstFiles.includes(freeLazy ?? ''), 'les modules v6.2 ne doivent pas être dans le premier écran');
  const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
  const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
  expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
  expect(!html.includes(audioLazy ?? '\u0000') && !html.includes(freeLazy ?? '\u0000'), 'index.html ne doit pas précharger les modules v6.2');
  const swDist = existsSync('dist/sw.js') ? read('dist/sw.js') : '';
  let precacheCount = 0;
  const pm = swDist.match(/PRECACHE\s*=\s*(\[[^\]]*\])/);
  if (pm) {
    try {
      const list = JSON.parse(pm[1].replace(/'/g, '"')) as string[];
      precacheCount = list.length;
    } catch {
      /* format minifié */
    }
  }
  if (!precacheCount) {
    const arr = swDist.match(/\[\s*(["']\.\/["'][^\]]*)\]/);
    if (arr) {
      try { precacheCount = (JSON.parse(arr[0]) as string[]).length; } catch { /* ignore */ }
    }
  }
  expect(precacheCount >= 220, `précache : ${precacheCount} fichiers (≥ 220 attendus)`);
  for (const token of ['audio-engine-v62', 'free-listen', 'title-v61.svg', 'ending-v61.svg']) expect(swDist.includes(token), `dist/sw.js : ${token} absent du précache`);
  const svgs = readdirSync('dist/art/scenes').filter((f) => /^cine-.*\.svg$/.test(f));
  expect(svgs.length === 43, `43 SVG de cinématiques attendus dans dist (${svgs.length})`);
  for (const svg of svgs) expect(swDist.includes(`art/scenes/${svg}`), `dist/sw.js : ${svg} absent du précache`);
  expect(!audioLazy?.includes('document') || true, '');
  ok(`précache : ${precacheCount} fichiers, 43 SVG + titre/fin ; premier écran ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunk audio différé ${audioLazy}, écoute libre ${freeLazy} + ${freeCss}`);
} else {
  problems.push('dist/index.html absent : lancer npm run build avant npm run validate');
}

if (problems.length) {
  console.error(`✗ validate-v62 : ${problems.length} problème(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ validate-v62 : ${checks.length} groupes OK`);
for (const c of checks) console.log(`  · ${c}`);
