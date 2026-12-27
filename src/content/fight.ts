/** Teksten bij het nieuwe gevecht. Elk id uit de data heeft hier een naam en een zin. */
import { TICKS_PER_TURN } from '../contracts/fight/index.ts';
import type {
  AttackId, DamageType, FightCause, FightReport, FightRule, FightTexts, StatId,
} from '../contracts/fight/index.ts';
import type { Named } from '../contracts/index.ts';
import { parts } from './words.ts';

const named = (name: string, line: string): Named => ({ name, line });
const percent = (share: number) => `${Math.round(share * 100)}%`;
const turns = (ticks: number) => { const n = Math.max(1, Math.round(ticks / TICKS_PER_TURN)); return n === 1 ? 'één beurt' : `${n} beurten`; };

const damageTypes: FightTexts['damageTypes'] = {
  impact: named('Slag', 'Harde klappen. Pantser houdt ze tegen.'),
  fire: named('Vuur', 'Hitte. Alleen weerstand tegen Vuur helpt.'),
  water: named('Water', 'Koude golven. Alleen weerstand tegen Water helpt.'),
  venom: named('Gif', 'Kruipt onder je pantser door. Alleen weerstand tegen Gif helpt.'),
  dream: named('Droom', 'Raakt je hoofd en niet je lijf. Alleen weerstand tegen Droom helpt.'),
  spice: named('Kruid', 'Prikt overal doorheen. Alleen weerstand tegen Kruid helpt.'),
};

const stats = {
  power: named('Kracht', 'Maakt je gewone aanval en je slagen harder.'),
  abilityPower: named('Sterrenkracht', 'Maakt spreuken, genezing en schilden sterker.'),
  attackSpeed: named('Aanvalssnelheid', 'Hoe vaak je gewone aanval raakt.'),
  haste: named('Vaart', 'Je abilities zijn eerder weer klaar.'),
  critChance: named('Kritieke kans', 'Zoveel vult elke treffer je kritieke meter. Is hij vol, dan is de volgende treffer kritiek.'),
  critDamage: named('Kritieke schade', 'Zoveel harder is een kritieke treffer.'),
  armorPierce: named('Pantser doorboren', 'Zoveel van zijn pantser telt niet voor jou.'),
  resistPierce: named('Weerstand doorboren', 'Zoveel van zijn weerstand telt niet voor jou.'),
  statusPower: named('Statuskracht', 'Hoe snel je een status op hem opbouwt.'),
  statusDuration: named('Statusduur', 'Hoe lang een status op hem blijft.'),
  breakPower: named('Balans breken', 'Hoe snel hij door jouw klappen uit balans raakt.'),
  maxHp: named('Leven', 'Is het op, dan is het gevecht voorbij.'),
  regen: named('Herstel', 'Zoveel leven komt er elke beurt vanzelf bij.'),
  healPower: named('Genezing', 'Hoeveel sterker alles is wat je geneest.'),
  lifesteal: named('Leven stelen', 'Dit deel van je schade krijg je terug als leven.'),
  armor: named('Pantser', 'Houdt een deel van elke Slag tegen. Sterk tegen kleine klappen.'),
  evasion: named('Ontwijkmeter', 'Zoveel vult elke klap je meter. Is hij vol, dan mist de volgende.'),
  maxShield: named('Sterrenschild', 'Vangt klappen op vóór je leven, en komt terug als je even niet geraakt wordt.'),
  shieldRecharge: named('Schildherstel', 'Hoe snel je Sterrenschild weer volloopt.'),
  shieldWait: named('Wachttijd van je schild', 'Zo lang moet je niet geraakt worden voordat je schild terugkomt.'),
  delay: named('Uitstel', 'Dit deel van een klap komt pas in de beurten erna. Ruim je het op, dan voel je het nooit.'),
  guardPower: named('Opvangkracht', 'Hoeveel meer je tegenhoudt als je een klap opvangt.'),
  maxBreath: named('Adem', 'Hiermee betaal je de meeste abilities. Komt vanzelf terug.'),
  breathRegen: named('Ademherstel', 'Zoveel Adem krijg je elke beurt terug.'),
  maxFocus: named('Focus', 'Hiermee betaal je je zwaarste klappen. Komt alleen van raken, ontwijken en een volle keten.'),
  focusGain: named('Focus verdienen', 'Hoeveel Focus je krijgt van alles wat Focus geeft.'),
  startFocus: named('Focus bij de start', 'Hiermee begin je het gevecht.'),
  fatigueGain: named('Vermoeidheid', 'Hoe moe een element wordt van werken. Een moe element is zwakker.'),
  fatigueRecovery: named('Uitrusten', 'Hoe snel een element weer fris wordt.'),
  linkPower: named('Doorgeven', 'Hoe sterk is wat een element aan zijn buurman geeft.'),
  chainTime: named('Ketentijd', 'Zo lang blijft het volgende element oplichten.'),
  dodgeCharges: named('Ontwijkingen', 'Zo vaak kun je achter elkaar ontwijken.'),
  dodgeRecharge: named('Ontwijking terug', 'Zo lang duurt het tot je er weer een hebt.'),
} satisfies Partial<Record<StatId, Named>>;

