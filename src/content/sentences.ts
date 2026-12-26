/** Zinnen die uit feiten worden gemaakt: de uitleg achteraf, orders en beloningen. */
import type {
  AttemptResult, BuildChange, Cause, EarnedReward, EffectSource, Explanation, Finding, Force, Lesson, LinkId, Order, PartId,
  PointColor, Reward, Setback, Share,
} from '../contracts/index.ts';
import { challengeTexts } from './challenge-texts.ts';
import { discoveryTexts } from './discovery-texts.ts';
import { itemTexts } from './item-texts.ts';
import { ruleBecause, ruleQuestion } from './rules.ts';
import { bigStarTexts, duoStarTexts, hardeningTexts, smallKindTexts } from './stars.ts';
import { forces, links, parts } from './words.ts';

const percent = (share: Share): string => `${Math.round(share * 100)}%`;
/** A record or a near miss must never round up to the end. */
const distance = (share: Share): string => (share < 1 ? `${Math.min(99, Math.floor(share * 100))}%` : 'het eind');
const force = (id: Force): string => forces[id].name;
/** "de Diesel", for the middle of a sentence. */
const part = (id: PartId): string => midSentence(parts[id].name);
const link = (id: LinkId): string => `${id === 'rhythm' ? 'het' : 'de'} ${links[id].name}`;
const midSentence = (name: string): string => name.replace(/^(De|Het|Een) /, (article) => article.toLowerCase());
const challengeName = (id: string): string => midSentence(challengeTexts[id]?.name ?? 'deze uitdaging');

function sourceName(source: EffectSource): string {
  switch (source.from) {
    case 'heart': return 'het Hart';
    case 'small': return `de ster ${smallKindTexts[source.kind]?.name ?? 'van toen'}`;
    case 'big': return `de ster ${bigStarTexts[source.id]?.name ?? 'van toen'}`;
    case 'duo': return `de duo-ster ${duoStarTexts[source.id]?.name ?? 'van toen'}`;
    // An unknown item is something the player made: its name is on the phone, not here.
    case 'item': return midSentence(itemTexts[source.id]?.name ?? 'je eigen moment');
  }
}

/** Who should have made it, and why that was not enough. */
function tooLittle(makers: Extract<Cause, { cause: 'tooLittleMade' }>['makers'], won: boolean): string {
  if (makers.length === 0) return 'omdat niemand in je rij dat maakt';
  const absent = makers.reduce((least, one) => (one.worked < least.worked ? one : least));
  if (absent.worked < 0.6) return `omdat ${part(absent.part)} daar ${absent.worked > 0 ? 'maar een deel van de tijd werkte' : 'niet aan het werk was'}`;
  const [only] = makers;
  if (makers.length === 1) return `omdat alleen ${part(only!.part)} dat maakt, en dat was ${won ? 'maar net' : 'niet'} genoeg`;
  return `terwijl ${list(makers.map((one) => part(one.part)))} ${makers.length === 2 ? 'allebei' : 'allemaal'} al hard werkten`;
}

/** What really happens to the receiver, good and bad, so it never contradicts a time when it helped. */
function passedOn({ giver, receiver, link: id }: Extract<Cause, { cause: 'link' }>): string {
  const [what, who] = [`${link(id)} van ${part(giver)}`, part(receiver)];
  switch (id) {
    case 'heat': return `omdat ${who} door ${what} harder werkt, maar ook sneller moe wordt`;
    case 'spin': return `omdat ${what} een deel van wat ${who} maakt in iets anders verandert`;
    case 'nourishment': return `omdat ${what} aan ${who} uit je eigen voorraad komt`;
    case 'rhythm': case 'calm': return `omdat ${who} door ${what} minder vaak rust, en dat pakte hier verkeerd uit`;
    case 'oxygen': return `omdat ${who} door ${what} meer maakt, en dat kwam hier op het verkeerde moment`;
  }
}

const ORDINALS = ['bovenste', 'tweede', 'derde'] as const;

function because(why: Cause, won = false): string {
  switch (why.cause) {
    case 'partTired': return `omdat ${part(why.part)} op ${percent(why.fatigue)} vermoeidheid zat`;
    case 'tooLittleMade': return tooLittle(why.makers, won);
    case 'link': return passedOn(why);
    case 'order': return `omdat je ${ORDINALS[why.order] ?? 'laatste'} order hier verkeerd uitpakte`;
    case 'trait': return ruleBecause(why.rule);
    case 'effect': return `omdat ${sourceName(why.source)} je hier meer kostte dan opleverde`;
    case 'stockFull': return `omdat er in fase ${why.lostInPhase + 1} wat verloren ging: je voorraad was vol`;
  }
}

