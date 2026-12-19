/**
 * v4.6 — phone layout audit.
 *
 * The browser test collects one snapshot per screen (viewport, document
 * width, interactive targets, visible content that crosses the viewport
 * edges and the number of nested scroll containers). The pure
 * `auditLayoutSnapshots` function decides pass/fail, so it also runs in Node
 * with synthetic snapshots in `scripts/validate-v46.ts`.
 *
 * A document wider than the screen is always a failure: that is the
 * non-negotiable phone invariant of v4.6.
 */

export interface LayoutButtonMetric {
  label: string;
  width: number;
  height: number;
  visible?: boolean;
}

export interface LayoutOverflowMetric {
  label: string;
  left: number;
  right: number;
}

export interface LayoutSnapshot {
  name: string;
  innerWidth: number;
  innerHeight: number;
  docScrollWidth: number;
  bodyScrollWidth?: number;
  buttons?: LayoutButtonMetric[];
  overflows?: LayoutOverflowMetric[];
  /** Count of visible scroll containers that actually overflow vertically. */
  scrollables?: number;
}

export type LayoutIssueCode =
  | 'zero-viewport'
  | 'document-wider-than-screen'
  | 'element-overflow'
  | 'button-too-small'
  | 'double-scroll';

export interface LayoutIssue {
  code: LayoutIssueCode;
  screen: string;
  detail: string;
}

export interface LayoutAuditReport {
  ok: boolean;
  issues: LayoutIssue[];
  checked: number;
  screens: string[];
  minButtonPx: number;
  summary: string;
}

export interface LayoutAuditOptions {
  /** Minimum touch target, in CSS pixels. Default 44. */
  minButtonPx?: number;
  /** Horizontal tolerance for sub-pixel rounding. Default 1.5. */
  tolerancePx?: number;
  /** Maximum simultaneously overflowing scroll containers per screen. Default 1. */
  maxScrollables?: number;
}

/** Audit a list of snapshots. Pure: no DOM access. */
export function auditLayoutSnapshots(snapshots: LayoutSnapshot[], options: LayoutAuditOptions = {}): LayoutAuditReport {
  const minButtonPx = options.minButtonPx ?? 44;
  const tolerancePx = options.tolerancePx ?? 1.5;
  const maxScrollables = options.maxScrollables ?? 1;
  const issues: LayoutIssue[] = [];

  for (const snap of snapshots) {
    const name = snap.name || 'ecran';
    if (!(snap.innerWidth > 0) || !(snap.innerHeight > 0)) {
      issues.push({ code: 'zero-viewport', screen: name, detail: `viewport ${snap.innerWidth}x${snap.innerHeight}` });
      continue;
    }
    if (snap.docScrollWidth > snap.innerWidth + tolerancePx) {
      issues.push({
        code: 'document-wider-than-screen',
        screen: name,
        detail: `document ${snap.docScrollWidth}px > écran ${snap.innerWidth}px`,
      });
    }
    if (typeof snap.bodyScrollWidth === 'number' && snap.bodyScrollWidth > snap.innerWidth + tolerancePx) {
      issues.push({
        code: 'document-wider-than-screen',
        screen: name,
        detail: `body ${snap.bodyScrollWidth}px > écran ${snap.innerWidth}px`,
      });
    }
    for (const ov of snap.overflows ?? []) {
      if (ov.right > snap.innerWidth + tolerancePx || ov.left < -tolerancePx) {
        issues.push({
          code: 'element-overflow',
          screen: name,
          detail: `${ov.label} dépasse (${Math.round(ov.left)} → ${Math.round(ov.right)} px pour ${snap.innerWidth}px)`,
        });
      }
    }
    for (const b of snap.buttons ?? []) {
      if (b.visible === false) continue;
      if (b.height < minButtonPx - 0.5 || b.width < minButtonPx - 0.5) {
        issues.push({
          code: 'button-too-small',
          screen: name,
          detail: `« ${b.label || 'bouton'} » ${Math.round(b.width)}x${Math.round(b.height)} < ${minButtonPx}px`,
        });
      }
    }
    if (typeof snap.scrollables === 'number' && snap.scrollables > maxScrollables) {
      issues.push({
        code: 'double-scroll',
        screen: name,
        detail: `${snap.scrollables} zones de défilement imbriquées (max ${maxScrollables})`,
      });
    }
  }

  const screens = snapshots.map((s) => s.name);
  const ok = issues.length === 0;
  return {
    ok,
    issues,
    checked: snapshots.length,
    screens,
    minButtonPx,
    summary: ok
      ? `${snapshots.length} écran(s) audité(s) : aucun débordement horizontal, boutons ≥ ${minButtonPx} px, défilement unique.`
      : `${issues.length} problème(s) sur ${snapshots.length} écran(s) : ${issues.slice(0, 3).map((i) => `${i.screen} — ${i.detail}`).join(' ; ')}`,
  };
}

