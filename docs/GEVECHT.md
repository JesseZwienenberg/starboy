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

Een gevecht gaat in **beurten**. De eerste proef liep door terwijl je koos, en dat was te chaotisch om te volgen.

1. **Hij laat zien wat hij gaat doen.** Je ziet de naam, wat het je kost als je niets doet en wat ertegen werkt. Ook de twee aanvallen daarna staan er al. Ze komen in een vaste volgorde, dus je kunt vooruit plannen.
2. **Jij kiest één zet.** Een ability, ontwijken, uitrusten of je Sterrenslag. Alles staat stil, zo lang je wilt. Tik je iets aan, dan lees je wat het doet en zie je precies wat jullie allebei verliezen.
3. **De beurt speelt zich af.** Eerst jouw zet, dan een gewone aanval die vanzelf gaat, dan zijn klap. Daarna lees je wat er gebeurde en waardoor.

### Zo blijft het strategisch

- **Verdedigen kost je beurt.** De vraag is dus steeds welke aanval je laat komen.
- **Een zet geldt de hele beurt.** Binnen een beurt valt er niets te timen. Timing gaat over welke beurt.
- **De keten loopt over beurten.** Ontwijken en uitrusten breken hem niet. Zo leg je je rij langs zijn vaste volgorde.
- **Openingen en wachttijden** tellen in hele beurten.
- **Geen toeval.** Dezelfde build met dezelfde zetten geeft altijd hetzelfde gevecht. Daarom kan het spel een zet eerlijk voorspellen.
- **Op het scherm vraagt één ding tegelijk aandacht.** Vier korte oefengevechten beginnen met twee abilities en voegen er steeds een paar toe.

Waar dit document verder over seconden spreekt, is vier seconden één beurt.

### Middelen

| Middel | Hoe het werkt | De keuze |
|---|---|---|
| Adem | Komt vanzelf terug, de meeste abilities kosten het | Nu slaan, of genoeg houden voor je verdediging |
| Focus | Begint op nul en komt van raken, ontwijken en een volle keten | Direct uitgeven, of sparen tot hij open is |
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

- **De keten.** Gebruik je een ability, dan licht het element rechts ervan zes seconden op. Gebruik je dat op tijd, dan krijgt het mee wat zijn buurman doorgeeft. Na de vierde plek begint het weer vooraan.
- **Een volle keten** van vier geeft Focus en een derde van je Sterrenslag.
- **De eerste plek** bepaalt je gewone aanval en wat elke gewone treffer oplevert.
- **De laatste plek** bepaalt je Sterrenslag.

Een verdedigende ability hoort ook bij een plek. Je kunt de keten dus zo laten lopen dat je Aambeeld net oplicht als de vuist komt, of je breekt hem omdat het moet. Dat is de kern van het gevecht.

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

**Middelen:** hoeveel Adem en Focus je hebt en krijgt, hoe snel elementen moe worden en herstellen, hoe sterk ze doorgeven, hoe lang de keten blijft liggen, en je ontwijkingen.

**Kritiek zonder toeval.** Elke treffer vult een meter met je kans. Is hij vol, dan is de volgende treffer kritiek. Je ziet dat aankomen en kunt er je grootste klap in leggen.

## Vier bazen, vier gevechten

| | De Tennisser | De Muur | De Lege Pagina | De Achtkoppige |
|---|---|---|---|---|
| Voelt als | Een rally in hoog tempo | Een belegering | Volhouden terwijl je dingen kwijtraakt | Overzicht houden in chaos |
| Zijn kracht | Reeksen snelle klappen; staat hij klaar, dan slaat hij je aanvallen terug | Enorm pantser en klappen die je bijna vellen | Twijfel gaat dwars door je Sterrenschild en vreet Focus | Acht koppen met elk hun eigen schadesoort en weerstand |
| Zijn mooiste aanval | De Ace: alleen te ontwijken, daarna staat hij open | De Weg Houdt Op: een lange aanloop met de hele arm | Doorstrepen: de ability die je net gebruikte is tien seconden weg, tenzij je hem onderbreekt | Alle Acht Tegelijk: alleen op te vangen |
| Vraagt vooral | Ontwijken, en durven stoppen met slaan | Barst, opvangen, zuinig zijn | Weerstand tegen Droom, herstel, onderbreken | Schade op alles, en een slimme volgorde van koppen |
| Zwak voor | Gif | Water | Vuur | Per kop anders |
| Kantelpunt | Onder de helft komen de Aces sneller | Onder 30% geven elementen niets meer door en word je sneller moe | Hij is pas te raken als jij 50 Focus hebt verzameld | Elke gevallen kop maakt de rest kwader |

