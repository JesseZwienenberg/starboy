/** Signs and figures: what the last moves spell, and which of the carried figures can be made. */
import type { AbilityDef, ElementId, FigureDef, FigureId, RuleParams, Sign } from '../contracts/fight/index.ts';
import { FIGURE_DARK, SIGNS } from '../contracts/fight/index.ts';

/** Moves that are not an ability of the row. */
export type PlainMove = 'dodge' | 'rest' | 'burst';
type CountsAs = readonly { params: RuleParams['countsAs'] }[];

const PLAIN: Readonly<Record<PlainMove, readonly Sign[]>> = { dodge: ['guard'], rest: ['breathe'], burst: SIGNS };
/** The longest recipe has four signs, the last of which is the current move. */
const REMEMBERED = 3;

export function signsOf(move: AbilityDef | PlainMove, rules: CountsAs): readonly Sign[] {
  const own = typeof move === 'string' ? PLAIN[move] : move.sign ? [move.sign] : [];
  const kind: PlainMove | ElementId = typeof move === 'string' ? move : move.element;
  const more = rules.flatMap(({ params }) => (params.moves !== kind ? [] : params.as === 'any' ? SIGNS : [params.as]));
  return more.length === 0 ? own : SIGNS.filter((sign) => own.includes(sign) || more.includes(sign));
}

const spells = (moves: readonly (readonly Sign[])[], recipe: readonly Sign[]): boolean =>
  moves.length >= recipe.length && recipe.every((sign, i) => moves[moves.length - recipe.length + i]!.includes(sign));

export function createFigures(carried: readonly FigureDef[], onlyFirst: boolean) {
  const own = onlyFirst ? carried.slice(0, 1) : carried;
  let moves: (readonly Sign[])[] = [];
  let dark = own.map(() => 0);
  let made = false;
  const finishes = (signs: readonly Sign[]): readonly FigureDef[] => own.filter((one, i) => dark[i]! <= 0 && spells([...moves, signs], one.recipe));
  return {
    finishes,
    /** The move is made. */
    add(signs: readonly Sign[]): readonly FigureDef[] {
      const now = finishes(signs);
      moves = [...moves, signs].slice(-REMEMBERED);
      made = now.length > 0;
      // Making one lights the others. It counts down at the end of this turn too.
      if (made && !onlyFirst) dark = own.map((one) => (now.includes(one) ? FIGURE_DARK + 1 : 0));
      return now;
    },
    endTurn(): void { dark = dark.map((turns) => Math.max(0, turns - 1)); },
    relight(): void { dark = own.map(() => 0); },
    /** The move this many before the current one. */
    before: (back: number): readonly Sign[] => moves[moves.length - back] ?? [],
    get made() { return made; },
    /** Remembers this moment; what it returns goes back to it, as often as asked. */
    keep(): () => void {
      const then = [moves, dark, made] as const;
      return () => { [moves, dark, made] = then; };
    },
    look: (): { signs: readonly (readonly Sign[])[]; figures: { figure: FigureId; missing: readonly Sign[]; dark: number }[] } => ({
      signs: moves,
      figures: own.map(({ id, recipe }, i) => {
        // How much of the recipe the moves so far have already spelled.
        let done = Math.min(recipe.length - 1, moves.length);
        while (done > 0 && !spells(moves, recipe.slice(0, done))) done--;
        return { figure: id, missing: recipe.slice(done), dark: dark[i]! };
      }),
    }),
  };
}
