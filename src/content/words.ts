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
  spin: { name: 'Draai', short: 'geeft wat nodig is', line: 'Een deel van wat de volgende maakt, verandert in wat nu het hardst nodig is.' },
  rhythm: { name: 'Ritme', short: 'minder snel moe', line: 'De volgende wordt veel minder snel moe.' },
  oxygen: { name: 'Zuurstof', short: 'iets meer, iets minder moe', line: 'De volgende levert iets meer en wordt iets minder snel moe.' },
  heat: { name: 'Hitte', short: 'veel meer, sneller moe', line: 'De volgende levert flink meer, maar wordt sneller moe.' },
  calm: { name: 'Kalmte', short: 'sneller weer fris', line: 'De volgende herstelt sneller en raakt minder snel moe.' },
  nourishment: { name: 'Voeding', short: 'extra uit je voorraad', line: 'Een beetje van je volste voorraad wordt extra opbrengst van de volgende.' },
};

export const terms: Texts['terms'] = {
  rest: { name: 'Rust', line: 'Haalt vermoeidheid weg bij wie het hardst toe is aan een pauze.' },
  reserve: { name: 'Reserve', line: 'Vangt elk tekort op. Is hij leeg, dan stopt je motor.' },
  fatigue: { name: 'Vermoeidheid', line: 'Hoe moe een onderdeel is. Hoe moeër, hoe minder het levert.' },
  stock: { name: 'Voorraad', line: 'Wat je hebt klaarliggen van elke kracht. Wat niet past, gaat verloren.' },
  order: { name: 'Order', line: 'Een afspraak vooraf: als dit gebeurt, doe dan dat. De bovenste die klopt, telt.' },
  dust: { name: 'Sterrenstof', line: 'Hiermee maak je items sterker. Je krijgt het altijd helemaal terug.' },
  dayPoint: { name: 'Dagpunt', line: 'Elke dag één punt, wat je ook deed. Een ster van zijn eigen kleur werkt er sterker van.' },
  climb: { name: 'De Klim', line: 'Een verslagen baas wordt per trede iets zwaarder. Er is geen laatste trede.' },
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
