# Koppeling met echte gegevens

Dit bestaat nog niet. Nu tikt de speler zelf aan wat die deed. Later kan een kleine server met login sport, slaap en wedstrijden alleen lezen, en dezelfde dagen aanleveren. Dit document beschrijft wat die server moet leveren, zodat het spel er niet voor hoeft te veranderen.

## Waar het binnenkomt

Alles over een dag gaat door één interface, `DaySource` in `src/contracts/day.ts`:

```ts
read(from: DayKey, to: DayKey): Promise<readonly DayFacts[]>
```

De versie van nu staat in `src/save/day-source.ts` en leest wat er is aangetikt. Een koppeling wordt een tweede `DaySource` in dezelfde map. Hij is een voorstel: het dagpuntscherm vult de gevonden bezigheden alvast in, de speler past ze aan en kiest zelf de kleur.

## Wat de server levert

Een lijst dagen. Een dag zonder gegevens ontbreekt gewoon.

| Veld | Soort | Betekenis |
|---|---|---|
| `day` | `JJJJ-MM-DD` | De dag volgens de klok van de speler, niet in UTC |
| `activities` | lijst | Wat er die dag was, zonder dubbele en in willekeurige volgorde |

`activities` kent alleen deze waarden:

| Waarde | Komt uit | Kleur van het punt |
|---|---|---|
| `padel` | een padeltraining of -wedstrijd | padel |
| `running` | een looptraining of -wedstrijd | hardlopen |
| `swimming` | een zwemtraining | zwemmen |
| `crossfit` | een CrossFit-les, krachttraining of Hyrox | CrossFit |
| `rest` | een nacht slaap is genoeg, of een dag zonder sport | slaap |
| `cooking` | niet te meten, blijft aantikken | eten |
| `project`, `together`, `outing` | eventueel een agenda | wit |

Voorbeeld van een antwoord:

```json
[
  { "day": "2030-01-01", "activities": ["running", "rest"] },
  { "day": "2030-01-03", "activities": ["padel"] }
]
```

## Wat de server nooit levert

Geen afstand, tijd, hartslag, calorieën, gewicht, slaapscore of uitslag. Het spel weet dat iets gebeurde en nooit hoeveel of hoe goed: een rustdag is evenveel waard als een training. Zo kan het spel er ook later niet over oordelen.

## Regels

- **Alleen lezen.** Het spel schrijft niets terug.
- **Het spel wacht nergens op.** Is er geen internet of geeft de server een fout, dan tikt de speler zelf, zonder melding.
- **Precies één punt per dag**, hoeveel er ook binnenkomt. Een dag met een punt verandert niet meer als er later nog gegevens komen.
- **De speler beslist.** Een punt wordt nooit vanzelf gepakt.
- **Privé.** De login staat alleen op de telefoon en gaat niet mee in het exportbestand. Gegevens komen nooit in de repository, ook niet als voorbeeld of test.
- Een bezigheid die het spel niet kent, slaat de koppeling over.
