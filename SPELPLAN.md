# Plan: hockeyspelet för iPad

Ett single-player-spel där en 10-åring spelar sig fram genom hockeysituationer, tar egna val och blir bättre på att läsa spelet. Först övningsbanor, sedan 5-minutersmatcher och till sist en turnering.

Spelet skrivs i TypeScript på samma motor, botar och 3D-arena som träningsappen, så en förbättring av motorn kommer båda till godo. Det installeras som en riktig iPad-app, så att den kan tillåtas för sig i Skärmtid utan att Safari tillåts.

**Vi jobbar i korta varv.** Varje varv ger något som går att spela på iPaden. Sedan provar vi, och det vi lär oss bestämmer nästa varv. Bara det närmaste varvet är bestämt. Resten av dokumentet är riktning och idéer, inte ett löfte om ordning eller innehåll.

## Varven

### Varv 1: Det går att spela (byggt)
- iPad-app som kör utan nät, med 5 mot 5 i 3D på fem minuter.
- Matchen fryser när ditt lag har pucken. Peka på målet, en kompis eller isen.
- Vy ovanifrån eller från spelarens perspektiv.
- Välj ditt lag och motståndare: IK Göta, SDE, Brinken och Järfälla.
- Knappen "Testa grafiken" mäter bildflyt och beräkningstid.

### Varv 2: Valen betyder något (byggt)
- Ett till tre stjärnor och en kort förklaring efter varje val. Efter ett svagt val i en bana: gör om samma läge eller se det bästa valet.
- Motstånd i tre nivåer: Lätt, Lagom (10 sekunder per val) och Tufft (5 sekunder). Motståndarna kan nu bryta passningar.
- Trappan: 52 steg i sju världar. Alla är öppna, och trappan pekar ut nästa.
- Försvar och målvakt som egna världar.
- Level, spelarkort, upplåsningar och flera spelare på samma iPad.
- Turnering med åtta lag, som klubbcup eller VM. Slutspel avgörs med sudden death.
- Repris från målvaktens håll, slow motion vid skott, målfirande och upplästa tips.

### Varv 3: Mer spel, mindre övning (byggt)
- Zonspel, 3 mot 3 i en zon, som egen storlek. De lägre nivåerna spelas där.
- Ny värld: Passa över mittlinjen, med Kungens kurva som bana 7.4.
- Varje bana har flera lägen med egna namn. Man möter alla innan något kommer tillbaka spegelvänt.
- Stjärnor direkt efter varje försök, och den rekommenderade taktiken med förklaring går alltid att se.
- Matcher med uppdrag: Sista minuten (3.6), Håll ledningen (5.6) och Match i målet (6.6).
- Lagens märken på tröjorna, resultattavlan och lagvalet.
- **Kvar:** låta spelaren prova och justera svårigheten.

### Idéer som väntar
- 2D som reserv, om Lätt grafik inte räcker på iPaden
- Innebandy


## 1. Så spelas det

Varje situation följer samma slinga:

1. **Spelet rullar.** Situationen spelas upp i 3D med barnets spelare markerad.
2. **Frys.** I det avgörande ögonblicket saktar spelet in och stannar. Kameran går in bakom spelaren.
3. **Välj genom att peka.** På en lucka i målet för att skjuta, på en medspelare för att passa eller på isen för att åka dit.
4. **Se vad som händer.** Motorn spelar upp valet, med mål, räddning eller brytning.
5. **Förstå varför.** Ett till tre stjärnor och en kort mening. Efter ett svagt val kan man se det bästa valet och försöka igen.

### Exempel: bortre stolpen

Du kommer snett från vänster. Målvakten täcker det mesta, men det finns ett par små luckor. En lagkamrat står fri vid bortre stolpen.

Jag har provkört en sådan situation i dagens motor, 200 gånger per val, med lagkamraten i två olika lägen:

| Val | Mål, läge 1 | Mål, läge 2 |
|---|---|---|
| Skott vid närmaste stolpen | 3 % | 7 % |
| Skott vid bortre stolpen | 15 % | 43 % |
| Skott där motorn väljer lucka | 16 % | 36 % |
| **Passning och direktskott** | **96 %** | **94 %** |

