/**
 * Data + progression checks for THE LAST CALL.
 * Run with: npm run validate
 *
 * The script does not touch the browser. It walks every call, conversation,
 * door, room and night in order, then plays the whole game with the same
 * effects the UI applies, so broken ids, unreachable goals and dead ends fail
 * here before a player meets them.
 */
import { OUTGOING_NUMBERS } from '../src/data/outgoing';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CALLS,
  CINEMATICS,
  CONVOS,
  DOCS,
  ENDINGS,
  MAILS,
  MONITOR_LINES,
  NIGHTS,
  RECORDINGS,
  COMPARE_PAIRS,
  INTERLUDES,
  INTERLUDE_ORDER,
} from '../src/data/index';
import { CLUES, SECRET_REQUIRED } from '../src/data/clues';
import { SECOND_LAYERS } from '../src/data/second-listen';
import { NIGHT11_CALLS } from '../src/data/night11';
import { NIGHT13_CALLS } from '../src/data/night13';
import { DEDUCTIONS } from '../src/data/deductions';
import { getConvoFor } from '../src/data/convos';
import { availableEndingIds, echoZeroUnlocked, ECHO_ZERO_FLAGS, OPTIONAL_CALL_CLUES } from '../src/data/endings';
import { INSPECT_IDS, getInspect } from '../src/data/inspect';
import { ROOMS } from '../src/world/rooms';
import { applyEffect, choiceAvailable, DEFAULT_SETTINGS, goalDone, newGame, unlockedRooms } from '../src/core/state';
import type { CallDef, Choice, Effect, GameState, Goal, NightDef } from '../src/core/types';

const problems: string[] = [];
const warnings: string[] = [];
const checks: string[] = [];

function fail(message: string): void {
  problems.push(message);
}
function warn(message: string): void {
  warnings.push(message);
}
function ok(message: string): void {
  checks.push(message);
}

function checkEffect(effect: Effect | undefined, where: string): void {
  if (!effect) return;
  for (const id of effect.clue ? (Array.isArray(effect.clue) ? effect.clue : [effect.clue]) : []) {
    if (!CLUES[id]) fail(`${where}: unknown clue "${id}"`);
  }
  for (const id of effect.doc ? (Array.isArray(effect.doc) ? effect.doc : [effect.doc]) : []) {
    if (!DOCS[id]) fail(`${where}: unknown document "${id}"`);
  }
  for (const id of effect.recording ? (Array.isArray(effect.recording) ? effect.recording : [effect.recording]) : []) {
    if (!RECORDINGS[id]) fail(`${where}: unknown recording "${id}"`);
  }
  for (const id of effect.line ? (Array.isArray(effect.line) ? effect.line : [effect.line]) : []) {
    if (!MONITOR_LINES.some((l) => l.id === id)) fail(`${where}: unknown monitor line "${id}"`);
  }
  for (const id of effect.room ? (Array.isArray(effect.room) ? effect.room : [effect.room]) : []) {
    if (!ROOMS[id]) fail(`${where}: unknown room "${id}"`);
  }
}

// ── calls ───────────────────────────────────────────────────────────────────

const usedCalls = new Set<string>();
const ambientCalls = new Set<string>();

for (const night of NIGHTS) {
  for (const id of night.ambient) ambientCalls.add(id);
  for (const beat of night.beats) if (beat.kind === 'call') usedCalls.add(beat.id);
}

const terminal = (node: { end?: boolean; next?: string; choices?: unknown[] }): boolean =>
  !!node.end || (!node.next && !(node.choices && node.choices.length));

for (const [id, call] of Object.entries(CALLS)) {
  if (call.id !== id) fail(`Call key ${id} != id ${call.id}`);
  if (!Number.isInteger(call.night) || call.night < 1 || call.night > 7) fail(`${id}: bad night ${call.night}`);
  if (!usedCalls.has(id) && !ambientCalls.has(id) && !call.bonus) warn(`${id}: call never scheduled`);
  const ids = new Set<string>();
  for (const node of call.nodes) {
    if (ids.has(node.id)) fail(`${id}: duplicate node "${node.id}"`);
    ids.add(node.id);
    if (!node.lines.length) fail(`${id}/${node.id}: node has no lines`);
    checkEffect(node.effect, `${id}/${node.id}`);
    for (const choice of node.choices ?? []) {
      if (choice.effect) checkEffect(choice.effect, `${id}/${node.id} choice "${choice.label}"`);
    }
  }
  if (!ids.has(call.start)) {
    fail(`${id}: start node "${call.start}" missing`);
    continue;
  }
  for (const node of call.nodes) {
    if (node.next && !ids.has(node.next)) fail(`${id}/${node.id}: next "${node.next}" missing`);
    if (node.timeoutNext && !ids.has(node.timeoutNext)) fail(`${id}/${node.id}: timeoutNext "${node.timeoutNext}" missing`);
    for (const choice of node.choices ?? []) {
      if (choice.next && !ids.has(choice.next)) fail(`${id}/${node.id}: choice next "${choice.next}" missing`);
    }
  }
  // Every node must be able to reach a terminal node.
  const nextOf = (nodeId: string): string[] => {
    const node = call.nodes.find((n) => n.id === nodeId);
    if (!node) return [];
    const out: string[] = [];
    if (node.next) out.push(node.next);
    if (node.timeoutNext) out.push(node.timeoutNext);
    for (const c of node.choices ?? []) if (c.next) out.push(c.next);
    return out;
  };
  const seen = new Set<string>();
  const stack = [call.start];
  let ends = 0;
  while (stack.length) {
    const nodeId = stack.pop()!;
    if (seen.has(nodeId)) continue;
    seen.add(nodeId);
    const node = call.nodes.find((n) => n.id === nodeId)!;
    if (terminal(node)) ends++;
    for (const next of nextOf(nodeId)) stack.push(next);
  }
  if (ends === 0) fail(`${id}: no reachable ending node`);
  for (const node of call.nodes) if (!seen.has(node.id)) warn(`${id}/${node.id}: unreachable node`);
}

// ── cinematic ───────────────────────────────────────────────────────────────

