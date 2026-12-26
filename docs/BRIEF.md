# Bouw Starboy

> Aanvulling van 26 december 2026: het gevecht verandert. Waar `docs/GEVECHT.md` iets anders zegt, geldt dat.

Bouw **Starboy**, een Nederlandstalige RPG voor mijn Android-telefoon. Ik laat ster voor ster een enorme skilltree oplichten in de vorm van een sterrenhemel. Daarmee bouw ik een motor die het opneemt tegen mythische eindbazen uit het gewone leven: een marathon, een Hyrox, een tennisser die nooit een fout maakt, een lege pagina. Het draait om builds, combinaties en strategie, nooit om snel reageren. De toon is licht.

Bouw de complete eerste versie die hier staat, geen demo. Na deze ene prompt wil ik hem installeren, er vanavond een uur aan blijven hangen, en over een maand nog steeds aan mijn build sleutelen.

## Zo werk je

- Werk door tot de game af is zonder mij vragen te stellen. Laat deze briefing iets open, kies dan wat de game leuker maakt en schrijf daar één regel over in `DECISIONS.md`.
- **Vast:** de pijlers, het punt per dag, geen toeval in een poging, de art direction, Nederlands, gratis en offline. **Vrij:** al het andere, ook elk getal. Je mag elke regel vervangen door een betere die hetzelfde doel dient.
- Repository: `JesseZwienenberg/starboy`, publiek, gepubliceerd met GitHub Pages. Deze briefing is `docs/BRIEF.md`. Houd een korte `CLAUDE.md` bij met commando's, wie welke map beheert en de vaste regels.
- Stack: TypeScript, Vite, Three.js, Vitest, Playwright. Alles meegebundeld, ook lettertypes. Niets van een CDN tijdens het spelen.
- Code en bestandsnamen in het Engels. Alles wat ik lees in natuurlijk Nederlands, in de je-vorm, en bij elkaar in databestanden.
- Werk je met parallelle threads, schrijf en merge dan eerst `src/contracts` (types voor sterren, onderdelen, builds, orders, bazen, items, logboek van een poging, opslag). Verdeel daarna per map: **Motor** (`src/engine`, `tools/`), **Hemel** (`src/sky`), **Bazen** (`src/bosses`, `src/run`), **Schermen** (`src/ui`, `src/audio`, `src/save`), **Inhoud** (`src/content`). Eén thread is eigenaar van het geheel, voegt samen en speelt de game helemaal door voordat hij af heet.
- Threads mergen hun eigen pull request naar `main` zodra CI groen is. Nooit force-pushen naar `main`.
- Controleer je werk door ernaar te kijken. Maak screenshots op telefoonformaat (390 × 800) van elk scherm en elke toestand, beoordeel ze streng, verbeter, en herhaal. Geslaagde tests zeggen niets over mooi of leuk.

### Wat er al ligt

- `reference/stijl/`: mijn werkende stijlproef in Three.js. Dit is de ondergrens voor de beeldkwaliteit. Zie *Beeld*.
- `reference/motor/`: een kleine, werkende proef van de rekenmotor met zes onderdelen, 24 grote sterren en vier bazen, plus een zoekprogramma. Zie *De motor*.

Ontbreekt een van deze mappen, zeg dat dan meteen en stop. Bouw niet uit je hoofd na wat erin had moeten staan.

## Pijlers

1. **Sleutelen is het spel.** Elke avond moet er een nieuw idee zijn dat ik wil proberen.
2. **Ik snap altijd waarom.** Elke uitkomst is terug te leiden tot één duidelijke zin.
3. **Proberen kost nooit iets.** Onbeperkt proberen, gratis herindelen, niets te verliezen. De spanning zit in nét iets verder komen.
4. **Mijn leven kleurt het spel, maar beoordeelt me niet.** Een rustdag is evenveel waard als een training.
5. **Eén mooi geheel.** Elk scherm hoort bij dezelfde levende hemelkaart.

Nooit: doodgaan, iets kwijtraken, energie die opraakt, reeksen die ik kan verbreken, meldingen die me een schuldgevoel geven, punten voor calorieën, gewicht of méér trainen, of een overzicht van wat ik níet deed.

## De motor