/** "de Kracht die", "het Tempo dat". */
const theForce = (id: Force): string => `${id === 'tempo' ? 'het' : 'de'} ${force(id)} ${id === 'tempo' ? 'dat' : 'die'}`;

function stockHint({ lostInPhase, helps }: Extract<Cause, { cause: 'stockFull' }>): string {
  const calmer = `in fase ${lostInPhase + 1} mag het rustiger`;
  if (helps.includes('calmer')) return `: ${calmer}${helps.includes('room') ? ', en meer ruimte helpt ook' : ''}`;
  return helps.includes('room') ? ': meer ruimte zou hier helpen' : '';
}

export function finding({ phase, force: short, why }: Finding): string {
  if (why.cause === 'stockFull') {
    return `In fase ${phase + 1} miste je ${theForce(short)} in fase ${why.lostInPhase + 1} verloren ging, omdat je voorraad vol was${stockHint(why)}.`;
  }
  return `In fase ${phase + 1} kwam je ${force(short)} tekort, ${because(why)}.`;
}

export function mainSentence({ main }: Explanation, won: boolean): string {
  return won ? `Gewonnen. Het krapst was ${force(main.force)} in fase ${main.phase + 1}, ${because(main.why, true)}.` : finding(main);
}

function changeName(change: BuildChange): string {
  switch (change.changed) {
    case 'order-of-parts': return 'de nieuwe volgorde';
    case 'part': return `${part(change.in)} in plaats van ${part(change.out)}`;
    case 'effect': return `${sourceName(change.source)} ${change.added ? 'erbij' : 'eruit'}`;
    case 'orders': return 'je nieuwe orders';
    case 'several': return 'je nieuwe build';
    case 'nothing': return 'dezelfde build';
  }
}

function comparison(before: AttemptResult, now: AttemptResult, change: BuildChange): string {
  const what = changeName(change);
  if (before.won && now.won) {
    const [had, has] = [percent(before.reserveLeft), percent(now.reserveLeft)];
    if (had === has) return `Met ${what} win je even ruim als net.`;
    return `Met ${what} hield je ${has} Reserve over, net was dat ${had}.`;
  }
  if (now.won) return `Met ${what} haal je het eind wel.`;
  if (before.won) return `Met ${what} haal je het eind niet meer: je kwam tot ${distance(now.reached)}.`;
  const [had, has] = [distance(before.reached), distance(now.reached)];
  if (had === has) return `Met ${what} kom je precies even ver: ${has}.`;
  return `Met ${what} kwam je ${now.reached > before.reached ? 'verder' : 'minder ver'}: ${has}, net was dat ${had}.`;
}

/** Something to find out. It points at the spot and never says what to do about it. */
function question({ phase, force: short, why }: Finding): string {
  const where = `fase ${phase + 1}`;
  switch (why.cause) {
    case 'partTired': return `Hoe komt ${part(why.part)} frisser aan bij ${where}?`;
    case 'tooLittleMade': return `Waar kan er meer ${force(short)} vandaan komen in ${where}?`;
    case 'link': {
      const what = `${link(why.link)} van ${part(why.giver)}`;
      if (why.elsewhere) return `Wie kan ${what} hier beter gebruiken dan ${part(why.receiver)}?`;
      return why.link === 'heat' ? `Hoe blijft ${part(why.receiver)} fris genoeg voor ${what}?` : `Wat zou ${part(why.receiver)} doen zonder ${what}?`;
    }
    case 'order': return `Op welk moment zou je ${ORDINALS[why.order] ?? 'laatste'} order wel goed uitpakken?`;
    case 'trait': return ruleQuestion(why.rule, short, phase);
    case 'effect': return `In welke rij verdient ${sourceName(why.source)} zijn prijs wel terug?`;
    case 'stockFull':
      if (why.helps.includes('calmer')) return `Wie zou er in fase ${why.lostInPhase + 1} best even mogen rusten?`;
      return why.helps.includes('room') ? 'Waar vind je meer ruimte voor je voorraad?' : `Wie maakt er in fase ${why.lostInPhase + 1} meer ${force(short)} dan je kwijt kunt?`;
  }
}