const usedCines = new Set<string>(['n5_mirror']);
for (const night of NIGHTS) for (const beat of night.beats) if (beat.kind === 'cine') usedCines.add(beat.id);
for (const [id, cine] of Object.entries(CINEMATICS)) {
  if (cine.id !== id) fail(`Cinematic key ${id} != id ${cine.id}`);
  if (!cine.scenes.length) fail(`${id}: no scenes`);
  // prologue_2011 is played by PrologueView before night 1, not by a night beat.
  if (!usedCines.has(id) && id !== 'prologue_2011') warn(`${id}: cinematic never scheduled`);
  checkEffect(cine.effect, `cine ${id}`);
  for (const scene of cine.scenes) {
    if (!scene.text.trim()) fail(`${id}: empty scene text`);
    if (scene.art) {
      const path = resolve(process.cwd(), 'public', scene.art);
      if (!existsSync(path)) fail(`${id}: missing art "${scene.art}"`);
    }
  }
}

// ── conversations ───────────────────────────────────────────────────────────

for (const [id, convo] of Object.entries(CONVOS)) {
  if (convo.id !== id) fail(`Convo key ${id} != id ${convo.id}`);
  const ids = new Set(convo.nodes.map((n) => n.id));
  if (!ids.has(convo.start)) {
    fail(`convo ${id}: start "${convo.start}" missing`);
    continue;
  }
  for (const node of convo.nodes) {
    checkEffect(node.effect, `convo ${id}/${node.id}`);
    if (node.next && !ids.has(node.next)) fail(`convo ${id}/${node.id}: next "${node.next}" missing`);
    for (const c of node.choices ?? []) {
      checkEffect(c.effect, `convo ${id}/${node.id} choice "${c.label}"`);
      if (c.next && !ids.has(c.next)) fail(`convo ${id}/${node.id}: choice next "${c.next}" missing`);
      if (c.requires?.clue && !CLUES[c.requires.clue]) fail(`convo ${id}/${node.id}: choice requires unknown clue "${c.requires.clue}"`);
      for (const rel of [c.requires?.minRelation, c.requires?.maxRelation]) {
        if (rel && !['ines', 'sonia', 'kessler'].includes(rel.who)) fail(`convo ${id}/${node.id}: choice requires bad relation "${rel.who}"`);
      }
    }
  }
  // Reachability and terminal.
  const seen = new Set<string>();
  const stack = [convo.start];
  let ends = 0;
  while (stack.length) {
    const nodeId = stack.pop()!;
    if (seen.has(nodeId)) continue;
    seen.add(nodeId);
    const node = convo.nodes.find((n) => n.id === nodeId);
    if (!node) continue;
    const outs: string[] = [];
    if (node.next) outs.push(node.next);
    for (const c of node.choices ?? []) if (c.next) outs.push(c.next);
    if (terminal(node)) ends++;
    stack.push(...outs);
  }
  if (!ends) fail(`convo ${id}: no reachable end`);
  for (const node of convo.nodes) if (!seen.has(node.id)) warn(`convo ${id}/${node.id}: unreachable node`);
}

// ── archives ────────────────────────────────────────────────────────────────

for (const [id, rec] of Object.entries(RECORDINGS)) {
  if (rec.id !== id) fail(`Recording key ${id} != id ${rec.id}`);
  if (rec.night < 1 || rec.night > 11) fail(`rec ${id}: bad night`);
  if (!rec.lines.length) fail(`rec ${id}: no lines`);
  if (rec.clue && !CLUES[rec.clue]) fail(`rec ${id}: unknown clue "${rec.clue}"`);
}

for (const [id, doc] of Object.entries(DOCS)) {
  if (doc.id !== id) fail(`Doc key ${id} != id ${doc.id}`);
  if (!['dossiers', 'archives', 'rh', 'technique'].includes(doc.folder)) fail(`doc ${id}: bad folder`);
  if (doc.clue && !CLUES[doc.clue]) fail(`doc ${id}: unknown clue "${doc.clue}"`);
  checkEffect(doc.effect, `doc ${id}`);
  if (doc.night < 1 || doc.night > 7) fail(`doc ${id}: bad night`);
}

for (const [id, mail] of Object.entries(MAILS)) {
  if (mail.id !== id) fail(`Mail key ${id} != id ${mail.id}`);
  if (mail.clue && !CLUES[mail.clue]) fail(`mail ${id}: unknown clue "${mail.clue}"`);
}

for (const line of MONITOR_LINES) {
  if (line.clue && !CLUES[line.clue]) fail(`line ${line.id}: unknown clue "${line.clue}"`);
  if (!line.transcript.length) fail(`line ${line.id}: empty transcript`);
}

for (const pair of COMPARE_PAIRS) {
  if (!RECORDINGS[pair.a]) fail(`compare pair: unknown "${pair.a}"`);
  if (!RECORDINGS[pair.b]) fail(`compare pair: unknown "${pair.b}"`);
  if (pair.clue && !CLUES[pair.clue]) fail(`compare pair: unknown clue "${pair.clue}"`);
}

for (const id of SECRET_REQUIRED) if (!CLUES[id]) fail(`SECRET_REQUIRED has unknown clue "${id}"`);

// v4.1 — conditional deductions and new content coverage.
for (const d of DEDUCTIONS) {
  if (!CLUES[d.a]) fail(`deduction ${d.id}: unknown clue "${d.a}"`);
  if (!CLUES[d.b]) fail(`deduction ${d.id}: unknown clue "${d.b}"`);
  if (d.requires?.clue && !CLUES[d.requires.clue]) fail(`deduction ${d.id}: unknown required clue "${d.requires.clue}"`);
}
const conditionalDeductions = DEDUCTIONS.filter((d) => d.requires && (d.requires.flag || d.requires.clue || d.requires.notFlag));
if (conditionalDeductions.length < 3) fail(`expected at least 3 conditional deductions, got ${conditionalDeductions.length}`);
const extraCallIds = ['n1_c10', 'n2_c10', 'n3_c10', 'n4_c10', 'n5_c10', 'n6_c10'];
for (const id of extraCallIds) {
  const call = CALLS[id];
  if (!call) fail(`missing v4.1 call ${id}`);
  else if (!usedCalls.has(id)) fail(`v4.1 call ${id} is never scheduled in a night`);
  else if (!call.requiresReport) warn(`v4.1 call ${id} has no 911 report`);
}
if (Object.keys(CALLS).length < 46) fail(`expected at least 46 calls, got ${Object.keys(CALLS).length}`);
if (Object.keys(CINEMATICS).length < 24) fail(`expected at least 24 cinematics, got ${Object.keys(CINEMATICS).length}`);
if (Object.keys(CLUES).length < 33) fail(`expected at least 33 clues, got ${Object.keys(CLUES).length}`);

