# Proef van de motor

Puur rekenen, geen beeld en geen toeval binnen een poging (alleen het zoeken gebruikt willekeur, met een vaste seed). Bedoeld als vertrekpunt; de code is een snelle proef en geen voorbeeld van nette opzet.

- `motor.mjs`: `run(build, baas, logboek?)` met zes onderdelen, 24 grote sterren, orders en vier bazen (`BOSS`). `schaal` is de zwaarte.
- `node zoek.mjs 5 18`: 30.000 willekeurige builds per baas met 5 grote en 18 gewone sterren. Zoekt de zwaarte waarbij 0,5% wint, telt wat er in winnende builds zit, en zoekt één build voor alle bazen. Duurt een paar minuten.
- `node tempo.mjs 5 18`: hoeveel pogingen een blinde speler nodig heeft (steeds één verandering, houden wat niet slechter is).

## Gemeten

Zwaarte waarbij 0,5% van de willekeurige builds wint, en het aantal pogingen van de blinde speler (80 keer per baas, hooguit 3.000 pogingen):

| Baas | Zwaarte | Mediaan, 5 grote en 18 gewone | Mediaan, 3 grote en 10 gewone |
|---|---|---|---|
| muur | 3,15 | 83 | 1.381 |
| acht | 2,34 | 70 | 3.000 (niet gehaald) |
| tennis | 3,17 | 67 | 283 |
| leeg | 3,11 | 65 | 407 |

Welk deel van de winnaars van de ene baas (rij) ook van de andere wint:

| | muur | acht | tennis | leeg |
|---|---|---|---|---|
| muur | | 0% | 9% | 0% |
| acht | 0% | | 1% | 5% |
| tennis | 9% | 1% | | 6% |
| leeg | 0% | 5% | 6% | |

## Bekende gebreken

- Vrijwel verplicht: Zwemmer, Diesel en Víbora bij `muur`, Kok en Smid bij `acht`, Víbora en Kok bij `tennis`, Smid en Víbora bij `leeg`.
- Bijna nooit in een winnaar: Geduld, Onderwater, Winterslaap. Zwak: Droomlading, Tweede adem en Lange lijn bij `acht`.
- Gericht zoeken vond in 1 van 14 pogingen een build die alle vier verslaat.
- `droomlading`, `keerpunt` en `hek` wijken in detail af van de tekst in de briefing. De briefing gaat voor.
- Verbindingen tussen sterren, items en duo-sterren zitten er niet in. Echte builds hebben ook sterren nodig om ergens te komen.