- Een baas bestaat volledig uit data. De verzwaringen, de klim en de Ster van de Dag gebruiken dezelfde bouwstenen, zodat er nog veel bazen bij kunnen.
- Per baas komt er een **dossier**. Een aanval die je hebt meegemaakt staat erin, met zijn schadesoort en wat ertegen werkt. Wat je build ertegen moet doen bedenk je zelf.
- Een gevecht duurt meestal drie tot vier minuten. De harde grens is vijf minuten; is de tijd om, dan stopt de poging.
- Verliezen kost nog steeds niets. Hoe ver je kwam is hoeveel leven hij kwijt is, en een kwart, de helft en driekwart leveren punten op.

De acht gewone uitdagingen worden korte gevechten van 30 tot 60 seconden die elk één idee leren: aankondiging en ontwijken, de keten, Adem sparen, een reactie maken, opvangen, onderbreken, opbouwen voor een opening, en je voorbereiden op een schadesoort.

## De boom

Doel: ongeveer **1.000 sterren**, van de 412 nu. De hemel is al getest met 3.000.

| Soort | Aantal | Wat het doet |
|---|---|---|
| Gewone ster | rond 780, in minstens 40 soorten | Eigenschappen, vaak met een voorwaarde |
| Abilityster | 24 | Leert een nieuwe ability; twee per element ken je al |
| Wending | 108, drie per ability | Verandert één ability, bijvoorbeeld een andere schadesoort of een extra stap. Per ability tellen er twee |
| Grote ster | 72 | Verandert een regel, met een voordeel en een prijs |
| Duo-ster | 12 | Verbindt twee gebieden, zoals Focus uit elke reactie van Gif met Droom |

Voorbeelden van grote sterren die een build dragen:

- **Alleen Sterren:** je leven wordt 1, en alles wat leven gaf geeft schild. Sterk tegen De Muur, kansloos tegen Twijfel.
- **Geleende Kracht:** wat je ontwijkt gaat deels mee in je volgende klap.
- **Heen en Weer:** je keten mag ook van rechts naar links.
- **Lichaam als Aambeeld:** een deel van je pantser telt mee als kracht.

Tik je een ster aan, dan zie je per eigenschap *was* en *wordt*, plus de zin die uitlegt wat er verandert. Er staat nooit een oordeel of een percentage tegen een baas.

Je begint met 30 punten en hebt er na 60 dagen ongeveer 150, net als nu. Dat is dan 15% van de hemel in plaats van bijna 40%, dus twee builds lijken veel minder op elkaar.

## Items

- Je draagt er **zeven**: één per element, en drie zelf (zak, pols en tas). Nu zijn dat er vijf.
- Het doel is **48 items**. De 24 bestaande houden hun naam en krijgen een nieuw effect.
- Elk item heeft een eigen idee, meestal een reactie op iets: *elke derde keer dat je iets ontwijkt, is je volgende Víbora-ability gratis*.
- Niveau 1 tot 5, keuzes op niveau 3 en 5, sterrenstof dat je altijd terugkrijgt en eigen momenten blijven zoals ze zijn.

## Na het gevecht

- Eén hoofdzin noemt de oorzaak, nagerekend door dezelfde zetten opnieuw te spelen met één ding anders.
- Per aanval: hoe vaak hij kwam, hoe vaak je hem beantwoordde, en welke laag wat tegenhield.
- Je schade per ability, je reacties en je volle ketens.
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

De oude poort draaide duizenden builds zonder speler. Nu speelt er een **rekenspeler** mee, een vaste set regels met een instelbare reactietijd. Hij is er alleen voor het meten en voor de controle van de Ster van de Dag, en nooit te zien in het spel.

Vereist, per baas, met de sterkte die je daar ongeveer hebt:

1. **Duur.** De middelste gewonnen poging duurt 2,5 tot 4 minuten, en geen enkele langer dan 5.
2. **Timing telt.** Wie nooit op een aankondiging reageert, wint met hooguit 5% van de builds waarmee een oplettende speler wint.
3. **Vingers tellen niet.** Met een reactietijd van 1 seconde win je met minstens 80% van het aantal builds waarmee je met 0,2 seconde wint, ook zonder stil te zetten.
4. **Voorbereiding telt.** Van de builds die één baas verslaan, verslaat hooguit 25% een bepaalde andere baas.
5. **Verdediging verschilt.** Geen laag hoort bij alle vier de bazen tot de beste twee, en elke laag is bij minstens één baas de moeite waard.
6. **De keten telt.** Wie de keten negeert, wint met hooguit 60% van de builds.
7. **Volgorde telt.** Bij vier van de vijf winnaars verandert de uitslag of minstens 10% leven als je twee plekken omwisselt.
8. **Verscheidenheid.** Minstens vier verschillende viertallen elk goed voor 8% van de winnaars. Geen element bij meer dan één baas in meer dan 90%. Geen grote ster in meer dan 70%.
9. **Alles is ergens goed.** Elke ability, wending, grote ster en reactie zit bij minstens één baas in 5% van de winnaars.
10. **Geen build voor alles.** Met 45 punten vindt gericht zoeken in 200 pogingen er geen een.

Haal je een eis niet, verander dan de regels en niet de eis.

## Wat het proefgevecht al laat zien