// v4.1 — the four new character scenes must be reachable by the selector.
const convoProbes: Array<{ who: string; night: number; expected: string; setup?: (s: GameState) => void }> = [
  { who: 'ines', night: 3, expected: 'ines_mere' },
  { who: 'sonia', night: 4, expected: 'sonia_n4' },
  { who: 'kessler', night: 4, expected: 'kessler_2011', setup: (s) => { if (!s.clues.includes('suture_2011')) s.clues.push('suture_2011'); } },
  { who: 'ilya', night: 6, expected: 'ilya_apres', setup: (s) => { s.flags['convo:ilya_n6'] = true; } },
];
for (const probe of convoProbes) {
  if (!CONVOS[probe.expected]) {
    fail(`missing v4.1 conversation ${probe.expected}`);
    continue;
  }
  const ps = newGame(1, DEFAULT_SETTINGS);
  ps.night = probe.night;
  probe.setup?.(ps);
  const picked = getConvoFor(probe.who, ps);
  if (picked !== probe.expected) fail(`conversation selector for ${probe.who} night ${probe.night}: expected ${probe.expected}, got ${picked}`);
}
for (const mailId of ['mail_ines_mere', 'mail_sonia_cam', 'mail_kessler_2011', 'mail_ilya_maelle']) {
  if (!MAILS[mailId]) fail(`missing v4.1 mail ${mailId}`);
}

// ── nights ──────────────────────────────────────────────────────────────────

if (NIGHTS.length !== 7) fail(`Expected 7 nights, got ${NIGHTS.length}`);
NIGHTS.forEach((night, index) => {
  if (night.night !== index + 1) fail(`Night ${index + 1} has number ${night.night}`);
  if (!night.briefing.length) warn(`Night ${night.night}: no briefing`);
  for (const beat of night.beats) {
    if (beat.kind === 'call' && !CALLS[beat.id]) fail(`Night ${night.night}: unknown call "${beat.id}"`);
    if (beat.kind === 'cine' && !CINEMATICS[beat.id]) fail(`Night ${night.night}: unknown cinematic "${beat.id}"`);
    if (beat.kind === 'explore') {
      const g = beat.goal;
      if (g.type === 'doc' && !DOCS[g.value]) fail(`Night ${night.night}: goal doc "${g.value}" missing`);
      if (g.type === 'recording' && !RECORDINGS[g.value]) fail(`Night ${night.night}: goal recording "${g.value}" missing`);
      if (g.type === 'line' && !MONITOR_LINES.some((l) => l.id === g.value)) fail(`Night ${night.night}: goal line "${g.value}" missing`);
      if (g.type === 'visit' && !ROOMS[g.value]) fail(`Night ${night.night}: goal room "${g.value}" missing`);
      if (g.type === 'convo' && !['ines', 'sonia', 'kessler', 'ilya'].includes(g.value)) fail(`Night ${night.night}: goal convo "${g.value}" unknown`);
    }
  }
});

// ── rooms: grid, spawn, doors, reachability ─────────────────────────────────

const W = 26;
const H = 15;

interface Cell {
  x: number;
  y: number;
}

function walkable(roomId: string, x: number, y: number): boolean {
  const room = ROOMS[roomId];
  if (!room) return false;
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  if (room.grid[y][x] === '#') return false;
  for (const p of room.props) {
    if (!p.solid) continue;
    const x0 = Math.round(p.x - p.solid.w / 2);
    const y0 = Math.round(p.y - p.solid.h);
    if (x >= x0 && x < x0 + p.solid.w && y >= y0 && y < y0 + p.solid.h) return false;
  }
  return true;
}

function flood(roomId: string, start: Cell): Set<string> {
  const seen = new Set<string>();
  const key = (x: number, y: number) => `${x},${y}`;
  if (!walkable(roomId, start.x, start.y)) return seen;
  const stack: Cell[] = [start];
  while (stack.length) {
    const c = stack.pop()!;
    const k = key(c.x, c.y);
    if (seen.has(k)) continue;
    seen.add(k);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = c.x + dx;
      const ny = c.y + dy;
      if (walkable(roomId, nx, ny) && !seen.has(key(nx, ny))) stack.push({ x: nx, y: ny });
    }
  }
  return seen;
}

