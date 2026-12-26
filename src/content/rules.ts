/**
 * The mean rules in words. Everything said about a rule comes from here and follows
 * its real numbers, so a rule never gets a name or a meaning the player has not seen.
 */
import type { Force, Named, Trait } from '../contracts/index.ts';
import { forces, parts } from './words.ts';

interface RuleText {
  name: string;
  /** Subject, verb and the rest, so the line can also start with the moment it counts. */
  says: readonly [subject: string, verb: string, rest: string];
  /** Why it hurt, as the end of a sentence. */
  because: string;
  /** Something to find out about it, never the answer. */
  asks(force: string, phase: string): string;
}

const inMiddle = (name: string): string => name.replace(/^De /, 'de ');

function textOf(rule: Trait): RuleText {
  switch (rule.trait) {
    case 'shortageHurts': return {
      name: 'Geen genade', says: ['elk tekort', 'kost', 'extra veel Reserve'], because: 'omdat elk tekort hier extra veel Reserve kost',
      asks: (force, phase) => `Wie in je rij kan er nog meer ${force} maken rond ${phase}?`,
    };
    case 'shortageBuilds': return {
      name: 'Van kwaad tot erger', says: ['elk tekort', 'kost', 'meer Reserve dan het vorige'], because: 'omdat elk tekort hier meer Reserve kost dan het vorige',
      asks: () => 'In welke fase kom je voor het eerst iets tekort?',
    };
    case 'returnsOverflow': return {
      name: 'Alles komt terug', says: ['wat je te veel geeft,', 'komt', 'terug als extra vraag'], because: 'omdat wat je te veel gaf terugkwam als extra vraag',
      asks: () => 'Wie in je rij maakt meer dan er gevraagd wordt?',
    };
    case 'linksOff': return {
      name: 'Ieder voor zich', says: ['je onderdelen', 'geven', 'niets aan elkaar door'], because: 'omdat je onderdelen niets aan elkaar doorgaven',
      asks: () => 'Wie in je rij redt zich ook zonder hulp van een ander?',
    };
    case 'rowReversed': return {
      name: 'Andersom', says: ['je rij', 'werkt', 'van rechts naar links'], because: 'omdat je rij hier van rechts naar links werkt',
      asks: () => 'Wie geeft er aan wie door, als rechts begint?',
    };
    case 'tiring': return {
      name: 'Zware benen', says: ['werken', 'maakt', 'sneller moe'], because: 'omdat werken hier sneller moe maakt',
      asks: () => 'Wie in je rij wordt het eerst moe?',
    };
    case 'poorRest': return {
      name: 'Slechte nacht', says: ['pauzeren en Rust', 'helpen', 'minder'], because: 'omdat pauzeren en Rust hier minder helpen',
      asks: () => 'Wie in je rij heeft de minste pauzes nodig?',
    };
    case 'fatigueStays': return {
      name: 'Geen pauze', says: ['niemand', 'herstelt', 'tussen de fases'], because: 'omdat niemand tussen de fases herstelt',
      asks: (_, phase) => `Wie is er al moe voordat ${phase} begint?`,
    };
    case 'emptyStart': return {
      name: 'Lege handen', says: ['je', 'begint', 'zonder voorraad'], because: 'omdat je zonder voorraad begon',
      asks: () => 'Wie in je rij levert het snelst iets op, vanaf de eerste tel?',
    };
    case 'frozenUntil': {
      const wanted = forces[rule.params.force].name;
      return {
        name: 'Bijna stil', says: [`wie geen ${wanted} maakt,`, 'levert', `bijna niets, tot er genoeg ${wanted} is`],
        because: `omdat bijna alles stilstond tot er genoeg ${wanted} was`,
        asks: () => `Hoe snel kan jouw rij aan genoeg ${wanted} komen?`,
      };
    }
    case 'stockSize': return rule.params.factor < 1
      ? {
        name: 'Kleine zakken', says: ['er', 'past', 'minder in je voorraad'], because: 'omdat er hier minder in je voorraad past',
        asks: (force, phase) => `Wie kan er ${force} maken in ${phase} zelf, nu je weinig kunt bewaren?`,
      }
      : {
        name: 'Diepe zakken', says: ['er', 'past', 'meer in je voorraad'], because: 'omdat er hier meer in je voorraad past',
        asks: (force) => `Wat zou je met al die ruimte voor ${force} kunnen doen?`,
      };
    case 'stockLeaks': return {
      name: 'Lek', says: ['een deel van je voorraad', 'lekt', 'elke tel weg'], because: 'omdat je voorraad onderweg weglekte',
      asks: (force, phase) => `Wie kan er ${force} maken in ${phase} zelf, zodat er niets van weglekt?`,
    };
    case 'reserveSize': return rule.params.factor < 1
      ? {
        name: 'Kleine Reserve', says: ['je', 'begint', 'met minder Reserve'], because: 'omdat je met minder Reserve begon om dat op te vangen',
        asks: () => 'In welke fase raak je de eerste Reserve kwijt?',
      }
      : {
        name: 'Grote Reserve', says: ['je', 'begint', 'met meer Reserve'], because: 'omdat je hier met meer Reserve begint',
        asks: () => 'In welke fase raak je de eerste Reserve kwijt?',
      };
    case 'demandScale': {
      const { factor, force } = rule.params;
      const [less, what] = [factor < 1, force ? forces[force].name : ''];
      const more = `${factor > 1.3 ? 'veel ' : ''}${less ? 'minder' : 'meer'}${what && ` ${what}`}`;
      return {
        name: less ? 'Een tandje minder' : 'Een tandje erbij', says: ['elke fase', 'vraagt', `${more} dan anders`],
        because: rule.from !== undefined && rule.from >= 0.65 ? `omdat het eind hier ${more} vraagt dan het begin` : `omdat elke fase hier ${more} vraagt dan anders`,
        asks: (short, phase) => `Hoe kun je extra ${short} klaar hebben liggen voor ${phase}?`,
      };
    }
    case 'demandGrows': return rule.params.perPhase > 0
      ? {
        name: 'Vals plat', says: ['elke fase', 'vraagt', 'meer dan de vorige'], because: 'omdat elke fase meer vraagt dan de vorige',
        asks: (_, phase) => `Wie is er nog fris als ${phase} begint?`,
      }
      : {
        name: 'Heuvelaf', says: ['elke fase', 'vraagt', 'minder dan de vorige'], because: 'omdat het hier meteen op zijn zwaarst is',
        asks: () => 'Wie in je rij is vanaf de eerste tel op zijn best?',
      };
    case 'partOut': {
      const away = inMiddle(parts[rule.params.part].name);
      return {
        name: 'Afgemeld', says: [away, 'blijft', 'thuis'], because: `omdat ${away} hier thuisblijft`,
        asks: () => `Wie kan het werk van ${away} overnemen?`,
      };
    }
    case 'ordersLimited': return rule.params.count === 0
      ? {
        name: 'Zonder afspraken', says: ['je orders', 'tellen', 'niet mee'], because: 'omdat je orders hier niet meetellen',
        asks: () => 'Wie in je rij doet uit zichzelf al het goede?',
      }
      : {
        name: 'Minder afspraken', says: rule.params.count === 1 ? ['alleen je bovenste order', 'telt', 'mee'] : ['alleen je bovenste twee orders', 'tellen', 'mee'], because: 'omdat niet al je orders hier meetellen',
        asks: () => 'Welke van je orders kun je hier het minst missen?',
      };
  }
}

/** When it counts, if that is not always. */
function moment({ from, until }: Trait): string {
  if (from !== undefined) return from >= 0.65 ? 'tegen het eind' : from >= 0.45 ? 'in de tweede helft' : 'na het begin';
  return until !== undefined ? (until <= 0.55 ? 'in de eerste helft' : 'tot vlak voor het eind') : '';
}

const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

export function rule(one: Trait): Named {
  const { name, says: [subject, verb, rest] } = textOf(one);
  const at = moment(one);
  return { name, line: capital(at ? `${at} ${verb} ${subject} ${rest}.` : `${subject} ${verb} ${rest}.`) };
}

export const ruleBecause = (one: Trait): string => textOf(one).because;
export const ruleQuestion = (one: Trait, short: Force, phase: number): string => textOf(one).asks(forces[short].name, `fase ${phase + 1}`);
