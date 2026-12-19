/** Re-exports used by validate-v50 (keeps the validator imports short). */
export { CLUES, SECRET_REQUIRED } from '../src/data/clues';
export { CODEX_CALLS, CODEX_CHARACTERS, CODEX_PLACES } from '../src/data/codex';
export {
  CODEX_COUNTS,
  CODEX_TOTAL,
  codexCardModel,
  collectCodexDiscovery,
  discoveryToStored,
  normalizeCodexStored,
  parseCodexStored,
} from '../src/core/codex';
export { SAVE_VERSION as SAVE_VERSION_CHECK } from '../src/core/state';
