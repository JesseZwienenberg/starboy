# Boss models

`public/models/*.bin` is made here and committed. The game only reads it, with `src/bosses`.

| Command | Does |
|---|---|
| `node tools/models/build.ts [name ...]` | makes the models, without names all four |
| `node tools/models/look.ts out.png "boss=tennis-player,the-wall&scale=2"` | picture of the models next to each other, in the light of the style study |
| `npm run dev`, then `/tools/models/preview/index.html?boss=the-wall` | the same, moving |

The preview also takes `focus` and `gone` (0 to 1), `angle` (-0.8 to 0.8) and `time`.

- `tennis-player` and `eight-headed` come from `reference/stijl/bosses.js`.
- `the-wall.ts` and `empty-page.ts` melt distance functions together (`shapes.ts`) and turn the result into triangles.
- `mark` is the light in seams and folds, `sway` how far a point swings, `part` which piece it belongs to.
- How a boss is drawn is data in `src/bosses/looks.ts`. A model without an entry gets the look of the Tennisser.
