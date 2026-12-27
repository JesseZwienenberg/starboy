# Het nieuwe gevecht

Je vecht voortaan zelf. Je kiest vier elementen in een volgorde, neemt van elk twee abilities mee en zet die in op het juiste moment. Dit document is de opdracht voor de bouw. Waar het botst met `docs/BRIEF.md`, geldt dit document. De vorm van alles staat in `src/contracts/fight`.

![Schets van het gevechtsscherm](gevecht-schets.png)

De schets laat de indeling zien, niet het eindbeeld.

## Wat Jesse vroeg

- Een echt gevecht met abilities, waarin timing, synergie, voorbereiding en het beheren van je middelen tellen. Mechanisch moeilijk mag het niet worden.
- Vier elementen in een volgorde, met synergieën die daaruit volgen.
- Veel eigenschappen: leven, pantser, een energy shield, nog andere verdediging, snelheid, kracht, ability power, kritieke treffers, status-effecten en schadesoorten.
- Bazen met indrukwekkende aanvallen die je ontwijkt of waar je je op voorbereidt. Elke baas voelt anders en vraagt een andere build.
- Een gevecht met een baas duurt hooguit vijf minuten.
- Een boom en items met gigantisch veel mogelijkheden.
- Niet meer zien hoeveel beter een punt tegen een baas is. Wel zien wat het met je eigenschappen doet.

De invulling hieronder is een ontwerpkeuze en mag veranderen als meten of spelen daar reden voor geeft.

## Een gevecht

Een gevecht gaat in **beurten**. De eerste proef liep door terwijl je koos, en dat was te chaotisch om te volgen. In beurten is het te volgen, maar nog saai. Dit hoofdstuk zegt hoe het diep wordt zonder weer druk te worden.

1. **Hij laat zien wat hij gaat doen.** Je ziet de naam, wat het je kost als je niets doet en wat ertegen werkt. Je ziet ook wat daarna komt, en waar dat van afhangt.
2. **Jij kiest één zet.** Een ability, ontwijken, uitrusten of je Sterrenslag. Alles staat stil, zo lang je wilt. Tik je iets aan, dan zie je precies wat jullie allebei verliezen, welk sterrenbeeld het verder brengt en wat zijn volgende zet dan wordt.
3. **De beurt speelt zich af.** Eerst jouw zet, dan een gewone aanval die vanzelf gaat, dan zijn klap. Daarna lees je wat er gebeurde en waardoor.

### Waarom het nu nog saai is

- **Je kunt het op de automatische piloot.** Een rekenprogramma herhaalde steeds dezelfde zes zetten zonder naar de baas te kijken. Na lang zoeken naar het beste rijtje won het zo met alle drie de proefbuilds van de Tennisser, één keer op het nippertje (`tools/fight-depth/loops.ts`).
- **De keten is één vaste volgorde.** Van links naar rechts is altijd het beste, dus er valt weinig te bedenken.
- **Verdedigen is een beurt niets doen.** In een goed gespeeld gevecht gaat 30 tot 40% van je beurten op aan ontwijken en opvangen, en dat bouwt nergens naartoe.
- **De baas trekt zich niets van je aan.** Hij doet zijn rijtje, wat jij ook doet.

### Elke beurt drie vragen

1. **Wat doe ik tegen deze klap?** Beantwoorden, verzachten of laten komen.
2. **Welk sterrenbeeld maak ik af?** Elke zet telt mee, ook ontwijken en uitrusten.
3. **Wat laat ik hem hierna doen?** Zijn volgende zet hangt vaak af van die van jou.

Zelden is één zet het beste antwoord op alle drie. Daar zit het spel.

### Sterrenbeelden

Elke zet heeft een van vier **tekens**. Het teken staat groot op de knop.

| Teken | Welke zetten |
|---|---|
| Uithaal | Steek, Smash, Doorbranden, Golfslag, Hamerslag, Gloeiende Klap |
| List | Peper, Slaaplied, Inhalen, Tafel Afruimen |
| Dekking | Ontwijken, Zijstap, Duik, Aambeeld, Droomsluier |
| Rust | Uitrusten, Dutje, Soep, Duurloop, Diepe Teug |

Een **sterrenbeeld** is een reeks van twee tot vier tekens. Je kiest er vóór het gevecht **drie** en ze staan altijd in beeld. Maken je laatste zetten de reeks af, dan krijgt de laatste zet een sterk extraatje en verschijnt het sterrenbeeld aan de hemel achter de baas.

De eerste twaalf, met getallen als vertrekpunt:

| Sterrenbeeld | Reeks | Wat de laatste zet krijgt |
|---|---|---|
| Tegenstoot | Dekking, Uithaal | 60% sterker |
| Voorzet | List, Uithaal | 50% sterker |
| Frisse Start | Rust, Uithaal | 45% sterker en kost geen Adem |
| Schijnbeweging | Uithaal, List | 20% sterker, en zijn volgende klap is 40% zwakker |
| Nagenieten | Uithaal, Rust | Je geneest |
| Drieklapper | Uithaal, Uithaal, Uithaal | Ruim twee keer zo sterk |
| Dubbele Bodem | List, List, Uithaal | Bijna drie keer zo sterk, en zijn statussen knallen |
| Valstrik | Dekking, List, Uithaal | Bijna drie keer zo sterk |
| Golfbreker | Uithaal, Dekking, Uithaal | Twee keer zo sterk en breekt zijn balans |
| Stille Kracht | Rust, List, Uithaal | Bijna drie keer zo sterk, en je elementen rusten uit |
| Vesting | Dekking, Rust, Dekking | Een dik schild |
| Meesterstuk | List, Dekking, Rust, Uithaal | Ruim vier keer zo sterk |

