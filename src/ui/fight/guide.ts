import { SIGNS } from '../../contracts/fight/index.ts';
import { h, type Child } from '../dom.ts';
import { partColor } from '../signs.ts';
import type { AbilityKind } from './answers.ts';
import type { Kit } from './kit.ts';
import { kindSign, signMark } from './signs.ts';

export const CHAPTERS = ['turn', 'basic', 'abilities', 'breath', 'signs', 'chain', 'coming', 'forks', 'heavy', 'status', 'life', 'burst', 'crit', 'tired'] as const;
/** Chapters that the first proof does without. */
const ONLY_FIGURES: readonly string[] = ['signs', 'forks'];
export const KINDS: readonly AbilityKind[] = ['strike', 'heavy', 'evade', 'guard', 'interrupt', 'heal', 'shield', 'breath', 'speed'];

/** Everything about fighting in one place, to look up whenever something is unclear. */
export function guidePage(kit: Kit, back: () => void) {
  const { t, by, texts, input } = kit;
  const chapters = CHAPTERS.filter((id) => input.catalog.figures || !ONLY_FIGURES.includes(id));
  const row = (sign: Child, name: string, line: string) => h('li', {}, sign, h('span', { class: 'grow' }, h('b', {}, name), h('span', { class: 'soft small' }, line)));
  const more: Partial<Record<(typeof CHAPTERS)[number], Child>> = {
    abilities: h('ul', { class: 'still-list' }, KINDS.map((kind) => row(kindSign(kind), t(`word.${kind}`), t(`kind.${kind}`)))),
    signs: texts.signs && h('ul', { class: 'still-list' }, SIGNS.map((one) => row(signMark(one, 22), texts.signs![one].name, texts.signs![one].line))),
    chain: h('ul', { class: 'still-list' }, input.catalog.elements.map(({ id, link }) =>
      row(h('i', { class: 'dot', style: `--own:${partColor(id)}` }), kit.elementName(id), t(`link.${link}.line`)))),
    status: h('ul', { class: 'still-list' }, Object.values(texts.statuses).map(({ name, line }) => row(null, name, line))),
  };
  const page = kit.page(t('guide.title'), 'guide', back,
    h('p', { class: 'soft' }, t('guide.lead')),
    chapters.map((id) => h('details', { test: `guide-${id}`, ...(id === 'turn' ? { open: true } : {}) }, h('summary', {}, by(`guide.${id}`)),
      h('div', { class: 'chapter' }, by(`guide.${id}.line`).split('\n').map((line) => h('p', {}, line)), more[id]))));
  page.classList.add('guide');
  return page;
}