for (const room of Object.values(ROOMS)) {
  if (room.grid.length !== H || room.grid.some((r) => r.length !== W)) fail(`room ${room.id}: grid is not ${W}x${H}`);
  if (!walkable(room.id, room.spawn.x, room.spawn.y)) fail(`room ${room.id}: spawn (${room.spawn.x},${room.spawn.y}) is blocked`);
  const reach = flood(room.id, room.spawn);
  if (!reach.size) {
    fail(`room ${room.id}: spawn cannot reach anything`);
    continue;
  }
  for (const door of room.doors) {
    if (!ROOMS[door.to]) fail(`room ${room.id}: door to unknown room "${door.to}"`);
    const ax = door.x;
    const ay = door.bottom ? door.y - 1 : door.y + 1;
    if (!reach.has(`${ax},${ay}`)) fail(`room ${room.id}: door "${door.label}" approach (${ax},${ay}) is unreachable from spawn`);
    if (door.spawnX !== undefined && door.spawnY !== undefined && ROOMS[door.to]) {
      const sx = Math.round(door.spawnX);
      const sy = Math.round(door.spawnY);
      if (!walkable(door.to, sx, sy)) fail(`room ${room.id}: door "${door.label}" spawn (${door.spawnX},${door.spawnY}) in ${door.to} is blocked`);
      else {
        const targetReach = flood(door.to, { x: sx, y: sy });
        // The arrival point must reach the target room's own spawn.
        if (!targetReach.has(`${ROOMS[door.to].spawn.x},${ROOMS[door.to].spawn.y}`)) {
          fail(`room ${room.id}: door "${door.label}" spawn does not connect to ${door.to} spawn`);
        }
      }
    }
  }
  // Every hotspot needs reachable ground close enough to trigger it.
  for (const spot of room.hotspots) {
    let near = false;
    for (let y = 0; y < H && !near; y++) {
      for (let x = 0; x < W && !near; x++) {
        if (!reach.has(`${x},${y}`)) continue;
        const dx = Math.abs(x + 0.5 - spot.x);
        const dy = Math.abs(y + 0.5 - spot.y);
        if (dx <= 3 && dy <= 2.5) near = true;
      }
    }
    if (!near) fail(`room ${room.id}: hotspot "${spot.id}" has no reachable tile nearby`);
    const [kind, ...rest] = spot.action.split(':');
    const arg = rest.join(':');
    if (kind === 'doc' && !DOCS[arg]) fail(`room ${room.id}: hotspot "${spot.id}" points to missing doc "${arg}"`);
    if (kind === 'inspect' && !INSPECT_IDS.includes(arg) && !['n7_cage_marches', 'n7_toit_antenne'].includes(arg)) fail(`room ${room.id}: hotspot "${spot.id}" points to missing inspect "${arg}"`);
    if (kind === 'talk' && !['ines', 'sonia', 'kessler', 'ilya'].includes(arg)) fail(`room ${room.id}: hotspot "${spot.id}" talks to unknown "${arg}"`);
    if (kind === 'desk' && arg && !['appels', 'lignes', 'archives', 'ordinateur', 'carnet'].includes(arg)) fail(`room ${room.id}: hotspot "${spot.id}" opens bad tab "${arg}"`);
    if (!['doc', 'inspect', 'talk', 'desk', 'tech'].includes(kind)) fail(`room ${room.id}: hotspot "${spot.id}" has unknown action "${spot.action}"`);
  }
  for (const npc of room.npcs) {
    if (!['ines', 'sonia', 'kessler', 'ilya'].includes(npc.id)) fail(`room ${room.id}: unknown npc "${npc.id}"`);
  }
}

// Every pair of rooms linked by a door exists in both directions (not
// necessarily door-to-door: the return path can go through another room).
const adjacency = new Map<string, Set<string>>();
for (const room of Object.values(ROOMS)) {
  if (!adjacency.has(room.id)) adjacency.set(room.id, new Set());
  for (const door of room.doors) {
    adjacency.get(room.id)!.add(door.to);
    if (!adjacency.has(door.to)) adjacency.set(door.to, new Set());
  }
}
for (const nightNumber of [1, 2, 3, 4, 5, 6]) {
  const allowed = unlockedRooms(nightNumber);
  const start = nightNumber === 1 ? 'accueil' : 'salle';
  if (!allowed.includes(start)) fail(`night ${nightNumber}: start room "${start}" is not unlocked`);
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const id = stack.pop()!;
    for (const to of adjacency.get(id) ?? []) {
      if (!allowed.includes(to) || seen.has(to)) continue;
      seen.add(to);
      stack.push(to);
    }
  }
  for (const id of allowed) if (!seen.has(id)) fail(`night ${nightNumber}: room "${id}" cannot be reached`);
}

// ── deterministic playthrough ───────────────────────────────────────────────

const specialDocEffects: Record<string, Effect> = {
  dossier_voss: { flags: { found_consigne: true }, clue: 'voss_disparu' },
  carnet_ilya: { flags: { archive_code: true }, clue: ['anchor', 'mot_de_passe'] },
  rh_nora: { flags: { rh_nora_read: true }, clue: 'nora_vasseur' },
  lettre_leo: { clue: 'enfant_2011' },
  sonia_note: { flags: { sonia_note: true }, clue: 'sonia_carnet' },
  lettre_voss: { clue: 'lettre_ilya' },
  rapport_suture: { clue: 'preuve_suture' },
};

function readDocSim(s: GameState, id: string, skipFlagCheck = false): void {
  const doc = DOCS[id];
  if (!doc) return;
  if (!skipFlagCheck && doc.requires && !s.flags[doc.requires]) return;
  if (s.flags[`doc_read:${id}`]) return;
  s.flags[`doc_read:${id}`] = true;
  if (!s.docs.includes(id)) s.docs.push(id);
  const special = specialDocEffects[id];
  if (special) applyEffect(s, special);
  else if (doc.effect) applyEffect(s, doc.effect);
  else if (doc.clue) applyEffect(s, { clue: doc.clue });
}

type ChoicePicker = (choices: Choice[], s: GameState) => Choice | undefined;

const pickFirst: ChoicePicker = (choices, s) => choices.find((c) => choiceAvailable(c, s));
const pickSmart: ChoicePicker = (choices, s) => {
  const available = choices.filter((c) => choiceAvailable(c, s));
  if (!available.length) return undefined;
  const withClue = available.find((c) => c.effect?.clue);
  if (withClue) return withClue;
  const withFlag = available.find((c) => c.effect?.flags && Object.keys(c.effect.flags).length > 0);
  if (withFlag) return withFlag;
  return available[0];
};

function playCallSim(s: GameState, call: CallDef, picker: ChoicePicker = pickFirst): void {
  let nodeId: string | undefined = call.start;
  let guard = 0;
  while (nodeId && guard++ < 200) {
    const node = call.nodes.find((n) => n.id === nodeId);
    if (!node) break;
    applyEffect(s, node.effect);
    if (node.end) break;
    const choice = picker(node.choices ?? [], s);
    if (choice) {
      applyEffect(s, choice.effect);
      nodeId = choice.next ?? node.next;
    } else {
      nodeId = node.next;
    }
  }
  s.flags[`call_done:${call.id}`] = true;
  if (call.requiresReport && !s.reports.some((r) => r.callId === call.id)) {
    s.reports.push({
      id: `R${call.id}`,
      callId: call.id,
      night: s.night,
      clock: '00:00',
      category: 'Non-urgence / renseignement',
      anomaly: call.tone === 'odd' || call.tone === 'impossible',
      transferred: false,
      note: 'Validation automatique.',
    });
  }
}

