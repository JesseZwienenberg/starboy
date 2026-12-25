/** How each boss is drawn. A boss without an entry here gets `DEFAULT_LOOK`, so a new model needs no code. */
export interface BossLook {
  /** `contour`: gold height lines. `strata`: the same, broken off at every stone. `ruled`: the straight lines of writing paper. */
  lines: 'contour' | 'strata' | 'ruled';
  lineStrength: number;
  /** How much light and shadow show the shape itself, with the color of the material. */
  body: number;
  bodyColor: string;
  /** Light in seams and folds, and whether it glows and fades like embers. */
  markStrength: number;
  markColor: string;
  embers: boolean;
  /** Each part gets the color of a region of the sky towards its end. */
  partColors: boolean;
  /** How far the parts with the most freedom swing. */
  sway: number;
  /** Parts below this number move as one body, the others each on their own. */
  bodyParts: number;
  /** Height at which the body starts to dissolve into stars, and where it is gone. */
  mist: readonly [from: number, to: number];
  eyeSize: number;
  /** The eyes and the writing on the face stay away until `setFocus`. */
  blankUntilFocus: boolean;
}

export const DEFAULT_LOOK: BossLook = {
  lines: 'contour', lineStrength: 1, body: 0, bodyColor: '#8fa8e8', markStrength: 0, markColor: '#ffb45e', embers: false,
  partColors: false, sway: 0.06, bodyParts: 1, mist: [3, -0.9], eyeSize: 1.5, blankUntilFocus: false,
};

export const BOSS_LOOKS: Readonly<Record<string, Partial<BossLook>>> = {
  'tennis-player': {},
  'eight-headed': { partColors: true, sway: 0.55, mist: [1.9, 0.1], eyeSize: 0.93 },
  'the-wall': {
    lines: 'strata', lineStrength: 0.75, body: 0.075, bodyColor: '#7f8fc4', markStrength: 1, markColor: '#ff9a3c', embers: true,
    sway: 0.09, bodyParts: 2, mist: [2.4, -0.9], eyeSize: 1.25,
  },
  'empty-page': {
    lines: 'ruled', lineStrength: 0.8, body: 0.2, bodyColor: '#b9c2ee', markStrength: 0.7, markColor: '#ffe2b0',
    sway: 0.3, bodyParts: 3, mist: [2.6, -0.9], eyeSize: 1.5, blankUntilFocus: true,
  },
};

export const lookOf = (model: string): BossLook => ({ ...DEFAULT_LOOK, ...BOSS_LOOKS[model] });
