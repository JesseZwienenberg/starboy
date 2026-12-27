# Keuzes

Wat de briefing openliet, één regel per keuze.

## Contracten

- Een opgeslagen build (`Build`) en wat de motor nodig heeft (`Loadout`) zijn twee dingen, zodat de motor niets van de hemel of de opslag hoeft te weten.
- Effecten van sterren en items zijn data: een vaste lijst gewone wijzigingen met een voorwaarde, plus een vaste lijst bijzondere regels.
- Bonussen op hetzelfde getal worden eerst opgeteld en in vaste volgorde verwerkt, zodat de volgorde waarin je sterren aantikt nooit iets uitmaakt.
- Per tel telt alleen de eerste order waarvan de voorwaarde klopt, zodat je altijd kunt zien welke order aan het werk was.
- Naast `+ - * /` en `sqrt` mag de motor ook `min`, `max`, `abs` en afronden gebruiken, omdat die op elk apparaat exact hetzelfde geven.
- Elke ster kost één punt, ook een grote: de prijs van een grote ster zit in zijn regel en in het pad ernaartoe.
- De opslag bewaart wat je ooit verdiend hebt en rekent uit wat je over hebt, zodat terugnemen nooit iets kan kosten.
- Een vergeten dag houdt zijn punt klaar, ook als het er meer zijn; de opslag telt ze niet en het spel zegt er niets over.
- Van een poging bewaren we de build en de uitdaging, niet het logboek: opnieuw doorrekenen geeft precies hetzelfde.
- De hemel en de poging tekenen op hetzelfde canvas, omdat een telefoon geen twee 3D-beelden tegelijk aankan.
- Een eigen moment leent zijn effect van een gewoon item, zodat er geen losse regels voor nodig zijn.

## Bazen

- De Muur staat met zijn armen over elkaar: hij valt niet aan, hij blijft gewoon staan. Het vuur zit in zijn borst, zijn schouders zijn een bergkam.
- Het gezicht van De Lege Pagina is een leeg vel met een ezelsoor. Met je Focus komt er regel voor regel schrift op, en pas daarna gaan de ogen open.
- Modellen zijn eigen kleine bestanden (200 tot 370 KB per baas) die de browser zelf uitpakt, zonder extra bibliotheek in de game.
- Bazen brengen hun eigen licht mee in de shader, zodat het toneel geen lampen of schaduwen hoeft te rekenen en een telefoon het bijhoudt.
- Een poging duurt ongeveer een minuut, ook tegen een baas met meer tellen; korte uitdagingen duren naar verhouding korter.
- Elke tel is een slagwisseling: de baas stuurt zijn eis, jij vangt hem op en hij gaat terug, of er gaat licht van jou naar hem. Zo is het verhaal zonder getallen te volgen.
- Je Reserve is de boog boven je figuur, de ring om een onderdeel laat zien hoe fris het nog is.
- Bij De Achtkoppige is in elke fase één kop aan de beurt; de koppen die je gehad hebt, doven.
- Een uitdaging zonder baas krijgt een teken aan de hemel: dat van de kracht die nu het meest gevraagd wordt.
- Na een overwinning loopt het einde altijd op gewone snelheid, ook als je op 4× keek.

## Hemel

