const CHECK_EVERY = 60 * 60 * 1000;

/**
 * Keeps the game available offline and up to date. A new version waits until the
 * game rests and the player looks away, or until the app is opened again.
 */
export async function keepUpToDate(resting: () => boolean): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  let replacing = false;
  let checked = Date.now();
  const registration = await workers.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' });

  // Only after asking for it: the very first worker also takes over, and that needs no reload.
  workers.addEventListener('controllerchange', () => { if (replacing) location.reload(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (registration.waiting && resting()) {
        replacing = true;
        registration.waiting.postMessage('take-over');
      }
    } else if (Date.now() - checked > CHECK_EVERY) {
      checked = Date.now();
      registration.update().catch(() => { /* No network. The next visit tries again. */ });
    }
  });
}