Motorn kan alltså redan skilja bra val från dåliga. Vi behöver inte skriva ett facit för hand till varje situation.

### Principer

- **Valet ger stjärnor, inte utfallet.** Ett bra skott som räddas ger full poäng, och ett dåligt val som råkar bli mål ger en stjärna. Annars lär sig barnet fel sak.
- **Inget straff för att försöka.** Man kan alltid göra om direkt. Första banorna har ingen tidsgräns. Senare krymper betänketiden.
- **Lite text.** Korta meningar som går att få upplästa. Själva spelet förklarar med bild och rörelse.
- **Mycket belöning i ögonblicket.** Slow motion, målfirande, publik och repris från målvaktens håll.
- **Man väljer, man styr inte.** Första versionen har ingen styrspak för spelaren. Tänkandet är spelet. Fri åkning kan läggas till senare.

## 2. Banor, matcher och turnering

Alla världar slutar med en match. Inget är låst, så man väljer själv vilken situation man vill spela.

| Värld | Vad man lär sig | Typ av val |
|---|---|---|
| 1. Skjut eller passa | Se luckan, se den fria medspelaren | Peka i målet eller på en medspelare |
| 2. Hitta ytan | Bli spelbar, bortre stolpen, bredd och djup | Peka på isen |
| 3. Överläge | 2 mot 1 och 3 mot 2, dra till sig backen | Åk, passa eller skjut i två steg |
| 4. Försvara | Målsidan, lagom avstånd, täcka passningen | Peka var du ska stå |
| 5. Vänd spelet | Uppspel, press, första passningen | Flera snabba val i rad |
| 6. Målvakt | Gå ut och täcka vinkeln | Placera målvakten |
| 7. Passa över mittlinjen | Flytta målvakten i sidled före skottet | Passa tvärs över, åk runt målet |

Försvarsvärlden utgår från principerna i [MARKERING.md](MARKERING.md). Målvaktsvärlden bygger på det som redan finns i 3D-läget.

### Värld 1, bana för bana

1. **Öppet mål:** målvakten ligger ner. Peka på luckan.
2. **Hitta luckan:** en stor lucka och tre små.
3. **Närmare är bättre:** skjut härifrån eller åk närmare först?
4. **Bortre stolpen:** exemplet ovan.
5. **Passningen är stängd:** samma bild, men backen täcker passningen. Nu är skottet rätt.
6. **Två kompisar:** båda är fria, men bara en har bra vinkel.
7. **Returen:** skjut så att kompisen framför mål får returen.
8. **Snabbt val:** blandade lägen med tre sekunders betänketid.

Bana 4 och 5 hör ihop. Barnet ska läsa läget och inte lära sig att passning alltid är rätt.

### Matcher

- 5 minuters matchklocka, som står stilla när man väljer. Räkna med 8–10 minuter i verklig tid.
- Först 3 mot 3 på liten plan, sedan 5 mot 5 på hel rink.
- Botarna spelar. Spelet fryser när laget har pucken. I dag blir det omkring 50 stopp per match, och det får provas fram vad som är lagom.
- Efteråt: resultat, bästa valet i repris och en sak att tänka på nästa match.

### Turnering

Åtta lag, tre gruppmatcher, semifinal och final. Lagen har olika spelstil och svårighetsgrad. De andra matcherna spelas av motorn i bakgrunden, så tabellen är på riktigt. Slutspelsmatcher avgörs med sudden death. Man kan spela klubbcupen eller VM. Märkena på tröjorna är egna, förenklade teckningar i `view3d/crests.ts`. Klubbarnas märken tillhör klubbarna.

### Din spelare

- **Level** 1–50 med titlar som Knatte, Junior, A-lagsspelare, Stjärna och Legend. Erfarenhet kommer från bra val, inte från speltid.
- **Fyra egenskaper:** skott, passning, spelsinne och försvar. De visar vilka sorters val barnet är bra på.
- **Upplåsning:** tröjfärger, nummer, klubbor, masker och målfirande.
- Level gör inte spelaren starkare i motorn. Motståndet blir svårare, men det är bättre val som vinner matcher.
- Flera profiler på samma iPad, för syskon och lagkamrater.