- **Je bouwt een combo dus zelf op.** Er hoeft niets toevallig langs te komen.
- **Een gemaakt sterrenbeeld dooft.** Het licht pas weer op als je een ander afmaakt, of na vijf beurten. Dezelfde combo herhalen kan dus niet.
- **Ze mogen overlappen.** Het einde van het ene kan het begin van het volgende zijn. Goede spelers rijgen ze aan elkaar.
- **Ze laden je Sterrenslag.** Een lange reeks laadt meer dan een korte. De Sterrenslag zelf telt als elk teken en kan dus een reeks afmaken.
- **De baas zit ertussen.** Moet je ontwijken terwijl je een List nodig hebt, dan kies je: de klap nemen, of een ander sterrenbeeld afmaken waar Dekking wel in past.

### Een baas die op je let

- **Tweesprongen.** Op vaste plekken in zijn rijtje staat een *als*: "Heb je 40 Focus, dan slaat hij een Ace. Anders een Rally." Je ziet dat vooraf en kunt het sturen. Een Ace is gevaarlijk, maar daarna staat hij open. Soms wil je hem dus uitlokken.
- **Alleen wat jij ziet.** Hij kijkt naar je laatste teken, je Focus, je Adem, je leven, je schild, een status op hem of een net gemaakt sterrenbeeld. Er is geen toeval en geen verborgen regel.
- **Kantelpunt.** Halverwege verandert hij één regel. Dat wordt aangekondigd in één zin, en het gevecht staat er even bij stil.

### Zo blijft het rustig

- **Nooit meer regels tegelijk dan nodig.** Boven staat één dreiging met één regel over wat daarna komt. Onder staan drie sterrenbeelden en je knoppen. Al het andere zit een tik dieper.
- **Er gaat ook iets weg.** De keten geeft voortaan alleen door wat een element zijn buurman geeft. De oplopende bonus en de volle keten vervallen; sterrenbeelden nemen dat over.
- **Complex vóór het gevecht, helder erin.** Tree en items mogen ingewikkeld zijn. In het gevecht zie je alleen het gevolg: een ander teken, een ander sterrenbeeld, een ander getal.
- **Stap voor stap leren.** Tekens komen met één sterrenbeeld binnen, tweesprongen pas in het gevecht daarna.
- **Geen toeval.** Dezelfde build met dezelfde zetten geeft altijd hetzelfde gevecht. Daarom kan het spel een zet eerlijk voorspellen.

Waar dit document verder over seconden spreekt, is vier seconden één beurt.

### Waarom geen kaarten

Jesse dacht aan een mix met Hearthstone en zag zelf het probleem: een sterke combo van drie kaarten wordt wachten tot je ze trekt. Trek je ze meteen, dan is het gevecht voorbij. Trek je ze als laatste, dan verlies je zonder dat je iets fout deed.

Wat kaarten leuk maakt, houden we wel: een beperkte set die je zelf samenstelt, combo's ontdekken en elke beurt één duidelijke keuze. Alleen het trekken valt weg. Je abilities heb je altijd, met een prijs en een wachttijd.

Dit is een advies, nog geen besluit van Jesse. Wil Jesse toch kaarten, dan blijft bijna alles staan: een kaart is een ability met een teken, en sterrenbeelden en tweesprongen werken hetzelfde.

### Middelen

| Middel | Hoe het werkt | De keuze |
|---|---|---|
| Adem | Komt vanzelf terug, de meeste abilities kosten het | Nu slaan, of genoeg houden voor je verdediging |
| Focus | Begint op nul en komt van raken, ontwijken en een sterrenbeeld | Direct uitgeven, of sparen tot hij open is |
| Vermoeidheid | Elk gebruik maakt dat element moeër en dus zwakker | Leunen op je beste element, of afwisselen |
| Ontwijkingen | Twee ladingen, elke 14 seconden komt er één terug | Welke aanval is er één waard |

## Vier elementen in een volgorde

| Element | Schade | Status op de baas | Geeft door aan de volgende |
|---|---|---|---|
| De Víbora | Gif | Vergiftigd: schade over tijd, stapelt hoog | Draai: extra Focus en iets sterker |
| De Diesel | Vuur | Brand: korte, felle schade over tijd | Ritme: veel kortere wachttijd |
| De Zwemmer | Water | Doorweekt: zijn aanloop duurt langer | Zuurstof: kost bijna geen Adem |
| De Smid | Slag | Barst: minder pantser en weerstand | Hitte: veel sterker, maar vermoeiender |
| De Slaper | Droom | Slaperig: zijn klappen worden zwakker | Kalmte: niet vermoeiend, en je herstelt wat |
| De Kok | Kruid | Gekruid: reacties worden sterker | Voeding: iets sterker, met een laagje schild |

De volgorde telt op vier manieren:

- **Doorgeven.** Gebruik je een ability, dan licht het element rechts ervan twee beurten op. Gebruik je dat op tijd, dan krijgt het mee wat zijn buurman doorgeeft. Na de vierde plek begint het weer vooraan.
- **Tekens.** Welke tekens je hebt en waar ze staan, bepaalt welke sterrenbeelden je kunt maken terwijl je ook doorgeeft. Het mooiste is een zet die allebei doet.
- **De eerste plek** bepaalt je gewone aanval en wat elke gewone treffer oplevert.
- **De laatste plek** bepaalt je Sterrenslag.

**Reacties.** Twee verschillende statussen op dezelfde baas reageren met elkaar. Er zijn vijftien paren en elk paar doet iets eigens. Brand met Doorweekt geeft Stoom, waarin je even niet te raken bent. Barst met Slaperig is een Knock-out die hem uit balans slaat.

**Hoeveel keuze is dat?** Zes elementen geven 360 rijen. Met zes abilities per element waarvan je er twee meeneemt, zijn dat ruim 18 miljoen verschillende balken, nog zonder sterren en items.

## Eigenschappen

Het Hart geeft de beginwaarden. Sterren en items veranderen ze. Een eigen blad toont ze allemaal, in drie groepen. In het gevecht zie je alleen wat je nodig hebt.

