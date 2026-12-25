# De poort

Gemaakt door `npm run gate`. Pas dit bestand niet met de hand aan.

**Alle eisen zijn gehaald.**

Vier getallen op een rij horen steeds bij De Tennisser, De Muur, De Lege Pagina en De Achtkoppige.

| Eis | Gemeten | Gehaald |
| --- | --- | --- |
| 0,2% tot 1% van de willekeurige builds wint | 0,58%, 0,48%, 0,24%, 0,26% | ja |
| De blinde speler wint in het midden na 50 tot 120 pogingen (de eerste baas mag sneller) | 100, 114, 101, 105 | ja |
| Minstens vier viertallen, elk goed voor minstens 8% van de winnaars | 5, 4, 5, 4 | ja |
| Geen onderdeel zit bij meer dan één baas in meer dan 90% van de winnaars | Víbora: De Tennisser; Diesel: De Muur; Zwemmer: De Muur; Smid: De Lege Pagina | ja |
| Geen grote ster zit in meer dan 70% van de winnaars | hoogste: `warm-up` met 62% | ja |
| Elke grote ster zit bij minstens één baas in minstens 5% van de winnaars | laagste: `dream-charge` met 15% | ja |
| Bij vier van de vijf winnaars verandert de uitslag of minstens 10% Reserve door twee onderdelen te wisselen of de orders weg te halen | 97%, 91%, 93%, 95% | ja |
| Met 45 punten vindt gericht zoeken in 200 pogingen geen build die alle bazen verslaat | 0 van 200 | ja |

## Hoe er gemeten is

- Per baas 100.000 willekeurige builds: vier onderdelen in willekeurige volgorde, drie willekeurige orders, en punten die langs echte paden van de hemel lopen, ook door sterren die niet per se helpen.
- De spelers dragen willekeurige items en hebben gekleurde punten, zoveel als vier gesimuleerde spelers hadden toen deze baas hun volgende doel was. Sterren van bazen die dan al verslagen zijn, doen mee.

| Baas | Punten | waarvan gekleurd | Items | Niveau |
| --- | --- | --- | --- | --- |
| De Tennisser | 35 | 1 | 3 | 2 |
| De Muur | 55 | 4 | 9 | 3 |
| De Lege Pagina | 72 | 7 | 10 | 3 |
| De Achtkoppige | 92 | 13 | 13 | 3 |
| Eén build voor alles | 45 | 4 | 9 | 3 |

- De blinde speler begint met een willekeurige build, verandert steeds één ding en houdt wat niet slechter is. 400 spelers per baas.
- "Twee onderdelen wisselen" is één willekeurige wissel per winnaar, niet de beste van alle zes.
- Gericht zoeken naar één build voor alles: 200 keer opnieuw beginnen, en elke keer 1000 stappen verbeteren op alle vier de bazen tegelijk.
- Alles draait met vaste startgetallen, dus opnieuw meten geeft hetzelfde.
- Vingerafdruk van de regels waarmee gemeten is: `b74dd196`. Van de items: `25df89a7`.

## Per baas

| Baas | Punten | Zwaarte | Winnaars | Blinde speler 25% / midden / 75% | Wissel telt | Orders tellen | Zonder orders verloren |
| --- | --- | --- | --- | --- | --- | --- | --- |
| De Tennisser | 35 | 4,47 | 585 | 51 / 100 / 171 | 93% | 47% | 18% |
| De Muur | 55 | 5,85 | 480 | 64 / 114 / 214 | 74% | 61% | 35% |
| De Lege Pagina | 72 | 8,2 | 243 | 60 / 101 / 176 | 85% | 56% | 37% |
| De Achtkoppige | 92 | 6,85 | 260 | 63 / 105 / 190 | 91% | 62% | 38% |

### Onderdelen in de winnaars

| Baas | Víbora | Diesel | Zwemmer | Smid | Slaper | Kok |
| --- | --- | --- | --- | --- | --- | --- |
| De Tennisser | 97% | 63% | 49% | 35% | 80% | 75% |
| De Muur | 52% | 99% | 94% | 88% | 21% | 46% |
| De Lege Pagina | 83% | 77% | 74% | 96% | 32% | 39% |
| De Achtkoppige | 88% | 48% | 82% | 85% | 37% | 60% |

### Viertallen met minstens 8% van de winnaars