- Elk gebied herhaalt zijn eigen figuur (racket, vlam, golven, hamer, maan, pan), zodat je ook zonder kleur ziet waar je bent.
- Een ster hangt alleen af van zijn eigen naam: de hemel kan naar duizenden sterren groeien zonder dat er één verschuift of van soort verandert.
- Elke verslagen baas laat zeven sterren achter in een eigen sterrenbeeld aan de rand van een vast gebied; er is ook al plek voor latere bazen.
- Uitgezoomd blijven alleen grote sterren en paden over; een tik daartussen brengt je dichterbij in plaats van een verkeerde ster te kiezen.
- Staan sterren te dicht op elkaar om je duim te vertrouwen, dan zoomt de eerste tik in; helemaal ingezoomd staan ze 48 pixels uit elkaar.
- Een gekleurd of wit punt laat zijn eigen kleur achter in de stralen van de ster, zodat je later nog ziet van welke dag hij kwam.
- De beeldkwaliteit zakt alleen als dat echt sneller is; een telefoon die zelf op 30 beelden per seconde staat houdt het scherpe beeld.
- De verticale strepen uit de stijlproef kwamen doordat de gloed in één sprong werd verkleind; hij wordt nu stap voor stap gehalveerd en weer opgebouwd.
- Nieuw gevecht: een ability is een wiel van zes kleine sterren met de abilityster in het midden en zijn wendingen daarachter; abilities die je al kent hebben een wiel met alleen wendingen, dicht bij het Hart.
- Nieuw gevecht: elk sterrenbeeld gaat over hooguit drie soorten kleine sterren, zodat de weg die je kiest ook een keuze is.
- Nieuw gevecht: elke soort ster heeft een eigen vorm (ring, ruit, driehoek, twee kleuren), niet alleen een eigen kleur.
- Nieuw gevecht: kies je een ster buiten bereik, dan tekent de hemel de kortste weg erheen in goud. Dat is een route, geen advies.
- Tweede proef: in elk gebied kost de eerste grote ster 3 punten en de tweede 5, en ze liggen aan een zijtak, zodat je nooit door een regel met een prijs heen moet.

## Motor

- De poort meet de bazen met 35, 55, 72 en 92 punten: ongeveer wat je hebt als De Tennisser, De Muur, De Lege Pagina en De Achtkoppige aan de beurt zijn.
- De poort meet met wat gesimuleerde spelers dan ook hebben: 3 tot 13 items op niveau 2 of 3 en 1 tot 13 gekleurde punten (`tools/gate/kits.ts`). Het zoeken naar één build voor alles krijgt negen items, meer dan je met 45 punten meestal hebt.
- De ring om het Hart is padel, hardlopen, zwemmen, CrossFit, eten, slaap, zodat padel en slaap een grens delen voor hun duo-ster.
- Voordelen van sterren en orders worden eerst opgeteld en dan pas toegepast; toen ze elkaar vermenigvuldigden, versloeg één build alles.
- Een onderdeel dat uitgeput raakt, stopt vanzelf en komt pas terug als het weer op 60% zit, zodat rusten inplannen loont.
- De sterkste grote sterren van een gebied staan het verst van het Hart, omdat de dichtstbijzijnde anders in elke build zitten.
- Van het glas geeft altijd Tempo terug: toen het gaf wat je het hardst nodig had, zat het in elke build die alles versloeg.
- Aambeeld bewaart alleen Kracht die over is; alles bewaren tot het eind was bijna nooit de moeite waard.
- Winterslaap geeft ook de helft van je Reserve terug, omdat alleen fris worden te weinig was.
- Een duo-ster geeft door wat boven driekwart van je voorraad uitkomt, want echt overlopen gebeurt te zelden.
- Alleen de waarde van gewone sterren groeit met de kleur van een punt; grote sterren blijven gelijk.
- De uitleg geeft een keuze van de speler meer gewicht dan de gemene regel van de baas, want daar kun je iets mee.

## Geheel

- Na het eerste bezoek staat de hele game op je telefoon, ook de bazen die je nog niet gezien hebt.
- Een nieuwe versie wordt op de achtergrond klaargezet en pas gebruikt als je de app even verlaat of opnieuw opent, nooit tijdens een poging.
- De gevechtsproef heeft een eigen build in `dist/gevecht`, ná die van het spel: zo is een nieuwe proef geen update voor wie het spel speelt, en blijft hij uit de offline kopie.

## Inhoud en beloningen