**Aanval:** kracht, ability power, aanvalssnelheid, vaart (kortere wachttijden), kritieke treffers, kritieke schade, pantser doorboren, weerstand doorboren, statuskracht, statusduur, balans breken, en extra schade per soort.

**Verdediging, in de volgorde waarin een klap ze tegenkomt:**

| Laag | Wat hij doet | Sterk tegen | Zwak tegen |
|---|---|---|---|
| Ontwijken | Een meter loopt vol per lichte klap; vol betekent mis | Veel kleine klappen | Zware aanvallen: die ontwijk je zelf |
| Opvangen | Een ability die het grootste deel tegenhoudt | Eén grote klap | Vuur en andere aanvallen waar je niet achter kunt schuilen |
| Pantser | Vermindert Slag | Kleine klappen | Eén enorme klap, en alles wat geen Slag is |
| Weerstand | Vermindert één andere schadesoort | De soort waarop je je voorbereidt | Alle andere soorten |
| Uitstel | Een deel van de klap komt pas in de seconden erna | Pieken, als je het op tijd opruimt | Lange druk zonder herstel |
| Sterrenschild | Vangt alles voor je leven op en komt terug als je even niet geraakt wordt | Bazen met rust tussen de klappen | Aanhoudende druk, en aanvallen die er dwars doorheen gaan |

Daaronder zit je leven, met herstel per seconde, sterkere genezing en leven stelen.

**Middelen:** hoeveel Adem en Focus je hebt en krijgt, hoe snel elementen moe worden en herstellen, hoe sterk ze doorgeven, hoe lang het volgende element oplicht, en je ontwijkingen.

**Kritiek zonder toeval.** Elke treffer vult een meter met je kans. Is hij vol, dan is de volgende treffer kritiek. Je ziet dat aankomen en kunt er je grootste klap in leggen.

## Vier bazen, vier gevechten

| | De Tennisser | De Muur | De Lege Pagina | De Achtkoppige |
|---|---|---|---|---|
| Voelt als | Een rally in hoog tempo | Een belegering | Volhouden terwijl je dingen kwijtraakt | Overzicht houden in chaos |
| Zijn kracht | Reeksen snelle klappen; staat hij klaar, dan slaat hij je aanvallen terug | Enorm pantser en klappen die je bijna vellen | Twijfel gaat dwars door je Sterrenschild en vreet Focus | Acht koppen met elk hun eigen aanval en weerstand; er zijn er drie tegelijk wakker |
| Zijn mooiste aanval | De Ace: alleen te ontwijken, daarna staat hij open | De Weg Houdt Op: een lange aanloop met de hele arm | Doorstrepen: de ability die je net gebruikte is vier beurten weg, tenzij je hem onderbreekt | Alle Acht Tegelijk: alleen op te vangen |
| Vraagt vooral | Ontwijken, en durven stoppen met slaan | Barst, opvangen, zuinig zijn | Weerstand tegen Droom, herstel, onderbreken | Schade op alles, en een slimme volgorde van koppen |
| Zwak voor | Gif | Water | Vuur | Per kop anders |
| Kantelpunt | Onder de helft komen de Aces sneller | Onder 30% geven elementen niets meer door en word je sneller moe | Hij veegt zichzelf uit: verzamel opnieuw Focus om hem te raken | Bij de laatste drie koppen verandert de volgorde van zijn aanvallen |

### De eerste twee bazen in beurten

Ze zijn met opzet elkaars tegenpool.

| | De Tennisser | De Muur |
|---|---|---|
| Straft | Herhaling en gulzigheid | Kleine klappen en ongeduld |
| Vaste regel | **Hij leest je.** Dezelfde ability binnen vijf beurten doet nog maar 30%, en een deel komt terug. | **Massief.** Van elke zet kaatst een vast deel af. Barst maakt dat kleiner, en schade die doorwerkt gaat eromheen. |
| Ook | Eén te grote klap kaatst voor een deel terug | Zijn zwaarste aanval bouwt hij drie beurten op, vol in beeld |
| Allebei | Slaat elke beurt harder, en genezing en schilden worden elke beurt minder waard | Idem |
| Tweesprong | Sloeg je net uit? Dan Topspin, anders een Dropshot die Adem kost. Heb je 40 Focus? Dan een Ace. | Rustte je net uit? Dan een Stenen Vuist, anders stapelt hij pantser. |
| Kantelpunt | Onder de helft kijkt hij naar je Dekking, en staat vaker klaar om terug te slaan | Onder 20% geven je elementen niets meer door |
| Vraagt om | Afwisselen, korte sterrenbeelden, een Ace uitlokken | Lange sterrenbeelden, Barst, sparen, hem uit balans slaan terwijl hij opbouwt |

- Een baas bestaat volledig uit data. De verzwaringen, de klim en de Ster van de Dag gebruiken dezelfde bouwstenen, zodat er nog veel bazen bij kunnen.
- Per baas komt er een **dossier**. Een aanval die je hebt meegemaakt staat erin, met zijn schadesoort en wat ertegen werkt. Wat je build ertegen moet doen bedenk je zelf.
- Een gevecht duurt meestal drie tot vier minuten. De harde grens is vijf minuten; is de tijd om, dan stopt de poging.
- Verliezen kost nog steeds niets. Hoe ver je kwam is hoeveel leven hij kwijt is, en een kwart, de helft en driekwart leveren punten op.

### De andere bazen

Een voorstel, nog niet gebouwd. Elke baas sluit **een andere makkelijke weg** af en stelt daarmee één vraag. Die vraag staat in het dossier, en na een verlies noemt de hoofdzin haar weer. Zo weet je altijd waarover het gevecht ging.

