// v5.4 — pack de traduction anglaise du contenu (chargé à la demande, hors premier écran).
import { EN_CALLS_12 } from './parts/en-calls-12';
import { EN_CALLS_34 } from './parts/en-calls-34';
import { EN_CALLS_56 } from './parts/en-calls-56';
import { EN_STORY } from './parts/en-story';
import { EN_ARCHIVES } from './parts/en-archives';
import { EN_CONVOS } from './parts/en-convos';
import { EN_CINEMATICS } from './parts/en-cinematics';
import { EN_POSTLUDES } from './parts/en-postludes';
import { EN_RUNTIME } from './parts/en-runtime';
import { EN_WORLD } from './parts/en-world';
import { EN_NIGHT0 } from './parts/en-night0';
import { EN_NIGHT8, EN_V57_EXTRA } from './parts/en-night8';
import { EN_NIGHT9 } from './parts/en-night9';
import { EN_NIGHT10 } from './parts/en-night10';
import { EN_NIGHT11 } from './parts/en-night11';
import { EN_V63 } from './parts/en-v63';
import { EN_V64 } from './parts/en-v64';

export const EN_CONTENT: Record<string, string> = {
  ...EN_WORLD,
  ...EN_RUNTIME,
  ...EN_POSTLUDES,
  ...EN_CINEMATICS,
  ...EN_NIGHT0,
  ...EN_NIGHT8,
  ...EN_V57_EXTRA,
  ...EN_NIGHT9,
  ...EN_NIGHT10,
  ...EN_NIGHT11,
  ...EN_V63,
  ...EN_V64,
  ...EN_CONVOS,
  ...EN_ARCHIVES,
  ...EN_STORY,
  ...EN_CALLS_56,
  ...EN_CALLS_34,
  ...EN_CALLS_12,
};