- Alles bij elkaar is er na 60 dagen hooguit 156 van de 412 sterren aan punten te verdienen: 30 om te beginnen, 60 dagpunten en 66 in het spel zelf.
- De 24 items komen allemaal uit het spel, zonder toeval: acht uit de gewone uitdagingen, vier van de bazen en twaalf van hun verzwaringen.
- Wie een baas met een nieuwe combinatie van verzwaringen verslaat krijgt daar ook iets voor, dus elke baas heeft zeven zwaardere versies.
- Een verslagen baas heeft ook een klim zonder einde: elke trede vraagt 4% meer dan de baas zelf, zodat er na alle verzwaringen altijd nog iets te halen is.
- Verder komen dan ooit telt ook bij verzwaringen en bij de volgende trede.
- Het allereerste rondje geeft geen beloning en staat los van de acht uitdagingen, zodat de 30 punten het eerste zijn wat je krijgt.
- De drie beginbuilds halen een kwart van De Tennisser, en er is meer dan één verandering nodig om hem te verslaan.
- Van één poging vier je hooguit drie ontdekkingen; de rest vind je de volgende keer, anders verdringen ze elkaar.
- De Ster van de Dag is zo zwaar als een korte zoektocht met jouw punten nog net aankan, en rekent je items niet mee: die zijn je voordeel.
- Alle 24 vreemde dagregels komen een keer langs voordat er één terugkomt.
- De uitleg noemt een tekort altijd met de fase en de oorzaak in één zin; de vraag erna wijst de plek aan, nooit de oplossing.

## Schermen

- De hemel is het beginscherm: je motor, je tegenstander en de knop om te proberen staan er altijd onder, zodat een nieuwe poging één tik is.
- Een ster zegt vooraf wat hij doet, met een getal; bij een wissel van onderdelen zie je alleen of je verder komt; bij orders niets, anders hoef je geen poging meer te doen.
- Vanaf 90% van een uitdaging die je nog niet gehaald hebt, wordt de voorspelling vaag: of het genoeg is, merk je in de poging.
- Een ster verderop kies je in één keer met de hele weg erheen, als je er genoeg punten voor hebt.
- Een gekleurd punt gaat vanzelf naar de ster waar het het meest doet; een grote ster krijgt het gewoonste punt, want die schijnt niet feller.
- Grote sterren, duo-sterren en dagpunten krijgen het volle moment van oplichten; een gewoon punt gaat gewoon aan, anders duren dertig sterren te lang.
- Wat je weghaalt kun je een paar tellen lang met één tik herstellen, zodat er geen vragen als "weet je het zeker" nodig zijn.
- De uitslag van een poging wordt bewaard voordat het beeld begint; de app sluiten kost dus nooit iets.
- Orders verschijnen na je eerste kwart van een baas en items zodra je er een hebt; een beginbuild met orders laat ze meteen zien.
- Elk item heeft zijn eigen kleine sterrenbeeld in plaats van een plaatje.
- Een eigen moment kiest uit effecten van items die je al gevonden hebt, zodat het niets verklapt.
- Verandert een regel van de motor, dan krijg je alle punten terug en blijft staan wat je bereikt of gewonnen hebt.
- Een bewaard spel dat niet open wil wordt nooit overschreven: je ziet een melding en je voortgang blijft staan.
- Muziek en geluid worden op de telefoon zelf gemaakt; er hoeft geen geluidsbestand te laden.
- Een gemene regel krijgt zijn naam en uitleg uit de echte getallen (`src/content/rules.ts`): te weinig ruimte heet anders dan extra ruimte. De uitslag noemt nooit een naam die niet bij de uitdaging staat.
- De uitslag raadt alleen iets aan (rustiger beginnen, meer ruimte, een andere volgorde) als de motor heeft nagerekend dat het in deze poging verder komt. Welke wissel dat is, zegt hij niet.
- De Ster van de Dag wordt zwaarder als een build die je al hebt, in welke volgorde ook, hem met meer dan 15% Reserve over zou halen. Diezelfde build kan hem dan nog net winnen.
- De Laatste Trein is lichter dan zijn plek in de rij: het zware stuk zit alleen aan het eind, dus veel pogingen zouden daar op elkaar lijken.

## Nieuw gevecht (docs/GEVECHT.md)