| Baas | De vraag | Wat niet meer werkt | Wat je voorbereidt |
|---|---|---|---|
| De Tennisser | Kun je afwisselen? | Dezelfde zet herhalen | Veel verschillende zetten, ontwijken |
| De Muur | Kun je sparen? | Kleine klappen | Eén zware klap, Barst, opvangen |
| De Lege Pagina | Kun je zonder je beste zet? | Leunen op één combo, ontwijken | Focus, onderbreken, een plan B |
| De Achtkoppige | Wie eerst? | Alles in één klap | Schade op alle koppen, verschillende soorten schade |
| De Open Zee | Hou je het vol? | Hem verslaan | Schild, uitstel, herstel, weerstand tegen Water |
| De Poortwachter van Vier | Is je hele rij goed? | Leunen op één figuur | De volgorde van je rij, vier figuren die zelf iets kunnen |
| De Volle Agenda | Durf je alles te geven? | Rustig opbouwen | Snelheid, een volle start, onderbreken |
| De Keuken | Kun je koken? | Gewone schade | Twee of drie statussen die op elkaar reageren |

**De Lege Pagina.** Hij slaat nauwelijks, hij pakt dingen af.
- Je kunt hem pas raken als je 60 Focus hebt verzameld. Zijn gezicht verschijnt terwijl je verzamelt.
- *Doorstrepen* haalt de zet die je net deed vier beurten weg. Onderbreek je hem, dan houd je hem. Je kunt hem ook een zet laten doorstrepen die je kunt missen.
- *Twijfel* gaat dwars door je schild en vreet Focus. Er valt niets te ontwijken, behalve de *Prop*.
- Tweesprong: heb je 50 Focus, dan streept hij eerder door. Veel sparen trekt dus aandacht.
- Kantelpunt: op de helft veegt hij zichzelf uit en begint het verzamelen opnieuw.

**De Achtkoppige.** Acht koppen met elk hun eigen aanval, schadesoort en zwakke plek.
- Een kop die valt, valt niet meer aan, maar maakt de rest kwader. Elke kop haalt dus een probleem weg en vergroot de andere.
- Wat te veel is voor één kop, is verspild. Dat is precies het omgekeerde van De Muur.
- Statussen blijven op de kop waar je ze maakte. Wissel je van kop, dan begin je opnieuw.
- Er zijn er steeds **drie** wakker, en je ziet wie erna komt. Acht tegelijk is weer chaos.
- Kantelpunt: bij de laatste drie komen de aanvallen in een nieuwe volgorde.

**De Open Zee.** De enige die je niet verslaat. Sta je na twintig beurten nog, dan heb je gewonnen.
- Golven zijn niet te ontwijken, behalve de grote *Breker*, die je een beurt vooraf ziet opkomen.
- De kou maakt je wachttijden langer en de onderstroom trekt Adem weg. Rust je net uit, dan slaat hij de onderstroom over.
- Aanvallen blijft nuttig: sla je hem uit balans, dan valt er een golf weg.
- Hoe ver je kwam is hier het aantal beurten, met een boei op vijf, tien en vijftien.

**De Poortwachter van Vier.** Vier poorten, één voor elke plek in je rij.
- De eerste poort gaat alleen open voor je eerste figuur, de tweede voor je tweede. Je kiest zelf aan welke je werkt.
- Je hebt dus vier figuren nodig die allemaal schade doen, en de zwaarste poort hoort bij de vierde plek. Omwisselen verandert het hele gevecht.
- De andere figuren doen niet niets: zij geven door, verdedigen en maken sterrenbeelden af.
- *Halt* zet de figuur die nu oplicht twee beurten op slot, tenzij je hem onderbreekt.

**De Volle Agenda.** Hij doet je weinig, maar je hebt maar **veertien beurten**.
- Zijn afspraken staan vooraf vast en je ziet ze allemaal. Een *Vergadering* haalt je langst ongebruikte zet weg, een *Dubbele Boeking* maakt al je figuren moe.
- Afzeggen kan door te onderbreken, maar dat kost een beurt. Welke afspraak is het waard?
- Vlak na de *Deadline* staat hij open. Daar moet alles samenkomen.

**De Keuken.** Gewone klappen doen bijna niets. Alleen reacties tellen echt.
- Hij roept een bestelling, bijvoorbeeld "iets met Brand en Doorweekt". Maak je die reactie binnen vier beurten, dan telt hij dubbel. Een andere reactie werkt ook, maar gewoon.
- Laat je de bestelling te lang liggen, dan gaat hij zelf koken en word je Geschroeid.
- De bestelling kijkt naar je rij, zodat je hem altijd kunt maken.

**Uitgeprobeerd in de echte motor.** `node tools/fight-depth/rivals.ts` speelt dezelfde 300 willekeurige builds van 20 punten tegen de twee bestaande bazen en een ruwe schets van vijf andere. De zwaarte van een schets is een gok. Daarom vergelijken we per baas de beste tien procent van de builds. Door toeval zou 10% daarvan ook bij een andere baas horen.

| | Tennisser | Muur | Lege Pagina | Achtkoppige | Open Zee | Poortwachter | Volle Agenda |
|---|---|---|---|---|---|---|---|
| **Tennisser** |  | 23% | 10% | **27%** | 3% | **27%** | 13% |
| **Muur** | 23% |  | 17% | **30%** | 7% | 17% | 20% |
| **Lege Pagina** | 10% | 17% |  | 7% | 0% | 23% | 20% |
| **Achtkoppige** | **27%** | **30%** | 7% |  | 13% | **30%** | 10% |
| **Open Zee** | 3% | 7% | 0% | 13% |  | 10% | 7% |
| **Poortwachter** | **27%** | 17% | 23% | **30%** | 10% |  | 20% |
| **Volle Agenda** | 13% | 20% | 20% | 10% | 7% | 20% |  |

