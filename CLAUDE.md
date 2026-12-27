# Starboy

Nederlandstalige RPG voor Android, als PWA op GitHub Pages. De opdracht staat in `docs/BRIEF.md`: lees die helemaal voordat je iets bouwt. Keuzes die de briefing openlaat staan in `DECISIONS.md`, één regel per keuze.

**Het gevecht wordt vernieuwd.** `docs/GEVECHT.md` is de opdracht daarvoor en gaat vóór de briefing waar ze botsen. De nieuwe contracten staan in `src/contracts/fight`. Het oude spel blijft live en ongewijzigd tot Geheel het in één keer vervangt. De motor in `src/fight` kent twee regels: een build mét `figures` volgt de tweede proef (`deepCatalog`, `deepBosses`), een build zonder de eerste (`fightCatalog`, `bosses`), en die eerste geeft altijd dezelfde gevechten.

## Commando's

| Commando | Doet |
|---|---|
| `npm run dev` | ontwikkelserver |
| `npm run check` | typecheck, unittests en build; draai dit vóór elke push |
| `/src/sky/preview/?lit=60` in de ontwikkelserver | de hemel los bekijken, met voorbeelddata; met `&fight` de grote hemel van het nieuwe gevecht, met `&trial` de 48 sterren van de tweede proef |
| `/gevecht/` in de ontwikkelserver | de proef van het nieuwe gevecht (`src/app/fight.ts`), live op `/starboy/gevecht/` |
| `/gevecht2/` in de ontwikkelserver | de tweede proef (`src/app/fight2.ts`), live op `/starboy/gevecht2/` |
| `node tools/balance/tune.ts` | stelt de zwaarte van de acht gewone uitdagingen af |
| `npm run e2e` | Playwright op 390 × 800 tegen de echte build |
| `node tools/icon/render.ts` | tekent de app-iconen opnieuw |
| `node tools/simulate/run.ts 1 40` | een gesimuleerde speler: 60 dagen met 40 pogingen per dag |
| `node tools/fight-gate/run.ts` | meet de eisen van het nieuwe gevecht met de echte motor in `src/fight` (een paar minuten; `BUILDS=300` duurt er één) |
| `node tools/fight-gate/deep.ts` | hetzelfde voor de tweede proef, met sterren, items en sterrenbeelden (`BUILDS=400` duurt ruim een minuut; `FROM=5000` neemt builds waarop niets is afgesteld) |
| `node tools/fight-depth/run.ts` | vergelijkt de regels van de eerste en de tweede proef in een klein model (ruim een halve minuut); `loops.ts` ernaast herhaalt zes zetten in de echte motor, `rivals.ts` meet of schetsen van nieuwe bazen andere builds vragen en `item-worth.ts` welke builds een item helpt (elk een paar minuten) |
| `node tools/fight-proof/run.ts` | rekent de eerste regels van het nieuwe gevecht na, van vóór de beurten (anderhalve minuut; `BUILDS=1500` gaat sneller) |
| `npm run gate` | meet de poort opnieuw en schrijft `docs/POORT.md` (ruim twee minuten); nodig na elke wijziging aan regels of getallen van de motor of aan items |
| `UPDATE_OUTCOMES=1 npx vitest run tests/engine` | legt nieuwe uitkomsten van de motor vast |

`@playwright/test` staat vast op de versie waarvan Chromium in de cloudomgeving klaarstaat. CI (`.github/workflows/ci.yml`) draait `check` en `e2e`. `deploy.yml` publiceert `main` naar https://jessezwienenberg.github.io/starboy/. De service worker (`src/app/pwa`) bewaart elk bestand uit `dist`; een nieuwe versie wacht tot de speler de app verlaat.

## Wie beheert wat

| Thread | Mappen |
|---|---|
| Motor | `src/engine`, `tools/gate`, `docs/POORT.md` (rapport), `src/contracts/effects.ts` en `challenge.ts` |
| Motor, nieuw gevecht | `src/fight`, `tools/fight-gate`, `src/contracts/fight` (behalve `view.ts`, `save.ts` en `texts.ts`) |
| Hemel | `src/sky` (ook `src/sky/stage`: de ene renderer met nabewerking) |
| Bazen | `src/bosses`, `src/run`, `tools/models`, `public/models` |
| Schermen | `src/ui`, `src/audio`, `src/save`, `docs/KOPPELING.md` |
| Inhoud | `src/content`, `tools/balance`, `src/game` (punten, beloningen, ontdekkingen, Ster van de Dag) |
| Geheel | `src/app`, `e2e`, configuratie, CI, de overige contracten |

- Werk alleen in je eigen mappen. Heb je iets van een ander nodig, gebruik dan het contract.
- Een contract mag veranderen, in een kleine eigen pull request die ook alle gebruikers ervan bijwerkt. Vul liever aan dan dat je iets hernoemt.
- Getallen van onderdelen, sterren, bazen en verzwaringen staan in `src/engine/data`, want de poort stelt ze af. De teksten erbij staan in `src/content`, net als de getallen van items en gewone uitdagingen. Voeg je een id toe, zet er dan meteen een voorlopige tekst bij.
- `tests/contracts/examples.ts` laat zien hoe sterren, bazen, items en een logboek er als data uitzien.

## Vaste regels

- Geen toeval in een poging. `src/engine` gebruikt alleen `+ - * /`, `sqrt` en exacte functies als `min` en `floor`, en kent geen tijd, DOM of Three.js. `tests/contracts/purity.test.ts` bewaakt dit.
- De speler raakt nooit iets kwijt: bewaar wat verdiend is en leid af wat over is. Geen reeksen, geen verwijten, geen overzicht van gemiste dagen.
- Nooit een knop die de beste build geeft. Een aanwijzing mag, de oplossing niet.
- Een baas, uitdaging of verzwaring is alleen data, opgebouwd uit `TraitParams`.
- Id's staan in opgeslagen spellen: nooit hernoemen of hergebruiken.
- Code en bestandsnamen in het Engels. Alles wat de speler leest in natuurlijk Nederlands, je-vorm, alleen in `src/content`.
- Niets van een andere server tijdens het spelen.
- De repository is openbaar: geen uitslagen, tijden, namen, agenda of gezondheidsgegevens van de eigenaar in code, tests, voorbeelden of commits.
- Merge je eigen pull request zodra CI groen is. Nooit force-pushen naar `main`.
- Kijk zelf naar screenshots van wat je maakt. Geslaagde tests zeggen niets over mooi of leuk.