function playConvoSim(s: GameState, id: string, picker: ChoicePicker = pickFirst): boolean {
  const convo = CONVOS[id];
  if (!convo) return false;
  let nodeId: string | undefined = convo.start;
  let guard = 0;
  while (nodeId && guard++ < 200) {
    const node = convo.nodes.find((n) => n.id === nodeId);
    if (!node) break;
    applyEffect(s, node.effect);
    if (node.end) break;
    const choice = picker(node.choices ?? [], s);
    if (choice) {
      applyEffect(s, choice.effect);
      nodeId = choice.next ?? node.next;
    } else {
      nodeId = node.next;
    }
  }
  s.flags[`convo:${id}`] = true;
  const who = convo.who;
  if (who) s.flags[`convo:${who}`] = true;
  return true;
}

function hearRecordingSim(s: GameState, id: string): void {
  const rec = RECORDINGS[id];
  if (!rec) return;
  if (rec.requires && !s.flags[rec.requires]) return;
  if (s.flags[`heard_rec:${id}`]) return;
  s.flags[`heard_rec:${id}`] = true;
  if (!s.recordings.includes(id)) s.recordings.push(id);
  applyEffect(s, { clue: rec.clue, stress: rec.clue ? 3 : 1 });
}

function hearLineSim(s: GameState, id: string): void {
  const line = MONITOR_LINES.find((l) => l.id === id);
  if (!line) return;
  if (line.requires && !s.flags[line.requires]) return;
  if (s.flags[`heard_line:${id}`]) return;
  s.flags[`heard_line:${id}`] = true;
  applyEffect(s, { clue: line.clue, stress: line.clue ? 3 : 0 });
}

/** Find a hotspot action reachable this night that sets a flag through inspection or a convo. */
function canSetFlag(s: GameState, flag: string): string | null {
  for (const room of Object.values(ROOMS)) {
    if (!unlockedRooms(s.night).includes(room.id)) continue;
    for (const spot of room.hotspots) {
      if (spot.nights && !spot.nights.includes(s.night)) continue;
      if (spot.requiresFlag && !s.flags[spot.requiresFlag]) continue;
      if (spot.hiddenByFlag && s.flags[spot.hiddenByFlag]) continue;
      if (spot.action.startsWith('inspect:')) {
        const def = getInspect(spot.action.slice('inspect:'.length), s);
        if (def.effect?.flags && flag in def.effect.flags) return `${room.id}:${spot.action}`;
      }
    }
  }
  // Night 5 mirror: the inspection is replaced by a conversation.
  for (const [id, convo] of Object.entries(CONVOS)) {
    if (convo.nodes.some((n) => n.effect?.flags && flag in n.effect.flags)) {
      if (id === 'mirror_n5' && s.night >= 5) return `convo:${id}`;
    }
  }
  return null;
}

function satisfyExplore(s: GameState, goal: Goal, picker: ChoicePicker = pickFirst): string | null {
  if (goal.room && unlockedRooms(s.night).includes(goal.room)) {
    s.flags[`visit:${goal.room}`] = true;
    s.flags.__room = goal.room;
  }
  switch (goal.type) {
    case 'visit':
      if (!unlockedRooms(s.night).includes(goal.value)) return `room ${goal.value} is locked on night ${s.night}`;
      s.flags[`visit:${goal.value}`] = true;
      s.flags.__room = goal.value;
      return goalDone(s, goal) ? null : 'visit flag not set';
    case 'doc': {
      const doc = DOCS[goal.value];
      if (!doc) return `document ${goal.value} missing`;
      if (doc.night > s.night) return `document ${goal.value} unlocks on night ${doc.night}`;
      if (doc.requires && !s.flags[doc.requires]) return `document ${goal.value} requires ${doc.requires}`;
      readDocSim(s, goal.value);
      return goalDone(s, goal) ? null : 'document effect did not set the goal';
    }
    case 'recording': {
      const rec = RECORDINGS[goal.value];
      if (!rec) return `recording ${goal.value} missing`;
      if (rec.night > s.night) return `recording ${goal.value} unlocks on night ${rec.night}`;
      if (rec.requires && !s.flags[rec.requires]) return `recording ${goal.value} requires ${rec.requires}`;
      hearRecordingSim(s, goal.value);
      return goalDone(s, goal) ? null : 'recording effect did not set the goal';
    }
    case 'line': {
      const line = MONITOR_LINES.find((l) => l.id === goal.value);
      if (!line) return `line ${goal.value} missing`;
      if (line.night > s.night) return `line ${goal.value} unlocks on night ${line.night}`;
      if (line.requires && !s.flags[line.requires]) return `line ${goal.value} requires ${line.requires}`;
      hearLineSim(s, goal.value);
      return goalDone(s, goal) ? null : 'line effect did not set the goal';
    }
    case 'convo': {
      const convoId = getConvoFor(goal.value, s);
      if (!convoId || !CONVOS[convoId]) return `no conversation for ${goal.value} on night ${s.night}`;
      playConvoSim(s, convoId, picker);
      return goalDone(s, goal) ? null : `conversation ${convoId} did not set the goal`;
    }
    case 'flag': {
      if (s.flags[goal.value]) return null;
      const source = canSetFlag(s, goal.value);
      if (!source) return `no reachable action sets flag "${goal.value}" on night ${s.night}`;
      if (source.startsWith('convo:')) playConvoSim(s, source.slice('convo:'.length), picker);
      else {
        const id = source.slice(source.indexOf('inspect:') + 'inspect:'.length);
        applyEffect(s, getInspect(id, s).effect);
      }
      return goalDone(s, goal) ? null : `action ${source} did not set flag "${goal.value}"`;
    }
    default:
      return `unknown goal type`;
  }
}

function prepareNight(s: GameState, night: NightDef): void {
  s.night = night.night;
  s.rooms = unlockedRooms(night.night);
  if (!s.rooms.includes((s.flags.__room as string) ?? '')) s.flags.__room = night.night >= 2 ? 'salle' : 'accueil';
  night.setup?.(s);
}