const DECORATIVE_SELECTOR = [
  '.grain',
  '.fx',
  '.fx *',
  '.menu__bg',
  '.menu__rain',
  '.menu__flash',
  '.menu__wave',
  '.boot__grid',
  '.boot__grid *',
  '.cine__art',
  '.cine__grain',
  '.cine__bar',
  '.w3d-fade',
  '.w3d-look',
  '.w3d-canvas',
  '.world',
].join(',');

function isVisible(el: Element): boolean {
  if (el.closest('.hidden')) return false;
  const anyEl = el as HTMLElement;
  if (anyEl.hidden) return false;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0.5 && r.height > 0.5;
}

function shortLabel(el: Element): string {
  const cls = typeof (el as HTMLElement).className === 'string' ? (el as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join('.') : '';
  const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 26);
  return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}${text ? ` « ${text} »` : ''}`;
}

/**
 * DOM collector used by the browser tests through `App.auditLayout()`.
 * Only visible, non-decorative content is inspected for horizontal overflow.
 */
export function collectLayoutSnapshot(name: string, root: ParentNode = document): LayoutSnapshot {
  const win = window;
  const innerWidth = win.innerWidth;
  const innerHeight = win.innerHeight;
  const doc = document.documentElement;
  const body = document.body;
  const scope: ParentNode = root;

  const buttons: LayoutButtonMetric[] = [];
  for (const el of Array.from(scope.querySelectorAll('button, [role="button"], .btn'))) {
    if (!isVisible(el)) continue;
    if (el.closest('.hidden')) continue;
    if (el.getAttribute('aria-hidden') === 'true') continue;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const label = ((el as HTMLElement).getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    buttons.push({ label, width: +r.width.toFixed(1), height: +r.height.toFixed(1), visible: true });
  }

  const overflows: LayoutOverflowMetric[] = [];
  const all = Array.from(scope.querySelectorAll('*'));
  for (const el of all) {
    if (!isVisible(el)) continue;
    const hel = el as HTMLElement;
    if (hel.matches(DECORATIVE_SELECTOR) || el.closest(DECORATIVE_SELECTOR)) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const cs = getComputedStyle(el);
    if (cs.pointerEvents === 'none') continue;
    // Only elements with their own visible text (or form controls/images).
    const ownText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent ?? '')
      .join('')
      .trim();
    const isControl = /^(BUTTON|INPUT|SELECT|TEXTAREA|IMG|CANVAS|A|SUMMARY)$/.test(el.tagName);
    if (!ownText && !isControl) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.right > innerWidth + 1.5 || r.left < -1.5) {
      overflows.push({ label: shortLabel(el), left: +r.left.toFixed(1), right: +r.right.toFixed(1) });
    }
  }

  let scrollables = 0;
  for (const el of all) {
    if (!isVisible(el)) continue;
    if (el.closest('.hidden')) continue;
    const cs = getComputedStyle(el);
    if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue;
    const hel = el as HTMLElement;
    if (hel.scrollHeight > hel.clientHeight + 4 && hel.clientHeight > 40) scrollables += 1;
  }

  return {
    name,
    innerWidth,
    innerHeight,
    docScrollWidth: Math.max(doc.scrollWidth, body?.scrollWidth ?? 0),
    bodyScrollWidth: body?.scrollWidth ?? doc.scrollWidth,
    buttons,
    overflows: overflows.slice(0, 20),
    scrollables,
  };
}

/** Collect and audit the current screen in one call. */
export function auditLayout(root: ParentNode = document, name = 'ecran', options: LayoutAuditOptions = {}): LayoutAuditReport {
  return auditLayoutSnapshots([collectLayoutSnapshot(name, root)], options);
}