export function lesson(what: Lesson): string {
  switch (what.lesson) {
    case 'record':
      if (what.now >= 1) return 'Voor het eerst helemaal tot het eind.';
      return what.before > 0
        ? `Zo ver kwam je nog nooit: ${distance(what.now)}, eerst was dat ${distance(what.before)}.`
        : `Je kwam meteen tot ${distance(what.now)}.`;
    case 'comparison': return comparison(what.before, what.now, what.change);
    case 'question': return question(what.about);
    case 'angle': return ANGLES[what.angle];
  }
}

const ANGLES: Readonly<Record<Extract<Lesson, { lesson: 'angle' }>['angle'], string>> = {
  order: 'Je rij staat nog in dezelfde volgorde. Juist daar valt hier iets te winnen.',
  part: 'Je speelt nog met dezelfde vier. Op de bank zit iemand die hier meer kan betekenen.',
};

export function whyWorse(setback: Setback): string {
  switch (setback.worse) {
    case 'rests': return `${parts[setback.part].name} moet dan vaker rusten.`;
    case 'tires': return `${parts[setback.part].name} wordt dan sneller moe.`;
    case 'short': return `Je komt dan meer ${force(setback.force)} tekort.`;
    case 'lost': return `Er gaat dan meer ${force(setback.force)} verloren.`;
  }
}

export function order({ when, then }: Order): string {
  let condition: string;
  switch (when.if) {
    case 'reserveBelow': condition = `je Reserve onder ${percent(when.share)} zit`; break;
    case 'partTired': condition = `${when.part ? part(when.part) : 'er iemand'} moe is`; break;
    case 'firstPhase': condition = 'de eerste fase bezig is'; break;
    case 'lastPhase': condition = 'de laatste fase bezig is'; break;
    case 'phaseWants': condition = `een fase vooral ${force(when.force)} vraagt`; break;
    case 'stockFull': condition = `je voorraad ${force(when.force)} vol is`; break;
  }
  let action: string;
  switch (then.do) {
    case 'deliver': action = `lever dan vooral ${force(then.force)}`; break;
    case 'save': action = 'doe dan rustig aan'; break;
    case 'rest': action = `laat ${when.if === 'partTired' && when.part === then.part ? 'hem dan' : `${part(then.part)} dan`} rusten`; break;
    case 'allOut': action = 'geef dan alles'; break;
    case 'keepStock': action = 'bewaar dan je voorraad'; break;
  }
  return `Als ${condition}, ${action}.`;
}

const COLORS: Readonly<Record<PointColor, string>> = {
  plain: '', white: 'wit ', padel: 'geelgroen ', running: 'oranje ', swimming: 'blauw ', crossfit: 'rood ', food: 'goudgeel ', sleep: 'paars ',
};

function rewardName(what: Reward): string {
  switch (what.reward) {
    case 'points': return what.count === 1 ? `een ${COLORS[what.color]}punt` : `${what.count} punten`;
    case 'dust': return `${what.count} sterrenstof`;
    case 'item': return midSentence(itemTexts[what.item]?.name ?? 'een item');
    case 'bossStars': return 'nieuwe sterren aan je hemel';
  }
}

const SHARES: Readonly<Record<string, string>> = { '0.25': 'Een kwart', '0.5': 'De helft', '0.75': 'Driekwart' };

function reasonName({ why }: EarnedReward): string {
  switch (why.for) {
    case 'start': return 'Om mee te beginnen';
    case 'day': return 'Voor vandaag';
    case 'milestone': return `${SHARES[String(why.share)] ?? percent(why.share)} van ${challengeName(why.challenge)}`;
    case 'record': return 'Verder dan ooit';
    case 'win': return `${challengeTexts[why.challenge]?.name ?? 'Deze uitdaging'} ${isBoss(why.challenge) ? 'verslagen' : 'gehaald'}`;
    case 'hardening': return `Gewonnen met ${hardeningTexts[why.hardening]?.name ?? 'een verzwaring'}`;
    case 'combination': return `Gewonnen met ${list(why.hardenings.map((id) => hardeningTexts[id]?.name ?? 'een verzwaring'))} tegelijk`;
    case 'height': return `${challengeTexts[why.challenge]?.name ?? 'De baas'} verslagen op trede ${why.height}`;
    case 'daily': return 'De Ster van de Dag';
    case 'discovery': return `Ontdekking: ${discoveryTexts[why.discovery]?.name ?? 'iets nieuws'}`;
  }
}

const isBoss = (id: string): boolean => ['tennis-player', 'the-wall', 'empty-page', 'eight-headed'].includes(id);
const list = (names: readonly string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} en ${names.at(-1)}`;

export function reward(earned: EarnedReward): string {
  return `${reasonName(earned)}: ${list(earned.what.map(rewardName))}.`;
}