## 3. Teknisk lösning

### Uppdelning

```
app/
  index.html            träningsappen
  spel/index.html       spelet, egen startsida
  src/
    engine/             fysik och regler, delas av båda
      brain/            botarnas beslut: puckförare, stöd, försvar, målvakt
    view3d/             arena, figurer och märken, delas av båda
    game/               spelets regler, utan React
      levels/           en fil per värld, plus det som bygger upp lägena
      roles/            anfall, försvar och målvakt: val, betyg, råd och lektion
      chance.ts         provspelar ett val och räknar målchansen
      liveMatch.ts      klocka, frysningar, mål och resultat
      tournament.ts     grupp, slutspel och tabell
      progress.ts       profiler, stjärnor, level och sparande
    game-ui/            skärmarna
ipad/                   Xcode-projektet
```

`game/` testas i Vitest, precis som motorn. `game/` och `game-ui/` får inte importera från `editor/` eller `components/`. Undantaget är startuppställningarna, som hämtas från `editor/templates`.

### Var man bygger vidare

| Jag vill | Ändra här |
|---|---|
| Lägga till en bana eller ett läge | Världens fil i `game/levels/` |
| Lägga till ett försvarssätt | `STYLES` i `engine/brain/defence.ts` |
| Ändra hur medspelare gör sig spelbara | `engine/brain/support.ts` |
| Ändra stjärnor, råd eller förklaringar | Rollens fil i `game/roles/` |
| Lägga till en ny roll | En ny fil i `game/roles/`, som följer `Role` i `role.ts` |

Stjärnor sparas på banans `id`. Ändra aldrig ett `id` på en bana som har varit ute. Stjärnor från borttagna banor räknas fortfarande.

Testerna spelar igenom varje läge och kontrollerar att det finns ett bra och ett sämre val, och att den rekommenderade taktiken går att visa.

### Så betygsätts ett val

Vid frysningen kopieras läget. Varje rimligt val spelas upp många gånger med olika slumpfrö, och andelen mål blir värdet. I försvar räknas i stället hur sällan motståndarna gör mål. Stjärnorna sätts efter hur nära det bästa alternativet barnets val kommer.

- **Banor:** värdena räknas ut i förväg och kontrolleras i testerna.
- **Matcher:** räknas i en Web Worker medan spelet saktar in, så att bilden inte hackar.

### Ändringar i motorn

| Ändring | Varför |
|---|---|
| Slumptalets tillstånd sparas i `World` i stället för i en funktion | Läget måste gå att kopiera för provspelning |
| `cloneWorld` och en exporterad `startRound` | Provspela val och fortsätta en pågående match |
| Gemensam skottberäkning, flyttad ur `Rink3D.tsx` | Se nedan |
| Mottagaren skjuter direkt i öppet läge | Se nedan |
| Tekning och omstart efter mål | Pucken ligger kvar i målet i dag |
| Spelstil och svårighetsgrad för botar | Olika lag i turneringen |

**Två skottmodeller i dag.** Motorn räknar skott i två dimensioner. 3D-lägets skott har även höjd och egna räddningschanser. Om barnet pekar högt upp i krysset måste betyget och det som syns bygga på samma beräkning. Den läggs därför i motorn och används av båda.

**Botarna tvekar.** När mottagaren vid bortre stolpen får bestämma själv sjunker målchansen i läge 1 från 96 till 39 %. Då skulle spelet felaktigt säga att passningen var ganska dålig. Rättningen förbättrar även övningarna.

Alla ändringar ska lämna befintliga övningar oförändrade, utom den om direktskott som är avsiktlig. Före den första ändringen sparas dagens förlopp för alla övningar som jämförelse i testerna.

### 3D-vyn

`Rink3D.tsx` är i dag hopkopplad med redigerarens tillstånd. Arenan, figurerna och målen byggs redan av fristående funktioner. Uppbyggnad och uppdatering av scenen flyttas till en egen modul som både `Rink3D` och spelets nya `GameStage` använder. Resten av `Rink3D` lämnas i fred.