function finishNight(s: GameState): void {
  const prev = s.night;
  s.night += 1;
  s.beat = 0;
  s.clock = 0;
  s.goal = undefined;
  if (!s.rooms.includes('salle')) s.rooms.push('salle');
  s.flags[`after_night_${prev}`] = true;
  if (prev === 4) {
    s.flags.__room = 'salle';
    s.flags.staff_gone = true;
    for (const report of s.reports) {
      if (!report.systemEdit) report.systemEdit = 'Classé — conformité de continuité. Aucune suite.';
    }
  }
}

function readMailSim(s: GameState, id: string): void {
  const mail = MAILS[id];
  if (!mail) return;
  if (mail.night > s.night) return;
  if (mail.requires && !s.flags[mail.requires]) return;
  if (s.flags[`mail_read:${id}`]) return;
  s.flags[`mail_read:${id}`] = true;
  if (!s.mails.includes(id)) s.mails.push(id);
  if (mail.clue) applyEffect(s, { clue: mail.clue });
}

function runPlaythrough(picker: ChoicePicker): { s: GameState; endingReached: boolean; log: string[] } {
  const s = newGame(1, DEFAULT_SETTINGS);
  const log: string[] = [];
  let ending = false;
  for (const night of NIGHTS) {
    prepareNight(s, night);
    s.beat = 0;
    for (let index = 0; index < night.beats.length; index++) {
      const beat = night.beats[index];
      s.beat = index;
      const label = `night ${night.night} beat ${index + 1}/${night.beats.length} (${beat.kind})`;
      if (beat.kind === 'cine') {
        const cine = CINEMATICS[beat.id];
        if (!cine) fail(`${label}: missing cinematic`);
        else applyEffect(s, cine.effect);
      } else if (beat.kind === 'call') {
        const call = CALLS[beat.id];
        if (!call) fail(`${label}: missing call`);
        else if (call.night !== night.night) fail(`${label}: call is tagged night ${call.night}`);
        else playCallSim(s, call, picker);
      } else if (beat.kind === 'explore') {
        const error = satisfyExplore(s, beat.goal, picker);
        if (error) fail(`${label}: ${error}`);
        if (!goalDone(s, beat.goal)) fail(`${label}: goal not satisfied after the action`);
        s.goal = undefined;
        s.beat = index + 1;
      } else if (beat.kind === 'interlude' as string) {
        const ilId = (beat as { id: string }).id;
        if (!INTERLUDES[ilId]) fail(`${label}: missing interlude`);
      } else if (beat.kind === 'ending') {
        ending = true;
        s.flags.__ending = 'pending';
        s.beat = index + 1;
      }
      log.push(`${label} — ok`);
    }
    // Ambient calls are optional but all of them can be taken from the desk.
    for (const ambientId of night.ambient) {
      const call = CALLS[ambientId];
      if (!call) continue;
      if (!s.flags[`call_done:${ambientId}`]) playCallSim(s, call, picker);
    }
    if (night.night < 6) finishNight(s);
    for (const doc of Object.values(DOCS)) {
      if (doc.night <= s.night && (!doc.requires || s.flags[doc.requires])) readDocSim(s, doc.id);
    }
  }
  return { s, endingReached: ending, log };
}

// Completionist pass: read every available document, mail, recording, line,
// comparison, convo and inspection so the secret ending and all clue paths can
// be checked.
function completionistPass(s: GameState, picker: ChoicePicker): void {
  for (let pass = 0; pass < 10; pass++) {
    for (const doc of Object.values(DOCS)) {
      if (doc.night <= s.night && (!doc.requires || s.flags[doc.requires])) readDocSim(s, doc.id);
    }
    for (const rec of Object.values(RECORDINGS)) {
      if (rec.night <= s.night && (!rec.requires || s.flags[rec.requires])) hearRecordingSim(s, rec.id);
    }
    for (const line of MONITOR_LINES) {
      if (line.night <= s.night && (!line.requires || s.flags[line.requires])) hearLineSim(s, line.id);
    }
    for (const mail of Object.values(MAILS)) readMailSim(s, mail.id);
    for (const pair of COMPARE_PAIRS) {
      if (!pair.clue) continue;
      if (s.flags[`heard_rec:${pair.a}`] && s.flags[`heard_rec:${pair.b}`]) applyEffect(s, { clue: pair.clue });
    }
    for (const convo of Object.values(CONVOS)) {
      if (convo.night !== undefined && convo.night > s.night) continue;
      playConvoSim(s, convo.id, picker);
    }
    // v4.3 — completionist visit: every room unlocked on this night is entered,
    // the ambient post-it has appeared, and every inspection face / take is used.
    for (const room of Object.values(ROOMS)) {
      if (unlockedRooms(s.night).includes(room.id)) s.flags[`visit:${room.id}`] = true;
    }
    s.flags.ambient_postit = true;
    // v4.4 — la silhouette : 4 signes lus dans la semaine débloquent la ronde
    // et la compréhension, ce qui ouvre la trace froide du couloir.
    s.flags.presence_comprise = true;
    s.flags.presence_observed = true;
    s.flags.presence_read_total = 4;
    applyEffect(s, { clue: 'ronde_silhouette' });
    for (const room of Object.values(ROOMS)) {
      for (const spot of room.hotspots) {
        if (!spot.action.startsWith('inspect:')) continue;
        if (spot.nights && !spot.nights.includes(s.night)) continue;
        if (spot.requiresFlag && !s.flags[spot.requiresFlag]) continue;
        if (spot.hiddenByFlag && s.flags[spot.hiddenByFlag]) continue;
        const inspectId = spot.action.slice('inspect:'.length);
        const def = getInspect(inspectId, s);
        applyEffect(s, def.effect);
        for (const view of def.rotation ?? []) applyEffect(s, view.effect);
        if (def.take) {
          applyEffect(s, def.take.effect);
          s.flags[`taken:${inspectId}`] = true;
        }
      }
    }
  }
}

