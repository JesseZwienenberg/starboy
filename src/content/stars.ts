/**
 * Voorlopige teksten van de Motor bij de regels in `src/engine/data`: wat er staat
 * klopt met wat de motor doet. De thread Inhoud mag alles mooier maken.
 */
import type { Named } from '../contracts/index.ts';

type Lines = Readonly<Record<string, Named>>;

export const bigStarTexts: Lines = {
  'drop-shot': { name: 'Dropshot', line: 'De Draai van de Víbora is twee keer zo sterk, maar zelf levert hij minder.' },
  'short-rallies': { name: 'Korte rally’s', line: 'De Víbora is veel sterker in de eerste vier tellen na een pauze, en daarna wat zwakker.' },
  'left-side': { name: 'Linkerkant', line: 'De Víbora is veel sterker als hij vooraan staat, en wat zwakker op elke andere plek.' },
  'off-the-glass': { name: 'Van het glas', line: 'Een deel van wat niet meer in je voorraad past, komt terug als Tempo, maar je voorraad is kleiner.' },
  'off-the-fence': { name: 'Van het hek', line: 'Elke derde fout telt niet, maar je begint met minder Reserve.' },
  'venom-tail': { name: 'Gifstaart', line: 'Elke derde uithaal van de Víbora raakt dubbel, maar kost Focus.' },

  pacemaker: { name: 'Haas', line: 'Wie achter de Diesel loopt levert veel meer, maar de Diesel zelf levert minder.' },
  'warm-up': { name: 'Warmlopen', line: 'De eerste fase is zwaarder, maar iedereen wordt de hele poging minder snel moe.' },
  flywheel: { name: 'Vliegwiel', line: 'Een vermoeide Diesel levert juist veel meer, maar hij herstelt langzamer.' },
  'long-line': { name: 'Lange lijn', line: 'Lange fases vragen minder, korte fases vragen meer.' },
  'second-wind': { name: 'Tweede adem', line: 'Zakt je Reserve onder een kwart, dan krijg je één keer een flinke teug Adem.' },
  diesel: { name: 'Diesel', line: 'Elke fase zonder rust maakt de Diesel sneller, en rusten zet dat terug.' },

  'under-water': { name: 'Onder water', line: 'De eerste drie tellen van elke fase telt alleen je Adem, maar je begint met minder Reserve.' },
  relay: { name: 'Estafette', line: 'De Zuurstof van de Zwemmer bereikt iedereen na hem, maar zelf levert hij iets minder.' },
  'full-lungs': { name: 'Volle longen', line: 'Met veel Adem in voorraad levert iedereen meer, maar je begint met een kleinere voorraad.' },
  tide: { name: 'Getij', line: 'De Zwemmer levert vier tellen bijna dubbel en daarna vier tellen de helft.' },
  streamline: { name: 'Stroomlijn', line: 'Kom je Tempo tekort, dan springt je Adem bij.' },
  'turning-point': { name: 'Keerpunt', line: 'Alle Rust die binnenkomt telt dubbel, maar pauzeren helpt veel minder en Rust bewaren kan niet.' },

  intervals: { name: 'Intervallen', line: 'De Smid werkt twee tellen, rust er twee, en slaat dan veel harder.' },
  bellows: { name: 'Blaasbalg', line: 'De Smid levert veel meer, zolang er Adem is om te verbranden.' },
  'last-rep': { name: 'Nog één herhaling', line: 'Met weinig Reserve levert iedereen veel meer, maar je begint met minder.' },
  anvil: { name: 'Aambeeld', line: 'De Smid blijft doorslaan en bewaart wat over is, tot het in de laatste fase in één keer loskomt.' },
  callus: { name: 'Eelt', line: 'Het eerste tekort van elke fase telt niet, maar pauzeren helpt iets minder.' },
  'glowing-iron': { name: 'Gloeiend ijzer', line: 'De Smid wordt elke tel sterker, maar je Focus zakt mee.' },

  'big-breakfast': { name: 'Stevig ontbijt', line: 'De eerste fase kost niets, maar je begint met veel minder Reserve.' },
  'all-prepared': { name: 'Alles staat klaar', line: 'Je begint met een goed gevulde voorraad, maar er past minder in.' },
  dessert: { name: 'Toetje', line: 'De Kok levert veel meer als hij achteraan staat, en iets minder op elke andere plek.' },
  broth: { name: 'Bouillon', line: 'Alles wat de Kok ruilt geeft ook Rust, maar hij levert iets minder.' },
  pantry: { name: 'Voorraadkast', line: 'Wat niet past gaat mee naar de volgende fase, maar je voorraad is iets kleiner.' },
  leftovers: { name: 'Restjesdag', line: 'Een tekort vul je aan met wat je over hebt, met flink verlies, en je begint met minder Reserve.' },

  'dream-charge': { name: 'Droomlading', line: 'De Slaper doet drie beurten niets, geeft dan iedereen Rust en wordt één tel klaarwakker.' },
  'night-shift': { name: 'Nachtdienst', line: 'De Slaper levert veel meer Focus, maar er komt minder Rust binnen.' },
  'sleeping-in': { name: 'Uitslapen', line: 'Tussen twee fases herstelt iedereen bijna helemaal, maar er blijft weinig voorraad over.' },
  'power-nap': { name: 'Hazenslaapje', line: 'Pauzeren helpt veel meer, maar werken maakt iets sneller moe.' },
  'deep-night': { name: 'Diepe nacht', line: 'Je begint met extra Reserve, maar met een kleinere voorraad.' },
  hibernation: { name: 'Winterslaap', line: 'Kort rusten helpt niet meer, maar als het bijna misgaat herstelt iedereen één keer helemaal.' },
};

