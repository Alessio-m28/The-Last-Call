/**
 * v4.6 — MOBILE ET HORS LIGNE checks.
 *
 * Node-side groups: performance governor, phone layout audit (pure snapshots),
 * auto-quality settings, brutal-close save freeze, PWA manifest/icons, service
 * worker completeness (source + dist when built), hover guard in CSS, static
 * wiring, version and documentation. Browser-side checks (real 390×844 /
 * 360×740 screenshots, offline launch, touch gestures, audio suspend/resume)
 * live in the test protocol described in README/bible.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { auditLayoutSnapshots, type LayoutSnapshot } from '../src/core/layout';
import { PERF_DEFAULTS, PERF_TARGETS, PerformanceGovernor } from '../src/core/performance';
import { applyUpdate, getPwaState, isUpdateReady } from '../src/core/pwa';
import { SaveSystem, makeRecord, verifyRecord } from '../src/core/save';
import { DEFAULT_SETTINGS, newGame, normalizeSettings } from '../src/core/state';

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
const read = (p: string): string => readFileSync(p, 'utf8');

// ── 1. Gouverneur de performance (30 fps mobile / 60 bureau) ─────────────────

{
  expect(PERF_TARGETS.mobileFps === 30 && PERF_TARGETS.desktopFps === 60, 'performance targets must be 30/60 fps');
  expect(PERF_DEFAULTS.minScale === 0.75 && PERF_DEFAULTS.recoverWindows === 8, 'performance defaults changed unexpectedly');
  const g = new PerformanceGovernor({ targetFps: PERF_TARGETS.desktopFps });
  expect(g.sample(12).reason === 'none' && g.sample(12).scale === 0.9, '2 slow windows should step the scale down to 0.9');
  const second = g.sample(12);
  expect(second.scale === 0.9 && second.qualityChange === null && g.status().autoLow === false, 'auto-low must wait for the floor');
  g.sample(12);
  expect(g.status().scale === 0.81, 'second scale step should be 0.81');
  g.sample(12);
  const floor = g.sample(12);
  expect(floor.reason === 'downscale' && floor.scale === 0.75 && !floor.autoLow, 'floor scale must clamp at 0.75');
  g.sample(12);
  const low = g.sample(12);
  expect(low.reason === 'low-quality' && low.qualityChange === 'low' && low.autoLow === true, 'sustained slowness at floor must trigger automatic low quality');
  expect(g.status().autoLow === true && g.status().scale === 0.75, 'governor status must report automatic low quality');
  // Recovery demands 8 consecutive windows ≥ 97 % of target.
  let recovered = false;
  for (let i = 0; i < 7; i++) {
    const a = g.sample(60);
    expect(a.qualityChange === null && !recovered, 'recovery must not happen before 8 calm windows');
  }
  const rec = g.sample(60);
  recovered = rec.reason === 'recover-high' && rec.qualityChange === 'high' && !rec.autoLow;
  expect(recovered && g.status().scale === 0.8, '8 calm windows should restore high quality with scale 0.8');
  // A slow window in auto-low resets the recovery streak.
  const g2 = new PerformanceGovernor({ targetFps: PERF_TARGETS.mobileFps });
  for (let i = 0; i < 8; i++) g2.sample(15);
  expect(g2.status().autoLow === true, 'mobile target 30: 15 fps must end in auto-low');
  for (let i = 0; i < 5; i++) g2.sample(30);
  g2.sample(12);
  for (let i = 0; i < 7; i++) g2.sample(30);
  expect(g2.status().autoLow === true, 'a slow window must reset the recovery streak');
  expect(g2.sample(30).qualityChange === 'high', '7 consecutive calm windows after the reset must finish recovery');
  // Invalid samples are ignored; reset clears the state.
  const g3 = new PerformanceGovernor({ targetFps: 60 });
  expect(g3.sample(0).reason === 'none' && g3.sample(Number.NaN).reason === 'none' && g3.sample(-5).reason === 'none', 'invalid fps must be ignored');
  expect(g3.status().samples === 0, 'invalid samples must not count');
  g3.sample(10);
  g3.reset();
  expect(g3.status().scale === 1 && g3.status().autoLow === false && g3.status().samples === 0, 'reset must clear the governor');
  ok('performance: gouverneur 30/60 fps (baisse 1 → 0,9 → 0,81 → 0,75, qualité basse auto, récupération après 8 fenêtres ≥ 97 %, reset)');
}

// ── 2. Audit de mise en page téléphone (pur, sans DOM) ───────────────────────

{
  const base = (name: string, w = 390, h = 844): LayoutSnapshot => ({
    name,
    innerWidth: w,
    innerHeight: h,
    docScrollWidth: w,
    bodyScrollWidth: w,
    buttons: [{ label: 'Continuer', width: 340, height: 54, visible: true }],
    overflows: [{ label: 'p', left: 12, right: w - 12 }],
    scrollables: 1,
  });
  const good = auditLayoutSnapshots([base('menu'), base('hud', 360, 740)]);
  expect(good.ok && good.issues.length === 0 && good.checked === 2 && good.minButtonPx === 44, 'valid 390/360 snapshots must pass');
  expect(good.summary.includes('390') === false && good.summary.includes('aucun débordement'), 'valid summary text unexpected');

  const wide = auditLayoutSnapshots([{ ...base('large'), docScrollWidth: 412 }]);
  expect(!wide.ok && wide.issues.some((i) => i.code === 'document-wider-than-screen'), 'a document wider than the screen must fail');
  const wideBody = auditLayoutSnapshots([{ ...base('body-large'), bodyScrollWidth: 401 }]);
  expect(!wideBody.ok && wideBody.issues.some((i) => i.code === 'document-wider-than-screen' && i.detail.startsWith('body')), 'a body wider than the screen must fail');
  const tiny = auditLayoutSnapshots([{ ...base('petit-bouton'), buttons: [{ label: 'Quitter', width: 59, height: 36 }] }]);
  expect(!tiny.ok && tiny.issues.some((i) => i.code === 'button-too-small' && i.detail.includes('Quitter')), 'a button under 44 px must fail');
  const tinyWidth = auditLayoutSnapshots([{ ...base('bouton-etroit'), buttons: [{ label: 'X', width: 40, height: 48 }] }]);
  expect(!tinyWidth.ok && tinyWidth.issues.some((i) => i.code === 'button-too-small'), 'a button narrower than 44 px must fail');
  const hiddenButton = auditLayoutSnapshots([{ ...base('bouton-cache'), buttons: [{ label: 'Masqué', width: 20, height: 20, visible: false }] }]);
  expect(hiddenButton.ok, 'invisible buttons must be ignored');
  const tol = auditLayoutSnapshots([{ ...base('arrondi'), docScrollWidth: 391.2, overflows: [{ label: 'p', left: -1, right: 391.2 }] }]);
  expect(tol.ok, 'sub-pixel rounding (≤ 1.5 px) must be tolerated');
  const overflow = auditLayoutSnapshots([{ ...base('debordement'), overflows: [{ label: 'span.prix', left: -6, right: 300 }] }]);
  expect(!overflow.ok && overflow.issues.some((i) => i.code === 'element-overflow' && i.detail.includes('span.prix')), 'an element crossing the left edge must fail');
  const overflowRight = auditLayoutSnapshots([{ ...base('debordement-droit'), overflows: [{ label: 'button.large', left: 20, right: 420 }] }]);
  expect(!overflowRight.ok && overflowRight.issues.some((i) => i.code === 'element-overflow'), 'an element crossing the right edge must fail');
  const scroll = auditLayoutSnapshots([{ ...base('double-scroll'), scrollables: 2 }]);
  expect(!scroll.ok && scroll.issues.some((i) => i.code === 'double-scroll'), 'two overflowing scroll containers must fail');
  const zero = auditLayoutSnapshots([{ ...base('zero'), innerWidth: 0, innerHeight: 0 }]);
  expect(!zero.ok && zero.issues.some((i) => i.code === 'zero-viewport'), 'a zero viewport must fail');
  const multi = auditLayoutSnapshots([base('ok'), { ...base('casse'), docScrollWidth: 500, scrollables: 2 }], { minButtonPx: 48, maxScrollables: 2 });
  expect(!multi.ok && multi.issues.some((i) => i.screen === 'casse' && i.code === 'document-wider-than-screen'), 'multi-screen report must name the failing screen');
  expect(multi.issues.some((i) => i.code === 'double-scroll') === false, 'maxScrollables option must be honoured');
  const custom48 = auditLayoutSnapshots([{ ...base('cible48'), buttons: [{ label: 'OK', width: 46, height: 46 }] }], { minButtonPx: 48 });
  expect(!custom48.ok && custom48.issues.some((i) => i.code === 'button-too-small'), 'minButtonPx option must be honoured');
  ok('layout: audit pur (document/body trop large, élément hors écran, bouton < 44 px, double défilement, viewport nul, tolérances, options)');
}

// ── 3. Réglage qualité automatique et PWA ────────────────────────────────────

{
  expect(DEFAULT_SETTINGS.autoQuality === true, 'autoQuality must default to true');
  expect(normalizeSettings({}).autoQuality === true, 'old settings without autoQuality must default to true');
  expect(normalizeSettings({ autoQuality: false }).autoQuality === false, 'explicit autoQuality false must be kept');
  expect(normalizeSettings({ autoQuality: 'non' as unknown as boolean }).autoQuality === true, 'invalid autoQuality must fall back to true');
  const pwa = getPwaState();
  expect(pwa.cacheVersion === 'tlc-shell-v5-3-0', `PWA cache version is ${pwa.cacheVersion}`);
  expect(pwa.updateReady === false && isUpdateReady() === false && applyUpdate() === false, 'no update must be announced or applied at start');
  expect(pwa.message.includes('Hors ligne') || pwa.message.includes('hors ligne'), 'PWA state must explain offline availability');
  ok('réglages & PWA: autoQuality par défaut/normalisé (anciennes options), état PWA initial sans mise à jour automatique');
}

// ── 4. Sauvegarde résistante à la fermeture brutale ──────────────────────────

{
  const g = globalThis as unknown as { localStorage?: unknown };
  const previous = g.localStorage;
  const store = new Map<string, string>();
  let throwQuota = false;
  const mock = {
    getItem: (k: string): string | null => store.get(k) ?? null,
    setItem: (k: string, v: string): void => {
      if (throwQuota) throw new Error('quota');
      store.set(k, String(v));
    },
    removeItem: (k: string): void => {
      store.delete(k);
    },
    clear: (): void => {
      store.clear();
    },
    key: (i: number): string | null => [...store.keys()][i] ?? null,
    get length(): number {
      return store.size;
    },
  };
  g.localStorage = mock;
  const state = newGame(1, DEFAULT_SETTINGS);
  state.stress = 63;
  state.flags.freeze_probe = 'v46';
  state.clues = ['voss_disparu', 'vestiaire_voss'];
  const frozen = SaveSystem.freeze(state);
  expect(frozen === true, 'SaveSystem.freeze must report the synchronous mirror success');
  const raw = store.get(`tlc.save.${state.slot}`);
  expect(!!raw, 'freeze must write the localStorage mirror synchronously');
  const rec = raw ? JSON.parse(raw) : null;
  expect(verifyRecord(rec), 'the frozen mirror record must pass checksum/integrity validation');
  expect(rec?.state?.stress === 63 && rec?.state?.flags?.freeze_probe === 'v46' && rec?.state?.clues?.length === 2, 'the frozen mirror must contain the latest state');
  expect(rec?.meta?.night === state.night && rec?.meta?.savedAt === rec?.state?.lastSavedAt, 'the frozen mirror metadata must match the saved state');
  throwQuota = true;
  expect(SaveSystem.freeze(state) === false, 'freeze must return false when localStorage refuses the write');
  throwQuota = false;
  // A corrupt mirror must still be rejected by verifyRecord (no silent bad load).
  expect(verifyRecord({ ...rec, checksum: (rec?.checksum ?? 0) + 1 }) === false, 'a tampered frozen mirror must be rejected');
  await Promise.resolve();
  if (previous === undefined) delete g.localStorage;
  else g.localStorage = previous;
  ok('sauvegarde: miroir localStorage synchrone via freeze(), dernier état + checksum valides, échec quota signalé, miroir altéré rejeté');
}

// ── 5. Manifeste, icônes PWA et HTML installable ─────────────────────────────

{
  const manifest = JSON.parse(read('public/manifest.json')) as {
    name: string;
    short_name: string;
    display: string;
    display_override?: string[];
    theme_color: string;
    background_color: string;
    start_url: string;
    scope: string;
    id?: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };
  expect(manifest.name === 'THE LAST CALL' && manifest.short_name.length >= 3, 'manifest name/short_name missing');
  expect(manifest.display === 'standalone' && !!manifest.display_override?.includes('standalone') && !!manifest.display_override?.includes('minimal-ui'), 'manifest must request standalone fullscreen app display');
  expect(manifest.theme_color === '#05080a' && manifest.background_color === '#05080a', 'manifest theme/background colours must match the game shell');
  expect(manifest.start_url === './' && manifest.scope === './' && manifest.id === './', 'manifest start_url/scope/id must be relative to the project base');
  const icons = manifest.icons ?? [];
  expect(icons.some((i) => i.sizes === '192x192' && i.type === 'image/png'), 'manifest must declare a 192 px PNG icon');
  expect(icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose !== 'maskable'), 'manifest must declare a 512 px PNG icon');
  expect(icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'), 'manifest must declare a 512 px maskable icon');
  for (const icon of icons) {
    const p = join('public', icon.src.replace(/^\.\//, ''));
    expect(existsSync(p), `manifest icon missing on disk: ${p}`);
  }
  const pngSize = (path: string): { w: number; h: number } => {
    const b = readFileSync(path);
    const sig = b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    if (!sig) return { w: 0, h: 0 };
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  };
  for (const [file, size] of [
    ['public/icons/icon-180.png', 180],
    ['public/icons/icon-192.png', 192],
    ['public/icons/icon-512.png', 512],
    ['public/icons/icon-maskable-512.png', 512],
  ] as Array<[string, number]>) {
    expect(existsSync(file), `missing icon ${file}`);
    if (existsSync(file)) {
      const dim = pngSize(file);
      expect(dim.w === size && dim.h === size, `${file} must be a ${size}x${size} PNG (got ${dim.w}x${dim.h})`);
    }
  }
  const html = read('index.html');
  expect(html.includes('rel="manifest"') && html.includes('./manifest.json'), 'index.html must link the manifest');
  expect(html.includes('apple-touch-icon') && html.includes('./icons/icon-180.png'), 'index.html must declare the 180 px iOS touch icon');
  expect(html.includes('theme-color') && html.includes('#05080a'), 'index.html must declare the theme colour');
  expect(html.includes('viewport-fit=cover') && html.includes('apple-mobile-web-app-capable') && html.includes('mobile-web-app-capable'), 'index.html must support fullscreen safe areas');
  expect(!/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com/.test(html), 'index.html must not depend on external CDNs or fonts');
  ok('PWA: manifeste (nom, standalone, minimal-ui, couleurs, start_url/scope/id, icônes 192/512/maskable), icônes PNG 180/192/512/maskable conformes, HTML installable sans ressource externe');
}

// ── 6. Service worker : précache complet, mise à jour explicite ──────────────

function swChecks(sw: string, label: string, dist: boolean): string[] {
  expect(sw.includes("const CACHE = 'tlc-shell-v5-3-0'"), `${label}: cache must be tlc-shell-v5-3-0`);
  expect(sw.includes("addEventListener('install'"), `${label}: install handler missing`);
  expect(sw.includes("const UPDATE_MESSAGE = 'SKIP_WAITING'"), `${label}: explicit update message missing`);
  const installBlock = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"));
  expect(!/skipWaiting\s*\(/.test(installBlock), `${label}: install must never call skipWaiting()`);
  expect(/cache\.addAll\(PRECACHE/.test(sw), `${label}: install must pre-cache the complete PRECACHE list atomically`);
  expect(/request\.mode === 'navigate'/.test(sw) && /cache\.match\(scopeUrl\('\.\/index\.html'\)\)/.test(sw), `${label}: navigation must be served from the pre-cached index first`);
  expect(/caches\.delete\(/.test(sw) && /scopeMatcher/.test(sw), `${label}: old game caches must be cleaned on activation`);
  expect(/ignoreSearch: true/.test(sw), `${label}: asset lookup must ignore query strings`);
  if (!dist) {
    expect(sw.includes('/* __TLC_PRECACHE__ */'), `${label}: source must keep the build-time precache placeholder`);
    return [];
  }
  expect(!sw.includes('__TLC_PRECACHE__'), `${label}: precache placeholder must be replaced in the built bundle`);
  const m = sw.match(/const PRECACHE = (\[[^\n]*\]);/);
  expect(!!m, `${label}: built PRECACHE array not found`);
  if (!m) return [];
  let list: string[] = [];
  try {
    list = JSON.parse(m[1]) as string[];
  } catch {
    fail(`${label}: PRECACHE is not valid JSON`);
    return [];
  }
  expect(Array.isArray(list) && list.length > 20, `${label}: PRECACHE list is suspiciously small (${list.length})`);
  expect(list[0] === './' && list.includes('./index.html') && list.includes('./sw.js') === false, `${label}: PRECACHE must start with ./ and include ./index.html but never sw.js`);
  expect(new Set(list).size === list.length, `${label}: PRECACHE contains duplicates`);
  expect(list.includes('./manifest.json'), `${label}: PRECACHE missing ./manifest.json`);
  for (const icon of ['./icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png']) {
    expect(list.includes(icon), `${label}: PRECACHE missing ${icon}`);
  }
  expect(list.some((p) => /^\.\/assets\/index-.*\.js$/.test(p)), `${label}: PRECACHE missing the built JS bundle`);
  expect(list.some((p) => /^\.\/assets\/index-.*\.css$/.test(p)), `${label}: PRECACHE missing the built CSS bundle`);
  const art = list.filter((p) => p.startsWith('./art/'));
  expect(art.length >= 16, `${label}: PRECACHE must include the 16 art images (got ${art.length})`);
  const distFiles = walk('dist').filter((p) => p !== './sw.js');
  const missing = distFiles.filter((p) => !list.includes(p));
  expect(missing.length === 0, `${label}: PRECACHE is missing ${missing.length} built file(s): ${missing.slice(0, 4).join(', ')}`);
  const absent = list.filter((p) => p !== './' && !existsSync(join('dist', p.replace(/^\.\//, ''))));
  expect(absent.length === 0, `${label}: PRECACHE lists non-existent file(s): ${absent.slice(0, 4).join(', ')}`);
  return list;
}

function walk(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, base));
    else out.push('./' + relative(base, full).split(sep).join('/'));
  }
  return out;
}