const main = runPlaythrough(pickFirst);
const state = main.s;
const playLog = main.log;
if (!main.endingReached) fail('No ending beat in night 6');
completionistPass(state, pickSmart);

const missingSecret = SECRET_REQUIRED.filter((id) => !state.clues.includes(id));
if (missingSecret.length) {
  fail(`secret ending: clues unreachable in a completionist run: ${missingSecret.join(', ')}`);
}
if (!state.flags['heard_rec:rec_2011_appel']) fail('secret ending: rec_2011_appel never heard');
if (!state.flags['ilya_found']) fail('secret ending: ilya_found never set');
if (Object.keys(ENDINGS).length !== 24) fail(`expected 24 endings (20 historiques + seconde_ecoute/aube_double v6.4 + relais_tenu/fil_repare v6.4), got ${Object.keys(ENDINGS).length}`);
for (const id of ['disconnect', 'wrongline', 'lastmessage', 'relay', 'firstword', 'taken', 'vigil', 'echo_zero']) {
  if (!ENDINGS[id]) fail(`missing ending "${id}"`);
}
for (const [id, title] of [
  ['disconnect', 'DÉCONNEXION'],
  ['wrongline', 'LA MAUVAISE LIGNE'],
  ['lastmessage', 'LE DERNIER MESSAGE'],
  ['relay', 'LE RELAIS'],
  ['firstword', 'LE PREMIER MOT'],
] as const) {
  if (ENDINGS[id]?.title !== title) fail(`historical ending "${id}" changed`);
}
if (ENDINGS.echo_zero?.title !== 'LE DERNIER APPEL') fail('v5.1 ending echo_zero title changed');
// v5.1 — six interludes, chacun placé une seule fois dans les nuits.
if (INTERLUDE_ORDER.length !== 8) fail(`expected 8 interludes, got ${INTERLUDE_ORDER.length}`);
for (const id of INTERLUDE_ORDER) if (!INTERLUDES[id]) fail(`missing interlude "${id}"`);
const beatInterludes = NIGHTS.flatMap((n) => n.beats.filter((b) => b.kind === 'interlude').map((b) => (b as { id: string }).id));
if (beatInterludes.length !== 8) fail(`expected 8 interlude beats in nights, got ${beatInterludes.length}`);
for (const id of INTERLUDE_ORDER) {
  if (beatInterludes.filter((x) => x === id).length !== 1) fail(`interlude "${id}" must appear exactly once in nights`);
}
if (new Set(beatInterludes).size !== beatInterludes.length) fail('duplicate interlude beats across nights');

// Alternate run: another set of choices, to prove that clues depend on choices
// and that several endings and conditional deductions are reachable.
const alt = runPlaythrough(pickSmart);
if (!alt.endingReached) fail('alternate run: no ending beat in night 6');
completionistPass(alt.s, pickSmart);
const reachableClueIds = new Set([...state.clues, ...alt.s.clues]);
const reachableClues = Object.keys(CLUES).filter((id) => reachableClueIds.has(id));
if (reachableClues.length < 31) {
  fail(`only ${reachableClues.length} clues reachable across two runs (need at least 31)`);
}
const baseEndings = availableEndingIds(newGame(1, DEFAULT_SETTINGS));
const fullEndings = availableEndingIds(state);
if (baseEndings.length < 4) fail(`only ${baseEndings.length} base endings available`);
if (fullEndings.length < 5) fail(`only ${fullEndings.length} endings reachable (need 5)`);
if (!fullEndings.includes('firstword')) fail('secret ending firstword not reachable in completionist run');
if (!fullEndings.includes('vigil')) fail('hidden v4.4 ending vigil not reachable in completionist run');
// v5.1 — la 8e fin exige les 5 appels optionnels écoutés, leurs 5 indices,
// la fin secrète et la silhouette comprise : jamais disponible sur une partie neuve.
if (!fullEndings.includes('echo_zero')) fail('v5.1 hidden ending echo_zero not reachable in completionist run');
if (availableEndingIds(newGame(1, DEFAULT_SETTINGS)).includes('echo_zero')) fail('echo_zero must stay locked on a fresh game');
if (!OPTIONAL_CALL_CLUES.every((c) => state.clues.includes(c))) fail('optional call clues missing in completionist run');
if (!ECHO_ZERO_FLAGS.every((f) => !!state.flags[f])) fail('optional call listen flags missing in completionist run');
for (const id of OPTIONAL_CALL_CLUES) {
  const probe = { ...state, clues: state.clues.filter((c) => c !== id) };
  if (echoZeroUnlocked(probe)) fail(`echo_zero must stay locked without optional clue ${id}`);
}
for (const f of ECHO_ZERO_FLAGS) {
  const probe = { ...state, flags: { ...state.flags, [f]: false } };
  if (echoZeroUnlocked(probe)) fail(`echo_zero must stay locked without flag ${f}`);
}
const noVigil = { ...state, flags: { ...state.flags, presence_observed: false } };
if (echoZeroUnlocked(noVigil)) fail('echo_zero must stay locked without hiddenEndingUnlocked');
const winningProbe = { ...state, flags: { ...state.flags, presence_emprise: 4 } };
if (!availableEndingIds(winningProbe).includes('taken')) fail('bad v4.4 ending taken not unlockable at emprise 4');
for (const id of fullEndings) if (!ENDINGS[id]) fail(`available ending "${id}" missing from ENDINGS`);
const triggeredConditional = conditionalDeductions.filter((d) => {
  if (!reachableClueIds.has(d.a) || !reachableClueIds.has(d.b)) return false;
  const req = { label: '', requires: d.requires };
  return choiceAvailable(req, state) || choiceAvailable(req, alt.s);
});
if (triggeredConditional.length < 3) {
  fail(`only ${triggeredConditional.length} conditional deductions reachable across two runs (need at least 3)`);
}

// ── clue sources ────────────────────────────────────────────────────────────

