/**
 * Teksten van de tweede proef op `/gevecht2/`: alles van de eerste proef, met tekens, sterrenbeelden, sterren,
 * items en tweesprongen erbij. Duidelijk gaat hier voor mooi: elke zin zegt wat er gebeurt.
 * De eerste proef leest `fightTexts` en verandert hier niet door.
 */
import type { FightCause, FightReport, FightRule, FightTexts, Sees, Sign, StatusId } from '../contracts/fight/index.ts';
import type { Named } from '../contracts/index.ts';
import { fightTexts } from './fight.ts';

const named = (name: string, line: string): Named => ({ name, line });
const percent = (share: number) => `${Math.round(share * 100)}%`;

const signs: Readonly<Record<Sign, Named>> = {
  strike: named('Uithaal', 'Een aanval die hem hard raakt.'),
  craft: named('List', 'Iets slims: het bereidt een grotere klap voor.'),
  guard: named('Dekking', 'Je beschermt jezelf. Gewoon ontwijken is ook Dekking.'),
  breathe: named('Rust', 'Je komt op adem of geneest. Een beurt uitrusten is ook Rust.'),
};

/** De zin zegt wat de laatste zet krijgt. De reeks zelf staat er als tekens naast. */
const figures: Readonly<Record<string, Named>> = {
  counter: named('Tegenstoot', 'Je uithaal is veel sterker.'),
  'set-up': named('Voorzet', 'Je uithaal is veel sterker.'),
  rested: named('Frisse Start', 'Je uithaal is sterker en kost geen Adem.'),
  feint: named('Schijnbeweging', 'Je list is iets sterker, en zijn volgende klap is veel zwakker.'),
  savour: named('Nagenieten', 'Je geneest.'),
  triple: named('Drieklapper', 'Je derde uithaal is ongeveer twee keer zo sterk.'),
  'false-bottom': named('Dubbele Bodem', 'Je uithaal is bijna drie keer zo sterk, en zijn statussen knallen.'),
  trap: named('Valstrik', 'Je uithaal is bijna drie keer zo sterk.'),
  'wave-break': named('Golfbreker', 'Je uithaal is ongeveer twee keer zo sterk en brengt hem veel sneller uit balans.'),
  'quiet-force': named('Stille Kracht', 'Je uithaal is bijna drie keer zo sterk, en je elementen rusten uit.'),
  fortress: named('Vesting', 'Je krijgt een dik schild.'),
  masterpiece: named('Meesterstuk', 'Je uithaal is ongeveer vier keer zo sterk.'),
};

/** Eerst wat er verandert, dan de prijs. */
const stars: Readonly<Record<string, Named>> = {
  'free-hand': named('Vrije Hand', 'Uitrusten telt in een sterrenbeeld als elk teken. Je krijgt er wel veel minder Adem van.'),
  'poker-face': named('Pokerface', 'Bij een tweesprong kijkt hij naar je voorlaatste zet in plaats van je laatste. Je begint zonder Focus en verdient er minder.'),
  'one-masterpiece': named('Eén Meesterwerk', 'Je eerste sterrenbeeld dooft nooit, dus je kunt het steeds opnieuw maken. De andere twee doen niets meer.'),
  'fire-with-fire': named('Vuur met Vuur', 'Brand op hem gaat niet meer vanzelf uit. Zolang hij brandt, verlies jij ook elke beurt leven.'),
  'borrowed-force': named('Geleende Kracht', 'Ontwijk je een klap, dan komt een deel van die kracht bij je volgende klap. Je hebt minder leven.'),
  'only-stars': named('Alleen Sterren', 'Al je leven wordt Sterrenschild, en dat komt vanzelf terug. Je leven zelf is nog maar 1.'),
  'body-as-anvil': named('Lichaam als Aambeeld', 'Een deel van je pantser telt ook als kracht. Je mist nooit meer vanzelf een klap: ontwijken doe je zelf.'),
  'back-and-forth': named('Heen en Weer', 'Je elementen geven ook door aan hun linkerbuur. Wat ze doorgeven is wel zwakker.'),
  'long-arm': named('Lange Arm', 'De Smid geeft zijn Hitte ook aan het tweede element na hem. De Smid wordt sneller moe.'),
  'one-breath': named('Eén Adem', 'Adem en Focus worden één voorraad, dus je kunt alles uit hetzelfde betalen. Een zware klap laat daardoor weinig Adem over.'),
  'later-is-later': named('Later is Later', 'De helft van elke klap voel je pas in de beurten erna. Je Sterrenschild houdt minder tegen.'),
  afterglow: named('Nagloeien', 'Na een reactie blijven beide statussen voor de helft op hem staan. Je bouwt statussen wel langzamer op.'),
};