Vier krachten: **Kracht** (rood), **Tempo** (oranje), **Adem** (blauw) en **Focus** (paars). Zes onderdelen, waarvan ik er vier in een zelfgekozen volgorde zet. Elke tel werken ze van links naar rechts, vullen ze een voorraad, en geeft elk onderdeel iets door aan het volgende. Zo wordt volgorde belangrijk.

| Onderdeel | Komt van | Levert | Karakter | Geeft door |
|---|---|---|---|---|
| De Víbora | padel | Focus, Tempo | scherpe uithalen | *Draai*: een deel van de opbrengst van de volgende verandert in wat nu het hardst nodig is |
| De Diesel | hardlopen | Tempo | begint traag, wordt sterker zolang hij doordraait | *Ritme*: de volgende wordt veel minder moe |
| De Zwemmer | zwemmen | Adem | gelijkmatig en zuinig | *Zuurstof*: de volgende levert iets meer en wordt iets minder moe |
| De Smid | CrossFit | Kracht | enorm sterk, snel moe | *Hitte*: de volgende levert flink meer, maar wordt sneller moe |
| De Slaper | slaap | Rust, wat Focus | herstelt de rest | *Kalmte*: de volgende herstelt sneller |
| De Kok | eten | van alles wat | ruilt overschot in voor tekort | *Voeding*: zet voorraad om in extra opbrengst van de volgende |

- **Vermoeidheid** per onderdeel verlaagt de opbrengst. Rust en Rust-punten verlagen haar. Dit is de kern van de puzzel: wie werkt wanneer, en wie mag uitrusten.
- **Tekort** in een fase gaat van mijn **Reserve** af. Reserve op betekent: de motor stopt en ik zie hoe ver ik kwam.
- **Geen toeval.** Dezelfde build tegen dezelfde baas geeft altijd exact dezelfde uitkomst, op elk apparaat. Anders kan ik niets leren. Waar een voorbeeld een kans noemt, maak je er een vaste regel van ("elke derde fout telt niet").
- De motor is een los TypeScript-pakket zonder DOM en zonder Three.js. Hij draait in de app, in een worker en in Node, en levert per tel een logboek waar beeld en uitleg op draaien. Gebruik alleen `+ - * /` en `sqrt`, zodat elk apparaat hetzelfde rekent.

### Orders

Vooraf geef ik tot drie orders mee, in volgorde van belang: **als** (Reserve onder 40%, een onderdeel is moe, de eerste of laatste fase, deze fase vraagt vooral Adem, voorraad van X is vol) **dan** (vooral X leveren, sparen, onderdeel X laten rusten, alles geven, voorraad bewaren). Ze lezen als een gewone zin en ik stel ze samen met tikken, niet met typen. Een order moet geregeld het verschil maken tussen winnen en verliezen.

### Wat ik al heb uitgeprobeerd

Ik heb een proefversie van deze motor doorgerekend met 30.000 willekeurige builds per baas, met elk 5 grote en 18 gewone sterren. Zie `reference/motor/README.md`. Gebruik dit als vertrekpunt, niet als wet.

- Een poging doorrekenen kost ongeveer 0,04 milliseconde. Duizenden builds testen kan dus zelfs op mijn telefoon.
- De bazen vragen echt iets anders: van de builds die één baas verslaan, verslaat hooguit 9% ook een bepaalde andere baas. Geen enkele willekeurige build won van alle vier.
- Een blinde speler, die steeds één ding verandert en houdt wat niet slechter is, wint na 65 tot 83 pogingen (mediaan). Met de kracht van een beginner (3 grote en 10 gewone sterren) zijn dat er honderden tot duizenden. Die eerste moeilijkheid voelt goed voor een baas van een paar dagen.
- Nog niet goed: bij elke baas is minstens één onderdeel vrijwel verplicht (de Smid en de Kok bij De Achtkoppige bijvoorbeeld). Geduld, Onderwater en Winterslaap zijn bijna nooit de moeite waard. En gericht zoeken vond in 1 van de 14 pogingen toch een build die alles verslaat.
- Een eerdere afstelling zag er goed uit, maar daarin kon de Kok alles. Dat bleek pas door te rekenen. Vertrouw dus niet op je gevoel bij getallen.

### Poort: bewijs dat sleutelen leuk is voordat je erop bouwt

Schrijf een zoekprogramma en een rapport in de repo. Meet met de sterkte die ik bij die baas ongeveer heb. Vereist, per baas:

