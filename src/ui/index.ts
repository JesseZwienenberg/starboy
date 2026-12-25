import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import './styles.css';
import type { SaveState } from '../contracts/index.ts';
import type { Screens, ScreensInput } from '../contracts/view.ts';
import { afterRulesChange, withMonthlyCopy } from '../save/upkeep.ts';
import { App } from './app.ts';
import { h } from './dom.ts';
import { Home } from './home.ts';
import { Session } from './session.ts';
import { Words } from './words.ts';

export function createScreens(input: ScreensInput): Screens {
  const listeners = new Set<() => void>();
  let home: Home | undefined;
  let app: App | undefined;
  const changed = () => {
    if (home?.resting) for (const listener of listeners) listener();
  };

  const applySettings = ({ settings }: SaveState) => {
    input.audio.set({ music: settings.music, sound: settings.sound });
    const calm = settings.motion === 'calm' || (settings.motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    input.stage.setCalm(calm);
    input.host.classList.toggle('calm', calm);
  };

  return {
    get resting() { return home?.resting ?? false; },
    onResting(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async start() {
      const words = new Words(input.texts);
      const { rules, engine, clock, store, host } = input;
      host.classList.add('starboy');
      let loaded: SaveState | undefined;
      try {
        loaded = await store.load();
      } catch (error) {
        // Never start over on top of a save that could not be read.
        console.error(error);
        host.replaceChildren(h('div', { class: 'trouble', test: 'trouble', role: 'alert' }, h('h2', {}, words.t('trouble.title')), h('p', {}, words.t('trouble.line')),
          h('button', { class: 'button main', on: { click: () => location.reload() } }, words.t('trouble.again'))));
        return;
      }
      const { state: refreshed, changed: rulesChanged } = afterRulesChange(loaded ?? rules.newGame(clock.today()), engine.rulesVersion);
      const session = new Session(input, refreshed, () => app?.note(words.t('trouble.save')));
      app = new App(session, words, host, changed);
      home = new Home(app, changed);
      const newDay = () => {
        if (document.hidden) return;
        if (home?.resting) session.commit(withMonthlyCopy(session.state, clock.today()));
        home?.render();
        void home?.refreshDaily();
      };
      session.onChange(() => applySettings(session.state));
      applySettings(session.state);
      home.render();
      if (rulesChanged) {
        session.commit({ ...session.state });
        if (loaded) app.note(words.t('rules.changed'));
      }
      newDay();
      document.addEventListener('visibilitychange', newDay);
      input.install?.onChange(() => app?.layers.render());
      host.ownerDocument.addEventListener('pointerup', () => void input.audio.unlock().then(() => home?.sing()), { once: true });
      changed();
    },
  };
}
