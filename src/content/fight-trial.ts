/**
 * Teksten van de tweede proef op `/gevecht2/`: alles van de eerste proef, met tekens, sterrenbeelden, sterren,
 * items en tweesprongen erbij. Duidelijk gaat hier voor mooi: elke zin zegt wat er gebeurt.
 * De eerste proef leest `fightTexts` en verandert hier niet door.
 */
import type { Effect, FightCause, FightReport, FightRule, FightTexts, Sees, Sign, StatusId } from '../contracts/fight/index.ts';
import { TICKS_PER_SECOND, TICKS_PER_TURN } from '../contracts/fight/index.ts';
import type { Named } from '../contracts/index.ts';
import { figures as figureDefs } from '../fight/data/figures.ts';
import { stars as starDefs } from '../fight/data/stars.ts';
import { stats as statDefs } from '../fight/data/stats.ts';
import { fightTexts } from './fight.ts';

const named = (name: string, line: string): Named => ({ name, line });
const percent = (share: number) => `${Math.round(share * 100)}%`;

const signs: Readonly<Record<Sign, Named>> = {
  strike: named('Uithaal', 'Een aanval die hem hard raakt.'),
  craft: named('List', 'Iets slims: het bereidt een grotere klap voor.'),
  guard: named('Dekking', 'Je beschermt jezelf. Gewoon ontwijken is ook Dekking.'),
  breathe: named('Rust', 'Je komt op adem of geneest. Een beurt uitrusten is ook Rust.'),
};

const decimal = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });
/** Hoeveel sterker de laatste zet wordt, uit de data: "60% sterker" of "2,8 keer zo sterk". */
const stronger = (id: string): string => {
  const extra = figureDefs.find((one) => one.id === id)?.gives.strength ?? 0;
  return extra < 1 ? `${percent(extra)} sterker` : `${decimal.format(1 + extra)} keer zo sterk`;
};

/** De zin zegt wat de laatste zet krijgt. De reeks zelf staat er als tekens naast. */
const figures: Readonly<Record<string, Named>> = {
  counter: named('Tegenstoot', `Je uithaal is ${stronger('counter')}.`),
  'set-up': named('Voorzet', `Je uithaal is ${stronger('set-up')}.`),
  rested: named('Frisse Start', `Je uithaal is ${stronger('rested')} en kost geen Adem.`),
  feint: named('Schijnbeweging', `Je list is ${stronger('feint')}, en zijn eerstvolgende klap is veel zwakker.`),
  savour: named('Nagenieten', 'Je geneest.'),
  triple: named('Drieklapper', `Je derde uithaal is ${stronger('triple')}.`),
  'false-bottom': named('Dubbele Bodem', `Je uithaal is ${stronger('false-bottom')}, en zijn statussen knallen.`),
  trap: named('Valstrik', `Je uithaal is ${stronger('trap')}.`),
  'wave-break': named('Golfbreker', `Je tweede uithaal is ${stronger('wave-break')} en brengt hem veel sneller uit balans.`),
  'quiet-force': named('Stille Kracht', `Je uithaal is ${stronger('quiet-force')}, en je elementen rusten uit.`),
  fortress: named('Vesting', 'Je krijgt een dik schild.'),
  masterpiece: named('Meesterstuk', `Je uithaal is ${stronger('masterpiece')}.`),
};