- **De Tennisser:** Kok, Slaper, Zwemmer, Víbora (24%); Kok, Diesel, Slaper, Víbora (22%); Diesel, Slaper, Zwemmer, Víbora (11%); Diesel, Slaper, Smid, Víbora (10%); Kok, Diesel, Smid, Víbora (9%)
- **De Muur:** Diesel, Smid, Zwemmer, Víbora (38%); Kok, Diesel, Smid, Zwemmer (30%); Diesel, Slaper, Smid, Zwemmer (13%); Kok, Diesel, Zwemmer, Víbora (9%)
- **De Lege Pagina:** Diesel, Smid, Zwemmer, Víbora (35%); Kok, Smid, Zwemmer, Víbora (15%); Kok, Diesel, Smid, Víbora (13%); Diesel, Slaper, Smid, Víbora (10%); Diesel, Slaper, Smid, Zwemmer (9%)
- **De Achtkoppige:** Kok, Smid, Zwemmer, Víbora (31%); Diesel, Smid, Zwemmer, Víbora (14%); Slaper, Smid, Zwemmer, Víbora (13%); Kok, Diesel, Smid, Víbora (9%)

### Grote sterren in de winnaars

| Ster | De Tennisser | De Muur | De Lege Pagina | De Achtkoppige |
| --- | --- | --- | --- | --- |
| `drop-shot` | 32% | 18% | 34% | 61% |
| `short-rallies` | 27% | 33% | 52% | 55% |
| `left-side` | 19% | 12% | 30% | 36% |
| `off-the-glass` | 14% | 33% | 41% | 49% |
| `off-the-fence` | 12% | 17% | 38% | 39% |
| `venom-tail` | 31% | 25% | 55% | 42% |
| `pacemaker` | 12% | 36% | 31% | 34% |
| `warm-up` | 18% | 50% | 53% | 62% |
| `flywheel` | 7% | 42% | 36% | 29% |
| `long-line` | 11% | 62% | 37% | 18% |
| `second-wind` | 1% | 15% | 11% | 25% |
| `diesel` | 7% | 37% | 20% | 18% |
| `under-water` | 8% | 1% | 5% | 15% |
| `relay` | 16% | 29% | 43% | 53% |
| `full-lungs` | 11% | 32% | 35% | 42% |
| `tide` | 20% | 24% | 37% | 50% |
| `streamline` | 9% | 34% | 38% | 45% |
| `turning-point` | 18% | 23% | 36% | 56% |
| `intervals` | 17% | 27% | 26% | 20% |
| `bellows` | 7% | 28% | 44% | 50% |
| `last-rep` | 20% | 32% | 44% | 49% |
| `anvil` | 5% | 13% | 24% | 30% |
| `callus` | 2% | 7% | 17% | 35% |
| `glowing-iron` | 2% | 6% | 17% | 26% |
| `big-breakfast` | 15% | 27% | 25% | 56% |
| `all-prepared` | 9% | 21% | 31% | 51% |
| `dessert` | 5% | 8% | 13% | 29% |
| `broth` | 8% | 25% | 16% | 41% |
| `pantry` | 0% | 4% | 7% | 23% |
| `leftovers` | 3% | 20% | 16% | 53% |
| `dream-charge` | 8% | 4% | 3% | 15% |
| `night-shift` | 37% | 3% | 12% | 17% |
| `sleeping-in` | 13% | 16% | 24% | 32% |
| `power-nap` | 6% | 5% | 22% | 30% |
| `deep-night` | 2% | 3% | 8% | 17% |
| `hibernation` | 11% | 8% | 30% | 40% |

## Eén build voor alles

Hoeveel bazen de beste build van elke zoektocht versloeg: 0 bazen: 1×, 1 bazen: 123×, 2 bazen: 63×, 3 bazen: 13×, 4 bazen: 0×.

## Verzwaringen

Geen eis van de poort, wel nuttig om te weten: hoe 40 blinde spelers het doen, met hooguit 1000 pogingen. Voor één verzwaring hebben ze 15 punten meer dan bij de baas zelf, voor alle drie 35 meer.

| Baas | Verzwaring | Gewonnen | Pogingen in het midden |
| --- | --- | --- | --- |
| De Tennisser | `fifth-set` | 40 van 40 | 214 |
| De Tennisser | `left-handed` | 40 van 40 | 87 |
| De Tennisser | `no-coaching` | 40 van 40 | 48 |
| De Tennisser | alle drie samen | 38 van 40 | 492 |
| De Muur | `headwind` | 40 van 40 | 127 |
| De Muur | `missed-aid-station` | 39 van 40 | 162 |
| De Muur | `heat` | 39 van 40 | 85 |
| De Muur | alle drie samen | 36 van 40 | 232 |
| De Lege Pagina | `deadline` | 39 van 40 | 161 |
| De Lege Pagina | `inner-critic` | 40 van 40 | 87 |
| De Lege Pagina | `small-desk` | 40 van 40 | 68 |
| De Lege Pagina | alle drie samen | 39 van 40 | 176 |
| De Achtkoppige | `ninth-head` | 40 van 40 | 79 |
| De Achtkoppige | `sick-teammate` | 40 van 40 | 67 |
| De Achtkoppige | `warm-hall` | 40 van 40 | 66 |
| De Achtkoppige | alle drie samen | 40 van 40 | 69 |
