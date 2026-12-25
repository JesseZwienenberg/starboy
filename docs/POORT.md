# De poort

Gemaakt door `npm run gate`. Pas dit bestand niet met de hand aan.

**Alle eisen zijn gehaald.**

Vier getallen op een rij horen steeds bij De Tennisser, De Muur, De Lege Pagina en De Achtkoppige.

| Eis | Gemeten | Gehaald |
| --- | --- | --- |
| 0,2% tot 1% van de willekeurige builds wint | 0,60%, 0,52%, 0,35%, 0,29% | ja |
| De blinde speler wint in het midden na 50 tot 120 pogingen (de eerste baas mag sneller) | 83, 108, 79, 85 | ja |
| Minstens vier viertallen, elk goed voor minstens 8% van de winnaars | 5, 4, 5, 5 | ja |
| Geen onderdeel zit bij meer dan één baas in meer dan 90% van de winnaars | Víbora: De Tennisser; Diesel: De Muur; Zwemmer: De Muur; Smid: De Lege Pagina | ja |
| Geen grote ster zit in meer dan 70% van de winnaars | hoogste: `drop-shot` met 67% | ja |
| Elke grote ster zit bij minstens één baas in minstens 5% van de winnaars | laagste: `dream-charge` met 12% | ja |
| Bij vier van de vijf winnaars verandert de uitslag of minstens 10% Reserve door twee onderdelen te wisselen of de orders weg te halen | 94%, 88%, 96%, 94% | ja |
| Met 45 punten vindt gericht zoeken in 200 pogingen geen build die alle bazen verslaat | 0 van 200 | ja |

## Hoe er gemeten is

- Per baas 100.000 willekeurige builds: vier onderdelen in willekeurige volgorde, drie willekeurige orders, en punten die langs echte paden van de hemel lopen, ook door sterren die niet per se helpen.
- Alleen gewone punten, zonder items en zonder sterren van verslagen bazen. Gekleurde punten en items maken een speler dus iets sterker dan hier gemeten.
- De blinde speler begint met een willekeurige build, verandert steeds één ding en houdt wat niet slechter is. 400 spelers per baas.
- "Twee onderdelen wisselen" is één willekeurige wissel per winnaar, niet de beste van alle zes.
- Gericht zoeken naar één build voor alles: 200 keer opnieuw beginnen, en elke keer 1000 stappen verbeteren op alle vier de bazen tegelijk.
- Alles draait met vaste startgetallen, dus opnieuw meten geeft hetzelfde.
- Vingerafdruk van de regels waarmee gemeten is: `ab4f5124`.

## Per baas

| Baas | Punten | Zwaarte | Winnaars | Blinde speler 25% / midden / 75% | Wissel telt | Orders tellen | Zonder orders verloren |
| --- | --- | --- | --- | --- | --- | --- | --- |
| De Tennisser | 35 | 4,35 | 604 | 49 / 83 / 144 | 91% | 45% | 19% |
| De Muur | 55 | 5,36 | 519 | 52 / 108 / 191 | 74% | 57% | 35% |
| De Lege Pagina | 72 | 7,59 | 352 | 42 / 79 / 132 | 90% | 56% | 40% |
| De Achtkoppige | 92 | 6,19 | 295 | 52 / 85 / 150 | 87% | 59% | 37% |

### Onderdelen in de winnaars

| Baas | Víbora | Diesel | Zwemmer | Smid | Slaper | Kok |
| --- | --- | --- | --- | --- | --- | --- |
| De Tennisser | 97% | 65% | 50% | 28% | 81% | 79% |
| De Muur | 43% | 98% | 94% | 85% | 30% | 49% |
| De Lege Pagina | 89% | 67% | 74% | 91% | 34% | 45% |
| De Achtkoppige | 85% | 49% | 75% | 85% | 39% | 67% |

### Viertallen met minstens 8% van de winnaars

- **De Tennisser:** Kok, Diesel, Slaper, Víbora (25%); Kok, Slaper, Zwemmer, Víbora (22%); Diesel, Slaper, Zwemmer, Víbora (13%); Kok, Diesel, Zwemmer, Víbora (10%); Kok, Slaper, Smid, Víbora (9%)
- **De Muur:** Kok, Diesel, Smid, Zwemmer (29%); Diesel, Smid, Zwemmer, Víbora (29%); Diesel, Slaper, Smid, Zwemmer (19%); Kok, Diesel, Zwemmer, Víbora (9%)
- **De Lege Pagina:** Diesel, Smid, Zwemmer, Víbora (29%); Kok, Smid, Zwemmer, Víbora (20%); Kok, Diesel, Smid, Víbora (12%); Diesel, Slaper, Smid, Víbora (11%); Slaper, Smid, Zwemmer, Víbora (8%)
- **De Achtkoppige:** Kok, Smid, Zwemmer, Víbora (26%); Slaper, Smid, Zwemmer, Víbora (13%); Kok, Diesel, Smid, Víbora (12%); Kok, Diesel, Zwemmer, Víbora (9%); Diesel, Smid, Zwemmer, Víbora (8%)