- Tussen 0,2% en 1% van de willekeurige builds wint, en de blinde speler hierboven heeft er in het midden 50 tot 120 pogingen voor nodig. De eerste baas mag sneller.
- Onder de winnaars zitten minstens vier verschillende viertallen onderdelen, elk goed voor minstens 8% van de winnaars.
- Geen onderdeel zit bij meer dan één baas in meer dan 90% van de winnaars. Geen grote ster zit in meer dan 70%.
- Elke grote ster zit bij minstens één baas in minstens 5% van de winnaars. Een ster die dat niet haalt, krijgt een nieuw idee en geen hoger getal.
- Bij vier van de vijf winnende builds verandert de uitslag of minstens 10% Reserve als je twee onderdelen omwisselt, of de orders weghaalt.
- Met 45 punten vindt gericht zoeken in 200 pogingen geen enkele build die alle bazen verslaat.

Haal je een eis niet, verander dan de regels van de motor en niet de eis.

## De sterrenhemel

- Zes gebieden, elk met een eigen kleur en sterrenbeeld, vanuit het midden naar buiten: padel, hardlopen, zwemmen, CrossFit, slaap en eten. Ongeveer **400 sterren**: 36 grote (6 per gebied), 6 duo-sterren op de grenzen, en verder gewone. De hemel moet later naar duizenden kunnen, dus maak de indeling met een generator plus databestanden, en test het beeld nu al met 3.000 sterren.
- **Gewone sterren** geven een kleine bonus. Maak minstens 15 soorten die een keuze zijn (meer voorraad, sneller herstel, sterker als eerste in de rij, minder moe bij lange fases) en geen eindeloze "+4%".
- **Grote sterren** veranderen een regel, in één zin, met een voordeel en een prijs. Begin met deze achttien en verzin er achttien bij van dezelfde soort:
  - *Padel:* **Gifstaart**: elke derde uithaal raakt twee keer, maar kost Focus. **Van het hek**: elke derde fout telt niet. **Linkerkant**: de Víbora is veel sterker als hij als eerste staat.
  - *Hardlopen:* **Diesel**: elke fase zonder rust maakt je 10% sneller, rusten zet dat terug. **Tweede adem**: onder 25% Reserve krijg je één keer 20 Adem. **Lange lijn**: lange fases kosten minder.
  - *Zwemmen:* **Onder water**: de eerste drie tellen van elke fase telt alleen je Adem. **Keerpunt**: verdubbelt alle Rust die binnenkomt, daarna is de voorraad leeg. **Stroomlijn**: Tempo tekort? Dan springt je Adem bij.
  - *CrossFit:* **Aambeeld**: bewaart alle Kracht tot de laatste fase en slaat dan in één keer toe. **Gloeiend ijzer**: Kracht groeit elke tel, maar je Focus zakt mee. **Eelt**: het eerste tekort van elke fase telt niet.
  - *Slaap:* **Winterslaap**: je kunt niet kort rusten, maar één keer herstel je volledig. **Droomlading**: drie beurten niets doen levert 9 Rust op. **Diepe nacht**: je begint met extra Reserve.
  - *Eten:* **Voorraadkast**: overschot gaat mee naar de volgende fase. **Restjesdag**: zet elke kracht om in een andere, met verlies. **Stevig ontbijt**: de eerste fase kost niets.
- **Duo-sterren** verbinden twee gebieden: wat de één overhoudt, gaat naar de ander. Padel en slaap: de Víbora slaat harder zolang de Slaper niets te doen heeft.
- Een ster is te kiezen als hij aan mijn pad vastzit. Herindelen is altijd gratis: één ster terug, alles terug, of wisselen tussen opgeslagen builds (minstens acht, met eigen naam).
- Tik ik een ster aan, dan zie ik vooraf wat die verandert, ook tegen de baas waar ik mee bezig ben: *"Je zou 6% verder komen"*. Een zoekveld en filters laten passende sterren oplichten.

### Punten

- Ik begin met **30 punten**, zodat ik meteen echt kan bouwen. Bied ook drie kant-en-klare beginbuilds aan.
- Elke dag krijg ik **precies één dagpunt**, ongeacht wat ik deed.
- Verder verdien ik punten in het spel zelf: voor het eerst een kwart, de helft of driekwart van een baas halen, een baas verslaan, een gewone uitdaging halen, en **ontdekkingen**: zo'n 30 geheime prestaties van bouwen, zoals winnen zonder de Slaper, of met precies nul Reserve over.
- Stel dit zo af dat ik na 60 dagen spelen hooguit 40% van de sterren kan hebben. Kiezen moet altijd pijn doen.

