/**
 * v4.2 checks: audio model, settings, haptics, help, save/restore and wiring.
 * Runs in Node, without a browser, as part of `npm run validate`.
 */
import { readFileSync } from 'node:fs';
import {
  MUSIC_LOOPS,
  NIGHT_AUDIO,
  PERFORMANCE_TARGETS,
  RING_PATTERNS,
  SOUND_TRIGGERS,
  STEP_SOUNDS,
  audioProfile,
  effectiveBusGains,
  heartbeatInterval,
  isSilent,
  nightAudioSpec,
  nightLayerTotal,
  ringModeForTone,
  stepSoundFor,
  type RingMode,
} from '../src/core/audio-model';
import {
  VIBRATION_PATTERNS,
  stopVibration,
  vibrate,
  vibrationKindForRing,
  vibrationSupported,
  type VibrationNavigator,
} from '../src/core/feedback';
import { CONTEXT_HELP, OPERATOR_GUIDE, helpKey, shouldShowHelp } from '../src/core/help';
import { SaveSystem, SAVE_SCHEMA, makeRecord, normalizeLoadedState, pickValidRecord, restoreState, validateState, verifyRecord } from '../src/core/save';
import { DEFAULT_SETTINGS, newGame, normalizeSettings } from '../src/core/state';
import { CALLS } from '../src/data/index';
import type { SaveRecord, Settings } from '../src/core/types';

