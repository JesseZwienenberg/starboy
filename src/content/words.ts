/** Vaste woorden. Ze betekenen overal precies hetzelfde. */
import type { ActivityId, ImportProblem, MomentShape, Named, Texts } from '../contracts/index.ts';

export const forces: Texts['forces'] = {
  strength: { name: 'Kracht', line: 'Voor alles wat zwaar is.' },
  tempo: { name: 'Tempo', line: 'Voor alles wat door moet.' },
  breath: { name: 'Adem', line: 'Voor alles wat lang duurt.' },
  focus: { name: 'Focus', line: 'Voor alles wat precies moet.' },
};

export const regions: Texts['regions'] = {
  padel: { name: 'Padel', line: 'Hier wonen de scherpe uithalen van de Víbora.' },
  running: { name: 'Hardlopen', line: 'Hier kom je langzaam op gang en blijf je lang gaan.' },
  swimming: { name: 'Zwemmen', line: 'Hier draait het om Adem en om soepel doorgeven.' },
  crossfit: { name: 'CrossFit', line: 'Hier is alles zwaar, warm en snel voorbij.' },
  food: { name: 'Eten', line: 'Hier gaat niets verloren: wat je over hebt, komt terug.' },
  sleep: { name: 'Slaap', line: 'Hier wordt iedereen weer fris.' },
};

export const parts: Texts['parts'] = {
  vibora: { name: 'De Víbora', line: 'Haalt scherp uit en levert vooral Focus, met wat Tempo erbij.' },
  diesel: { name: 'De Diesel', line: 'Begint traag, maar levert steeds meer Tempo zolang hij doordraait.' },
  swimmer: { name: 'De Zwemmer', line: 'Levert Adem, gelijkmatig en zuinig.' },
  smith: { name: 'De Smid', line: 'Levert enorm veel Kracht, maar is snel moe.' },
  sleeper: { name: 'De Slaper', line: 'Maakt Rust, waar de anderen fris van worden, en een beetje Focus.' },
  cook: { name: 'De Kok', line: 'Ruilt wat je over hebt voor wat je tekortkomt.' },
};

export const links: Texts['links'] = {
  spin: { name: 'Draai', line: 'Een deel van wat de volgende maakt, verandert in wat nu het hardst nodig is.' },
  rhythm: { name: 'Ritme', line: 'De volgende wordt veel minder snel moe.' },
  oxygen: { name: 'Zuurstof', line: 'De volgende levert iets meer en wordt iets minder snel moe.' },
  heat: { name: 'Hitte', line: 'De volgende levert flink meer, maar wordt sneller moe.' },
  calm: { name: 'Kalmte', line: 'De volgende herstelt sneller en raakt minder snel moe.' },
  nourishment: { name: 'Voeding', line: 'Een beetje van je volste voorraad wordt extra opbrengst van de volgende.' },
};

export const terms: Texts['terms'] = {
  rest: { name: 'Rust', line: 'Haalt vermoeidheid weg bij wie het hardst toe is aan een pauze.' },
  reserve: { name: 'Reserve', line: 'Vangt elk tekort op. Is hij leeg, dan stopt je motor.' },
  fatigue: { name: 'Vermoeidheid', line: 'Hoe moe een onderdeel is. Hoe moeër, hoe minder het levert.' },
  stock: { name: 'Voorraad', line: 'Wat je hebt klaarliggen van elke kracht. Wat niet past, gaat verloren.' },
  order: { name: 'Order', line: 'Een afspraak vooraf: als dit gebeurt, doe dan dat. De bovenste die klopt, telt.' },
  dust: { name: 'Sterrenstof', line: 'Hiermee maak je items sterker. Je krijgt het altijd helemaal terug.' },
  dayPoint: { name: 'Dagpunt', line: 'Elke dag één punt, wat je ook deed. In zijn eigen gebied schijnt het feller.' },
  climb: { name: 'De Klim', line: 'Een verslagen baas wordt per trede iets zwaarder. Er is geen laatste trede.' },
};

export const traits: Texts['traits'] = {
  shortageHurts: { name: 'Geen genade', line: 'Een tekort kost je hier meer Reserve.' },
  shortageBuilds: { name: 'Van kwaad tot erger', line: 'Elk tekort doet meer pijn dan het vorige.' },
  returnsOverflow: { name: 'Alles komt terug', line: 'Wat je te veel geeft, wordt de volgende tel extra gevraagd.' },
  linksOff: { name: 'Ieder voor zich', line: 'Je onderdelen geven niets meer aan elkaar door.' },
  rowReversed: { name: 'Andersom', line: 'Je rij werkt van rechts naar links.' },
  tiring: { name: 'Zware benen', line: 'Werken maakt sneller moe.' },
  poorRest: { name: 'Slechte nacht', line: 'Pauzeren en Rust helpen minder.' },
  fatigueStays: { name: 'Geen pauze', line: 'Tussen de fases herstelt niemand.' },
  emptyStart: { name: 'Lege handen', line: 'Je begint zonder voorraad.' },
  frozenUntil: { name: 'Bijna stil', line: 'Wie hier niet voor zorgt, levert bijna niets tot er genoeg van gemaakt is.' },
  stockSize: { name: 'Andere maat', line: 'Er past meer of minder in je voorraad dan je gewend bent.' },
  stockLeaks: { name: 'Lek', line: 'Elke tel verdwijnt een deel van je voorraad.' },
  reserveSize: { name: 'Andere Reserve', line: 'Je begint met meer of minder Reserve dan je gewend bent.' },
  demandScale: { name: 'Een tandje erbij', line: 'Er wordt een tijdlang meer gevraagd.' },
  demandGrows: { name: 'Vals plat', line: 'De zwaarte verandert met elke fase.' },
  partOut: { name: 'Afgemeld', line: 'Eén onderdeel blijft thuis.' },
  ordersLimited: { name: 'Minder afspraken', line: 'Niet al je orders tellen mee.' },
};

export const activities: Readonly<Record<ActivityId, string>> = {
  padel: 'Padel', running: 'Hardlopen', swimming: 'Zwemmen', crossfit: 'CrossFit', rest: 'Rust of niets doen',
  cooking: 'Koken', project: 'Eigen project', together: 'Iets leuks met anderen', outing: 'Een uitje',
};

export const momentShapes: Readonly<Record<MomentShape, string>> = {
  drop: 'Druppel', leaf: 'Blad', shell: 'Schelp', key: 'Sleutel', feather: 'Veer', stone: 'Steen',
};

export const importProblems: Readonly<Record<ImportProblem, string>> = {
  notAStarboyFile: 'Dit is geen bestand van Starboy. Er is niets veranderd.',
  damaged: 'Dit bestand is beschadigd. Er is niets veranderd.',
  fromNewerVersion: 'Dit bestand komt uit een nieuwere versie. Werk Starboy eerst bij. Er is niets veranderd.',
};

export const starterBuilds: Readonly<Record<string, Named>> = {
  'first-strike': { name: 'De Eerste Klap', line: 'De Víbora vooraan en de Smid er vlak achter: hard beginnen, en hopen dat het genoeg is.' },
  'long-haul': { name: 'De Lange Adem', line: 'De Diesel en de Zwemmer houden elkaar gaande, rustig en zonder pauze.' },
  'well-rested': { name: 'De Uitgeslapen Kok', line: 'Ruilen en rusten: een rustig begin, en niemand die te hard wil.' },
};
