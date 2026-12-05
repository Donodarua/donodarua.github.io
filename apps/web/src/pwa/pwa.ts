// Installation (PWA) and update state, shared by the Home card and the update banner.
// The service worker is only registered in production builds: in dev it would fight Vite's HMR.

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode =
  /** Already running as an installed app. */
  | 'installed'
  /** The browser offered its install prompt: show a button. */
  | 'prompt'
  /** iPhone/iPad Safari: installing is manual (Share → Add to Home Screen). */
  | 'ios'
  /** Nothing to offer (unsupported browser, or the prompt was already used). */
  | 'none';

export interface PwaState {
  install: InstallMode;
  /** A new version is downloaded and waiting. */
  updateReady: boolean;
}

/** Pure, for tests: how this browser can install the app. */
export function installModeFor(env: { standalone: boolean; hasPrompt: boolean; userAgent: string; maxTouchPoints: number }): InstallMode {
  if (env.standalone) return 'installed';
  if (env.hasPrompt) return 'prompt';
  const ua = env.userAgent;
  // iPadOS reports itself as a Mac, but with touch.
  const appleMobile = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && env.maxTouchPoints > 1);
  // Only Safari can add to the home screen on older iOS; other iOS browsers name themselves.
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (appleMobile && !otherBrowser) return 'ios';
  return 'none';
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let waitingWorker: ServiceWorker | null = null;
let state: PwaState = { install: 'none', updateReady: false };
const listeners = new Set<() => void>();

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function refresh(): void {
  const install = installModeFor({
    standalone: isStandalone(),
    hasPrompt: deferredPrompt !== null,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  });
  const next = { install, updateReady: waitingWorker !== null };
  if (next.install === state.install && next.updateReady === state.updateReady) return;
  state = next;
  for (const listener of listeners) listener();
}

export function getPwaState(): PwaState {
  return state;
}

export function subscribePwa(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows the browser's install dialog. */
export async function promptInstall(): Promise<void> {
  const event = deferredPrompt;
  if (!event) return;
  deferredPrompt = null;
  await event.prompt();
  await event.userChoice.catch(() => undefined);
  refresh();
}

/** Switches to the waiting version and reloads the page. */
export function applyUpdate(): void {
  if (!waitingWorker) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  waitingWorker.postMessage('skipWaiting');
}

function watchRegistration(registration: ServiceWorkerRegistration): void {
  const markWaiting = (worker: ServiceWorker | null) => {
    // With no controller this is the first install, not an update.
    if (worker && navigator.serviceWorker.controller) {
      waitingWorker = worker;
      refresh();
    }
  };
  markWaiting(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') markWaiting(worker);
    });
  });
  // Long sessions (a host keeping the room open) still notice a new deploy.
  window.setInterval(() => void registration.update().catch(() => undefined), 30 * 60 * 1000);
}

export function initPwa(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    refresh();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', refresh);
  refresh();

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .then(watchRegistration)
        .catch((error: unknown) => console.warn('Service worker não registrado:', error));
    });
  }
}
