/**
 * Teksten van de tweede proef op `/gevecht2/`: alles van de eerste proef, met tekens, sterrenbeelden, sterren,
 * items en een baas die op je let. Duidelijk gaat hier voor mooi: elke zin zegt wat er gebeurt.
 * Eén woord per begrip: een *zet* is alles wat je in een beurt doet, een *figuur* is De Smid of een van de anderen,
 * een *sterrenbeeld* is een reeks tekens. De knoppen en koppen staan in `fight-trial-ui.ts`.
 * De eerste proef leest `fightTexts` en verandert hier niet door.
 */
import type { DamageType, DefenceLayer, Effect, FightCause, FightReport, FightRule, FightTexts, Sees, Sign, StatusId } from '../contracts/fight/index.ts';
import { TICKS_PER_SECOND, TICKS_PER_TURN } from '../contracts/fight/index.ts';
import type { Named } from '../contracts/index.ts';
import { deepBosses } from '../fight/data/bosses.ts';
import { figures as figureDefs } from '../fight/data/figures.ts';
import { stars as starDefs } from '../fight/data/stars.ts';
import { stats as statDefs } from '../fight/data/stats.ts';
import { fightTexts } from './fight.ts';
import { parts } from './words.ts';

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
  'false-bottom': named('Dubbele Bodem', `Je uithaal is ${stronger('false-bottom')}, en zijn statussen doen in één keer wat ze nog zouden doen.`),
  trap: named('Valstrik', `Je uithaal is ${stronger('trap')}.`),
  'wave-break': named('Golfbreker', `Je tweede uithaal is ${stronger('wave-break')} en brengt hem veel sneller uit balans.`),
  'quiet-force': named('Stille Kracht', `Je uithaal is ${stronger('quiet-force')}, en je figuren rusten uit.`),
  fortress: named('Vesting', 'Je krijgt een dik schild.'),
  masterpiece: named('Meesterstuk', `Je uithaal is ${stronger('masterpiece')}.`),
};