- Je kunt het gevecht altijd stilzetten en dan rustig je volgende zet kiezen, zodat snelle vingers nooit nodig zijn.
- Eén zet mag alvast klaarstaan; te vroeg drukken is dus nooit fout.
- Kritieke treffers en ontwijken lopen via een meter die volloopt in plaats van via kans, zodat dezelfde zetten altijd dezelfde uitkomst geven.
- De eerste plek in je rij bepaalt je gewone aanval, de laatste je Sterrenslag, en elk element geeft zijn buurman iets door.
- Bonussen op één eigenschap worden opgeteld en nooit vermenigvuldigd, omdat vermenigvuldigen eerder tot één build voor alles leidde.
- Orders vervallen: jij beslist nu zelf tijdens het gevecht.
- Een ster laat zien wat hij met je eigenschappen doet en nooit hoeveel hij tegen een baas scheelt; `compare` in het contract krijgt daarom geen tegenstander mee.
- Het nieuwe gevecht wordt naast het oude spel gebouwd en vervangt het pas als alles klopt.
- Alleen je abilities tellen mee voor wat de Tennisser terugslaat als hij klaarstaat. Je gewone aanval gaat vanzelf, dus die kun je niet inhouden.
- De keten wordt per stap sterker: 50%, 110% en 200% extra op de tweede, derde en vierde plek. Zo loont afmaken meer dan af en toe een buurman gebruiken.
- Herstel is klein gehouden, anders win je door te wachten en telt geen enkele fout.
- Kies je tijdens het stilzetten een verdediging terwijl het nog te vroeg is, dan komt die vanzelf op het juiste moment. Wie stilzet, hoeft dus nooit te klokken.
- De eerste keer dat een zware aanval komt, staat het gevecht vanzelf stil met uitleg. Dat kan uit.
- Knoppen lichten op als ze de aangekondigde aanval nu zouden beantwoorden. Dat verklapt geen build, alleen de timing.
- Elke soort aankondiging heeft een eigen geluid: ontwijken klinkt omhoog, opvangen laag en gelijk, onderbreken onrustig, en wat je alleen kunt ondergaan daalt.
- Zet je de app weg, dan staat het gevecht stil.
- Elk element heeft één ability die Focus kost in plaats van Adem, en Focus komt langzamer binnen. Eerst stond Focus bijna altijd vol en was sparen geen keuze.
- Smash en Gloeiende Klap doen 50% extra als de baas open is of uit balans. Zo is bewaren meer waard dan meteen uitgeven.
- Per beurt kunnen hooguit twee statussen samen reageren, en schade die doorwerkt komt één keer per beurt. Zo blijft te volgen waar elk getal vandaan komt.
- Een zet die niet kan, laat de beurt niet beginnen: je verliest nooit een beurt door een misser op het scherm.
- Valt de baas uit balans, dan vervalt zijn eerstvolgende aanval. Een snellere baas slaat niet vaker, maar harder.
- Eén gemiste Ace overleef je met elke proefbuild vanaf vol leven; niets beantwoorden verlies je nog steeds altijd.
- Genezen is gehalveerd en de Rally slijt harder. Eerst eindigde bijna elke winnaar op vol leven, waardoor tempo en volgorde niets uitmaakten.
- Een lichte aanval krijgt in het verslag nooit het advies om er iets voor te bewaren: daar is je verdediging voor.

### Het gevecht in beeld

- Een beurt toont één ding tegelijk: jouw zet, je gewone aanval, zijn klap. Elk krijgt één getal, het totaal van alle treffers, en er is nooit meer dan één ring bij hem en één bij jou. Schade die blijft doorwerken krijgt geen getal.
- Ontwijken zie je aan twee schaduwen naast je en een stap opzij, opvangen aan een gouden boog, geraakt worden aan een rode flits.
- De Tennisser heeft gewrichten en slaat echt: forehand en backhand in een rally, van onder naar boven voor topspin, en voor de Ace gooit hij eerst de bal op. De Muur heeft ze ook. De andere twee leunen voorlopig in hun geheel naar achteren en naar voren.
- Terwijl jij kiest staat de baas stil met zijn arm al naar achteren. Aan zijn houding en de kleur van zijn racket zie je welke aanval komt.
- De Muur gooit niets: zijn vuist komt zelf neer, en de grond bij je voeten breekt. Zijn hitte is één brede golf uit zijn mond.
- Bouwt hij een klap over beurten op, dan gaat zijn arm op het moment waarop hij anders zou slaan een stap verder naar achteren. Hoe ver de arm is, is hoe dichtbij de klap is.
- Heeft hij extra pantser, dan hangen er stenen platen voor zijn vuur. Zijn die weg, dan is het pantser weg.
- Een gemaakt sterrenbeeld verschijnt ruim twee seconden achter de baas, met voor elk teken een eigen groepje sterren. Je baas blijft ervoor staan.
- Bij het kantelpunt richt de baas zich op terwijl jij nog kiest, en daarna blijft de hemel rood en gloeit hij feller. Dit geldt alleen in gevechten met sterrenbeelden, zodat de eerste proef gelijk blijft.
- Getallen staan naast de baas, niet op hem, zodat je zijn beweging blijft zien.
- Staat hij open, dan hangt zijn racket en gloeit hij goud. Staat hij klaar om je klap terug te geven, dan gloeit zijn racket rood.
- Het nieuwe gevecht gaat in beurten van vier seconden met één zet per keer. In de doorlopende versie deed je bijna één ability per seconde, en was niet te volgen wat er gebeurde.
- Tik je een zet aan, dan rekent het spel de beurt echt vooruit en toont het wat jullie allebei verliezen. Dat mag, want het zegt niets over latere beurten: vooruitdenken doe je zelf.
- Een gouden rand om een knop betekent dat die tegen deze aanval helpt. Of het slim is om hem nu te gebruiken, zegt het spel niet.
- Tijdens een beurt staat er één regel tekst tegelijk. Bij de volgende keuze lees je hooguit drie regels terug: jouw zet, zijn klap en het belangrijkste gevolg.
- Kritiek, balans, vermoeidheid en opbouw van statussen hebben geen eigen balk meer. Ze tellen mee in de voorspelling en staan in de uitleg.
- Leren gaat in vier korte oefengevechten met steeds meer knoppen, altijd met dezelfde build. Hoe ver je bent staat los van het opgeslagen spel.