- **De Open Zee, De Volle Agenda en De Lege Pagina vragen echt een andere build** dan de eerste twee: hooguit 20% overlap.
- **De Achtkoppige lijkt nog te veel op De Tennisser, De Muur en de Poortwachter.** Met drie koppen tegelijk en meer verspilling moet dat dalen. Per vakje gaat het om 30 builds, dus een verschil van een paar procent zegt niets.
- **De volgorde telt bij De Achtkoppige het zwaarst.** Draai je de rij om, dan verandert de uitslag bij 87% van de beste builds. Bij de Poortwachter is dat 60%, bij De Muur 37%.
- **Dit lost de 43% van de tweede proef niet op.** Dat gaat over De Muur en de Tennisser zelf, en vraagt dat items en sterren die twee verder uit elkaar trekken.
- **Nog niet goed:** bij De Lege Pagina komt de helft van de schade van één zet. Doorstrepen moet daar vaker raak zijn.
- De Open Zee en de Poortwachter zijn nagebootst, want de motor kent hun regel nog niet. De Keuken is alleen bedacht.

Voor deze zes ontbreken vier regels in de contracten: winnen door vol te houden, een doelwit dat bij een plek in je rij hoort, een grens aan hoeveel doelwitten er tegelijk wakker zijn, en schade die vooral van reacties komt met een bestelling erbij.

De acht gewone uitdagingen worden korte gevechten van 30 tot 60 seconden die elk één idee leren: aankondiging en ontwijken, doorgeven, Adem sparen, je eerste sterrenbeeld, een reactie maken, opvangen, onderbreken, opbouwen voor een opening, en je voorbereiden op een schadesoort.

## De boom

Doel: ongeveer **1.000 sterren**, van de 412 nu. De hemel is al getest met 3.000.

| Soort | Aantal | Wat het doet |
|---|---|---|
| Gewone ster | rond 780, in minstens 40 soorten | Eigenschappen, vaak met een voorwaarde |
| Abilityster | 24 | Leert een nieuwe ability; twee per element ken je al |
| Wending | 108, drie per ability | Verandert één ability, bijvoorbeeld een andere schadesoort of een extra stap. Per ability tellen er twee |
| Grote ster | 72 | Verandert een regel, met een voordeel en een prijs |
| Duo-ster | 12 | Verbindt twee gebieden, zoals Focus uit elke reactie van Gif met Droom |

### Sterren en items veranderen regels

Een grote ster of een item moet je anders laten spelen, niet alleen harder laten slaan. De toets: kun je in één zin zeggen welke zet je nu wél doet die je anders niet zou doen? Zo niet, dan is het een gewone ster.

Twaalf voor de tweede proef. Ze zijn allemaal uit te drukken in `src/contracts/fight`:

| Ster | Wat er verandert | De prijs |
|---|---|---|
| Vrije Hand | Uitrusten telt als elk teken | Uitrusten geeft veel minder Adem |
| Pokerface | Hij kijkt naar je voorlaatste zet, niet naar je laatste | Je begint zonder Focus en krijgt er minder |
| Eén Meesterwerk | Je eerste sterrenbeeld dooft nooit | De andere twee tellen niet |
| Vuur met Vuur | Brand op hem gaat nooit uit | Het kost jou ook elke beurt leven |
| Geleende Kracht | Wat je ontwijkt, zit deels in je volgende uithaal | Je hebt minder leven |
| Alleen Sterren | Al je leven wordt schild | Je leven is 1 |
| Lichaam als Aambeeld | Een deel van je pantser telt als kracht | Je ontwijkmeter staat stil |
| Heen en Weer | Je elementen geven ook naar links door | Ze geven minder door |
| Lange Arm | De Smid geeft zijn Hitte ook door aan het element daarna | De Smid wordt sneller moe |
| Eén Adem | Adem en Focus zijn één voorraad | Zware klappen eten je Adem op |
| Later is Later | De helft van elke klap komt pas later | Je schild vangt minder op |
| Nagloeien | Een reactie laat beide statussen half staan | Je bouwt statussen langzamer op |

Acht items:

| Item | Wat het doet |
|---|---|
| De Losse Veter | Na een geslaagde ontwijking kost je volgende uithaal niets |
| De Kookwekker | Elke vierde beurt kost alles de helft |
| Het Racket met het Oude Gripje | Zetten van de Víbora tellen ook als List |
| De Losse Steen | Vang je een klap op, dan krijg je schild |
| Het Halve Bekertje | Onder 30 Adem sla je veel harder |
| Het Stille Fluitje | Valt hij uit balans, dan lichten al je sterrenbeelden weer op |
| De Waaier van Karton | Brand stapelt hoger |
| De Reservesleutel | Eén keer per gevecht blijf je op 1 leven staan |

Wat zo'n ster in het gevecht doet, staat op de plek waar het gebeurt. Met Vrije Hand krijgt de knop Uitrusten bijvoorbeeld een teken dat alles kan zijn.

Tik je een ster aan, dan zie je per eigenschap *was* en *wordt*, plus de zin die uitlegt wat er verandert. Er staat nooit een oordeel of een percentage tegen een baas.

Je begint met 30 punten en hebt er na 60 dagen ongeveer 150, net als nu. Dat is dan 15% van de hemel in plaats van bijna 40%, dus twee builds lijken veel minder op elkaar.

## Items

- Je draagt er **zeven**: één per element, en drie zelf (zak, pols en tas). Nu zijn dat er vijf.
- Het doel is **48 items**. De 24 bestaande houden hun naam en krijgen een nieuw effect.
- Niveau 1 tot 5, keuzes op niveau 3 en 5, sterrenstof dat je altijd terugkrijgt en eigen momenten blijven zoals ze zijn.

### Elke plek heeft een taak

Ook dit is een voorstel. In de tweede proef liggen de items willekeurig over zak, pols en tas. Een vaste taak maakt kiezen helderder:

| Plek | Taak | Regel |
|---|---|---|
| **Tas** | Het hart van je build: verandert hoe je aan je kracht komt | Heeft altijd een echte prijs |
| **Pols** | Het ritme: wanneer je iets doet | Zichtbaar te tellen of te plannen |
| **Zak** | Het antwoord op één gemene truc van een baas | Tegen de ene baas goud, tegen de andere bijna niets |
| **Figuur** | Laat uitmaken waar een figuur staat | Werkt alleen op een bepaalde plek of naast een bepaalde buur |