const clueSources = new Map<string, string[]>();
const noteClue = (id: string | undefined, where: string): void => {
  if (!id) return;
  const list = clueSources.get(id) ?? [];
  list.push(where);
  clueSources.set(id, list);
};
const scanEffectClues = (effect: Effect | undefined, where: string): void => {
  if (!effect?.clue) return;
  for (const id of Array.isArray(effect.clue) ? effect.clue : [effect.clue]) noteClue(id, where);
};
for (const call of Object.values(CALLS)) {
  for (const node of call.nodes) {
    scanEffectClues(node.effect, `call ${call.id}/${node.id}`);
    for (const c of node.choices ?? []) scanEffectClues(c.effect, `call ${call.id}/${node.id} choice`);
  }
}
for (const convo of Object.values(CONVOS)) {
  for (const node of convo.nodes) {
    scanEffectClues(node.effect, `convo ${convo.id}/${node.id}`);
    for (const c of node.choices ?? []) scanEffectClues(c.effect, `convo ${convo.id}/${node.id} choice`);
  }
}
for (const doc of Object.values(DOCS)) {
  scanEffectClues(doc.effect, `doc ${doc.id}`);
  noteClue(doc.clue, `doc ${doc.id}`);
}
for (const cine of Object.values(CINEMATICS)) scanEffectClues(cine.effect, `cinematic ${cine.id}`);
for (const doc of Object.keys(specialDocEffects)) {
  scanEffectClues(specialDocEffects[doc], `doc ${doc} (read)`);
}
for (const rec of Object.values(RECORDINGS)) noteClue(rec.clue, `recording ${rec.id}`);
for (const line of MONITOR_LINES) noteClue(line.clue, `line ${line.id}`);
for (const mail of Object.values(MAILS)) noteClue(mail.clue, `mail ${mail.id}`);
for (const pair of COMPARE_PAIRS) noteClue(pair.clue, `compare ${pair.a}/${pair.b}`);
for (const inspectId of INSPECT_IDS) {
  for (const [nightProbe, label] of [[1, 'night 1'], [5, 'night 5']] as [number, string][]) {
    const def = getInspect(inspectId, { ...state, night: nightProbe });
    scanEffectClues(def.effect, `inspect ${inspectId} (${label})`);
    for (const view of def.rotation ?? []) scanEffectClues(view.effect, `inspect ${inspectId}/${view.label} (${label})`);
    scanEffectClues(def.take?.effect, `inspect ${inspectId}/take (${label})`);
  }
}
// v6.0 — indices de la nuit 11 « La dernière nuit ».
for (const call of NIGHT11_CALLS) {
  for (const clueId of call.clues) noteClue(clueId, `call ${call.id}`);
}
// v6.4 — indices de la nuit 13 « La relève ».
for (const call of NIGHT13_CALLS) {
  for (const clueId of call.clues) noteClue(clueId, `call ${call.id}`);
}
// v6.4 — indices cachés révélés à la 2e écoute d'un appel (Écoute libre).
for (const layer of Object.values(SECOND_LAYERS)) if (layer.clueId) noteClue(layer.clueId, `second listen ${layer.callId}`);
// v5.7 — indices obtenus par les appels sortants (Dossier / HUD).
for (const o of OUTGOING_NUMBERS) noteClue(o.clueId, `outgoing ${o.id}`);
// v4.4 — indices obtenus par les signes lus de la silhouette (côté app).
noteClue('ronde_silhouette', 'presence: 3 signes lus');
noteClue('veilleuse_nom', 'presence: trace froide / confrontation comprise');
// v4.5 — sept indices d'écho, accordés au début d'une Nouvelle partie + (côté app/runner).
for (const [id, ending] of [
  ['echo_raccroche', 'disconnect'],
  ['echo_poste_bleu', 'wrongline'],
  ['echo_maelle', 'lastmessage'],
  ['echo_standard', 'relay'],
  ['echo_je_suis_la', 'firstword'],
  ['echo_ronde', 'taken'],
  ['echo_ronde_faite', 'vigil'],
] as const) {
  noteClue(id, `replay: écho de la fin ${ending}`);
}
const unsourced = Object.keys(CLUES).filter((id) => !(clueSources.get(id) ?? []).length);
if (unsourced.length) fail(`clues with no source in the content: ${unsourced.join(', ')}`);
const notCollected = Object.keys(CLUES).filter((id) => !state.clues.includes(id));
for (const id of notCollected) {
  const sources = clueSources.get(id) ?? [];
  if (!sources.length) continue;
  warn(`clue kept for an alternate path: ${id} (${sources.slice(0, 3).join('; ')})`);
}

// ── report ──────────────────────────────────────────────────────────────────

ok(`${Object.keys(CALLS).length} calls, ${Object.keys(CONVOS).length} conversations, ${Object.keys(CINEMATICS).length} cinematics, ${Object.keys(MAILS).length} mails`);
ok(`${Object.values(ROOMS).length} rooms, ${Object.keys(DOCS).length} documents, ${Object.keys(RECORDINGS).length} recordings`);
ok(`${Object.keys(CLUES).length} clues, ${DEDUCTIONS.length} deductions (${conditionalDeductions.length} conditional), ${Object.keys(ENDINGS).length} endings`);
ok(`playthrough: nights 1-6, ${playLog.length} beats, ${state.clues.length} clues on the main run, ${alt.s.clues.length} on the alternate run`);
ok(`reachability: ${reachableClues.length}/${Object.keys(CLUES).length} clues, ${triggeredConditional.length}/${conditionalDeductions.length} conditional deductions, ${fullEndings.length}/${Object.keys(ENDINGS).length} endings + taken probe`);

if (warnings.length) {
  console.log(`\n${warnings.length} warning(s):`);
  for (const w of warnings) console.log(`  ~ ${w}`);
}
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
  const secret = missingSecret.length === 0 && state.flags['heard_rec:rec_2011_appel'] && state.flags['ilya_found'];
  console.log(`  ✓ secret ending reachable: ${secret ? 'yes' : 'no'}`);
  console.log(`  ✓ final clue count (main completionist): ${state.clues.length}/${Object.keys(CLUES).length}`);
  console.log(`  ✓ clues reachable (main + alternate): ${reachableClues.length}/${Object.keys(CLUES).length}`);
  console.log(`  ✓ endings reachable: ${fullEndings.length}/${Object.keys(ENDINGS).length} (${fullEndings.join(', ')}) + taken at emprise 4`);
}