### Kleur van het dagpunt

Ik tik aan wat ik deed, soms meer dan één ding, en kies zelf de kleur. Padel, hardlopen, zwemmen, CrossFit, slaap/rust/niets doen en koken geven de kleur van hun gebied. Een eigen project, iets leuks met anderen of een uitje geven een **wit** punt. Een gekleurd punt in zijn eigen gebied schijnt feller: de gewone ster geeft 50% meer. Een wit punt geeft overal 25% meer. Vergeet ik een dag, dan ligt het punt gewoon klaar. Zeg er niets over.

## Uitdagingen en bazen

Een uitdaging is een reeks fases, getekend als het hoogteprofiel van een wieleretappe: de hoogte is de zwaarte, de kleur is wat er gevraagd wordt. Mijn motor loopt er in ongeveer een minuut doorheen. Ik kan versnellen (2×, 4×) of meteen naar de uitslag, want na twintig pogingen wil ik niet meer wachten.

**Vier bazen:**

1. **De Tennisser van Twintig Jaar.** Acht rally's lang maakt hij geen fout. Elke misser telt zwaarder, en wat je te veel geeft, slaat hij harder terug. Vraagt constantheid.
2. **De Muur.** Een marathon. Bij kilometer 30 valt weg wat onderdelen aan elkaar doorgeven, en word je sneller moe.
3. **De Lege Pagina.** Je begint met niets. Alles staat bijna stil tot je genoeg Focus hebt verzameld. Dan komt er van alles tegelijk.
4. **De Achtkoppige.** Een Hyrox: acht koppen met acht verschillende eisen, en de vermoeidheid neem je mee.

- Ik mag vanaf het begin elke baas proberen. De Tennisser is afgesteld op de eerste paar avonden, de rest op steeds sterkere builds.
- Verder komen dan ooit geeft meteen een beloning, ook zonder winst.
- Een verslagen baas valt uiteen in sterren, die als nieuw stuk aan mijn hemel komen te staan (tel deze sterren mee in de 400). Ik krijg een uniek item, en hij komt terug in een zwaardere versie: per baas drie **verzwaringen** die ik zelf aan of uit zet, samen of los, elk met een eigen beloning. Dit is wat ik over een maand nog speel, dus geef het aandacht.
- **Acht gewone uitdagingen** leren me elk één idee, van "de volgorde telt" tot "sparen voor de finale". Ze duren kort en hebben droge, herkenbare namen, zoals *De Dinsdagtraining* en *Boodschappen op de Fiets*.
- **De Ster van de Dag:** elke dag een nieuwe uitdaging uit een generator, met een vreemde regel. Controleer vooraf dat hij te halen is met wat ik heb. Heb ik hem gemist, dan is hij gewoon weg, zonder teller.

### Achteraf: waar en waarom

Dit scherm bepaalt of de game leuk blijft. Geef het evenveel zorg als de bazen.

- Het hoogteprofiel met daarop waar ik tekortkwam, en de vorige poging als vage lijn erachter.
- Eén hoofdzin die de echte oorzaak noemt: *"In fase 5 kwam je Tempo tekort, omdat de Diesel op 88% vermoeidheid zat."* Vind de oorzaak door de poging opnieuw door te rekenen met steeds één ding anders. Tik ik op een fase, dan zie ik voorraad en vermoeidheid per tel.
- **Elke poging leert me iets nieuws:** een record, een vergelijking met de vorige keer, een ontdekking of een vraag om uit te zoeken. Een aanwijzing mag, de oplossing nooit. Er is geen knop die de beste build geeft.
- Eén tik brengt me terug naar de build en één tik begint een nieuwe poging. Van uitslag naar volgende poging in minder dan vijf seconden.

## Items

Elk onderdeel draagt één item en ik draag er zelf ook één. Maak er 24, elk met een effect dat een build kan dragen, en een naam met karakter: *Het Natte Handdoekje*, *De Laatste Banaan*. Eén materiaal, **sterrenstof**, dat ik verdien met records, uitdagingen en de Ster van de Dag. Daarmee verbeter ik een item tot niveau 5, en op niveau 3 en 5 kies ik tussen twee veranderingen. Stof is altijd volledig terug te krijgen.