Je wisselt je zak dus per baas, je pols per speelstijl en je tas als je iets heel anders wilt.

### Voorbeelden

De acht van de tweede proef staan hierboven bij de boom. Deze komen erbij. Alles met een ✓ is al geschreven in de vorm van de contracten (`tools/fight-depth/item-ideas.ts`).

| Tas | Wat er verandert | De prijs | |
|---|---|---|---|
| Het Tolmuntje (Poortwachter) | Heb je te weinig Adem, dan betaal je met leven, en alles slaat harder | Je hebt veel minder Adem | ✓ |
| Het Onbeschreven Vel (Lege Pagina) | Je begint met volle Focus, en elk sterrenbeeld geeft er een flinke teug bij | Uit gewone treffers krijg je bijna niets meer | ✓ |
| De Fietstas | Dubbel zoveel Adem, en uitrusten vult veel meer bij | Adem komt niet meer vanzelf terug | ✓ |
| Het Klaptafeltje | Elke reactie geneest je en laat je sterrenbeelden oplichten | Statussen duren korter | ✓ |
| De Menukaart (De Keuken) | Elke reactie laat meteen Gekruid achter, dus de volgende is sterker | Je gewone aanval is half zo snel | ✓ |
| De Reddingsboei (Open Zee) | Wat je te veel geneest, zit in je volgende uithaal | Je kunt niet meer kritiek raken | nieuwe regel |

| Pols | Wat er verandert | |
|---|---|---|
| De Linkerhandschoen | Je eerste figuur geeft veel meer door, de andere niets | ✓ |
| De Vijfde Bal | Elke vijfde beurt lichten je sterrenbeelden op en is je volgende zet gratis | ✓ |
| De Achtste Tand (Achtkoppige) | Elke achtste treffer bijt zelf hard door. Veel kleine treffers worden een build | ✓ |
| Het Natte Handdoekje | Een moe figuur slaat veel harder, maar je wordt sneller moe | ✓ |
| Het Laatste IJsblokje | Een uitgerust figuur slaat harder, een moe figuur zwakker | ✓ |
| Het Afgescheurde Blaadje (Volle Agenda) | De eerste zes beurten zijn je wachttijden heel kort, daarna langer dan normaal | ✓ |

| Zak | Wat er verandert | Denk aan | |
|---|---|---|---|
| De Oordopjes | Onderbreek je hem, dan is je volgende zet gratis en krijg je schild | Lege Pagina, Volle Agenda | ✓ |
| De Sjaal van Oma | Na een Rust-ability is zijn volgende klap half zo sterk | Open Zee | ✓ |
| Het Gekreukte Treinkaartje | Een deel van elke klap komt later, en een Rust-ability veegt dat grotendeels weg | Open Zee | ✓ |
| Het Windjack | Elke klap die doorkomt geeft schild, maar je hebt één ontwijking minder | De Muur | ✓ |
| De Nette Schoenen | Bijna onbeschadigd sla je veel harder, daarna zwakker | Tennisser | ✓ |
| De Geleende Pen | Zolang je meer dan 60 Focus vasthoudt, sla je harder | Lege Pagina | ✓ |
| De Laatste Banaan | Eén keer, bijna verslagen: alle Adem terug en niemand meer moe | Volle Agenda | ✓ |

| Figuur | Wat er verandert | |
|---|---|---|
| De Zweetband (Víbora) | Staat ze vooraan, dan vergiftigen al haar zetten | ✓ |
| Het Startnummer (Diesel) | Je gewone aanval is bijna twee keer zo snel, zijn eigen zetten kosten meer | ✓ |
| De Badmuts (Zwemmer) | Staat hij na de Diesel, dan wordt zijn water vuur | ✓ |
| Het Blok Magnesium (Smid) | Staat hij achteraan, dan slaat hij bijna dubbel zo hard, met een langere wachttijd | ✓ |
| De Koele Kant van het Kussen (Slaper) | Zijn zetten tellen ook als Rust | ✓ |
| De Houten Lepel (Kok) | Staat hij na de Smid, dan geeft hij ook Barst | ✓ |

**Drie builds die zo ontstaan:**
- *De Schuldenaar:* Tolmuntje, Reservesleutel en leven stelen. Je betaalt met leven, zakt expres diep weg en moet op tijd stoppen.
- *De Naaimachine:* Achtste Tand, Startnummer en de Diesel vooraan. Je telt treffers en legt de achtste in zijn opening.
- *De Kok aan Huis:* Menukaart, Klaptafeltje en twee statussen die reageren. Je slaat nauwelijks, je kookt.

### Wat het meten zegt

`node tools/fight-depth/item-worth.ts` geeft 36 willekeurige builds zonder items er telkens één, tegen de Tennisser, De Muur en de schets van De Lege Pagina. Een goed item helpt sommige builds flink en zit andere in de weg.

- **Goed van vorm:** het Tolmuntje (28% komt verder, 14% minder ver bij de Tennisser), het Onbeschreven Vel (14% en 14%), het Klaptafeltje, het Windjack en het Racket.
- **Te makkelijk goed:** de Achtste Tand, het Laatste IJsblokje en het Startnummer helpen veel builds en kosten bijna niemand iets. Die krijgen een lager getal of een echte prijs.
- **Doen bijna niets in een willekeurige build:** het Halve Bekertje, het Stille Fluitje, het Natte Handdoekje en de meeste figuur-items. Deels hoort dat, want ze vragen een build die eromheen is gebouwd. Maar de eerste twee zitten al in de tweede proef en moeten daar sterker of vaker werken.

## Na het gevecht

- Eén hoofdzin noemt de oorzaak, nagerekend door dezelfde zetten opnieuw te spelen met één ding anders.
- Per aanval: hoe vaak hij kwam, hoe vaak je hem beantwoordde, en welke laag wat tegenhield.
- Je schade per ability, je reacties en je sterrenbeelden.
- Terugkijken kan, want een gevecht is je build plus je zetten.