const problems: string[] = [];
const checks: string[] = [];
function fail(message: string): void {
  problems.push(message);
}
function ok(message: string): void {
  checks.push(message);
}
function expect(cond: boolean, label: string): void {
  if (!cond) fail(label);
}
function near(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

// ── audio model: nights ─────────────────────────────────────────────────────

for (let n = 1; n <= 6; n++) {
  expect(!!NIGHT_AUDIO[n], `night ${n}: missing audio spec`);
  expect(nightAudioSpec(n) === NIGHT_AUDIO[n], `night ${n}: nightAudioSpec mismatch`);
}
expect(nightAudioSpec(0) === NIGHT_AUDIO[1] && nightAudioSpec(99) === NIGHT_AUDIO[11], 'nightAudioSpec must clamp to 1..11');
const nightTotals = [1, 2, 3, 4, 5, 6].map((n) => nightLayerTotal(NIGHT_AUDIO[n]));
const nightSignatures = new Set(
  [1, 2, 3, 4, 5, 6].map((n) => {
    const s = NIGHT_AUDIO[n];
    return `${s.neon}|${s.rain}|${s.wind}|${s.hum}|${s.room}`;
  }),
);
expect(nightSignatures.size === 6, `expected 6 distinct night ambiences, got ${nightSignatures.size}`);
expect(NIGHT_AUDIO[1].neon > NIGHT_AUDIO[5].neon, 'neon must decrease across nights');
expect(NIGHT_AUDIO[4].wind > NIGHT_AUDIO[1].wind, 'wind must rise in later nights');
const n6 = NIGHT_AUDIO[6];
expect(n6.neon === 0 && n6.rain === 0 && n6.wind === 0, 'night 6: neon, rain and wind must be silent');
expect(nightTotals[5] < nightTotals[0] * 0.05, 'night 6 total bed must be near silence');
ok(`6 night ambiences distinct; night 6 layers ${nightTotals[5].toFixed(4)} vs night 1 ${nightTotals[0].toFixed(4)}`);

// ── audio model: ring patterns ──────────────────────────────────────────────

const modes: RingMode[] = ['normal', 'odd', 'urgent', 'impossible'];
const ringSignatures = new Set<string>();
const tones = new Map<string, number>();
for (const call of Object.values(CALLS)) {
  const tone = call.tone ?? 'normal';
  tones.set(tone, (tones.get(tone) ?? 0) + 1);
  const mode = ringModeForTone(tone);
  expect(!!RING_PATTERNS[mode], `call ${call.id}: no ring pattern for tone ${tone}`);
}
for (const mode of modes) {
  const p = RING_PATTERNS[mode];
  expect(p.freqA > 0 && p.freqB > p.freqA, `ring ${mode}: frequencies must rise`);
  expect(p.pulses >= 1 && p.dur > 0 && p.intervalMs >= 800, `ring ${mode}: invalid timings`);
  expect(p.gain > 0 && p.gain <= 0.06, `ring ${mode}: gain ${p.gain} is not discreet`);
  expect(p.vibrate.length > 0 && p.vibrate.every((v) => v >= 0), `ring ${mode}: invalid vibration pattern`);
  expect(p.vibrate.length === VIBRATION_PATTERNS[vibrationKindForRing(mode)].length, `ring ${mode}: vibration pattern mismatch`);
  ringSignatures.add(`${p.freqA}|${p.freqB}|${p.pulses}|${p.intervalMs}`);
}
expect(ringSignatures.size === 4, 'the four ring modes must sound different');
expect(ringModeForTone('urgent') === 'urgent' && ringModeForTone('odd') === 'odd' && ringModeForTone('impossible') === 'impossible', 'tone mapping broken');
expect(ringModeForTone(undefined) === 'normal' && ringModeForTone('other') === 'normal', 'unknown tones must use normal ring');
expect(RING_PATTERNS.urgent.intervalMs < RING_PATTERNS.normal.intervalMs, 'urgent ring must repeat faster than normal');
expect(RING_PATTERNS.urgent.pulses > RING_PATTERNS.normal.pulses, 'urgent ring must have more pulses than normal');
const urgentCalls = Object.values(CALLS).filter((c) => ringModeForTone(c.tone) === 'urgent').length;
expect(urgentCalls >= 2, `expected several urgent calls, got ${urgentCalls}`);
ok(`4 ring modes distinct across ${Object.keys(CALLS).length} calls (${[...tones.entries()].map(([t, c]) => `${t}:${c}`).join(', ')})`);

// ── audio model: composed loops ─────────────────────────────────────────────

for (const name of ['menu', 'tension'] as const) {
  const loop = MUSIC_LOOPS[name];
  expect(loop.name === name, `loop ${name}: wrong name`);
  expect(loop.notes.length >= 20, `loop ${name}: only ${loop.notes.length} notes`);
  expect(near(loop.loopSeconds, (loop.beats / loop.bpm) * 60, 0.01), `loop ${name}: duration formula mismatch`);
  expect(loop.loopSeconds >= 20 && loop.loopSeconds <= 45, `loop ${name}: duration ${loop.loopSeconds}s not discreet`);
  expect(loop.notes.every((n) => n.beat >= 0 && n.beat < loop.beats), `loop ${name}: note outside 32 beats`);
  expect(loop.notes.every((n) => n.midi >= 20 && n.midi <= 104), `loop ${name}: midi outside range`);
  expect(loop.notes.every((n) => n.gain > 0 && n.gain <= 0.06), `loop ${name}: gain not discreet`);
  expect(loop.notes.every((n) => n.dur > 0 && n.dur <= loop.beats && n.beat + n.dur <= loop.beats + 2), `loop ${name}: note runs past loop end`);
  const voices = new Set(loop.notes.map((n) => n.voice));
  expect(voices.has('pad') && voices.has('bass'), `loop ${name}: needs pad and bass voices`);
}
expect(MUSIC_LOOPS.menu.bpm !== MUSIC_LOOPS.tension.bpm, 'menu and tension loops must differ in tempo');
expect(MUSIC_LOOPS.menu.loopSeconds !== MUSIC_LOOPS.tension.loopSeconds, 'menu and tension loops must differ in length');
expect(MUSIC_LOOPS.tension.notes.some((n) => n.voice === 'pulse'), 'tension loop needs a pulse');
ok(`2 composed loops: menu ${MUSIC_LOOPS.menu.notes.length} notes / ${MUSIC_LOOPS.menu.loopSeconds.toFixed(1)} s, tension ${MUSIC_LOOPS.tension.notes.length} notes / ${MUSIC_LOOPS.tension.loopSeconds.toFixed(1)} s`);

// ── audio model: profiles, bus gains, heartbeat, steps, targets ─────────────

const normal = audioProfile({ reducedAudio: false });
const reduced = audioProfile({ reducedAudio: true });
expect(!normal.reduced && reduced.reduced, 'audio profile reduced flag broken');
expect(reduced.musicVoices < normal.musicVoices && reduced.ambienceScale < normal.ambienceScale, 'reduced profile must thin voices and ambience');
expect(normal.randomEvents && !reduced.randomEvents, 'reduced profile must disable random events');
expect(normal.reverb && !reduced.reverb, 'reduced profile must disable reverb');

const gains = effectiveBusGains(DEFAULT_SETTINGS);
expect(near(gains.master, 0.85), 'default master gain mismatch');
expect(near(gains.music, 0.55 * 0.6), 'default music gain mismatch');
expect(near(gains.sfx, 0.8), 'default sfx gain mismatch');
expect(near(gains.ambience, 0.65), 'default ambience gain mismatch');
expect(near(gains.voice, 0.7), 'default voice gain mismatch');
expect(!isSilent(gains), 'default gains must not be silent');
const muted = effectiveBusGains({ ...DEFAULT_SETTINGS, muted: true });
expect(muted.master === 0 && isSilent(muted), 'global mute must silence the master bus');
const reducedGains = effectiveBusGains({ ...DEFAULT_SETTINGS, reducedAudio: true });
expect(reducedGains.music < gains.music && reducedGains.ambience < gains.ambience && reducedGains.sfx < gains.sfx, 'reduced audio must lower all buses');
const zeroAmb = effectiveBusGains({ ...DEFAULT_SETTINGS, ambience: 0 });
expect(zeroAmb.ambience === 0 && !isSilent(zeroAmb), 'ambience slider at 0 must only silence ambience');
const clamped = effectiveBusGains({ ...DEFAULT_SETTINGS, master: 9, music: -3, sfx: 0.5, voice: 0, ambience: 0, muted: false });
expect(clamped.master === 1 && clamped.music === 0 && clamped.voice === 0 && near(clamped.sfx, 0.5) && clamped.ambience === 0, 'gain clamping broken');
expect(isSilent(effectiveBusGains({ ...DEFAULT_SETTINGS, music: 0, sfx: 0, voice: 0, ambience: 0, muted: false })), 'all-zero non-master buses must count as silent');
expect(!isSilent(clamped), 'a non-zero sfx bus must not count as silent');

expect(heartbeatInterval(0, 0) === null, 'heartbeat must be quiet without stress');
expect(heartbeatInterval(0.4, 0.2) === null, 'heartbeat must be quiet below threshold');
const hMid = heartbeatInterval(0.75, 0);
expect(hMid !== null && hMid > 500 && hMid < 1100, `heartbeat at 0.75 should be 500..1100 ms, got ${hMid}`);
const hFar = heartbeatInterval(0, 0.3);
const hClose = heartbeatInterval(0, 0.95);
expect(hFar === null && hClose !== null, 'silhouette proximity must start the heartbeat only when close');
expect(hClose! < hMid!, 'silhouette proximity must speed up the heartbeat');
expect(heartbeatInterval(1, 1)! === 500, 'max heartbeat must be 500 ms');
for (let l = 0.5; l <= 1.0001; l += 0.05) {
  const a = heartbeatInterval(l, 0);
  const b = heartbeatInterval(l + 0.05, 0);
  if (a !== null && b !== null) expect(b <= a, `heartbeat not monotonic at ${l.toFixed(2)}`);
}

expect(Object.keys(STEP_SOUNDS).length === 4, 'expected 4 floor step sounds');
expect(new Set(Object.values(STEP_SOUNDS)).size === 4, 'floor step sounds must be distinct');
expect(stepSoundFor('carpet') === 'step_carpet' && stepSoundFor('tile') === 'step_tile', 'step mapping broken');
expect(stepSoundFor('wood') === 'step_wood' && stepSoundFor('concrete') === 'step_concrete', 'step mapping broken');
expect(stepSoundFor('lava') === 'step', 'unknown floor must fall back to generic step');
for (const id of ['step_carpet', 'step_tile', 'step_concrete', 'step_wood', 'door', 'drawer', 'stinger', 'heart', 'heartfast', 'pickup', 'hangup', 'console_beep']) {
  expect(readFileSync('src/core/audio.ts', 'utf8').includes(`'${id}'`), `audio.ts: sfx case '${id}' missing`);
}
expect(Object.keys(SOUND_TRIGGERS).length >= 9, 'sound trigger documentation incomplete');
expect(PERFORMANCE_TARGETS.desktopFps === 60 && PERFORMANCE_TARGETS.mobileFps === 30, 'performance targets must be 60 desktop / 30 mobile');
ok(`gains ok (master ${gains.master}, music ${gains.music.toFixed(2)}, sfx ${gains.sfx}, ambience ${gains.ambience}, voice ${gains.voice}); heartbeat 0.75→${hMid} ms, proximity 0.95→${hClose} ms; muted silent`);

// ── haptics ─────────────────────────────────────────────────────────────────

expect(!vibrationSupported({}), 'vibrationSupported must be false without API');
expect(!vibrationSupported(undefined), 'vibrationSupported must accept undefined');
let lastPattern: number | number[] | null = null;
const fakeNav: VibrationNavigator = {
  vibrate: (p) => {
    lastPattern = p;
    return true;
  },
};
expect(vibrationSupported(fakeNav), 'vibrationSupported must detect vibrate()');
expect(vibrate(fakeNav, 'ring_normal', true) && Array.isArray(lastPattern) && (lastPattern as number[]).length === 3, 'vibrate must send the ring pattern');
expect(!vibrate(fakeNav, 'scare', false), 'vibrate must respect the disabled setting');
lastPattern = null;
expect(!vibrate({}, 'ring_normal', true), 'vibrate without API must return false');
const refusingNav: VibrationNavigator = { vibrate: () => false };
expect(!vibrate(refusingNav, 'pickup', true), 'vibrate must report refusal');
const throwingNav: VibrationNavigator = {
  vibrate: () => {
    throw new Error('denied');
  },
};
expect(!vibrate(throwingNav, 'pickup', true), 'vibrate must catch exceptions');
stopVibration(fakeNav);
expect(lastPattern === 0, 'stopVibration must cancel with 0');
expect(vibrationKindForRing('urgent') === 'ring_urgent' && vibrationKindForRing('odd') === 'ring_odd' && vibrationKindForRing('impossible') === 'ring_impossible' && vibrationKindForRing('normal') === 'ring_normal', 'ring vibration mapping broken');
expect(Object.values(VIBRATION_PATTERNS).every((p) => p.length > 0), 'vibration patterns must not be empty');
ok(`${Object.keys(VIBRATION_PATTERNS).length} vibration patterns; API guard, refusal, exception and disable handled`);

// ── settings / options ──────────────────────────────────────────────────────

expect(DEFAULT_SETTINGS.ambience === 0.65 && DEFAULT_SETTINGS.muted === false && DEFAULT_SETTINGS.reducedAudio === false, 'new audio defaults mismatch');
expect(DEFAULT_SETTINGS.newPlayer === true && DEFAULT_SETTINGS.vibration === true, 'new player / vibration must default on');
const legacy = normalizeSettings({ master: 0.4, music: 0.3, crt: false, quality: 'low', textSize: 'l' } as Partial<Settings>);
expect(legacy.master === 0.4 && legacy.music === 0.3 && legacy.crt === false && legacy.quality === 'low' && legacy.textSize === 'l', 'old preferences must be kept');
expect(legacy.ambience === 0.65 && legacy.muted === false && legacy.reducedAudio === false && legacy.newPlayer === true && legacy.vibration === true, 'missing v4.2 settings must take defaults');
const coarseDefault = normalizeSettings(null, { coarse: true });
expect(coarseDefault.reducedAudio === true, 'first launch on coarse pointer should enable reduced audio');
const coarseExplicit = normalizeSettings({ reducedAudio: false }, { coarse: true });
expect(coarseExplicit.reducedAudio === false, 'explicit reducedAudio=false must be preserved on mobile');
const fineDefault = normalizeSettings(undefined, { coarse: false });
expect(fineDefault.reducedAudio === false, 'desktop default must keep full audio');
const sanitized = normalizeSettings({ master: 4, music: -2, ambience: 'oops' as unknown as number, sfx: Number.NaN, muted: 'yes' as unknown as boolean, quality: 'ultra' as unknown as 'high', textSpeed: 9 } as Partial<Settings>);
expect(sanitized.master === 1 && sanitized.music === 0 && sanitized.sfx === DEFAULT_SETTINGS.sfx, 'invalid volumes must fall back or clamp');
expect(sanitized.ambience === DEFAULT_SETTINGS.ambience && sanitized.muted === false, 'invalid ambience/muted must fall back');
expect(sanitized.quality === 'high' && sanitized.textSpeed === 2, 'invalid quality/text speed must normalize');
ok('settings: legacy merge, new fields, coarse default, explicit override, clamping and sanitization');

// ── help / new-player mode ──────────────────────────────────────────────────

for (const id of ['operator', 'desk', 'ring', 'call', 'carnet', 'computer', 'convo', 'inspect', 'doc', 'report']) {
  expect(!!CONTEXT_HELP[id], `missing contextual help '${id}'`);
  expect(!!CONTEXT_HELP[id]?.text && CONTEXT_HELP[id].text.length > 40, `help '${id}' is too short`);
}
expect(OPERATOR_GUIDE.steps.length >= 5 && OPERATOR_GUIDE.tips.length >= 3, 'operator guide needs 5 steps and 3 tips');
expect(OPERATOR_GUIDE.steps.some((s) => /fiche 911/i.test(s.t)), 'operator guide must explain the 911 report');
expect(helpKey('ring') === 'help:ring', 'helpKey format mismatch');
expect(shouldShowHelp({}, 'ring', true), 'first use must show help in new-player mode');
expect(shouldShowHelp({ 'help:other': true }, 'ring', true), 'help for another id must not block this one');
expect(!shouldShowHelp({ 'help:ring': true }, 'ring', true), 'help must show only once');
expect(!shouldShowHelp({}, 'ring', false), 'help must stay off when new-player mode is off');
expect(!shouldShowHelp({}, 'unknown', true), 'unknown help ids must not show');
ok(`operator guide (${OPERATOR_GUIDE.steps.length} steps) + ${Object.keys(CONTEXT_HELP).length} contextual tips; first-use-only rules tested`);

// ── save / restore ──────────────────────────────────────────────────────────

function makeState(slot: number) {
  const s = newGame(slot, DEFAULT_SETTINGS);
  s.night = 3;
  s.beat = 2;
  s.clock = 145;
  s.stress = 62;
  s.flags.__room = 'archives';
  s.flags['convo:ines_mere'] = true;
  s.flags['call_done:n2_c10'] = true;
  s.flags['help:ring'] = true;
  s.clues = ['suture_2011', 'enfant_2011'];
  s.docs = ['dossier_voss'];
  s.mails = ['mail_ines_mere'];
  s.rooms = ['salle', 'couloir', 'archives'];
  s.relations.ines = 2;
  s.reports.push({
    id: 'R1',
    callId: 'n1_c10',
    night: 1,
    clock: '22:14',
    category: 'Détresse',
    anomaly: true,
    transferred: true,
    note: 'Test',
  });
  s.notes.push('note');
  return s;
}

const s1 = makeState(0);
const rec1 = makeRecord(s1);
expect(rec1.schema === SAVE_SCHEMA && rec1.meta.slot === 0 && rec1.meta.night === 3, 'save record meta mismatch');
expect(verifyRecord(rec1), 'fresh save record must verify');
expect(rec1.state !== s1, 'makeRecord must deep-copy the state');
const restored = restoreState(rec1);
expect(restored.night === 3 && restored.beat === 2 && restored.clock === 145 && restored.flags.__room === 'archives', 'restore lost core progress');
expect(restored.flags['convo:ines_mere'] === true && restored.flags['help:ring'] === true, 'restore lost flags');
expect(restored.clues.join(',') === 'suture_2011,enfant_2011' && restored.docs[0] === 'dossier_voss' && restored.mails[0] === 'mail_ines_mere', 'restore lost collections');
expect(restored.reports.length === 1 && restored.reports[0].callId === 'n1_c10' && restored.relations.ines === 2 && restored.stress === 62, 'restore lost reports/relations/stress');
expect(restored.lastSavedAt === rec1.state.lastSavedAt, 'restore lost lastSavedAt');

const tampered: SaveRecord = JSON.parse(JSON.stringify(rec1));
tampered.state.night = 6;
expect(!verifyRecord(tampered), 'tampered save must fail checksum');
const tamperedClue: SaveRecord = JSON.parse(JSON.stringify(rec1));
tamperedClue.state.clues.push('injected');
expect(!verifyRecord(tamperedClue), 'tampered clues must fail checksum');
expect(!verifyRecord(null) && !verifyRecord({} as SaveRecord), 'empty records must be rejected');
expect(!validateState({ ...s1, night: 8 }), 'night 8 must be rejected');
expect(!validateState({ ...s1, night: 0 }), 'night 0 must be rejected');
expect(!validateState({ ...s1, flags: null }), 'missing flags must be rejected');
const noSlot: Record<string, unknown> = { ...s1 };
delete noSlot.slot;
expect(!validateState(noSlot), 'missing slot must be rejected');
expect(!validateState({ ...s1, clues: 'nope' }), 'non-array clues must be rejected');

// Legacy v4.1 save: readable, without checksum and missing recent optional fields.
const legacyState: Record<string, unknown> = JSON.parse(JSON.stringify(s1));
delete legacyState.docs;
delete legacyState.mails;
delete legacyState.notes;
delete legacyState.seen;
delete legacyState.endings;
delete legacyState.playerName;
const legacyRecord = { schema: 1, meta: rec1.meta, state: legacyState } as unknown as SaveRecord;
expect(verifyRecord(legacyRecord), 'legacy save without checksum must stay readable');
const legacyRestored = restoreState(legacyRecord);
expect(Array.isArray(legacyRestored.docs) && Array.isArray(legacyRestored.mails) && legacyRestored.playerName === 'Léo', 'legacy save normalization failed');
expect(legacyRestored.night === 3 && legacyRestored.clues.length === 2 && legacyRestored.flags.__room === 'archives', 'legacy save lost progress');
expect(normalizeLoadedState(s1).flags['convo:ines_mere'] === true, 'state normalization must keep flags');

// Newest valid record wins, corrupt newer copy is skipped.
const newer = makeRecord({ ...makeState(0), beat: 4 });
newer.meta.savedAt = (rec1.meta.savedAt ?? 0) + 5000;
const older = makeRecord({ ...makeState(0), beat: 1 });
older.meta.savedAt = (rec1.meta.savedAt ?? 0) + 1000;
const corrupt: SaveRecord = JSON.parse(JSON.stringify(newer));
corrupt.state.beat = 99;
expect(pickValidRecord([rec1, corrupt, newer, older])?.state.beat === 4, 'pickValidRecord must prefer the newest valid record');
expect(pickValidRecord([corrupt, tampered]) === null, 'pickValidRecord must return null when everything is corrupt');

// localStorage mirror fallback (no IndexedDB in Node).
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'window', { value: {}, configurable: true, writable: true });
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  },
  configurable: true,
  writable: true,
});

