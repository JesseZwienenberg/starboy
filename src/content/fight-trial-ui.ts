/**
 * Knoppen, koppen en korte zinnen van de tweede proef: die van de eerste, met de woorden van `fight-trial.ts`.
 * De eerste proef leest `fightUi` en verandert hier niet door.
 */
import type { ElementId } from '../contracts/fight/index.ts';
import type { Named, RegionId } from '../contracts/index.ts';
import { fightUi } from './fight-ui.ts';
import { parts } from './words.ts';

export const trialUi: Readonly<Record<string, string>> = {
  ...fightUi,

  'which.self': 'deze figuur',
  'which.next': 'de volgende figuur',
  'which.previous': 'de vorige figuur',
  'which.mostTired': 'de vermoeidste figuur',
  'which.all': 'alle figuren',

  'step.clearDelayed': 'Haalt {n} weg van wat je later nog zou voelen',

  'threat.light': 'Klein, maar niet te ontwijken',
  'threat.fatal': 'Dit overleef je niet',
  'threat.why': 'Harder dan normaal: {list}',
  'threat.why.grown': 'hij slaat elke beurt harder',
  'threat.why.stored': 'jouw zet komt terug',
  'threat.why.exposed': 'je staat uit positie',
  'fight.limit': 'Versla hem binnen {n} beurten',
  'fight.ready.line': 'Een deel van wat je hem nu aandoet, komt terug in een klap die je kunt ontwijken. Rusten en genezen kan wel.',
  'call.broken.line': 'Alles komt harder aan. Raak je hem uit balans vóór zijn klap, dan gaat die niet door.',
  'pause.not.out': 'Deze figuur doet niet mee.',

  'lesson.pass': 'Een figuur licht op',
  'lesson.pass.line': 'Na elke zet van een figuur licht de figuur rechts ervan op. Gebruik je die hierna, dan krijgt hij iets mee. Wat, dat staat erboven.',

  'guide.basic.line': 'Elke beurt sla je hem ook een keer vanzelf, wat je ook kiest. De eerste figuur van je rij bepaalt welk soort schade dat is.',
  'guide.abilities': 'Zetten',
  'guide.abilities.line': 'Je vier figuren hebben elk twee zetten. Na een zet moet je een paar beurten wachten voor je hem opnieuw kunt doen. Ontwijken en Uitrusten zijn ook zetten. Boven de naam staat waar een zet voor is:',
  'guide.breath.line.figures': 'De meeste zetten kosten Adem. Daar komt elke beurt wat van terug, en veel als je uitrust.\nJe zwaarste klappen kosten Focus. Die krijg je door te raken, te ontwijken, op te vangen en sterrenbeelden te maken.',
  'guide.chain.line.figures': 'Na een zet van een figuur licht de figuur rechts ervan op. Gebruik je die hierna, dan krijgt hij iets mee van zijn buurman. Na de laatste figuur begint het weer vooraan. Dit geeft elke figuur door:',
  'guide.status.line': 'Schade van een figuur geeft hem na een tijd een status. Heeft hij twee verschillende, dan volgt een reactie met extra schade of iets handigs voor jou.',
  'guide.burst.line.figures': 'Sterrenbeelden vullen je Sterrenslag, lange het meest. De laatste figuur van je rij bepaalt welke je krijgt. In een sterrenbeeld telt hij als elk teken.',
  'guide.tired.line': 'Gebruik je steeds dezelfde figuur, dan wordt hij moe en slaat hij zwakker. Gebruik je een paar beurten iemand anders, dan rust hij vanzelf uit.',

  'shop.element': 'Figuur',
  'shop.element.last': 'Staat achteraan en bepaalt dus je Sterrenslag: {name}. {what}',
  'shop.ability': '{name}: kies een zet',
};

/** De zes figuren, met wat ze in dit gevecht doen. */
export const trialElements: Readonly<Record<ElementId, Named>> = {
  vibora: { name: parts.vibora.name, line: 'Doet Gif en levert veel Focus op.' },
  diesel: { name: parts.diesel.name, line: 'Doet Vuur en maakt de volgende sneller weer klaar.' },
  swimmer: { name: parts.swimmer.name, line: 'Doet Water, en maakt dat de volgende bijna geen Adem kost.' },
  smith: { name: parts.smith.name, line: 'Doet harde Slag en maakt de volgende veel sterker.' },
  sleeper: { name: parts.sleeper.name, line: 'Doet Droom, en geeft rust en herstel.' },
  cook: { name: parts.cook.name, line: 'Doet Kruid, geneest en maakt reacties sterker.' },
};

/** Op de sterrenkaart heet een gebied naar zijn figuur, zodat er één naam is. De zin zegt waar de sterren voor zijn. */
export const trialRegions: Readonly<Record<RegionId, Named>> = {
  padel: { name: parts.vibora.name, line: 'Sterren voor ontwijken, kritieke treffers en Focus.' },
  running: { name: parts.diesel.name, line: 'Sterren voor snelheid en Adem.' },
  swimming: { name: parts.swimmer.name, line: 'Sterren voor je Sterrenschild en Sterrenkracht.' },
  crossfit: { name: parts.smith.name, line: 'Sterren voor kracht en pantser.' },
  food: { name: parts.cook.name, line: 'Sterren voor leven en statussen.' },
  sleep: { name: parts.sleeper.name, line: 'Sterren voor uitrusten, doorgeven en List.' },
};