### Diepgang (tweede proef)

- Geen kaarten trekken: een sterke combo wordt dan wachten op geluk. Je hebt je abilities altijd en bouwt een combo zelf op. Dit is een advies; Jesse heeft het nog niet bevestigd.
- Combo's heten sterrenbeelden en bestaan uit tekens, niet uit vaste abilities, zodat dezelfde combo in heel verschillende builds past.
- Ontwijken en uitrusten hebben ook een teken: een verdedigende beurt is dan nooit een beurt niets.
- Een gemaakt sterrenbeeld dooft tot je een ander afmaakt, zodat één vaste reeks nooit de beste manier van spelen is.
- De oplopende bonus van de keten vervalt; doorgeven blijft. Twee soorten combo's tegelijk is te veel om te volgen.
- Een baas mag op je reageren, maar alleen op wat je zelf ziet en met een regel die er vooraf staat.
- De tweede proef krijgt een eigen adres, zodat de eerste blijft zoals Jesse hem speelde.
- Een sterrenbeeld telt voor elke soort zet, ook voor ontwijken, uitrusten en je Sterrenslag. Maken je laatste zetten er twee tegelijk af, dan krijg je ze allebei.
- "Zijn volgende klap is zwakker" geldt meteen voor de klap van deze beurt, want die komt na jouw zet.
- Van elke zet kaatst op De Muur één keer een vast deel af, ook als die zet uit meer treffers bestaat. Is hij uit balans, dan kaatst er niets af en verliest hij de stenen die hij had gestapeld.
- Een aanval waar hij voor opbouwt, telt pas als aangekondigd in de beurt waarin hij neerkomt. Raakt hij eerder uit balans, dan vervalt hij.
- De acht items van de tweede proef zijn verdeeld over zak, pols en tas, zodat je er vanzelf drie draagt.
- In de tweede proef hebben punten geen kleur: elke kleine ster telt precies zoals hij er staat.
- De kleine boog van de tweede proef: elke stap geeft hetzelfde, namelijk 2 punten, één sterrenbeeld en één item. Dan hoef je maar één regel te onthouden.
- De tekst van een tweesprong begint met de naam van het teken op de knop ("Na een Uithaal"), zodat je niets hoeft te vertalen.
- Op de knop staat het teken van de zet; een gouden teken betekent dat die zet een sterrenbeeld afmaakt. Het teken voor "helpt tegen deze aanval" blijft de gouden rand, zodat de twee niet door elkaar lopen.
- Onder zijn aanval staat in één regel waar hij op let. Tik je een zet aan, dan staat erbij wat hij daarna doet.
- Een aanval waar hij voor opbouwt, heet "Dit bouwt hij op" met het aantal beurten erbij. Zolang hij niet neerkomt, krijgt geen knop een gouden rand.
- In het bouwscherm zie je bij elke keuze alleen de eigenschappen die veranderen, met was en wordt. Er staat nergens of dat goed is tegen deze baas.
- De tweede proef heeft een eigen opslag. Bewaard wordt alleen hoe ver je kwam; wat je daarmee verdiende, leidt het spel daaruit af.
- De oefengevechten van de tweede proef gebruiken één vaste build, los van wat je zelf hebt gebouwd. De laatste twee gaan over sterrenbeelden en over een baas die op je let.
- De drie beginbuilds van de tweede proef gebruiken precies de 12 beginpunten en alleen sterrenbeelden die iedereen kent, dus zonder iets te verdienen kun je er meteen mee vechten.
- In de tweede proef slaat een baas elke beurt harder. Zonder dat won wie genoeg genas met vol leven, en deed de volgorde van je elementen er niet toe.
- Lichte aanvallen zoals de Rally kun je in de tweede proef niet met de hand ontwijken: anders was verdedigen bij de Tennisser bijna altijd de beste zet. De meter voor vanzelf ontwijken werkt er wel tegen.
- De Tennisser leest een ability vijf beurten lang, zodat een vast rijtje van vier of vijf niet meer werkt.
- Staat een baas open én is hij uit balans, dan telt in de tweede proef alleen de beste van de twee. Samen beslisten ze het gevecht in één klap.
- De Sterrenslag doet in de tweede proef 60% van wat hij deed, omdat hij vaker komt.
- De tweede proef is afgesteld op 20 punten. Een willekeurige build wint dan zelden; wie zijn build een tijdje verbetert, wint ook zonder ver vooruit te denken.
- De eigen regels van een baas komen één voor één: elke beurt hooguit één kaart, en elke kaart maar één keer. Teruglezen kan in het bouwscherm onder "Zo is hij".
- In de tweede proef heet alles wat je in een beurt doet een zet, De Smid en de anderen heten figuren, en een gebied op de sterrenkaart heet naar zijn figuur. Een test bewaakt dat er geen andere woorden voor terugkomen.
- Overleef je een zet niet, dan staat dat er in plaats van een getal: het gevecht stopt bij de klap die je velt, dus elk getal zou te laag zijn.
- Zolang een deel van een klap nog moet komen, staat bij je leven hoeveel. Wat van jouw zet op hem afkaatst, staat bij de zet zelf.
- De tweede proef heeft vijf oefengevechten: tweesprongen en je zwaarste zetten tegelijk leren was te veel.
- Een klap die je niet kunt ontwijken kost in de tweede proef nooit meer dan een kwart van je leven, en geeft ook geen schade terug. De speeltest vond verliezen door zulke klappen oneerlijk.
- Genezing, herstel en schilden geven in de tweede proef elke beurt minder. Zo eindigt een gevecht vanzelf, zonder dat lichte klappen groot worden.
- Met sterrenbeelden geven elementen drie keer zoveel door aan hun buurman, als vervanging van de oplopende bonus van de keten.
- Slaat hij harder dan normaal, dan staat de reden als chip onder zijn aanval: hoeveel keer zo hard hij inmiddels slaat, en wat jij hem teruggaf. Wat jouw zet aan zijn klap verandert, staat bij de zet.

### Andere bazen en items (voorstel)

- Elke baas sluit een andere makkelijke weg af en stelt één vraag. Na een verlies noemt het verslag die vraag, zodat verliezen te begrijpen is.
- Naast De Lege Pagina en De Achtkoppige zijn De Open Zee, De Poortwachter van Vier, De Volle Agenda en De Keuken uit de briefing uitgewerkt, omdat zij elk om een andere manier van winnen vragen.
- Van De Achtkoppige zijn er drie koppen tegelijk wakker: acht tegelijk werd weer chaos.
- Zak, pols, tas en figuur krijgen elk een eigen taak: een antwoord op een baas, het ritme, het hart van je build, en waar iemand in de rij staat. Alleen de tas heeft altijd een prijs.
- De schetsen van bazen en items staan in `tools/fight-depth` en komen niet in het spel. Getallen kiest Motor pas als Jesse de richting goed vindt.