async function asyncSaveChecks(): Promise<void> {
  const savedState = makeState(0);
  expect(SaveSystem.saveLocal(savedState), 'saveLocal must succeed with localStorage');
  const loaded = await SaveSystem.load(0);
  expect(!!loaded && loaded.night === 3 && loaded.beat === 2 && loaded.flags.__room === 'archives' && loaded.clues.length === 2, 'SaveSystem.load must restore from localStorage mirror');
  savedState.beat = 5;
  savedState.night = 4;
  const loadedAgain = await SaveSystem.load(0);
  expect(!!loadedAgain && loadedAgain.beat === 2 && loadedAgain.night === 3, 'saved snapshot must not mutate with live state');

  expect(await SaveSystem.save(savedState), 'SaveSystem.save must fall back to localStorage without IndexedDB');
  const loadedNew = await SaveSystem.load(0);
  expect(!!loadedNew && loadedNew.beat === 5 && loadedNew.night === 4, 'SaveSystem.save/load roundtrip lost progress');

  const s2 = makeState(2);
  await new Promise((r) => setTimeout(r, 6));
  SaveSystem.saveLocal(s2);
  const metas = await SaveSystem.list();
  expect(metas.some((m) => m.slot === 0) && metas.some((m) => m.slot === 2), 'SaveSystem.list must expose both slots');
  const latest = await SaveSystem.latest();
  expect(!!latest && latest.slot === 2, 'SaveSystem.latest must pick the newest save');
  await SaveSystem.remove(2);
  expect((await SaveSystem.list()).every((m) => m.slot !== 2), 'SaveSystem.remove must delete the save');

  // Corrupt mirror: load returns null instead of a broken state.
  const key = 'tlc.save.0';
  const raw = JSON.parse(store.get(key) ?? '{}') as SaveRecord;
  raw.state.night = 1;
  store.set(key, JSON.stringify(raw));
  expect((await SaveSystem.load(0)) === null, 'corrupt checksum must make load return null');
  store.delete(key);
  await SaveSystem.remove(0);
}