`tools/fight-proof` is een klein werkend gevecht met 18 abilities, 15 reacties en alle vier de bazen in ruwe vorm, zonder boom of items. Per baas zijn 4.000 willekeurige builds met 40 punten gespeeld. Het leven en de schade van elke baas zijn zo gezet dat ongeveer 3% wint. Dit zegt iets over de regels, nog niets over hoe leuk het speelt.

| Eis | Tennisser | Muur | Lege Pagina | Achtkoppige | Oordeel |
|---|---|---|---|---|---|
| 1. Middelste winst duurt | 200 s | 219 s | 203 s | 209 s | gehaald |
| 2. Wint zonder te reageren | 0% | 0% | 0% | 0% | gehaald |
| 3. Wint met 0,2 s en met 1 s reactietijd | 3,4% en 3% | 3% en 3,1% | 3,6% en 3,8% | 3,7% en 1,8% | niet bij de Achtkoppige |
| 4. Meeste overlap met een andere baas | 20% | 25% | 17% | 31% | niet bij de Achtkoppige |
| 6. Wint zonder keten, tegen 0,6 s met keten | 2,4% van 2,8% | 2,8% van 3,4% | 3% van 3,8% | 2,1% van 2,5% | **niet gehaald**: de keten is nog te weinig waard |
| 7. Omwisselen telt | 80% | 93% | 81% | 94% | gehaald |
| 8. Viertallen boven 8% | 5 | 7 | 6 | 6 | gehaald |
| 8. Vaakst gebruikte element | Diesel 84% | Smid 97% | Diesel 93% | Smid 94% | niet: de Smid bij twee bazen |

Eis 10: 4 van 16 gerichte zoektochten vonden een build die alles verslaat. **Niet gehaald**, al kende dat zoeken alle vier de bazen en waren ze allemaal op dezelfde 40 punten afgesteld.

Eis 9 is nog niet te meten zonder boom.

Eis 5, verdediging. Seconden die je langer blijft staan met twaalf punten in één laag:

| | Ontwijken | Pantser | Sterrenschild | Uitstel | Leven | Weerstand |
|---|---|---|---|---|---|---|
| De Tennisser | **+140** | +49 | **+129** | +37 | +49 | +1 |
| De Muur | 0 | +5 | **+72** | **+72** | +44 | +24 |
| De Lege Pagina | +14 | 0 | +16 | +52 | **+97** | **+218** |
| De Achtkoppige | +56 | +31 | **+94** | +38 | **+73** | +34 |

Elke baas vraagt dus een andere verdediging, en het Sterrenschild doet tegen De Lege Pagina bijna niets. Pantser is nog nergens de beste keuze en het schild is tegen de Tennisser sterker dan bedoeld.

**Voor de Motor om op te lossen:** de keten meer waard maken, de Smid minder onmisbaar maken, pantser een baas geven waar het echt loont, De Achtkoppige rustiger maken voor wie langzaam reageert, en één build voor alles uitsluiten.

## Zo bouwen we het

Het oude spel blijft live. Het nieuwe gevecht groeit ernaast, met zo snel mogelijk een **speelbare proef op een eigen adres** (`/starboy/gevecht/`): de Tennisser, met drie vaste builds. Of het vechten zelf leuk is, blijkt daar, vóór er duizend sterren gemaakt zijn.

| Ronde | Thread | Werk | Kan beginnen |
|---|---|---|---|
| 1 | Motor | `src/fight`: het gevecht per stap, alle bouwstenen, data van de elementen, 36 abilities en vier bazen, de rekenspeler | nu; levert eerst een motor die met de proefdata werkt |
| 1 | Bazen | `src/run`: per baas de bewegingen bij zijn aanvallen, aankondiging, treffers, koppen aantikken | nu, met een nagemaakt verloop |
| 1 | Schermen | Het gevechtsscherm uit de schets, stilzetten, geluid per aankondiging | nu, met een nagemaakt verloop; daarna met de motor |
| 1 | Geheel | De proef op `/starboy/gevecht/` samenvoegen en blind laten spelen | zodra de drie hierboven een eerste versie hebben |
| 2 | Hemel | De kaart met 1.000 sterren, abilitysterren en wendingen | nu al, staat los van ronde 1 |
| 2 | Inhoud | Sterren, wendingen, 48 items, teksten, acht korte gevechten, Ster van de Dag, ontdekkingen | als de motor de bouwstenen kent |
| 2 | Motor | De nieuwe poort met boom en items | tegelijk met Inhoud |
| 2 | Schermen | Eigenschappenblad, *was en wordt*, abilities kiezen, dossier, uitslag, migratie van de opslag | na de proef |
| 3 | Geheel | Oud spel vervangen, eerste kwartier opnieuw, 60 dagen simuleren, twee blinde speeltesten | als de poort gehaald is |

Ronde 2 begint pas echt als het gevecht in de proef leuk is. Is het dat niet, dan verandert eerst dit document.