/** Eerst wat er verandert, dan de prijs. */
const stars: Readonly<Record<string, Named>> = {
  'free-hand': named('Vrije Hand', 'Uitrusten telt in een sterrenbeeld als elk teken. Je krijgt er wel veel minder Adem van.'),
  'poker-face': named('Pokerface', 'Bij een tweesprong kijkt hij naar je voorlaatste zet in plaats van je laatste. Je begint zonder Focus.'),
  'one-masterpiece': named('Eén Meesterwerk', 'Je eerste sterrenbeeld dooft nooit, dus je kunt het steeds opnieuw maken, en het is een stuk sterker. De andere twee doen niets meer.'),
  'fire-with-fire': named('Vuur met Vuur', 'Brand op hem gaat niet meer vanzelf uit. Zolang hij brandt, verlies jij ook elke beurt leven.'),
  'borrowed-force': named('Geleende Kracht', 'Ontwijk je een klap, dan komt een deel van die kracht bij je volgende klap. Je hebt minder leven.'),
  'only-stars': named('Alleen Sterren', 'Je leven wordt Sterrenschild, dat vanzelf terugkomt als je even niet geraakt wordt. Je leven zelf is nog maar 1, en een deel gaat verloren.'),
  'body-as-anvil': named('Lichaam als Aambeeld', 'Een deel van je pantser telt ook als kracht. Je mist nooit meer vanzelf een klap: ontwijken doe je zelf.'),
  'back-and-forth': named('Heen en Weer', 'Je elementen geven ook door aan hun linkerbuur. Wat ze doorgeven is wel zwakker.'),
  'long-arm': named('Lange Arm', 'De Smid geeft zijn Hitte ook aan het tweede element na hem. De Smid wordt sneller moe.'),
  'one-breath': named('Eén Adem', 'Adem en Focus worden één grotere voorraad, waar je alles uit betaalt. Word je geraakt, dan verlies je er iets van.'),
  'later-is-later': named('Later is Later', 'Bijna de helft van elke klap voel je pas in de beurten erna. Je Sterrenschild is veel kleiner.'),
  afterglow: named('Nagloeien', 'Na een reactie blijven beide statussen voor de helft op hem staan. Je bouwt statussen wel langzamer op.'),
};

/** Het getal van het zoveelste effect van een ster, zoals de speler het telt: per beurt, en in hele procenten. */
const numberOf = (effect: Effect | undefined): string => {
  if (effect?.kind === 'ability') return percent(Math.abs(effect.strength ?? 0));
  if (effect?.kind !== 'stat') return '';
  const value = Math.abs(effect.value);
  const show = effect.op === 'increase' ? 'percent' : statDefs.find(({ id }) => id === effect.stat)?.show;
  if (show === 'percent') return percent(value);
  if (show === 'seconds') { const n = (value * TICKS_PER_SECOND) / TICKS_PER_TURN; return n === 1 ? 'één beurt' : `${decimal.format(n)} beurt${n < 1 ? '' : 'en'}`; }
  return decimal.format(show === 'perSecond' ? (value * TICKS_PER_TURN) / TICKS_PER_SECOND : value);
};
/** `{0}` is het getal van het eerste effect, `{1}` dat van het tweede. */
const small = (id: string, name: string, line: string): readonly [string, Named] => {
  const effects = starDefs.find((one) => one.id === id)?.effects ?? [];
  return [id, named(name, line.replace(/\{(\d)\}/g, (_, i: string) => numberOf(effects[Number(i)])))];
};