async function main(): Promise<void> {
  await asyncSaveChecks();
  ok('saves: checksummed roundtrip, tamper rejection, legacy save normalization, newest-valid selection, localStorage fallback, latest/remove');

  // ── static wiring checks ─────────────────────────────────────────────────
  const audioSrc = readFileSync('src/core/audio.ts', 'utf8');
  const deskSrc = readFileSync('src/ui/desk.ts', 'utf8');
  const sceneSrc = readFileSync('src/world/scene.ts', 'utf8');
  const appSrc = readFileSync('src/ui/app.ts', 'utf8');
  const menuSrc = readFileSync('src/ui/menu.ts', 'utf8');
  const wiring: Array<[boolean, string]> = [
    [audioSrc.includes('MUSIC_LOOPS') && audioSrc.includes('startLoop'), 'audio.ts: composed loops are not scheduled'],
    [audioSrc.includes('startLineNoise') && audioSrc.includes('stopLineNoise'), 'audio.ts: line noise missing'],
    [audioSrc.includes('heartbeatInterval(level, this.entityProximity)'), 'audio.ts: heartbeat is not driven by proximity'],
    [audioSrc.includes('vibrate(navigator, vibrationKindForRing(m)'), 'audio.ts: ring does not trigger haptics'],
    [audioSrc.includes('effectiveBusGains(this.settings)'), 'audio.ts: bus gains not applied'],
    [audioSrc.includes('buildNightLayers') && audioSrc.includes('nightAudioSpec'), 'audio.ts: per-night layers missing'],
    [audioSrc.includes('debugState()'), 'audio.ts: debugState missing'],
    [deskSrc.includes('ringModeForTone(def.tone)'), 'desk.ts: ring mode not taken from call tone'],
    [deskSrc.includes('Audio.startLineNoise(ringModeForTone(def.tone))'), 'desk.ts: line noise not started on answer'],
    [deskSrc.includes("Audio.sfx('drawer')"), 'desk.ts: drawer sound not triggered'],
    [deskSrc.includes("this.rt.help('ring')") && deskSrc.includes("this.rt.help('call')"), 'desk.ts: first-use tips not called'],
    [sceneSrc.includes('setEntityProximity'), 'scene.ts: silhouette proximity not sent to audio'],
    [sceneSrc.includes('stepSoundFor(this.built.floor)'), 'scene.ts: footsteps not mapped to floor'],
    [sceneSrc.includes('trackPerformance') && sceneSrc.includes('perfStats'), 'scene.ts: performance governor missing'],
    [appSrc.includes('Audio.setNight(s.night)') && appSrc.includes('Audio.setNight(1)'), 'app.ts: setNight not called on sessions/boot'],
    [appSrc.includes('showOperatorGuide') && appSrc.includes('helpTip(id'), 'app.ts: operator guide / help tip missing'],
    [appSrc.includes('SaveSystem.saveLocal(this._state)') && appSrc.includes("addEventListener('beforeunload', flush)"), 'app.ts: synchronous save flush missing'],
    [appSrc.includes('__TLC_AUDIO__'), 'app.ts: DEV audio handle missing'],
    [menuSrc.includes("slider('Ambiance', 'ambience'") && menuSrc.includes("toggleRow('Couper tout le son'") && menuSrc.includes("toggleRow('Audio réduit (mobile)'"), 'menu.ts: audio settings rows missing'],
    [menuSrc.includes("toggleRow('Vibrations du téléphone'") && menuSrc.includes("toggleRow('Mode nouveau joueur'") && menuSrc.includes('onGuide'), 'menu.ts: vibration/new player/guide entries missing'],
  ];
  for (const [cond, msg] of wiring) expect(cond, msg);
  ok(`${wiring.length} wiring checks across audio, desk, scene, app and menu`);

  if (problems.length) {
    console.error(`\n${problems.length} problem(s):`);
    for (const p of problems) console.error(`  ✗ ${p}`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll ${checks.length} v4.2 check groups passed.`);
    for (const c of checks) console.log(`  ✓ ${c}`);
  }
}

void main();