const TYPES = Object.keys(damageTypes) as DamageType[];
const perType = Object.fromEntries(TYPES.flatMap((type) => {
  const { name } = damageTypes[type];
  return [
    [`damage:${type}`, named(`${name}schade`, `Je doet zoveel meer schade met ${name}.`)],
    ...(type === 'impact' ? [] : [[`resist:${type}`, named(`Weerstand tegen ${name}`, `Dit deel van ${name} houd je tegen.`)]]),
  ];
})) as Record<Exclude<StatId, keyof typeof stats>, Named>;

const attack = (name: string, call: string, line: string, tip: string): FightTexts['attacks'][AttackId] => ({ name, call, line, tip });

const WITH_ARTICLE: ReadonlySet<AttackId> = new Set([
  'rally', 'ace', 'top-spin', 'stone-fist', 'heat-haze', 'bite', 'fire-breath', 'water-jet', 'venom-spit', 'paper-cuts',
]);
/** Een aanval midden in een zin: "de Ace", maar "Verfrommelen". */
const the = (id: AttackId) => (WITH_ARTICLE.has(id) ? 'de ' : '') + (fightTexts.attacks[id]?.name ?? 'die aanval');
const The = (id: AttackId) => the(id).replace(/^./, (first) => first.toUpperCase());