const items: Readonly<Record<string, Named>> = {
  'loose-lace': named('De Losse Veter', 'Ontwijk je een aanval, dan kost je volgende uithaal niets.'),
  'kitchen-timer': named('De Kookwekker', 'Elke vierde beurt kost alles de helft.'),
  'old-racket': named('Het Racket met het Oude Gripje', 'Elke zet van de Víbora telt ook als List.'),
  'loose-brick': named('De Losse Steen', 'Vang je een klap op, dan krijg je een laag schild.'),
  'half-cup': named('Het Halve Bekertje', 'Met minder dan 30 Adem sla je veel harder.'),
  'silent-whistle': named('Het Stille Fluitje', 'Raakt hij uit balans, dan lichten al je sterrenbeelden weer op.'),
  'cardboard-fan': named('De Waaier van Karton', 'Brand kan vaker op hem stapelen, dus hij verliest er meer leven door.'),
  'spare-key': named('De Reservesleutel', 'Eén keer per gevecht blijf je op 1 leven staan in plaats van te verliezen.'),
};

const WITH_STATUS: Readonly<Record<StatusId, string>> = {
  cracked: 'Als hij een Barst heeft', burning: 'Als hij brandt', soaked: 'Als hij doorweekt is',
  poisoned: 'Als hij vergiftigd is', drowsy: 'Als hij slaperig is', seasoned: 'Als hij gekruid is',
};

export const trialTexts: FightTexts = {
  ...fightTexts,
  stats: {
    ...fightTexts.stats,
    maxFocus: named('Focus', 'Hiermee betaal je je zwaarste klappen. Komt van raken, ontwijken, opvangen en sterrenbeelden.'),
    chainTime: named('Doorgeeftijd', 'Zo lang blijft het volgende element oplichten.'),
  },
  signs, figures, stars, items,
  attacks: {
    ...fightTexts.attacks,
    'drop-shot': { name: 'Dropshot', call: 'Ontwijk hem', line: 'Een klein balletje vlak achter het net.', tip: 'Doet weinig pijn, maar het rennen kost je veel Adem.' },
    'road-ends': { name: 'De Weg Houdt Op', call: 'Ontwijk hem of vang hem op', line: 'De hele arm komt omlaag.', tip: 'Hij bouwt hem beurten lang op. Sla je hem in die tijd uit balans, dan gaat de klap niet door. Komt hij wel, dan staat hij daarna open.' },
  },
  /** Het begin van een zin, bijvoorbeeld "Na een Uithaal: Topspin. Anders: Dropshot." */
  sees(sees: Sees): string {
    switch (sees.sees) {
      case 'sign': return sees.sign === 'breathe' ? 'Na Rust' : `Na een ${signs[sees.sign].name}`;
      case 'focusAbove': return `Met ${sees.amount} Focus of meer`;
      case 'breathBelow': return `Met minder dan ${sees.amount} Adem`;
      case 'hpBelow': return `Onder ${percent(sees.share)} van je leven`;
      case 'shield': return 'Als je schild hebt';
      case 'figure': return 'Na een sterrenbeeld';
      case 'status': return WITH_STATUS[sees.status];
    }
  },
  turningPoints: {
    'tennis-player': [named('Hij let nu op je Dekking', 'Verdedig je je, dan speelt hij een Dropshot. En hij staat vaker klaar om alles terug te slaan.')],
    'the-wall': [named('Ieder voor zich', 'Je elementen geven niets meer aan elkaar door. Je sterrenbeelden werken nog wel.')],
  },
  fightRule(rule: FightRule): Named {
    switch (rule.rule) {
      case 'readsRepeats': return named('Hij leest je', `Gebruik je dezelfde ability binnen ${rule.params.turns} beurten nog eens, dan doet die ${percent(rule.params.weaker)} minder. Een deel daarvan zit ook in zijn volgende klap. Wissel dus af.`);
      case 'absorbsEachMove': return named('Massief', `Van elke zet gaat ${rule.params.amount} schade af, dus één grote klap is beter dan twee kleine. Met een Barst gaat er minder af. Brand en Vergiftigd gaan eromheen.`);
      default: return fightTexts.fightRule(rule);
    }
  },
  cause(cause: FightCause): string {
    if (cause.cause === 'chainRarely') return `Maar ${percent(cause.share)} van je zetten kreeg iets mee van het element ervoor. Gebruik vaker het element dat oplicht.`;
    return fightTexts.cause(cause);
  },
  headline(report: FightReport): string {
    const { result, main } = report;
    return result.won || result.why === 'gaveUp' ? fightTexts.headline(report) : trialTexts.cause(main);
  },
};