{
  const swSrc = read('public/sw.js');
  swChecks(swSrc, 'public/sw.js', false);
  const built = existsSync('dist/sw.js');
  if (built) {
    swChecks(read('dist/sw.js'), 'dist/sw.js', true);
    const distIndex = read('dist/index.html');
    expect(!/(?:src|href)="https?:\/\//.test(distIndex), 'dist/index.html must not reference external scripts/styles');
    expect(/<script[^>]+src="\.\/assets\/index-.*\.js"/.test(distIndex) && /<link[^>]+href="\.\/assets\/index-.*\.css"/.test(distIndex), 'dist/index.html must load the local relative JS/CSS bundles');
    expect(existsSync('dist/manifest.json') && read('dist/manifest.json') === read('public/manifest.json'), 'dist/manifest.json must be copied identically');
    const distJs = walk('dist').filter((p) => p.startsWith('./assets/') && p.endsWith('.js'));
    expect(distJs.length >= 1, 'dist/assets must contain the built JS bundle');
  } else {
    checks.push('dist/sw.js absent (build non exécuté) : contrôles de précache complet ignorés — relancer npm run build puis npm run validate');
  }
  ok('service worker: cache tlc-shell-v5-3-0, install atomique sans skipWaiting, activation explicite SKIP_WAITING, navigation cache-first, nettoyage des anciens caches, précache complet (JS/CSS/images/icônes/manifeste/index)');
}

// ── 7. Garde des effets de survol (tactile sans hover collant) ───────────────

function countHover(css: string, guarded = false): { total: number; unguarded: number } {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let total = 0;
  let unguarded = 0;
  const scan = (src: string, insideGuard: boolean): void => {
    let i = 0;
    while (i < src.length) {
      const open = src.indexOf('{', i);
      if (open === -1) break;
      const prelude = src.slice(i, open);
      // Find matching brace.
      let depth = 1;
      let j = open + 1;
      while (j < src.length && depth > 0) {
        if (src[j] === '{') depth += 1;
        else if (src[j] === '}') depth -= 1;
        j += 1;
      }
      const body = src.slice(open + 1, j - 1);
      const isGuard = /\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)/.test(prelude);
      const isGroup = /@(media|supports|layer|container|document)\b/.test(prelude);
      if (isGuard) {
        total += (body.match(/:hover\b/g) ?? []).length;
      } else if (isGroup) {
        const inner = countHover(body, insideGuard);
        total += inner.total;
        unguarded += inner.unguarded;
      } else if (prelude.includes(':hover')) {
        total += (body.match(/:hover\b/g) ?? []).length || 1;
        if (!insideGuard) unguarded += 1;
      }
      i = j;
    }
  };
  scan(clean, guarded);
  return { total, unguarded };
}