Små luckor är svåra att träffa med ett finger. Vid frysningen zoomar kameran in, och pekningen fäster vid närmaste rimliga lucka, spelare eller yta.

### iPad-appen

- `ipad/` är ett litet Swift-skal, två filer, som visar spelet i helskärm. Hela spelet följer med i appen och behöver inget nät. All spellogik är TypeScript.
- `make ipad` bygger spelet och öppnar Xcode, som installerar appen på en ansluten iPad.
- Med ett gratis Apple-ID slutar appen fungera efter sju dagar och måste installeras om. Med ett betalt utvecklarkonto håller den ett år. Ingen App Store behövs.
- Samma spel finns på `/spel/` i webbläsaren, vilket är snabbast när vi utvecklar.
- Framsteg sparas på iPaden. Inga konton, ingen reklam och ingen datainsamling.

### Den gamla iPaden bestämmer

Målet är en ungefär tio år gammal iPad med iPadOS 17.7.11. Den är vår referens, inte de nya modellerna.

- **Lägsta version är iPadOS 17.** Både webbygget och appen är inställda på det, och appen är provkörd i en simulator med iPadOS 17.5.
- **Två grafiklägen finns:** *full*, och *lätt* med lägre upplösning och utan skuggor.
- **2D är reserven** om inte ens *lätt* flyter. Reglerna i `game/` vet inget om hur det ritas. Vi bygger det bara om det behövs.
- **Hellre jämnt än snabbt.** Stabila 30 bilder per sekund räcker, eftersom motorn själv räknar i 30 steg per sekund.
- **Beräkningen har en tidsgräns.** Provspelningen börjar under inbromsningen och använder så många försök som hinns med.

## 4. Vad som är provat

| Prov | Resultat |
|---|---|
| Motorn i JavaScriptCore, Safaris JS-motor, på Mac | Alla 23 övningar går igenom utan fel |
| 5 minuter 5 mot 5 i JavaScriptCore | 2–3 s beräkning, alltså gott om marginal |
| 40 provspelningar av en 2 mot 1-situation | Cirka 0,5 s i JavaScriptCore |
| Sex simulerade 5-minutersmatcher, 5 mot 5 | 3–2, 4–5, 1–2, 2–2, 2–1, 4–4, längsta stiltje 7 s |
| Samma sak, 3 mot 3 på liten plan | 11–24 mål per match, för många |
| Samma frö i Chrome-motorn (Node) och JavaScriptCore | 5 mot 5 slutade olika, 3 mot 3 och 3 mot 2 lika |

Två följder för bygget:

- **Exakt samma förlopp kan inte garanteras på olika enheter.** Banorna får inte hänga på ett visst frö. Bästa valet måste vinna med minst 15 procentenheter, räknat över många frön, annars stoppas banan i testerna.
- **3 mot 3 behöver tätare försvar eller bättre målvakter** innan det blir en bra match.

Alla tider ovan är från en Mac. Spelet har körts på den gamla iPaden, men bildflytet hackade i en tidig version och är inte uppmätt där sedan dess.

## 5. Risker

| Risk | Hantering |
|---|---|
| 3D flyter dåligt på den gamla iPaden | Mät på iPaden i varv 1, grafiklägen och 2D som reserv |
| Betyget känns orättvist | Stjärnor för valet, marginalkrav på banorna och repris av det bästa valet |
| Det blir ett läxförhör | Låt en 10-åring prova efter varje varv |
| För många stopp i matcher | Frys bara när valen skiljer sig tydligt, med minsta tid mellan stopp |
| Motorändringar stör träningsappen | Referensförlopp för alla övningar i testerna |

## 6. Val som påverkar mest

1. **Barnet väljer och styr inte spelaren fritt.** Fri åkning skulle göra spelet mer likt NHL, men mindre om spelförståelse.
2. **Riktig app med TypeScript inuti.** Appen syns för sig i Skärmtid, och vi slipper skriva spelet två gånger.
3. **Hockey först.** Innebandy finns i motorn men väntar.