**Eigen momenten:** ik kan van een mooie dag een item maken. Ik schrijf titel en datum, kies een vorm en een effect uit een lijst, en zie die titel terug in het spel. Dit blijft op mijn telefoon.

## Beeld: levende sterrenkaart

Een oude hemelkaart die tot leven komt: diep donkerblauw en paars, nevels, stofdeeltjes, dunne gouden lijnen, cirkels en gradenbogen. Titels in Cormorant Garamond, uitleg en getallen in een strakke, goed leesbare letter.

Open de stijlproef met een lokale server als `index.html?shot&v=0` (skilltree), `v=1` (Tennisser) of `v=2` (Achtkoppige), steeds in stijl 0 (*Sterren*). Met `shot` tekent hij één beeld en zet hij daarna `window.ready`. Neem over: de nevel, het gloeien, de contourlijnen en sterrenbeelden op het lichaam, de ogen, het sterrenstof waarin de baas oplost, de stromende paden en de verhouding tussen behaald en niet behaald. De andere drie stijlen mogen weg.

Wat de stijlproef nog niet oplost:

- Three.js en lettertypes komen van een CDN.
- In de brede gloed achter de bazen zitten zichtbare verticale strepen.
- De modellen staan als 2 MB tekst in het script. Maak er compacte binaire bestanden van en laad ze pas als ze nodig zijn.
- **De Muur en De Lege Pagina hebben nog geen model.** Dit is het grootste risico voor het beeld. Ze moeten even indrukwekkend zijn als de bestaande twee. Bouw ze met een script uit vloeiend samengesmolten vormen, in hetzelfde formaat, en houd ze levend en griezelig mooi. De Muur is een reus van steen die een weg verspert, geen muur met ogen. De Lege Pagina is een hoge, gebogen gedaante van opgevouwen papier, waarvan het gezicht leeg blijft tot jij Focus hebt. Vergelijk ze naast de Tennisser en verbeter tot ze er niet bij afvallen.

Verder:

- **Skilltree:** behaalde sterren stralen in de kleur van hun gebied en er stroomt licht door de paden. Niet-gekozen sterren zijn klein, koel en flets. Grote sterren hebben een gouden ring. Achter elk gebied staat groot en vaag een lijntekening: racket, vlam, golven, hamer, maan, pan. Uitgezoomd zie ik alleen grote sterren en paden.
- Kleuren: padel geelgroen, hardlopen oranje, zwemmen blauw, CrossFit rood, slaap paars, eten goudgeel.
- **Mijn figuur:** een kleine gestalte van licht die over het hoogteprofiel loopt, met zijn vier onderdelen als sterren om zich heen. Hij krijgt meer sterren naarmate mijn hemel groeit.
- **De poging:** baas groot bovenin, profiel onderin. Ik zie het verhaal zonder getallen te lezen: het onderdeel dat werkt licht op, wat ze doorgeven springt over, een moe onderdeel dooft, een tekort trekt licht uit mij weg. De baas reageert, en bij elke fase gebeurt er iets.
- **Eén ster laten oplichten** is het mooiste moment van de dag. **Een baas verslaan** is het mooiste moment van de week. Neem voor beide de tijd.
- **Geluid** met Web Audio: rustige, langzame muziek die meegroeit met mijn hemel, een eigen klank per gebied, een thema per baas. Alles kan uit.
- Leesbaarheid gaat voor sfeer.

## Tegen te veel getallen

- Elke uitleg is één zin in gewone taal. Getallen staan een tik dieper.
- Op één scherm staan nooit meer dan vijf getallen tegelijk, behalve in de detailweergave.
- Vaste woorden (Rust, Reserve, vermoeidheid, voorraad) betekenen overal precies hetzelfde. Tik erop voor de uitleg.
- Begrippen komen één voor één binnen: eerst onderdelen en volgorde, dan sterren, dan orders, dan items.

## Het eerste kwartier

1. Een donkere hemel, één ster in het midden, één tik. Het Hart gaat aan.
2. Binnen een minuut loopt mijn motor zijn eerste korte uitdaging, met twee onderdelen. Hij faalt nipt. Ik wissel ze om en win.
3. Ik krijg mijn 30 punten en kies een beginbuild of begin zelf.
4. De Tennisser verschijnt. Ik haal een kwart, krijg daar iets voor, en zie precies waarom het stopte.
5. Leer me alles door te doen, nooit met een muur van tekst. Ik kan alle uitleg overslaan.