{
  for (const file of ['src/styles.css', 'src/v3.css', 'src/v4.css']) {
    const res = countHover(read(file));
    expect(res.unguarded === 0, `${file}: ${res.unguarded} :hover rule(s) still apply on touch devices`);
    expect(res.total > 0, `${file}: hover guard check found no hover rules at all`);
  }
  const css = read('src/v4.css');
  for (const token of [
    '.update-banner',
    '.presence-sheet',
    '.presence-sheet__map',
    '.desk-rotate',
    '@media (max-width: 760px)',
    '@media (max-width: 380px)',
    '@media (orientation: landscape) and (max-height: 520px)',
    '@media (hover: none), (pointer: coarse)',
    '.doc-back',
    'min-height: 44px',
    'body:has(.modal-layer) .desk-panel',
    'body:has(.callwrap) .desk-panel',
  ]) {
    expect(css.includes(token), `v4.css: missing v4.6 rule ${token}`);
  }
  expect((css.match(/:hover\b/g) ?? []).length >= 20, 'v4.css: hover rules should be kept inside the fine-pointer media guard');
  ok('tactile CSS: tous les :hover de styles.css, v3.css et v4.css sont sous @media (hover: hover) and (pointer: fine) ; règles v4.6 portrait/paysage/44 px/verrou de modale présentes');
}

