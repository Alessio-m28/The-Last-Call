/**
 * v4.6 — PWA lifecycle: installable app + offline-ready service worker.
 *
 * The service worker pre-caches the complete game at build time. This module
 * registers it, detects a waiting update and lets the player apply it at a
 * safe moment. A running game is never reloaded automatically: the old cache
 * keeps serving the open tab until the player chooses « Appliquer ».
 */

export interface PwaState {
  supported: boolean;
  registered: boolean;
  controlled: boolean;
  offlineReady: boolean;
  updateReady: boolean;
  cacheVersion: string;
  message: string;
}

const CACHE_VERSION = 'tlc-shell-v6-3-0';
let registration: ServiceWorkerRegistration | null = null;
let waitingWorker: ServiceWorker | null = null;
let updateReady = false;
let offlineReady = false;
let applying = false;
const listeners = new Set<() => void>();

function refreshState(): void {
  try {
    offlineReady = !!registration?.active || (typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller);
  } catch {
    offlineReady = false;
  }
}

function notify(): void {
  refreshState();
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      /* a listener must never break the game */
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tlc:pwa-state', { detail: getPwaState() }));
  }
}

function markWaiting(worker: ServiceWorker | null): void {
  waitingWorker = worker;
  updateReady = !!worker;
  if (updateReady) {
    try {
      window.dispatchEvent(new CustomEvent('tlc:update-ready'));
    } catch {
      /* ignore */
    }
  }
  notify();
}

export function getPwaState(): PwaState {
  refreshState();
  const controlled = typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller;
  return {
    supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    registered: !!registration,
    controlled,
    offlineReady,
    updateReady,
    cacheVersion: CACHE_VERSION,
    message: updateReady
      ? 'Mise à jour prête. La partie en cours reste intacte jusqu’à l’application.'
      : offlineReady
        ? 'Jeu complet en cache : lancement hors ligne disponible.'
        : 'Hors ligne disponible après le premier chargement complet.',
  };
}

/** Subscribe to PWA state changes (update ready, offline ready). Returns an unsubscribe function. */
export function onPwaChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isUpdateReady(): boolean {
  return updateReady;
}

/** Tell the waiting service worker to activate now. The page reloads once it takes control. */
export function applyUpdate(): boolean {
  if (!waitingWorker || applying) return false;
  applying = true;
  try {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    applying = false;
    return false;
  }
  return true;
}

function watchRegistration(reg: ServiceWorkerRegistration): void {
  if (reg.waiting && navigator.serviceWorker.controller) markWaiting(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        // A new version is installed and waits: never skipWaiting automatically.
        markWaiting(reg.waiting ?? installing);
      } else if (installing.state === 'activated') {
        notify();
      }
    });
  });
}

export function registerServiceWorker(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) {
      applying = false;
      window.location.reload();
      return;
    }
    notify();
  });

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        registration = reg;
        watchRegistration(reg);
        notify();
        // An active worker on first install is enough to launch offline.
        return navigator.serviceWorker.ready;
      })
      .then((reg) => {
        if (reg.active) offlineReady = true;
        notify();
        // Check for a newer worker when the player comes back online / foreground.
        window.addEventListener('online', () => void reg.update().catch(() => undefined));
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) void reg.update().catch(() => undefined);
        });
      })
      .catch(() => {
        /* offline support is optional if the browser refuses service workers */
        notify();
      });
  });
}

/** Debug hook for the automated offline test (read-only state + explicit update). */
export function exposePwaDebug(): void {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, unknown>).__TLC_PWA__ = {
    state: getPwaState,
    isUpdateReady,
    applyUpdate,
    cacheVersion: CACHE_VERSION,
  };
}
