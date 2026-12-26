import { h, type Child } from '../dom.ts';
import { partColor } from '../signs.ts';
import type { AbilityKind } from './answers.ts';
import type { Kit } from './kit.ts';
import { kindSign } from './signs.ts';

const CHAPTERS = ['basic', 'abilities', 'breath', 'chain', 'coming', 'heavy', 'status', 'life', 'burst', 'crit', 'tired', 'pause'] as const;
const KINDS: readonly AbilityKind[] = ['strike', 'heavy', 'evade', 'guard', 'interrupt', 'heal', 'shield', 'breath', 'speed'];

/** Everything about fighting in one place, to look up whenever something is unclear. */
export function guidePage(kit: Kit, back: () => void) {
  const { t, texts, input } = kit;
  const row = (sign: Child, name: string, line: string) => h('li', {}, sign, h('span', { class: 'grow' }, h('b', {}, name), h('span', { class: 'soft small' }, line)));
  const more: Partial<Record<(typeof CHAPTERS)[number], Child>> = {
    abilities: h('ul', { class: 'still-list' }, KINDS.map((kind) => row(kindSign(kind), t(`word.${kind}`), t(`kind.${kind}`)))),
    chain: h('ul', { class: 'still-list' }, input.catalog.elements.map(({ id, link }) =>
      row(h('i', { class: 'dot', style: `--own:${partColor(id)}` }), `${kit.elementName(id)}: ${t(`link.${link}`)}`, t(`link.${link}.line`)))),
    status: h('ul', { class: 'still-list' }, Object.values(texts.statuses).map(({ name, line }) => row(null, name, line))),
  };
  const page = kit.page(t('guide.title'), 'guide', back,
    h('p', { class: 'soft' }, t('guide.lead')),
    CHAPTERS.map((id) => h('details', { test: `guide-${id}`, ...(id === 'basic' ? { open: true } : {}) }, h('summary', {}, t(`guide.${id}`)),
      h('div', { class: 'chapter' }, t(`guide.${id}.line`).split('\n').map((line) => h('p', {}, line)), more[id]))));
  page.classList.add('guide');
  return page;
}