## Telefoon

- Staand, met één duim, leesbaar op 6 inch. Slepen, knijpen, tikken. Tikvlakken van minstens 48 px, ook voor dicht op elkaar staande sterren. Rekening houden met de terugknop van Android en de randen van het scherm.
- Als app te installeren en na het eerste bezoek volledig offline. Een update onderbreekt nooit een poging en maakt nooit voortgang kapot.
- Mikpunt 60 beelden per seconde, minimaal 30. De beeldkwaliteit past zich vanzelf aan. Tekenen stopt als de app niet in beeld is.
- Opslag in IndexedDB, met versies en migraties, en export en import als bestand. Als een regel van de motor verandert, krijg ik alle punten terug en een korte uitleg.
- Bij "minder beweging" rustiger beeld. Nooit alleen kleur gebruiken: elke kracht heeft ook een eigen teken.

## Voorbereid, nog niet gebouwd

Maak hier de plek voor en verder niets:

- **Koppeling met mijn echte data.** Alles wat over een dag gaat, komt binnen via één interface `DaySource`. Nu bestaat alleen de versie waarin ik zelf tik. Later komt er een kleine server met login bij die sport, slaap en wedstrijden alleen leest. Beschrijf in `docs/KOPPELING.md` welke velden die moet leveren. Bouw nu geen server en geen login.
- **De Schaduw**, die elke drie maanden terugkomt met mijn eigen oude build. Bewaar daarom nu al elke maand een kopie van mijn build.
- **Zelf bazen maken**, en de bazen De Open Zee, De Poortwachter van Vier, De Volle Agenda en De Keuken. Een baas moet daarom volledig uit een databestand komen, met zijn gemene regel uit een vaste set bouwstenen. Bewijs dit door de acht gewone uitdagingen en alle verzwaringen zonder eigen code te maken.
- **Nieuwe onderdelen** als ik aan iets nieuws begin, en onderdelen die elkaar versterken op basis van verbanden in mijn echte data.

**Privé blijft privé.** De repository is openbaar. Er komen geen uitslagen, tijden, namen, agenda of gezondheidsgegevens van mij in code, tests, voorbeelden of commits. Persoonlijke items bestaan alleen in de opslag op mijn telefoon.

## Volgorde

1. Contracten, motor, orders, zoekprogramma en de poort hierboven.
2. Tegelijk: de hemel met 400 en met 3.000 sterren, en de twee nieuwe bazen als model.
3. De kern speelbaar: bouwen, poging, uitslag, opnieuw. Speel dit uitgebreid voordat je verdergaat. Is een uur sleutelen niet leuk, los dat dan eerst op.
4. Punten, dagpunt, uitdagingen, items, verzwaringen, Ster van de Dag, geluid, opslag.
5. **Blinde speeltest:** een thread die de code en de oplossingen niet kent, speelt het eerste uur met alleen screenshots en tikken. Hij schrijft op wat hij niet begreep, waar hij zich verveelde en wat hij als volgende wilde proberen. Verbeter en herhaal met een nieuwe thread, minstens twee keer.
6. Een afrondingsronde over het geheel. Simuleer 60 dagen spelen, bekijk alle schermen, en verbeter wat saai, lelijk, onduidelijk of traag is.

## Af betekent

- De game staat live op GitHub Pages, is te installeren op Android en werkt in vliegtuigstand. Moet ik daar zelf iets voor aanzetten, noem dan de exacte plek.
- De poort is gehaald en het rapport staat in de repo. CI test de motor op gelijke uitkomsten in Node en Chromium, de opslag en de migraties.
- Playwright speelt met tikken het eerste kwartier, een gewonnen baas en drie volgende dagen, met een klok die de test bestuurt.
- 60 gesimuleerde dagen zonder crash, vastgelopen voortgang of drie dagen achter elkaar zonder iets nieuws.
- Je hebt elk scherm op telefoonformaat bekeken en zou het met trots laten zien.

Sluit af met een kort bericht aan mij: de link, wat ik als eerste moet proberen, de gemeten resultaten van de poort, wat je zonder echte telefoon niet kon controleren, en eerlijk de drie zwakste punten van de game.