const smallStars: Readonly<Record<string, Named>> = Object.fromEntries([
  small('light-feet', 'Lichte voeten', 'Elke klap vult je ontwijkmeter {0} extra. Is hij vol, dan mist de volgende klap je vanzelf.'),
  small('sharp-eye', 'Scherp oog', 'Elke treffer vult je kritieke meter {0} extra. Is hij vol, dan is je volgende treffer kritiek.'),
  small('clean-hit', 'Zuiver geraakt', 'Je kritieke treffers doen {0} extra schade.'),
  small('in-the-zone', 'In de flow', 'Je krijgt {0} meer Focus.'),
  small('split-step', 'Klein sprongetje', 'Je kunt {0} eerder weer gewoon ontwijken.'),
  small('venomous', 'Giftig', 'Je doet {0} meer schade met Gif.'),

  small('quick-feet', 'Snelle voeten', 'Je gewone aanval gaat {0} sneller, dus elke beurt doet hij meer.'),
  small('steady-pace', 'Vast tempo', 'Je krijgt elke beurt {0} Adem extra terug.'),
  small('second-wind', 'Tweede adem', 'Je krijgt elke beurt {0} leven terug.'),
  small('tailwind', 'Rugwind', 'Je hebt {0} meer Vaart, dus je abilities zijn eerder weer klaar.'),
  small('fiery', 'Vurig', 'Je doet {0} meer schade met Vuur.'),
  small('heat-proof', 'Tegen de hitte', 'Je houdt {0} van alle schade door Vuur tegen.'),

  small('air-bubble', 'Luchtbel', 'Je Sterrenschild wordt {0} groter.'),
  small('back-to-the-surface', 'Weer boven water', 'Word je even niet geraakt, dan komt je Sterrenschild eerder en sneller terug.'),
  small('deep-lungs', 'Diepe longen', 'Je kunt {0} Adem meer bewaren.'),
  small('undercurrent', 'Onderstroming', 'Je krijgt {0} Sterrenkracht. Spreuken, genezing en schilden worden sterker.'),
  small('watery', 'Waterig', 'Je doet {0} meer schade met Water.'),
  small('slow-stroke', 'Rustige slag', 'Je abilities met het teken Rust werken {0} sterker.'),

  small('raw-power', 'Rauwe kracht', 'Je krijgt {0} Kracht. Je gewone aanval en je slagen worden harder.'),
  small('thick-skin', 'Dikke huid', 'Je krijgt {0} pantser, dat een deel van elke Slag tegenhoudt.'),
  small('wrecking-ball', 'Sloopkogel', 'Je klappen brengen hem {0} sneller uit balans.'),
  small('hollow-point', 'Zwakke plek', '{0} van zijn pantser telt niet voor jou.'),
  small('good-stance', 'Stevig staan', 'Je houdt {0} meer tegen als je een klap opvangt, en je abilities met het teken Dekking werken {1} sterker.'),
  small('heavy-hand', 'Zware hand', 'Je doet {0} meer schade met Slag.'),

  small('full-stomach', 'Volle maag', 'Je hebt {0} meer leven.'),
  small('home-made', 'Zelfgemaakt', 'Alles wat je geneest is {0} sterker.'),
  small('strong-taste', 'Sterke smaak', 'Je geeft hem {0} sneller een status.'),
  small('long-simmer', 'Lang sudderen', 'Statussen blijven {0} langer op hem.'),
  small('spicy', 'Pittig', 'Je doet {0} meer schade met Kruid.'),
  small('iron-gut', 'IJzeren maag', 'Je houdt {0} van alle schade door Gif tegen.'),

  small('well-rested', 'Goed geslapen', 'Je elementen worden {0} minder snel moe.'),
  small('helping-hand', 'Helpende hand', 'Wat je elementen aan elkaar doorgeven is {0} sterker.'),
  small('sleep-on-it', 'Nachtje over slapen', '{0} van elke klap voel je pas in de beurten erna.'),
  small('dreamy', 'Dromerig', 'Je doet {0} meer schade met Droom, en je bouwt statussen {1} sneller op.'),
  small('clear-head', 'Helder hoofd', 'Je begint elk gevecht met {0} Focus, en je wachttijden zijn wat korter.'),
  small('sly', 'Sluw', 'Je abilities met het teken List werken {0} sterker.'),
]);

const starters: Readonly<Record<string, Named>> = {
  dancer: named('De Danser', 'Ontwijkt veel en slaat daarna harder terug.'),
  anvil: named('Het Aambeeld', 'Veel pantser: vangt klappen op en slaat hard terug.'),
  dreamer: named('De Dromer', 'Een groot Sterrenschild, en spreuken die hem zwakker maken.'),
};

const items: Readonly<Record<string, Named>> = {
  'loose-lace': named('De Losse Veter', 'Ontwijk je een aanval, dan kost je volgende uithaal niets.'),
  'kitchen-timer': named('De Kookwekker', 'Elke vierde beurt kost alles de helft.'),
  'old-racket': named('Het Racket met het Oude Gripje', 'Elke zet van de Víbora telt ook als List.'),
  'loose-brick': named('De Losse Steen', 'Vang je een klap op, dan krijg je een laag schild.'),
  'half-cup': named('Het Halve Bekertje', 'Is er minder dan 30% van je Adem over, dan zijn je uithalen veel sterker.'),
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
  signs, figures, stars: { ...stars, ...smallStars }, items, starters,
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
    'tennis-player': [named('Hij let nu op je Dekking', 'Na een Dekking speelt hij een Dropshot. Na een Uithaal kan hij gaan klaarstaan om alles terug te slaan.')],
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