// ── 8. Câblage statique, version et documentation ────────────────────────────

{
  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  const deskSrc = read('src/ui/desk.ts');
  const sceneSrc = read('src/world/scene.ts');
  const viewSrc = read('src/world/view.ts');
  const audioSrc = read('src/core/audio.ts');
  const saveSrc = read('src/core/save.ts');
  const swSrc = read('public/sw.js');
  const pwaSrc = read('src/core/pwa.ts');
  const perfSrc = read('src/core/performance.ts');
  const layoutSrc = read('src/core/layout.ts');
  const viteSrc = read('vite.config.ts');
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: { validate?: string } };
  const htmlSrc = read('index.html');
  const readme = read('README.md');
  const bible = read('docs/bible-narrative.md');
  const wiring: Array<[boolean, string]> = [
    [perfSrc.includes('export class PerformanceGovernor') && perfSrc.includes("mobileFps: 30") && perfSrc.includes("desktopFps: 60") && perfSrc.includes('recoverWindows: 8'), 'performance.ts: governor API incomplete'],
    [layoutSrc.includes('export function auditLayoutSnapshots') && layoutSrc.includes('document-wider-than-screen') && layoutSrc.includes('button-too-small') && layoutSrc.includes('double-scroll') && layoutSrc.includes('export function collectLayoutSnapshot'), 'layout.ts: phone audit API incomplete'],
    [pwaSrc.includes('registerServiceWorker') && pwaSrc.includes('applyUpdate') && pwaSrc.includes('SKIP_WAITING') && pwaSrc.includes("CACHE_VERSION = 'tlc-shell-v5-3-0'"), 'pwa.ts: PWA lifecycle incomplete'],
    [viteSrc.includes('offlinePrecache') && viteSrc.includes('__TLC_PRECACHE__') && viteSrc.includes('cache.addAll') === false && viteSrc.includes('tlc-precache'), 'vite.config.ts: build-time precache plugin missing'],
    [sceneSrc.includes('new PerformanceGovernor') && sceneSrc.includes('targetFps: this.touchMode ? PERFORMANCE_TARGETS.mobileFps : PERFORMANCE_TARGETS.desktopFps') && sceneSrc.includes('debugPerfSample(fps: number)') && sceneSrc.includes('resetPerf(): void') && sceneSrc.includes('onAutoQuality'), 'scene.ts: performance governor not wired'],
    [viewSrc.includes('debugPerfSample(fps: number)') && viewSrc.includes('perfStats()') && viewSrc.includes('resetPerf(): void'), 'view.ts: performance diagnostics not exposed'],
    [appSrc.includes('auditLayout(name = \'ecran\')') && appSrc.includes('runLayoutAudit(this.root, name)'), 'app.ts: auditLayout not wired'],
    [appSrc.includes('onAutoQuality(quality:') && appSrc.includes('this.settings.autoQuality === false') && appSrc.includes('Qualité automatique') && appSrc.includes('this.world?.updateState(this.state)'), 'app.ts: automatic quality callback incomplete'],
    [appSrc.includes('openPresencePanel()') && appSrc.includes('presence-sheet') && appSrc.includes('PLAN') && appSrc.includes('PRÉSENCE'), 'app.ts: tactile presence panel missing'],
    [appSrc.includes('swipe.id = e.pointerId') && appSrc.includes('Math.abs(dx) < 42') && appSrc.includes('Math.abs(dx) < Math.abs(dy) * 1.6') && appSrc.includes('inspect-body'), 'app.ts: touch swipe rotation missing or ambiguous with scroll'],
    [appSrc.includes('SaveSystem.freeze(this._state)') && appSrc.includes('saveHeartbeat') && appSrc.includes("addEventListener('pagehide'") && appSrc.includes("addEventListener('beforeunload'") && appSrc.includes('visibilitychange'), 'app.ts: brutal-close freeze/heartbeat not wired'],
    [saveSrc.includes('freeze(state: GameState): boolean') && saveSrc.includes('this.saveLocal(state)'), 'save.ts: SaveSystem.freeze missing'],
    [audioSrc.includes('bindLifecycle()') && audioSrc.includes('suspendForBackground()') && audioSrc.includes('resumeFromBackground(') && audioSrc.includes('restartLifecycleAudio()') && audioSrc.includes('ringWanted') && audioSrc.includes('lineNoiseWanted') && audioSrc.includes('holdWanted'), 'audio.ts: mobile audio lifecycle incomplete'],
    [menuSrc.includes('mountUpdateBanner') && menuSrc.includes('refreshUpdateBanner') && menuSrc.includes('onPwaChange') && menuSrc.includes('applyUpdate'), 'menu.ts: update banner not wired'],
    [menuSrc.includes('autoQuality') && menuSrc.includes('Qualité automatique') && menuSrc.includes('v5.3 LA MAISON ENTIÈRE'), 'menu.ts: auto-quality setting/footer missing'],
    [deskSrc.includes('desk-rotate') && deskSrc.includes('rotateHintDismissed') && deskSrc.includes('scrollCallBody') && deskSrc.includes("'Premier indice'") && deskSrc.includes("'Seconde bande'"), 'desk.ts: landscape hint, call scroll or labelled selects missing'],
    [swSrc.includes("const CACHE = 'tlc-shell-v5-3-0'"), 'sw.js: cache not bumped to tlc-shell-v5-3-0'],
    [pkg.version === '5.3.0', `package.json version is ${pkg.version}, expected 5.3.0`],
    [(pkg.scripts.validate ?? '').includes('validate-v45.ts') && (pkg.scripts.validate ?? '').includes('validate-v46.ts') && (pkg.scripts.validate ?? '').includes('validate-v50.ts'), 'package.json: validate script must run v4.5, v4.6 and v5.0 validators'],
    [htmlSrc.includes('v5.3') && htmlSrc.includes('PLUS RAPIDE, PLUS PROFOND') && htmlSrc.includes('58 appels') && htmlSrc.includes('58 indices') && htmlSrc.includes('11 fins') && htmlSrc.includes('8 épilogues jouables') && htmlSrc.includes('38 succès') && htmlSrc.includes('8 interludes'), 'index.html: v5.2 meta/counters missing'],
    [readme.includes('v4.6') && readme.includes('MOBILE') && readme.includes('Hors ligne') === true && /hors ligne/i.test(readme) && readme.includes('390') && readme.includes('360') && readme.includes('44') && /30 images par seconde|30 i\/s|30 fps/i.test(readme) && readme.includes('47 appels') && readme.includes('49 indices') && readme.includes('7 fins') && readme.includes('26 succès'), 'README.md: v4.6 mobile/offline section missing'],
    [readme.includes('Limites') || readme.includes('limites'), 'README.md: v4.6 limits missing'],
    [bible.includes('## 15. v4.6') && bible.includes('MOBILE ET HORS LIGNE') && /hors ligne/i.test(bible) && /limites/i.test(bible) && bible.includes('47 appels') && bible.includes('49 indices') && bible.includes('7 fins') && bible.includes('26 succès'), 'docs/bible-narrative.md: section 15 v4.6 missing or incomplete'],
  ];
  for (const [cond, msg] of wiring) expect(cond, msg);
  ok(`${wiring.length} contrôles de câblage (performance, layout, pwa, vite, scene, view, app, save, audio, menu, desk, sw, package, index, README, bible)`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} v4.6 check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
}
