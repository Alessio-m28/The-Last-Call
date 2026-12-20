import type { CallDef, NightDef } from '../core/types';
import { NIGHT1_CALLS } from './calls/night1';
import { NIGHT2_CALLS } from './calls/night2';
import { NIGHT3_CALLS } from './calls/night3';
import { NIGHT4_CALLS } from './calls/night4';
import { NIGHT5_CALLS } from './calls/night5';
import { NIGHT6_CALLS } from './calls/night6';
import { EXTRA_CALLS } from './calls/extra';
import { SECRET_CALLS } from './calls/secrets';
import { OPTIONAL_CALLS } from './calls/optional';
import { NIGHT7_CALLS } from './calls/night7';
import { MISSED_CALLS } from './calls/missed';
import { CINEMATICS as CINEMATICS_BASE } from './cinematics';
import { NIGHT7_CINEMATICS } from './cinematics7';
import { NIGHT0_CINEMATICS } from './night0';
import { NIGHT8_CINEMATICS } from './night8';
import { NIGHT9_CINEMATICS } from './night9';
import { NIGHT10_CINEMATICS } from './night10';
import { NIGHTS } from './nights';

const allCalls: CallDef[] = [
  ...NIGHT1_CALLS,
  ...NIGHT2_CALLS,
  ...NIGHT3_CALLS,
  ...NIGHT4_CALLS,
  ...NIGHT5_CALLS,
  ...NIGHT6_CALLS,
  ...EXTRA_CALLS,
  ...SECRET_CALLS,
  ...OPTIONAL_CALLS,
  ...NIGHT7_CALLS,
  ...MISSED_CALLS,
];

export const CALLS: Record<string, CallDef> = Object.fromEntries(allCalls.map((c) => [c.id, c]));

export { NIGHTS };
export { RECORDINGS, DOCS, MAILS, MONITOR_LINES, COMPARE_PAIRS } from './archives';
export const CINEMATICS = { ...CINEMATICS_BASE, ...NIGHT7_CINEMATICS, ...NIGHT0_CINEMATICS, ...NIGHT8_CINEMATICS, ...NIGHT9_CINEMATICS, ...NIGHT10_CINEMATICS };
export { CONVOS } from './convos';
export { ENDINGS } from './endings';
export { INTERLUDES, INTERLUDE_ORDER } from './interludes';

export type { NightDef };

export function callsForNight(night: number): CallDef[] {
  return allCalls.filter((c) => c.night === night);
}
