import type { SavedBuild, Settings } from '../contracts/index.ts';
import { withStars } from '../save/upkeep.ts';
import type { App } from './app.ts';
import { h, type Child } from './dom.ts';
import { partSign, sign } from './signs.ts';

export function morePanel(app: App) {
  const { t } = app;
  const entry = (icon: Child, label: string, line: string, test: string, click: () => void) =>
    h('button', { class: 'item', test, on: { click } }, h('span', { class: 'entry-sign' }, icon), h('span', { class: 'grow' }, h('b', {}, label), h('span', { class: 'soft' }, line)));
  return app.panel({
    title: t('more.title'), test: 'more',
    body: () => [
      h('div', { class: 'list' },
        entry(sign('star'), t('builds.title'), t('builds.lead'), 'open-builds', () => app.open(buildsPanel(app))),
        entry(sign('search'), t('discoveries.title'), t('discoveries.lead'), 'open-discoveries', () => app.open(discoveriesPanel(app)))),
      app.session.input.install?.possible && h('div', { class: 'list' },
        entry(sign('plus'), t('install.title'), t('install.lead'), 'install', () => void app.session.input.install?.ask())),
      h('h3', { class: 'section' }, t('settings.title')),
      settings(app),
      h('h3', { class: 'section' }, t('backup.title')),
      h('p', { class: 'soft' }, t('backup.lead')),
      h('div', { class: 'pair' }, app.button(t('backup.export'), () => void exportSave(app), { test: 'export' }), app.button(t('backup.import'), () => importSave(app), { test: 'import' })),
    ],
  });
}

function settings(app: App): Child {
  const { session, t } = app;
  const now = session.state.settings;
  const change = (part: Partial<Settings>) => {
    session.change({ settings: { ...session.state.settings, ...part } });
    app.sound('tap');
  };
  const toggle = (key: 'music' | 'sound' | 'explanations') => h('button', {
    class: `hardening${now[key] ? ' on' : ''}`, role: 'switch', 'aria-checked': now[key], test: `setting-${key}`, on: { click: () => change({ [key]: !now[key] }) },
  }, h('span', { class: 'switch' }), h('span', { class: 'grow' }, h('b', {}, t(`settings.${key}`))));
  return h('div', { class: 'list' }, toggle('music'), toggle('sound'), toggle('explanations'),
    h('div', { class: 'motion' }, h('b', {}, t('settings.motion')), h('div', { class: 'chips' }, (['system', 'calm', 'full'] as const).map((motion) => h('button', {
      class: `chip${now.motion === motion ? ' on' : ''}`, 'aria-pressed': now.motion === motion, test: `motion-${motion}`, on: { click: () => change({ motion }) },
    }, t(`settings.motion.${motion}`))))));
}

async function exportSave(app: App) {
  const file = await app.session.input.store.exportFile();
  const link = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' })), download: `starboy-${app.session.input.clock.today()}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  app.note(app.t('backup.exported'));
}

function importSave(app: App) {
  const picker = h('input', { type: 'file', accept: '.json,application/json' });
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    if (!file) return;
    const before = app.session.state;
    const result = await app.session.input.store.importFile(await file.text());
    if (!result.ok) return app.note(app.words.texts.importProblems[result.problem]);
    app.session.commit(result.state);
    app.layers.closeAll();
    app.note(app.t('backup.imported'), () => app.session.commit(before));
  });
  picker.click();
}

function buildsPanel(app: App) {
  const { session, words, t } = app;
  const now = () => session.input.clock.now().toString(36);
  const load = (saved: SavedBuild) => {
    const lit = session.graph.connected(new Set(Object.keys(saved.build.stars)));
    app.layers.closeAll();
    app.rebuild(withStars(saved.build, lit), t('builds.loaded', { name: saved.name }));
  };
  const layer = app.panel({
    title: t('builds.title'), test: 'builds',
    body: () => [
      h('p', { class: 'soft' }, t('builds.explain')),
      h('div', { class: 'list' }, session.state.builds.map((saved) => h('div', { class: 'saved' },
        h('button', { class: 'item', test: `build-${saved.id}`, on: { click: () => load(saved) } },
          h('span', { class: 'grow' }, h('b', {}, saved.name), h('span', { class: 'mini-row' }, saved.build.parts.map((part) => partSign(part, 20)),
            h('span', { class: 'soft' }, words.count('stars', Object.keys(saved.build.stars).length))))),
        h('button', { class: 'icon', 'aria-label': t('builds.change', { name: saved.name }), test: `build-change-${saved.id}`, on: { click: () => app.open(savedPanel(app, saved)) } }, sign('menu', 20))))),
      session.state.builds.length === 0 && h('p', { class: 'empty' }, t('builds.empty')),
      session.lit.size > 0 && app.button([sign('undo', 18), t('builds.clear')], () => {
        app.layers.closeAll();
        app.sound('starReturned');
        app.rebuild({ ...session.build, stars: {} }, t('builds.cleared'));
      }, { test: 'clear-stars', kind: 'plain' }),
    ],
    foot: () => app.button([sign('plus', 18), t('builds.save')], () =>
      app.open(savedPanel(app, { id: `b-${now()}`, name: t('builds.newName', { n: session.state.builds.length + 1 }), build: session.build })), { test: 'build-save', kind: 'main' }),
  });
  return layer;
}

function savedPanel(app: App, saved: SavedBuild) {
  const { session, t } = app;
  const exists = () => session.state.builds.some(({ id }) => id === saved.id);
  const field = h('input', { type: 'text', maxlength: 30, value: saved.name, test: 'build-name', autocomplete: 'off', enterkeyhint: 'done' });
  const keep = (build = saved.build) => {
    const next = { ...saved, name: field.value.trim() || saved.name, build };
    session.change({ builds: exists() ? session.state.builds.map((one) => (one.id === saved.id ? next : one)) : [...session.state.builds, next] });
    app.close(layer);
  };
  const isNew = !exists();
  const layer = app.panel({
    title: isNew ? t('builds.save') : saved.name, test: 'build-edit', size: 'sheet',
    body: () => [
      h('label', { class: 'field' }, t('builds.name'), field),
      !isNew && h('div', { class: 'pair' },
        app.button(t('builds.overwrite'), () => keep(session.build), { test: 'build-overwrite' }),
        app.button(t('builds.remove'), () => {
          const before = session.state.builds;
          session.change({ builds: before.filter(({ id }) => id !== saved.id) });
          app.close(layer);
          app.note(t('builds.removed'), () => session.change({ builds: before }));
        }, { test: 'build-remove', kind: 'plain' })),
    ],
    foot: () => app.button(t('builds.keep'), () => keep(), { test: 'build-keep', kind: 'main' }),
  });
  return layer;
}

function discoveriesPanel(app: App) {
  const { session, words, t } = app;
  return app.panel({
    title: t('discoveries.title'), test: 'discoveries',
    body: () => {
      const found = new Set(session.state.discoveries);
      const all = [...session.data.discoveries].sort((a, b) => Number(found.has(b.id)) - Number(found.has(a.id)));
      return [
        h('p', { class: 'soft' }, t('discoveries.explain')),
        h('div', { class: 'list' }, all.map(({ id }) => {
          const { name, line, hint } = words.texts.discoveries[id]!;
          const has = found.has(id);
          return h('div', { class: `discovery${has ? ' found' : ''}` }, sign('star', 22), h('span', { class: 'grow' }, h('b', {}, has ? name : t('discoveries.unknown')), h('span', { class: 'soft' }, has ? line : hint)));
        })),
      ];
    },
  });
}
