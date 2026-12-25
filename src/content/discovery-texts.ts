/** Teksten bij de ontdekkingen. `hint` is alles wat je vooraf ziet. */
import type { Texts } from '../contracts/index.ts';

type DiscoveryText = Texts['discoveries'][string];
const text = (name: string, hint: string, line: string): DiscoveryText => ({ name, hint, line });

export const discoveryTexts: Texts['discoveries'] = {
  'no-sleeper': text('Slaapgebrek', 'Slapen kan altijd nog.', 'Je versloeg een baas zonder de Slaper.'),
  'no-vibora': text('Zonder Gif', 'Het kan ook zonder scherpe tanden.', 'Je versloeg een baas zonder de Víbora.'),
  'no-smith': text('Hamer Thuisgelaten', 'Niet alles is een spijker.', 'Je versloeg een baas zonder de Smid.'),
  'hair-breadth': text('Op je Tandvlees', 'Winnen met niets over is ook winnen.', 'Je versloeg een baas met bijna geen Reserve over.'),
  roomy: text('Fluitend Binnen', 'Een baas kan ook makkelijk zijn.', 'Je versloeg een baas met meer dan de helft van je Reserve over.'),
  'no-orders': text('Automatische Piloot', 'Wat als je niets afspreekt?', 'Je versloeg een baas zonder één order.'),
  'all-orders': text('Alles Volgens Plan', 'Drie afspraken, en allemaal nodig.', 'Alle drie je orders kwamen aan de beurt, en je versloeg een baas.'),
  'no-big-stars': text('Klein maar Dapper', 'Grote sterren zijn niet verplicht.', 'Je haalde een uitdaging zonder één grote ster.'),
  'few-stars': text('Halflege Hemel', 'Minder licht, zelfde resultaat.', 'Je haalde een uitdaging met hooguit vijftien sterren.'),
  'one-region': text('Honkvast', 'Blijf eens lang op één plek.', 'Je versloeg een baas met minstens twintig sterren in één gebied.'),
  'six-regions': text('Rondreis', 'De hemel heeft zes kanten.', 'Je versloeg een baas met sterren in alle zes de gebieden.'),
  'many-big': text('Groot Denken', 'Waarom zou je klein beginnen?', 'Je versloeg een baas met minstens acht grote sterren.'),
  'duo-works': text('Goede Buren', 'Op de grens tussen twee gebieden gebeurt iets.', 'Een duo-ster hielp je aan de winst.'),
  'three-duos': text('Grensganger', 'Eén grens is geen grens.', 'Je haalde een uitdaging met minstens drie duo-sterren.'),
  passenger: text('De Meelifter', 'Niet iedereen hoeft iets te doen.', 'Je won terwijl één onderdeel bijna niets deed.'),
  'fresh-legs': text('Fris als een Hoentje', 'Kan het ook zonder zweten?', 'Je won en niemand kwam ooit boven de helft van zijn vermoeidheid.'),
  'last-legs': text('Nog Net Overeind', 'Win, en val dan pas om.', 'Je won terwijl er iemand bijna helemaal op was.'),
  'full-shelves': text('Volle Planken', 'Hamsteren mag.', 'Al je voorraden waren tegelijk bijna vol.'),
  'empty-shelves': text('De Bodem Gezien', 'Alles op, en toch door.', 'Al je voorraden waren tegelijk bijna leeg, en toch won je.'),
  flawless: text('Foutloos', 'Geen enkele misser. Kan dat?', 'Je haalde een uitdaging zonder één tekort.'),
  'false-start': text('Valse Start', 'Ook snel klaar zijn is een kunst.', 'Je was al in de eerste fase klaar bij een baas. Dat was vast een test.'),
  'so-close': text('Zó Dichtbij', 'De laatste tel is de langste.', 'Je kwam tot vlak voor het eind van een baas.'),
  comeback: text('Terug van Weggeweest', 'Halverwege bijna leeg is nog niet voorbij.', 'Voor de helft was je Reserve bijna op, en toch versloeg je een baas.'),
  clockwise: text('Met de Klok Mee', 'De hemel is een kring. Je rij ook?', 'Je won met vier onderdelen in de volgorde van de hemel.'),
  'fully-packed': text('Volle Bepakking', 'Niemand gaat met lege handen weg.', 'Je won terwijl iedereen een item droeg, jij ook.'),
  'empty-handed': text('Met Lege Handen', 'Laat je spullen eens thuis.', 'Je versloeg een baas met een verzwaring, zonder één item te dragen.'),
  'right-place': text('Op zijn Plek', 'Een kleur voelt zich ergens thuis.', 'Je won met minstens tien gekleurde punten in hun eigen gebied.'),
  'white-light': text('Wit Licht', 'Wat je met anderen doet, telt overal.', 'Je won met minstens vijf witte punten in je hemel.'),
  'second-life': text('Tweede Leven', 'Soms gebeurt het beste pas als het bijna misgaat.', 'Een ster redde je op het laatste moment, en je won.'),
  'chain-reaction': text('Kettingreactie', 'Laat alles tegelijk gebeuren.', 'Vijf verschillende regels van je sterren en items werkten in één poging.'),
};
