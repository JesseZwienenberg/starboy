import type { InstallPort } from '../../contracts/view.ts';

interface InstallEvent extends Event { prompt(): Promise<unknown> }

/** Listens from the start, because the browser offers it only once and early. */
export function createInstallPort(): InstallPort {
  const listeners = new Set<() => void>();
  let offer: InstallEvent | undefined;
  const change = (next: InstallEvent | undefined) => {
    offer = next;
    for (const listener of listeners) listener();
  };
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    change(event as InstallEvent);
  });
  window.addEventListener('appinstalled', () => change(undefined));
  return {
    get possible() { return offer !== undefined; },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async ask() {
      const asked = offer;
      if (!asked) return;
      // An offer can be used once.
      change(undefined);
      await asked.prompt();
    },
  };
}