export const fightTexts: FightTexts = {
  stats: { ...stats, ...perType },
  damageTypes,
  layers: {
    evasion: named('Ontwijken', 'De klap ging langs je heen.'),
    guard: named('Opvangen', 'Je hield de klap tegen.'),
    armor: named('Pantser', 'Je pantser nam er iets af.'),
    resist: named('Weerstand', 'Je weerstand nam er iets af.'),
    delay: named('Uitstel', 'Een deel kwam pas later.'),
    shield: named('Sterrenschild', 'Je schild ving het op.'),
  },
  statuses: {
    cracked: named('Barst', 'Zijn pantser en weerstand zijn minder waard.'),
    burning: named('Brand', 'Hij verliest snel leven, maar niet lang.'),
    soaked: named('Doorweekt', 'Zijn klappen zijn zwakker.'),
    poisoned: named('Vergiftigd', 'Hij verliest steeds wat leven. Het stapelt tot vijf keer.'),
    drowsy: named('Slaperig', 'Zijn klappen zijn zwakker.'),
    seasoned: named('Gekruid', 'Reacties op hem zijn sterker.'),
  },
  ailments: {
    bleeding: named('Bloeden', 'Je verliest elke beurt wat leven.'),
    scorched: named('Verbrand', 'Genezing helpt je minder.'),
    chilled: named('Verkild', 'Je Adem komt langzamer terug.'),
    heavy: named('Zware benen', 'Je abilities zijn later weer klaar.'),
    doubt: named('Twijfel', 'Je krijgt minder Focus.'),
    exposed: named('Uit positie', 'Klappen komen een beurt lang harder aan.'),
  },
  reactions: {
    steam: named('Stoom', 'Brand en Doorweekt: een golf schade, en jij krijgt een laagje schild.'),
    flash: named('Steekvlam', 'Brand en Vergiftigd: het gif vat vlam.'),
    forge: named('Smeden', 'Brand en Barst: een klap die hem bijna uit balans slaat.'),
    'fever-dream': named('Koortsdroom', 'Brand en Slaperig: schade, en jij krijgt Focus.'),
    flambe: named('Flamberen', 'Brand en Gekruid: alles in één grote vlam.'),
    undertow: named('Onderstroom', 'Doorweekt en Vergiftigd: schade, en jij krijgt Adem.'),
    'frost-crack': named('Vorstscheur', 'Doorweekt en Barst: het water zet uit en breekt hem open.'),
    'deep-sleep': named('Diepe Slaap', 'Doorweekt en Slaperig: hij laat zijn aanval vallen.'),
    stock: named('Bouillon', 'Doorweekt en Gekruid: schade, en jij geneest.'),
    'open-wound': named('Open Wond', 'Barst en Vergiftigd: het gif komt overal bij.'),
    'knock-out': named('Knock-out', 'Barst en Slaperig: hij verliest zijn balans.'),
    tenderised: named('Mals', 'Barst en Gekruid: een rake klap op de zwakke plek.'),
    nightmare: named('Nachtmerrie', 'Vergiftigd en Slaperig: zijn eigen droom bijt hem.'),
    marinade: named('Marinade', 'Vergiftigd en Gekruid: het gif trekt er goed in.'),
    'midnight-snack': named('Nachtelijk Hapje', 'Slaperig en Gekruid: jij geneest en iedereen rust uit.'),
  },
  abilities: {
    sting: named('Steek', 'Twee snelle prikken met Gif, en wat Focus.'),
    'smash-return': named('Smash', 'Een harde uithaal, harder per keer dat hij vergiftigd is. Bewaar hem voor als hij open is.'),
    sidestep: named('Zijstap', 'Een snelle ontwijking die Focus oplevert.'),
    'steady-burn': named('Doorbranden', 'Vier keer Vuur achter elkaar.'),
    overtake: named('Inhalen', 'Een tijd lang ben je veel sneller.'),
    'long-run': named('Duurloop', 'Je herstelt een tijd lang, en iedereen wordt wat frisser.'),
    wave: named('Golfslag', 'Een golf die alles voor je raakt.'),
    dive: named('Duik', 'Je ontwijkt deze beurt, en komt boven met een laagje schild.'),
    'deep-breath': named('Diepe Teug', 'In één keer veel Adem terug.'),
    hammer: named('Hamerslag', 'Een zware klap die zijn balans breekt.'),
    'anvil-guard': named('Aambeeld', 'Je vangt een klap op en slaat meteen terug.'),
    'glowing-blow': named('Gloeiende Klap', 'Je allerzwaarste klap, nog zwaarder als hij brandt of open is.'),
    lullaby: named('Slaaplied', 'Maakt hem slaperig en kan zijn aanval onderbreken.'),
    nap: named('Dutje', 'Je geneest, en alle elementen rusten uit.'),
    'dream-veil': named('Droomsluier', 'Een dik schild om je heen.'),
    pepper: named('Peper', 'Snel en scherp. Maakt je reacties sterker.'),
    broth: named('Soep', 'Je geneest en krijgt Adem terug.'),
    'clear-the-table': named('Tafel Afruimen', 'Ruimt uitgestelde schade op en laat zijn statussen in één keer knallen.'),
    'burst-vibora': named('Por Tres', 'Je Sterrenslag: twee enorme uithalen vol Gif.'),
    'burst-diesel': named('Vol Gas', 'Je Sterrenslag: een vuurstorm, en iedereen wordt weer fris.'),
    'burst-swimmer': named('Vloedgolf', 'Je Sterrenslag: een muur van Water, en je Adem is terug.'),
    'burst-smith': named('Meesterslag', 'Je Sterrenslag: één klap die elke balans breekt.'),
    'burst-sleeper': named('Eeuwige Nacht', 'Je Sterrenslag: zware Droomschade, en je geneest flink.'),
    'burst-cook': named('Het Feestmaal', 'Je Sterrenslag: Kruid, elke status knalt, en je geneest.'),
  },
  attacks: {
    rally: attack('Rally', 'Je verdediging doet het werk', 'Een reeks snelle, lichte ballen.', 'Lichte klappen. Bewaar je ontwijkingen voor iets groters.'),
    ace: attack('Ace', 'Alleen ontwijken helpt', 'Eén bal, zo hard als hij kan.', 'Opvangen lukt niet, ontwijken wel. Daarna staat hij een beurt open, en komt alles wat jij doet harder aan.'),
    'top-spin': attack('Topspin', 'Ontwijk hem of vang hem op', 'Een bal vol Gif die hoog opspringt.', 'Raakt hij je, dan sta je even uit positie en komt alles daarna harder aan.'),
    'ready-stance': attack('In de Startblokken', 'Stop met slaan', 'Hij staat klaar en wacht op jou.', 'Elke ability die hem nu raakt, zit straks in zijn volgende klap. Rust liever uit, of genees.'),
    'stone-fist': attack('Stenen Vuist', 'Opvangen werkt, ontwijken niet', 'Een vuist zo breed als de weg.', 'Te breed om te ontwijken. Vang hem op.'),
    'road-ends': attack('De Weg Houdt Op', 'Ontwijk hem of vang hem op', 'De hele arm komt omlaag.', 'De aanloop is lang. Daarna staat hij lang open.'),
    'heat-haze': attack('Hittegolf', 'Alleen je voorbereiding helpt', 'De weg begint te trillen.', 'Vuur waar je niet achter kunt schuilen. Weerstand tegen Vuur helpt.'),
    'stack-up': attack('Stapelen', 'Onderbreek hem', 'Hij stapelt stenen op zijn schouders.', 'Onderbreek je hem niet, dan heeft hij een tijd veel meer pantser.'),
    doubt: attack('Twijfel', 'Alleen je voorbereiding helpt', 'Is dit wel goed genoeg?', 'Gaat dwars door je Sterrenschild en kost je Focus.'),
    'strike-out': attack('Doorstrepen', 'Onderbreek hem', 'Een dikke streep door je laatste idee.', 'De ability die je het laatst gebruikte is een paar beurten weg.'),
    crumple: attack('Verfrommelen', 'Alleen ontwijken helpt', 'De bladzijde krult om je heen.', 'Gaat door je schild. Ontwijk hem, daarna ligt hij open.'),
    'paper-cuts': attack('Papiersneetjes', 'Je verdediging doet het werk', 'Zes scherpe randjes.', 'Klein, maar het zijn er veel.'),
    bite: attack('Beet', 'Je verdediging doet het werk', 'Een kop hapt toe.', 'Een lichte klap tussendoor.'),
    'fire-breath': attack('Vuuradem', 'Alleen ontwijken helpt', 'Een kop haalt diep adem.', 'Vuur is niet op te vangen.'),
    'water-jet': attack('Waterstraal', 'Alleen ontwijken helpt', 'Een kop zet zijn wangen bol.', 'Water is niet op te vangen.'),
    'venom-spit': attack('Gifspuug', 'Ontwijk hem of vang hem op', 'Een kop trekt een vies gezicht.', 'Raakt hij je, dan bloed je een tijd.'),
    'eight-at-once': attack('Alle Acht Tegelijk', 'Opvangen werkt, ontwijken niet', 'Acht koppen kijken dezelfde kant op.', 'Van alle kanten tegelijk. Alleen opvangen helpt.'),
  },

  fightRule(rule: FightRule): Named {
    switch (rule.rule) {
      case 'returnsBigHits': return named('Terugkaatsen', `Een klap van meer dan ${percent(rule.params.above)} van zijn leven komt voor een deel terug.`);
      case 'returnsWhileReady': return named('Teruggeslagen', 'Staat hij klaar, dan zit alles wat je hem aandoet voor een deel in zijn volgende klap.');
      case 'readsRepeats': return named('Hij leest je', `Gebruik je dezelfde ability binnen ${rule.params.turns} beurten nog eens, dan doet die minder en slaat hij een deel terug.`);
      case 'absorbsEachMove': return named('Massief', 'Van elke zet kaatst een vast deel af. Kleine klappen voelt hij niet.');
      case 'linksOff': return named('Ieder voor zich', 'Je elementen geven niets meer aan elkaar door.');
      case 'rowReversed': return named('Omgekeerd', 'Je keten loopt van rechts naar links.');
      case 'tiring': return named('Slopend', 'Je elementen worden sneller moe.');
      case 'breathRegen': return rule.params.factor < 1 ? named('Ademnood', 'Je Adem komt langzamer terug.') : named('Frisse lucht', 'Je Adem komt sneller terug.');
      case 'hiddenUntilFocus': return named('Nog niets te zien', `Hij is pas te raken als je ${rule.params.amount} Focus hebt verzameld.`);
      case 'noShieldRecharge': return named('Dof', 'Je Sterrenschild komt niet vanzelf terug.');
      case 'healing': return rule.params.factor < 1 ? named('Slecht helend', 'Genezing helpt minder.') : named('Goed helend', 'Genezing helpt meer.');
      case 'regrowsArmor': return named('Aangroeien', 'Zijn pantser groeit terug, tenzij er een Barst in zit.');
      case 'fallenAnger': return named('Kwader en kwader', 'Elke kop die valt, maakt de rest sneller en sterker.');
      case 'fallenReturns': return named('Weer terug', `Een gevallen kop komt na ${turns(rule.params.ticks)} terug.`);
      case 'weather': return named('Omstandigheden', fightTexts.ailments[rule.params.ailment].line);
      case 'damageDone': return rule.params.factor < 1 ? named('Taai', 'Je doet minder schade.') : named('Teer', 'Je doet meer schade.');
      case 'bossDamage': return rule.params.factor > 1 ? named('Harder', 'Zijn klappen zijn zwaarder.') : named('Zachter', 'Zijn klappen zijn lichter.');
      case 'growsStronger': return named('Hij komt op gang', `Elke beurt slaat hij ${percent(rule.params.perTurn)} harder. Wachten helpt je dus niet.`);
      case 'wearsDown': return named('Lange adem', `Elke beurt geven genezing en schilden je ${percent(rule.params.perTurn)} minder. Hoe langer het duurt, hoe zuiniger je moet zijn.`);
      case 'bossHp': return rule.params.factor > 1 ? named('Groter', 'Hij heeft meer leven.') : named('Kleiner', 'Hij heeft minder leven.');
      case 'bossSpeed': return rule.params.factor > 1 ? named('Sneller', 'Hij valt vaker aan.') : named('Trager', 'Hij valt minder vaak aan.');
      case 'timeLimit': return named('Haast', 'Je hebt minder tijd.');
      case 'elementOut': return named('Afwezig', `${parts[rule.params.element].name} doet niet mee.`);
      case 'oneAbilityEach': return named('Kale rij', 'Elk element mag maar één ability meenemen.');
      case 'startHp': return named('Slecht begin', `Je begint met ${percent(rule.params.share)} van je leven.`);
      case 'noDodge': return named('Vastgenageld', 'Gewoon ontwijken kan niet.');
    }
  },

  cause(cause: FightCause): string {
    switch (cause.cause) {
      case 'attack': {
        const name = The(cause.attack);
        if (cause.answer === 'notUsed') return `${name} kwam binnen terwijl je er iets tegen klaar had staan.`;
        if (cause.answer === 'notReady') return `${name} kwam binnen toen je er net niets tegen klaar had. Bewaar er iets voor.`;
        return `${name} deed het meeste. Daar helpt alleen je voorbereiding tegen.`;
      }
      case 'layerIgnored': return `Je ${fightTexts.layers[cause.layer].name.toLowerCase()} deed bijna niets: ${the(cause.attack)} trekt zich er niets van aan.`;
      case 'resisted': return `Hij kan goed tegen ${damageTypes[cause.type].name}, en daar kwam ${percent(cause.share)} van je schade vandaan.`;
      case 'outOfBreath': return `Je zat ${turns(cause.ticks)} zonder genoeg Adem om iets te doen.`;
      case 'tired': return `${parts[cause.element].name} was op het eind doodmoe en sloeg daardoor veel zwakker.`;
      case 'chainRarely': return `Je volgde je keten maar in ${percent(cause.share)} van je zetten. Wat elementen elkaar geven, bleef zo liggen.`;
      case 'figuresRarely': return `Je maakte maar eens in de ${Math.round(cause.turns)} beurten een sterrenbeeld. Daar zit je meeste kracht.`;
      case 'readRepeats': return `Hij zag veel aankomen: ${percent(cause.share)} van je schade kwam van een zet die je te snel herhaalde.`;
      case 'absorbed': return `${percent(cause.share)} van je schade kaatste op hem af. Eén harde klap doet hem meer dan veel kleine.`;
      case 'openingMissed': return `Na ${the(cause.attack)} stond hij ${cause.times === 1 ? 'één keer' : `${cause.times} keer`} open zonder dat je toesloeg.`;
      case 'tooSlow': return `Je bleef overeind, maar hij was nog niet klaar toen de tijd om was. Je kwam tot ${percent(cause.reached)}.`;
    }
  },
  headline(report: FightReport): string {
    const { result, main } = report;
    if (result.why === 'gaveUp') return 'Je bent gestopt. Dat kost niets.';
    if (result.won) return result.hpLeft < 0.15 ? 'Op je laatste adem, maar hij ligt.' : 'Hij ligt, en jij staat nog.';
    return fightTexts.cause(main);
  },
};