### Grote sterren in de winnaars

| Ster | De Tennisser | De Muur | De Lege Pagina | De Achtkoppige |
| --- | --- | --- | --- | --- |
| `drop-shot` | 31% | 12% | 40% | 67% |
| `short-rallies` | 27% | 26% | 48% | 55% |
| `left-side` | 19% | 9% | 33% | 46% |
| `off-the-glass` | 14% | 29% | 35% | 46% |
| `off-the-fence` | 9% | 13% | 36% | 36% |
| `venom-tail` | 34% | 21% | 48% | 36% |
| `pacemaker` | 12% | 38% | 31% | 32% |
| `warm-up` | 23% | 48% | 49% | 59% |
| `flywheel` | 10% | 38% | 22% | 28% |
| `long-line` | 9% | 65% | 33% | 22% |
| `second-wind` | 2% | 19% | 11% | 20% |
| `diesel` | 5% | 40% | 16% | 17% |
| `under-water` | 8% | 1% | 13% | 12% |
| `relay` | 15% | 27% | 39% | 51% |
| `full-lungs` | 15% | 29% | 37% | 44% |
| `tide` | 19% | 21% | 42% | 48% |
| `streamline` | 8% | 34% | 34% | 47% |
| `turning-point` | 17% | 22% | 35% | 53% |
| `intervals` | 15% | 35% | 32% | 14% |
| `bellows` | 7% | 28% | 49% | 49% |
| `last-rep` | 17% | 31% | 49% | 44% |
| `anvil` | 3% | 16% | 30% | 30% |
| `callus` | 1% | 7% | 21% | 28% |
| `glowing-iron` | 2% | 5% | 17% | 24% |
| `big-breakfast` | 13% | 29% | 22% | 63% |
| `all-prepared` | 8% | 23% | 32% | 55% |
| `dessert` | 7% | 11% | 15% | 33% |
| `broth` | 8% | 25% | 22% | 51% |
| `pantry` | 1% | 4% | 4% | 25% |
| `leftovers` | 2% | 26% | 12% | 58% |
| `dream-charge` | 7% | 5% | 7% | 12% |
| `night-shift` | 36% | 6% | 18% | 16% |
| `sleeping-in` | 9% | 16% | 31% | 38% |
| `power-nap` | 6% | 5% | 20% | 31% |
| `deep-night` | 2% | 4% | 12% | 19% |
| `hibernation` | 13% | 8% | 29% | 38% |

## Eén build voor alles

Hoeveel bazen de beste build van elke zoektocht versloeg: 0 bazen: 1×, 1 bazen: 134×, 2 bazen: 52×, 3 bazen: 13×, 4 bazen: 0×.

## Verzwaringen

Geen eis van de poort, wel nuttig om te weten: hoe 40 blinde spelers het doen, met hooguit 1000 pogingen. Voor één verzwaring hebben ze 15 punten meer dan bij de baas zelf, voor alle drie 35 meer.

| Baas | Verzwaring | Gewonnen | Pogingen in het midden |
| --- | --- | --- | --- |
| De Tennisser | `fifth-set` | 39 van 40 | 179 |
| De Tennisser | `left-handed` | 40 van 40 | 54 |
| De Tennisser | `no-coaching` | 40 van 40 | 54 |
| De Tennisser | alle drie samen | 35 van 40 | 251 |
| De Muur | `headwind` | 39 van 40 | 118 |
| De Muur | `missed-aid-station` | 40 van 40 | 140 |
| De Muur | `heat` | 40 van 40 | 72 |
| De Muur | alle drie samen | 39 van 40 | 254 |
| De Lege Pagina | `deadline` | 39 van 40 | 177 |
| De Lege Pagina | `inner-critic` | 40 van 40 | 75 |
| De Lege Pagina | `small-desk` | 40 van 40 | 60 |
| De Lege Pagina | alle drie samen | 38 van 40 | 184 |
| De Achtkoppige | `ninth-head` | 40 van 40 | 60 |
| De Achtkoppige | `sick-teammate` | 40 van 40 | 58 |
| De Achtkoppige | `warm-hall` | 40 van 40 | 66 |
| De Achtkoppige | alle drie samen | 40 van 40 | 47 |