## Wat vervalt, wat blijft

| Vervalt | Blijft | Verandert |
|---|---|---|
| De motor die zelf loopt, met voorraad, tekort en Reserve | De zes elementen, hun karakter en wat ze doorgeven | Kracht, Tempo, Adem en Focus als vier voorraden: Adem en Focus worden middelen, kracht en snelheid eigenschappen |
| Orders | Vier in een volgorde | De uitslag: gevecht in plaats van hoogteprofiel |
| Het hoogteprofiel, 2× en 4× | Geen toeval, gratis herindelen, niets kwijtraken | Bazen: zelfde vier, nieuwe gevechten |
| "Je zou 6% verder komen", ook bij onderdelen | Dagpunt en kleuren, sterrenstof, verzwaringen, de klim, Ster van de Dag, ontdekkingen | Ontdekkingen die over voorraad of orders gaan krijgen een nieuwe voorwaarde |
| "Nooit om snel reageren" als reden om niet zelf te vechten | Snelle vingers zijn nog steeds nooit nodig | De poort: zie hieronder |

Bestaande spellen gaan mee. Alle punten komen terug, en verdiende items, dagen en overwinningen blijven staan. Dat regelt de migratie naar opslagversie 2.

## Zo meten we de balans

Er speelt een **rekenspeler** mee, een vaste set regels. Hij is er alleen voor het meten en voor de controle van de Ster van de Dag, en is nooit te zien in het spel. Vereist, per baas, met de sterkte die je daar ongeveer hebt:

1. **Duur.** De middelste gewonnen poging duurt 15 tot 24 beurten. Geen enkele duurt langer dan 40, en met rustig kiezen blijft dat meestal binnen vijf minuten.
2. **Antwoorden telt.** Wie nooit op een aankondiging let, wint met hooguit 5% van de builds waarmee een oplettende speler wint.
3. **Geen automatische piloot.** Van de winnende builds wint hooguit 10% ook door een reeks van vier tot acht zetten te herhalen, zelfs als een zoekprogramma de beste reeks uitkiest.
4. **Vooruitdenken telt.** Wie alleen naar deze beurt kijkt, wint met hooguit 40% van de builds.
5. **Echte keuzes.** In minstens een derde van de beurten kiest wie vooruitdenkt iets anders dan wie alleen naar deze beurt kijkt. Hooguit een derde van de beurten is Dekking.
6. **Sterrenbeelden tellen.** Zonder sterrenbeelden wint hooguit de helft van de builds die er anders mee wint.
7. **Volgorde telt.** Bij vier van de vijf winnaars verandert de uitslag of minstens 10% leven als je twee plekken omwisselt.
8. **Voorbereiding telt.** Van de builds die één baas verslaan, verslaat hooguit 25% een bepaalde andere baas.
9. **Verdediging verschilt.** Geen laag hoort bij alle bazen tot de beste twee, en elke laag is bij minstens één baas de moeite waard.
10. **Verscheidenheid.** Minstens vier verschillende viertallen elk goed voor 8% van de winnaars. Geen element bij meer dan één baas in meer dan 90%. Geen grote ster en geen sterrenbeeld in meer dan 70%.
11. **Alles is ergens goed.** Elke ability, wending, grote ster, reactie en elk sterrenbeeld zit bij minstens één baas in 5% van de winnaars.
12. **Geen build voor alles.** Met 45 punten vindt gericht zoeken in 200 pogingen er geen een.

Haal je een eis niet, verander dan de regels en niet de eis. En de cijfers bewijzen niet dat het leuk is: dat zegt alleen Jesse.

## Wat er al is nagerekend

`tools/fight-depth` is een klein model van een gevecht in beurten, zonder sterren, items en de meeste statussen. Het speelt 120 willekeurige builds die vijf beurten vooruitdenken, tegen bazen die op ongeveer dezelfde zwaarte zijn gezet. De getallen zijn ruw; alleen de vergelijking zegt iets.

| | Regels van de eerste proef | Tennisser, nieuw | De Muur, nieuw |
|---|---|---|---|
| Builds die winnen | 43% | 48% | 32% |
| Middelste winst | 13 beurten | 19 beurten | 18 beurten |
| Wint ook door te herhalen | 13% | 0% | 5% |
| Wint ook met alleen deze beurt | 10% | 11% | 5% |
| Vooruitdenken kiest anders | 36% van de beurten | 44% | 44% |
| Beurten met Dekking | 47% | **44%, te veel** | 27% |
| Wint zonder sterrenbeelden | | 42%, krap | 5% |
| Verslaat ook de ander | | **39%, te veel** | **58%, te veel** |

**Nagemeten in de echte motor** (27 december 2026, na de blinde speeltest, `BUILDS=900 node tools/fight-gate/deep.ts`): 900 willekeurige builds van 20 punten per baas, met sterren, items en sterrenbeelden, gespeeld door een rekenspeler die vijf beurten vooruitdenkt.

| Eis | De Tennisser | De Muur |
|---|---|---|
| Builds die winnen | 16% | 9% |
| 1. Middelste winst (15 tot 24); langste (40) | **26 beurten**; 40 | 18 beurten; 26 |
| 2. Zonder op hem te letten (hooguit 5%) | 0% | 0% |
| 3. Door te herhalen (hooguit 10%) | 10%, op de grens | 6% |
| 4. Met alleen deze beurt (hooguit 40%) | 23% | 6% |
| 5. Kiest anders (minstens 33%); Dekking (hooguit 33%) | 41%; 32% | 34%; 23% |
| 6. Zonder sterrenbeelden (hooguit 50%) | 50%, op de grens | 16% |
| 7. Volgorde telt (minstens 80%) | **60%** | **64%** |
| 8. Verslaat ook de ander (hooguit 25%) | 23% | **43%** |
| 10. Viertallen boven 8% (minstens 4); meest gebruikte element (hooguit 90%) | 6; 87% | 6; 90% |

