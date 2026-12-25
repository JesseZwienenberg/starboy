/** Teksten bij de bazen, de gewone uitdagingen en de Ster van de Dag. */
import type { Texts } from '../contracts/index.ts';

type ChallengeText = Texts['challenges'][string];
const text = (name: string, line: string, beaten: string): ChallengeText => ({ name, line, beaten });

export const challengeTexts: Texts['challenges'] = {
  'round-the-block': text('Rondje om het Blok', 'Heel kort, met maar twee onderdelen. Wie begint, maakt het verschil.',
    'Zelfde twee, andere volgorde. Zo werkt je motor.'),

  'tuesday-training': text('De Dinsdagtraining', 'Drie onderdelen, dus geen plek voor een verkeerde volgorde.', 'En woensdag heb je er nog last van ook.'),
  'grocery-ride': text('Boodschappen op de Fiets', 'Er past weinig in je tas, dus maak niets waar je geen plek voor hebt.', 'De eieren zijn nog heel. De meeste.'),
  'broken-lift': text('De Kapotte Lift', 'Lange trappen, en iedereen raakt snel buiten adem. Wie mag er even zitten?', 'Boven. Nu nog bedenken wat je hier kwam doen.'),
  'birthday-circle': text('De Verjaardagskring', 'Zeg je te vaak ja, dan krijg je nog een stuk taart. Te veel geven is ook niet goed.', 'Je hebt iedereen gefeliciteerd, ook iemand die niet jarig was.'),
  'moving-day': text('De Verhuizing', 'Elke kamer vraagt iets anders. Een goede order weet wat er nu aan de beurt is.', 'De bank past net niet. Maar hij staat.'),
  'flat-pack': text('De Kast zonder Handleiding', 'Eerst denken, dan doen: tot er genoeg Focus is, gebeurt er bijna niets.', 'Drie schroeven over. Vast reserve.'),
  'early-swim': text('Banen om Zeven Uur', 'Hier komt niemand bij tussen de fases. Wat je nu verspeelt, mis je straks.', 'Het water was koud. Je hebt het iedereen verteld.'),
  'last-train': text('De Laatste Trein', 'Rustig, rustig, rustig, en dan ineens rennen. Bewaar iets voor het eind.', 'De deuren gingen achter je dicht. Precies achter je.'),

  'tennis-player': text('De Tennisser van Twintig Jaar', 'Hij maakt geen fouten, en wat je te veel geeft slaat hij harder terug.', 'Zijn eerste misser in acht rally’s. Hij kijkt naar zijn racket alsof dat het was.'),
  'the-wall': text('De Muur', 'Een marathon. Tegen het eind geven je onderdelen niets meer aan elkaar door.', 'Hij staat er nog, maar jij bent aan de andere kant.'),
  'empty-page': text('De Lege Pagina', 'Je begint met niets, en alles staat bijna stil tot je genoeg Focus hebt.', 'Er staat iets. Het is nog niet goed, maar het staat er.'),
  'eight-headed': text('De Achtkoppige', 'Acht koppen, acht eisen, en je vermoeidheid neem je mee.', 'De achtste kop knikt. Dat doet hij niet voor iedereen.'),

  'daily-mirror': text('Achterstevoren', 'Vandaag werkt je rij van rechts naar links.', 'Terug naar huis lopen ging daarna vanzelf.'),
  'daily-islands': text('Ieder zijn Eiland', 'Vandaag geeft niemand iets door.', 'Iedereen zwaait vanaf zijn eigen strand.'),
  'daily-bucket': text('De Lekke Emmer', 'Elke tel lekt er voorraad weg.', 'De vloer is nu ook schoon.'),
  'daily-no-pockets': text('Broek zonder Zakken', 'Er past bijna niets in je voorraad.', 'Je had je handen vol, en dat was precies genoeg.'),
  'daily-empty-house': text('Het Lege Huis', 'Je begint met niets, maar er past enorm veel in.', 'Het galmt nog een beetje na.'),
  'daily-lost-plan': text('Plan Kwijt', 'Je orders tellen vandaag niet.', 'Achteraf was dit precies het plan.'),
  'daily-one-thing': text('Eén Ding Tegelijk', 'Alleen je bovenste order telt.', 'En nu het volgende ding.'),
  'daily-boomerang': text('De Boemerang', 'Wat je te veel geeft, komt terug als extra vraag.', 'Je ving hem. Met je hand, zelfs.'),
  'daily-short-night': text('De Korte Nacht', 'Pauzeren en Rust helpen vandaag nauwelijks.', 'Vanavond op tijd. Dat zei je gisteren ook.'),
  'daily-new-shoes': text('Nieuwe Schoenen', 'Werken maakt vandaag veel sneller moe.', 'Ze zitten nu eindelijk goed.'),
  'daily-snowball': text('De Sneeuwbal', 'Elk tekort kost veel meer dan het vorige.', 'Hij rolde langs je heen.'),
  'daily-false-flat': text('Vals Plat', 'Het lijkt vlak, maar elke fase is zwaarder dan de vorige.', 'Het was dus toch een berg.'),
  'daily-downhill': text('Heuvelaf', 'De eerste fase is de zwaarste, daarna wordt het steeds lichter.', 'Je hoefde alleen het begin te overleven.'),
  'daily-small-table': text('Tafel voor Drie', 'Vandaag doen alleen je eerste drie onderdelen mee.', 'Nummer vier heeft de jassen vastgehouden.'),
  'daily-off-smith': text('De Smid heeft Vrij', 'De Smid doet niet mee, maar er is wel Kracht nodig.', 'Hij stuurde een kaartje.'),
  'daily-off-diesel': text('De Diesel Start Niet', 'De Diesel doet niet mee, maar er is wel Tempo nodig.', 'Aanduwen hielp ook.'),
  'daily-off-cook': text('Keuken Gesloten', 'De Kok doet niet mee, dus ruilen gaat vandaag niet vanzelf.', 'Een boterham is ook eten.'),
  'daily-thin-ice': text('Dun IJs', 'Je begint met heel weinig Reserve.', 'Het kraakte pas toen je al aan de kant stond.'),
  'daily-thick-skin': text('Olifantenhuid', 'Je hebt veel meer Reserve, maar elk tekort hakt erin.', 'Je hebt er niets van gevoeld. Bijna niets.'),
  'daily-breathe-first': text('Eerst Ademhalen', 'Tot er genoeg Adem is gemaakt, gebeurt er bijna niets.', 'En uit.'),
  'daily-second-half': text('De Tweede Helft', 'Pas halverwege gaan je onderdelen aan elkaar doorgeven.', 'De eerste helft telde gewoon mee, helaas.'),
  'daily-last-minute': text('Op het Nippertje', 'Alles gaat rustig, tot het allerlaatste stukje.', 'Ruim op tijd, zeg je tegen iedereen.'),
  'daily-one-note': text('Eén Noot', 'Elke fase vraagt vooral hetzelfde.', 'Het publiek wil hem nog een keer horen.'),
  'daily-no-breaks': text('Geen Pauzes', 'Tussen de fases herstelt niemand.', 'Nu mag je zitten.'),
};