/** Eerst wat er verandert, dan de prijs. */
const stars: Readonly<Record<string, Named>> = {
  'free-hand': named('Vrije Hand', 'Uitrusten telt in een sterrenbeeld als elk teken. Je krijgt er wel veel minder Adem van.'),
  'poker-face': named('Pokerface', 'Hangt zijn volgende aanval af van jouw zet, dan kijkt hij naar je voorlaatste zet en niet naar je laatste. Je begint zonder Focus.'),
  'one-masterpiece': named('Eén Meesterwerk', 'Je eerste sterrenbeeld dooft nooit, dus je kunt het steeds opnieuw maken, en het is een stuk sterker. De andere twee doen niets meer.'),
  'fire-with-fire': named('Vuur met Vuur', 'Brand op hem gaat niet meer vanzelf uit. Zolang hij brandt, verlies jij ook elke beurt leven.'),
  'borrowed-force': named('Geleende Kracht', 'Ontwijk je een klap, dan komt een deel van die kracht bij je volgende klap. Je hebt minder leven.'),
  'only-stars': named('Alleen Sterren', 'Je leven wordt Sterrenschild, dat vanzelf terugkomt als je even niet geraakt wordt. Je leven zelf is nog maar 1, en een deel gaat verloren.'),
  'body-as-anvil': named('Lichaam als Aambeeld', 'Een deel van je pantser telt ook als kracht. Je mist nooit meer vanzelf een klap: ontwijken doe je zelf.'),
  'back-and-forth': named('Heen en Weer', 'Je figuren geven ook door aan hun linkerbuur. Wat ze doorgeven is wel zwakker.'),
  'long-arm': named('Lange Arm', 'De Smid geeft zijn Hitte ook aan de tweede figuur na hem. De Smid wordt sneller moe.'),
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
  small('tailwind', 'Rugwind', 'Je hoeft minder lang te wachten voor je een zet opnieuw kunt doen.'),
  small('fiery', 'Vurig', 'Je doet {0} meer schade met Vuur.'),
  small('heat-proof', 'Tegen de hitte', 'Je houdt {0} van alle schade door Vuur tegen.'),

  small('air-bubble', 'Luchtbel', 'Je Sterrenschild wordt {0} groter.'),
  small('back-to-the-surface', 'Weer boven water', 'Word je even niet geraakt, dan komt je Sterrenschild eerder en sneller terug.'),
  small('deep-lungs', 'Diepe longen', 'Je kunt {0} Adem meer bewaren.'),
  small('undercurrent', 'Onderstroming', 'Je krijgt {0} Sterrenkracht. Spreuken, genezing en schilden worden sterker.'),
  small('watery', 'Waterig', 'Je doet {0} meer schade met Water.'),
  small('slow-stroke', 'Rustige slag', 'Je zetten met het teken Rust werken {0} sterker.'),

  small('raw-power', 'Rauwe kracht', 'Je krijgt {0} Kracht. Je gewone aanval en je slagen worden harder.'),
  small('thick-skin', 'Dikke huid', 'Je krijgt {0} pantser, dat een deel van elke Slag tegenhoudt.'),
  small('wrecking-ball', 'Sloopkogel', 'Je klappen brengen hem {0} sneller uit balans.'),
  small('hollow-point', 'Zwakke plek', '{0} van zijn pantser telt niet voor jou.'),
  small('good-stance', 'Stevig staan', 'Je houdt {0} meer tegen als je een klap opvangt, en je zetten met het teken Dekking werken {1} sterker.'),
  small('heavy-hand', 'Zware hand', 'Je doet {0} meer schade met Slag.'),

  small('full-stomach', 'Volle maag', 'Je hebt {0} meer leven.'),
  small('home-made', 'Zelfgemaakt', 'Alles wat je geneest is {0} sterker.'),
  small('strong-taste', 'Sterke smaak', 'Je geeft hem {0} sneller een status.'),
  small('long-simmer', 'Lang sudderen', 'Statussen blijven {0} langer op hem.'),
  small('spicy', 'Pittig', 'Je doet {0} meer schade met Kruid.'),
  small('iron-gut', 'IJzeren maag', 'Je houdt {0} van alle schade door Gif tegen.'),

  small('well-rested', 'Goed geslapen', 'Je figuren worden {0} minder snel moe.'),
  small('helping-hand', 'Helpende hand', 'Wat je figuren aan elkaar doorgeven is {0} sterker.'),
  small('sleep-on-it', 'Nachtje over slapen', '{0} van elke klap voel je pas in de beurten erna.'),
  small('dreamy', 'Dromerig', 'Je doet {0} meer schade met Droom, en je bouwt statussen {1} sneller op.'),
  small('clear-head', 'Helder hoofd', 'Je begint elk gevecht met {0} Focus, en je wachttijden zijn wat korter.'),
  small('sly', 'Sluw', 'Je zetten met het teken List werken {0} sterker.'),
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

/** Een aanval midden in een zin: "de Ace", maar "In de Startblokken" en "De Weg Houdt Op". */
const WITH_ARTICLE: ReadonlySet<string> = new Set(['rally', 'ace', 'top-spin', 'drop-shot', 'stone-fist', 'heat-haze']);
const the = (id: string) => (WITH_ARTICLE.has(id) ? 'de ' : '') + (trialTexts.attacks[id]?.name ?? 'die aanval');
const capital = (line: string) => line.charAt(0).toUpperCase() + line.slice(1);
const typeOf = (id: string): DamageType => deepBosses.flatMap(({ attacks }) => attacks).find((one) => one.id === id)?.hits[0]?.type ?? 'impact';
const turnsOf = (ticks: number) => { const n = Math.max(1, Math.round(ticks / TICKS_PER_TURN)); return n === 1 ? 'één beurt' : `${n} beurten`; };
const PROTECTION: Readonly<Record<DefenceLayer, string>> = {
  evasion: 'ontwijken', guard: 'opvangen', armor: 'je pantser', resist: 'je weerstand', delay: 'later voelen', shield: 'je schild',
};

export const trialTexts: FightTexts = {
  ...fightTexts,
  stats: {
    ...fightTexts.stats,
    maxFocus: named('Focus', 'Hiermee betaal je je zwaarste klappen. Komt van raken, ontwijken, opvangen en sterrenbeelden.'),
    chainTime: named('Doorgeeftijd', 'Zo lang blijft de volgende figuur oplichten.'),
    power: named('Kracht', 'Maakt je gewone aanval en je klappen harder.'),
    haste: named('Snel weer klaar', 'Hoeveel sneller je een zet opnieuw kunt doen.'),
    delay: named('Later voelen', 'Dit deel van een klap voel je pas in de beurten erna, een beetje per beurt.'),
    maxBreath: named('Adem', 'Hiermee betaal je de meeste zetten. Komt vanzelf terug.'),
    fatigueGain: named('Moe worden', 'Hoe snel een figuur moe wordt. Een moeë figuur slaat zwakker.'),
    fatigueRecovery: named('Weer fris worden', 'Hoe snel een figuur weer uitgerust is.'),
    linkPower: named('Doorgeven', 'Hoe sterk is wat een figuur aan zijn rechterbuur geeft.'),
  },
  layers: { ...fightTexts.layers, delay: named('Later gevoeld', 'Een deel voelde je pas in de beurten erna.') },
  ailments: { ...fightTexts.ailments, heavy: named('Zware benen', 'Je zetten kosten meer Adem.') },
  abilities: {
    ...fightTexts.abilities,
    nap: named('Dutje', 'Je geneest, en al je figuren rusten uit.'),
    'clear-the-table': named('Tafel Afruimen', 'Haalt weg wat je later nog zou voelen, en zijn statussen doen in één keer wat ze nog zouden doen.'),
    'burst-cook': named('Het Feestmaal', 'Je Sterrenslag: Kruid, zijn statussen doen in één keer wat ze nog zouden doen, en je geneest.'),
  },
  signs, figures, stars: { ...stars, ...smallStars }, items, starters,
  attacks: {
    ...fightTexts.attacks,
    'drop-shot': { name: 'Dropshot', call: 'Ontwijk hem', line: 'Een klein balletje vlak achter het net.', tip: 'Doet weinig pijn, maar het rennen kost je veel Adem.' },
    rally: { ...fightTexts.attacks.rally!, call: 'Klein, maar niet te ontwijken', tip: 'Je kunt ze niet ontwijken of opvangen, maar samen kosten ze nooit meer dan een kwart van je leven. Pantser en een schild helpen.' },
    'strike-out': { ...fightTexts.attacks['strike-out']!, tip: 'De zet die je het laatst deed is een paar beurten weg.' },
    'ready-stance': { ...fightTexts.attacks['ready-stance']!, call: 'Volgende beurt slaat hij alles terug', tip: 'Nu kun je nog slaan. Raak je hem de beurt erna, dan komt een deel terug in zijn eerstvolgende klap die je kunt ontwijken. Een goede beurt om te rusten of te genezen.' },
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
    'the-wall': [named('Ieder voor zich', 'Je figuren geven niets meer aan elkaar door. Je sterrenbeelden werken nog wel.')],
  },
  fightRule(rule: FightRule): Named {
    switch (rule.rule) {
      case 'readsRepeats': return named('Hij leest je', `Doe je dezelfde zet binnen ${rule.params.turns} beurten nog eens, dan is hij ${percent(rule.params.weaker)} zwakker. Een deel komt terug in zijn eerstvolgende klap die je kunt ontwijken. Wissel dus af.`);
      case 'absorbsEachMove': return named('Massief', `Van elke zet gaat ${rule.params.amount} schade af, dus één grote klap is beter dan twee kleine. Met een Barst gaat er minder af. Brand en Vergiftigd gaan eromheen.`);
      case 'returnsBigHits': return named('Terugkaatsen', `Doe je in één keer meer dan ${percent(rule.params.above)} van zijn leven, dan komt een deel terug in zijn eerstvolgende klap die je kunt ontwijken.`);
      case 'growsStronger': return named('Hij komt op gang', `Elke beurt slaat hij ${percent(rule.params.perTurn)} harder. Een klap die je niet kunt ontwijken, kost nooit meer dan een kwart van je leven.`);
      case 'wearsDown': return named('Genezen raakt op', `Genezing en schilden geven je elke beurt ${percent(rule.params.perTurn)} minder. Vanaf beurt ${Math.ceil(1 / rule.params.perTurn) + 1} doen ze niets meer, dus gebruik ze op tijd.`);
      case 'returnsWhileReady': return named('Slaat alles terug', `Na ${the(rule.params.attack)} staat hij een beurt klaar. Raak je hem in die beurt, dan komt een deel terug in zijn eerstvolgende klap die je kunt ontwijken.`);
      case 'linksOff': return named('Ieder voor zich', 'Je figuren geven niets meer aan elkaar door.');
      case 'rowReversed': return named('Omgekeerd', 'Je figuren geven door aan hun linkerbuur in plaats van hun rechterbuur.');
      case 'tiring': return named('Slopend', 'Je figuren worden sneller moe.');
      case 'oneAbilityEach': return named('Kale rij', 'Elke figuur mag maar één zet meenemen.');
      default: return fightTexts.fightRule(rule);
    }
  },
  /** Eerst wat er gebeurde, dan iets wat je de volgende keer anders kunt doen. Nooit welke build je moet kiezen. */
  cause(cause: FightCause): string {
    switch (cause.cause) {
      case 'attack': {
        const name = capital(the(cause.attack));
        if (cause.answer === 'notUsed') return `${name} kostte je het meeste, terwijl je iets klaar had om hem tegen te houden. Let op de knoppen met een gouden rand: die helpen tegen zijn aanval.`;
        if (cause.answer === 'notReady') return `${name} kostte je het meeste, en je had net niets klaar om hem tegen te houden. Bij Daarna zie je hem aankomen, dus bewaar er iets voor.`;
        const type = typeOf(cause.attack);
        return `${name} kostte je het meeste, en die houd je met geen enkele zet tegen. ${type === 'impact' ? 'Pantser' : `Weerstand tegen ${trialTexts.damageTypes[type].name}`}, een schild of meer leven helpt wel.`;
      }
      case 'layerIgnored': return `${capital(the(cause.attack))} trekt zich niets aan van ${PROTECTION[cause.layer]}. Zoek er iets anders tegen.`;
      case 'resisted': { const { name } = trialTexts.damageTypes[cause.type]; return `Hij kan goed tegen ${name}, en ${percent(cause.share)} van je schade was ${name}. Probeer eens een figuur met een andere soort schade.`; }
      case 'outOfBreath': return `Je had ${turnsOf(cause.ticks)} te weinig Adem om iets te doen. Rust eerder een keer uit, of neem zetten mee die minder kosten.`;
      case 'tired': return `${parts[cause.element].name} was vaak doodmoe en sloeg daardoor veel zwakker. Wissel meer af met je andere figuren.`;
      case 'chainRarely': return `Maar ${percent(cause.share)} van je zetten kreeg iets mee van een andere figuur. Gebruik vaker de figuur die oplicht.`;
      case 'figuresRarely': return `Je maakte maar eens in de ${Math.round(cause.turns)} beurten een sterrenbeeld. Kies er drie die passen bij de tekens van je zetten.`;
      case 'readRepeats': return `Hij zag veel aankomen: ${percent(cause.share)} van je schade kwam van een zet die je te snel herhaalde. Wissel meer af.`;
      case 'absorbed': return `${percent(cause.share)} van je schade ketste op hem af. Werk toe naar een paar harde klappen, in plaats van veel kleine.`;
      case 'openingMissed': return `Na ${the(cause.attack)} stond hij ${cause.times === 1 ? 'één keer' : `${cause.times} keer`} open, en toen viel je niet aan. Bewaar een harde klap voor zo’n moment.`;
      case 'tooSlow': return `Je bleef overeind, maar de beurten waren op toen er ${percent(cause.reached)} af was. Val vaker aan, of maak je klappen harder.`;
    }
  },
  headline(report: FightReport): string {
    const { result, main } = report;
    return result.won || result.why === 'gaveUp' ? fightTexts.headline(report) : trialTexts.cause(main);
  },
};