Eis 1 (Tennisser), 7 en 8 zijn dus niet gehaald. Een zwaardere afstelling haalde bijna alles, maar daarin verloor een speler door klappen waar niets tegen te doen was. Eerlijkheid ging voor.

Wat er na de speeltest anders is:

- Een klap die je niet kunt ontwijken kost nooit meer dan een kwart van je leven. Teruggekaatste schade zit alleen nog in klappen die je kunt ontwijken.
- Druk komt van genezing en schilden die elke beurt minder waard worden, niet van steeds grotere lichte klappen.
- De Muur kaatst 240 schade per zet af in plaats van 650, en zijn weerstanden liggen dichter bij elkaar, zodat meer zetten iets doen. Daardoor verslaat wie De Muur aankan ook vaker de Tennisser.
- Met verstandig spelen, zonder vooruit te denken, komt een beginbuild bij de Tennisser tot 37 à 79% en bij De Muur tot 28 à 40%.

Wat het kleine model leerde:

- **De nieuwe regels werken in de goede richting, maar geen enkele regel doet het alleen.** Laat je bij de Tennisser de tweesprongen, het lezen of het doven weg, dan wint herhalen nog steeds hooguit 3%, zolang de baas op dezelfde zwaarte staat.
- **Zwaarte telt minstens zo hard.** Ook met de oude regels wint herhalen in het model maar met 13%. In de echte proef lukte het met alle drie de builds, omdat de Tennisser daar ruimte voor laat.
- **Bij De Muur dragen de sterrenbeelden het gevecht. Bij de Tennisser nog niet genoeg.** Zijn regel tegen grote klappen maakt de beste sterrenbeelden daar minder waard.
- **De bazen vragen nog niet genoeg een andere build.** Dat moet van sterren en items komen, en die kent het model niet.
- **Golfbreker is te sterk en Drieklapper te zwak.**

`tools/fight-proof` is het oudere model van vóór de beurten. Daarvan geldt nog dat elke baas een andere verdediging vraagt en dat het Sterrenschild tegen De Lege Pagina bijna niets doet.

## Zo bouwen we het

Het oude spel en de eerste proef op `/starboy/gevecht/` blijven zoals ze zijn. De motor kent beide regels: een build mét sterrenbeelden volgt de nieuwe, een build zonder de oude.

### Tweede proef

Eigen adres: `/starboy/gevecht2/`. De vraag voor Jesse: *is het leuk om hier een uur aan te sleutelen?*

- **Twee bazen:** de Tennisser en De Muur.
- **De 18 abilities die er al zijn**, vrij te kiezen, met vier elementen in elke volgorde.
- **12 sterrenbeelden:** je kent er vier (Tegenstoot, Voorzet, Frisse Start en Nagenieten) en verdient de rest.
- **Een stukje tree van 48 sterren:** de twaalf grote van hierboven en 36 gewone, vast getekend en niet uit de generator.
- **8 items,** waarvan je er drie draagt. Zonder niveaus.
- **Een kleine boog:** je begint met 12 punten. Een kwart, de helft, driekwart en de winst leveren per baas punten, een sterrenbeeld of een item op. Alles bij elkaar hooguit 28 punten.
- **Drie beginbuilds,** voor wie meteen wil vechten.
- **Eén extra oefengevecht** voor tekens en sterrenbeelden.
- Je voortgang blijft op de telefoon staan, los van het echte spel.

Nog niet: niveaus van items, wendingen, de andere twee bazen, verzwaringen, dagpunten, het dossier en de migratie.

| Thread | Doet voor de tweede proef | Wacht op |
|---|---|---|
| **Motor** | Tekens, sterrenbeelden, tweesprongen, opbouwen over beurten, `readsRepeats`, `absorbsEachMove`, de vier nieuwe regels en `relight`. Data van beide bazen, de sterrenbeelden, sterren en items. De rekenspeler leert sterrenbeelden en tweesprongen. Meet eis 1 tot en met 8 en 10. Uitkomsten van de eerste proef blijven gelijk, met een test. | niets; levert eerst de regels, dan het afstellen |
| **Schermen** | Tekens op de knoppen, drie sterrenbeelden, de regel over de tweesprong, en in de voorspelling wat hij hierna doet. Een bouwscherm: rij, abilities, sterrenbeelden, items, eigenschappen met *was* en *wordt*. Opslag van de proef onder een eigen naam. Het extra oefengevecht. | eerste levering van Motor; het bouwscherm kan meteen |
| **Bazen** | De Muur met eigen bewegingen: vuist, opbouwen over drie beurten, stapelen, uit balans. Het sterrenbeeld dat achter de baas verschijnt. Een duidelijk kantelpunt bij allebei. | niets |
| **Hemel** | Het kleine stukje tree van 48 sterren in de bestaande hemelweergave, met de weg erheen. | de lijst sterren van Motor |
| **Inhoud** | Namen en zinnen voor tekens, sterrenbeelden, sterren, items, tweesprongen en de nieuwe aanvallen. Punten en beloningen van de kleine boog. | de id's van Motor |
| **Geheel** | Het adres `/starboy/gevecht2/`, samenvoegen, een Playwright-verhaal van begin tot winst, en een blinde speeltest vóór Jesse hem krijgt. | een eerste versie van alle anderen |

**Klaar als:** beide bazen te verslaan zijn met minstens drie heel verschillende builds, eis 3 en 4 gehaald zijn, en een blinde tester na een half uur in eigen woorden kan zeggen wat een sterrenbeeld en een tweesprong zijn.

### Daarna

Pas als de tweede proef leuk is, komen de grote hemel met 1.000 sterren, wendingen, 48 items, de andere twee bazen, de korte gevechten, de Ster van de Dag en de migratie. Aan het eind vervangt Geheel het oude spel in één keer. Is de tweede proef niet leuk, dan verandert eerst dit document.