export const duoStarTexts: Lines = {
  'padel-running': { name: 'Baseline', line: 'Focus die de Víbora ruim over heeft, wordt Tempo.' },
  'running-swimming': { name: 'Wisselzone', line: 'Tempo dat de Diesel ruim over heeft, wordt Adem.' },
  'swimming-crossfit': { name: 'Roeimachine', line: 'Adem die de Zwemmer ruim over heeft, wordt Kracht.' },
  'crossfit-food': { name: 'Herstelmaaltijd', line: 'Kracht die de Smid ruim over heeft, wordt waar je het meeste tekort aan hebt.' },
  'food-sleep': { name: 'Middagdutje', line: 'Wat de Kok ruim over heeft, wordt Rust.' },
  'padel-sleep': { name: 'Uitgeruste arm', line: 'De Víbora slaat harder zolang de Slaper niets te doen heeft.' },
};

export const smallKindTexts: Lines = {
  'front-runner': { name: 'Voorop', line: 'Wie vooraan staat levert meer.' },
  'quick-feet': { name: 'Snelle voeten', line: 'Iedereen levert meer in de eerste vier tellen na een pauze.' },
  'sharp-angles': { name: 'Scherpe hoeken', line: 'De Víbora levert meer.' },
  'clean-hands': { name: 'Schone handen', line: 'Een tekort kost minder Reserve.' },
  'long-breath': { name: 'Lange adem', line: 'In lange fases wordt iedereen minder snel moe.' },
  'quick-start': { name: 'Vlotte start', line: 'In korte fases levert iedereen meer.' },
  'steady-pace': { name: 'Vast tempo', line: 'De Diesel levert meer.' },
  'light-shoes': { name: 'Lichte schoenen', line: 'Iedereen wordt minder snel moe.' },
  'deep-water': { name: 'Diep water', line: 'De Zwemmer levert meer.' },
  'smooth-handover': { name: 'Soepele wissel', line: 'Wat onderdelen aan elkaar doorgeven is sterker.' },
  'even-stroke': { name: 'Rustige slag', line: 'Wie nog fris is levert meer.' },
  'full-lanes': { name: 'Volle banen', line: 'Er past meer Adem in je voorraad en er komt meer Adem binnen.' },
  'heavy-plates': { name: 'Zware schijven', line: 'De Smid levert meer.' },
  'after-the-smith': { name: 'In de gloed', line: 'Wie direct na de Smid staat levert meer.' },
  'strong-finish': { name: 'Sterk slot', line: 'In de laatste fase levert iedereen meer.' },
  grit: { name: 'Doorbijten', line: 'Wie al moe is levert meer.' },
  'deep-pockets': { name: 'Diepe zakken', line: 'Er past meer in je voorraad.' },
  'packed-lunch': { name: 'Broodtrommel', line: 'Je begint met meer voorraad.' },
  'good-seasoning': { name: 'Goed gekruid', line: 'De Kok levert meer.' },
  'sweet-ending': { name: 'Zoet einde', line: 'Wie achteraan staat levert meer.' },
  'soft-pillow': { name: 'Zacht kussen', line: 'Wie pauzeert herstelt sneller.' },
  'extra-hour': { name: 'Uurtje extra', line: 'Er komt elke tel een beetje Rust binnen.' },
  'early-night': { name: 'Vroeg naar bed', line: 'Je begint met meer Reserve.' },
  'clear-head': { name: 'Helder hoofd', line: 'Alles wat Focus levert, levert meer.' },
};

export const hardeningTexts: Lines = {
  'fifth-set': { name: 'Vijfde set', line: 'Het laatste kwart is veel zwaarder.' },
  'left-handed': { name: 'Linkshandig', line: 'Je rij werkt van rechts naar links, en alles vraagt iets meer.' },
  'no-coaching': { name: 'Geen coaching', line: 'Je orders tellen niet, en alles vraagt iets meer.' },
  headwind: { name: 'Tegenwind', line: 'Hij vraagt een kwart meer Tempo.' },
  'missed-aid-station': { name: 'Gemiste drankpost', line: 'Elke tel lekt een kwart van je voorraad weg, en alles vraagt iets meer.' },
  heat: { name: 'Hitte', line: 'Werken maakt sneller moe en rusten helpt minder.' },
  deadline: { name: 'Deadline', line: 'Elke fase vraagt meer dan de vorige.' },
  'inner-critic': { name: 'Innerlijke criticus', line: 'Elk tekort doet meer pijn dan het vorige.' },
  'small-desk': { name: 'Klein bureau', line: 'Er past maar half zoveel in je voorraad.' },
  'ninth-head': { name: 'Negende kop', line: 'Je begint met een kwart minder Reserve.' },
  'sick-teammate': { name: 'Zieke teamgenoot', line: 'De Slaper blijft thuis.' },
  'warm-hall': { name: 'Warme hal', line: 'Werken maakt sneller moe.' },
};
