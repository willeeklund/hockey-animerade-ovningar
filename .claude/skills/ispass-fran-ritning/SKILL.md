---
name: ispass-fran-ritning
description: Gör ett nytt träningspass i appen från en ritning av ett ispass (bild eller länk till en plan), med animerade övningar som har rätt timing och spelförståelse, återanvänder övningar från övningsbanken och får en översikt på helplan med stationsnumren. Använd när användaren laddar upp eller länkar en ritning av en träning, ber om ett nytt ispass, eller vill lägga in en ritad övning.
---

# Ispass från ritning

Målet är ett pass som tränaren känner igen direkt. Varje övning ska åka, passa och vända precis där ritningen visar, i ett tempo som känns som riktig hockey. Användaren är ungdomstränare för 10–12-åringar och granskar timing och spelförståelse noga. Allt användaren ser skrivs på svenska.

## Arbetsgång

1. **Läs ritningen.** Läs bilden med Read. Beskär och förstora varje station med Pillow (lägg en venv i scratchpad) och läs utsnitten. Skriv upp för varje station:
   - nummer och vilken del av isen den står på (se [koordinater.md](references/koordinater.md))
   - spelare med etiketter och kö-ordning
   - koner, sargbitar och mål
   - varje linje med typ, riktning, start och slut, enligt [notation.md](references/notation.md)
   - åt vilket håll varje varv går, medurs eller moturs
   - var varje passning slås, var den tas emot och om mottagaren åker framlänges eller baklänges

   Osäker på en symbol? Sök upp den och ange källan.
2. **Leta i övningsbanken.** Läs `ovningar/README.md`. Om en station är en övning vi redan har kört refererar passet till den med `{"ref": "<id>"}`. Bygg inte om den. Om ritningen är en variant (annan plan, annan bana eller annan poäng) gör du en ny övning med ett eget id.
3. **Välj plan per station.**
   - `corner` (Hörn, 15 × 20,5 m) när övningen använder ett hörn eller en halv zon.
   - `zone` när den använder hela zonen.
   - `neutral` (Mittzon) när den står mellan blålinjerna.
   - `full` för helplan.
   
   Rita i samma orientering som ritningen. Det är en rotation, aldrig en spegling, så att medurs förblir medurs. Hörnövningar i hörnen på andra sidan visas med spegelknappen och i översikten.
4. **Bygg varje ny övning** med ett generatorskript i scratchpad som använder [scripts/drill.py](scripts/drill.py). `calibrate()` ger avbildningen från bildpixlar till planens koordinater. Sätt ut referenspunkter för koner, mål och tekningsprickar. Spara med `save_exercise()` till `ovningar/<id>.json`.
5. **Iterera själv, minst två varv, innan användaren får se något.** Följ [Kontrollera timingen](#kontrollera-timingen) och gå igenom checklistan nedan punkt för punkt. Jämför med utsnittet av ritningen. Justera och kör igen.
6. **Bygg passet** med `save_pass()` till `traningspass/<datum>.json`:
   - referenser till övningarna i stationsordning
   - `stations` för översikten
   - passets beskrivning: vad varje station tränar och var den står
7. **Kontrollera i webbläsaren.**
   - Starta en egen server: `npx vite --port 5199 --strictPort` i `app`, i bakgrunden. Användarens server på 5174 rör du aldrig.
   - Öppna `#!/pass/egna/<datum>/ovning/1`, som är översikten, och jämför den med hela ritningen.
   - Titta sedan på varje övning med Visa linjer på och ta skärmbilder vid nyckelögonblicken.
   - Stoppa servern och stäng flikarna när du är klar.
8. **Kör klart.**
   - `npx tsc -b` och `npx vitest run` i `app`. `library.test.ts` kontrollerar att alla referenser finns och att varje övning går att köra.
   - Uppdatera `ovningar/README.md` och `traningspass/README.md`.
   - Svara med vad varje station tränar och hur du tolkade ritningen. Nämn osäkerheter och avvikelser från ritningen. Avsluta med förslag på commit-meddelanden. Gör aldrig git add, commit eller push själv.

## Checklista: det här kollar tränaren

Alla punkter kommer från tränarens egen feedback. Gå igenom dem för varje övning innan den visas.

- **Varven åt rätt håll.** Läs om varje varv går medurs eller moturs på ritningen, och kontrollera det i appen. Skärmens y pekar nedåt. Använd `lap(..., clockwise=True)` och titta med Visa linjer.
- **Rätt ordning på momenten.** Exempel: först ett varv runt sin egen kon, sedan runt det tredje hindret, och först därefter 1 mot 1. Rollerna (anfallare, försvarare) gäller från det läge ritningen visar.
- **Passa där ritningen visar, och inte håll pucken för länge.** Passningen slås där den streckade linjen börjar och tas emot där den slutar. Spelaren åker inte längre med pucken än den vågiga linjen.
- **Inget stopp före passningen** om ritningen inte har ett stopptecken precis där. Spelaren passar i farten och fortsätter direkt. Med ett stopptecken ska stoppet vara kort.
- **Ta emot i rörelse.** Ingen ska stå still och vänta på pucken. Passaren slår passningen så att pucken kommer när mottagaren når punkten på ritningen. Passningen leder mottagaren. `wait untilPuck` är bara en reserv. Kontrollera i tidslinjen att mottagaren rör sig vid mottagningen.
- **Tempo.** Framlänges i `fast`, baklänges i `normal` och `slow` bara för medvetet lugna moment, till exempel en kö som flyttar fram. En övning som känns seg är fel, även om banan stämmer.
- **Spela tillbaka så tidigt det går** när ritningen visar en väggpassning, till exempel direkt efter att spelaren rundat hindret. Då hinner returen komma medan spelaren fortfarande åker framåt.
- **Gap control för försvarare.**
  - Backen är på plats när anfallaren kommer ut ur sista svängen.
  - Backen ligger 1,5–2 m från anfallaren, på insidan, mellan anfallaren och mål.
  - Backen åker baklänges i samma fart och styr ut mot sargen.
  - Ett avstånd på 4 m är för långt.
- **Spelförståelse framför allt.** Fråga dig vad tränaren vill att barnen ska lära sig. Övningen ska visa just det: mottagning i alla lägen, vändningar, gap control, huvudet uppe, 3 mot 2 med avlastare och så vidare. Visa gärna både lyckat och misslyckat utfall i två repetitioner.
- **Tränaren står still** om ritningen inte visar något annat. En ny puck hämtar tränaren med en kort skate som slutar vid en reservpuck.
- **Köer och returer.**
  - Nästa spelare startar när ritningen säger det.
  - Returvägar korsar inte nästa par och går inte genom tränaren.
  - Varje spelare får en egen plats i kön.
  - Ingen kommer närmare än cirka 1,2 m någon annan, utom i närkamp.
- **Etiketter och färger som på ritningen**, till exempel F1, D1, Co och G. Appen har ingen vit lagfärg. Välj en annan färg och skriv det i beskrivningen.
- **Beskrivningen** har uppställning, numrerade steg, Syfte och Fokus för 10-åringar. I övningsbanken är beskrivningen allmän, utan stationsnummer. Det stationsspecifika skrivs i passet.

## Kontrollera timingen

`app/scripts/inspect.test.ts` skriver ut tidslinjen för en övning. Kör det i `app`:

```bash
FILE=../ovningar/<id>.json IDS=f1,d1 STEP=0.5 PAIRS="f1,d1,5,9" \
  npx vitest run scripts/inspect.test.ts --disableConsoleIntercept 2>&1 | grep -vE "^\s*$|RUN|Test|Start|Duration"
```

Variabler:

| Variabel | Betydelse |
|---|---|
| `FILE` | En övning, eller ett pass tillsammans med `EX=<id eller index>` |
| `IDS` | Spelarna som visas |
| `STEP`, `FROM`, `TO` | Tidssteg och tidsfönster i sekunder |
| `PUCKS=1` | Visar puckarna |
| `PAIRS="a,b,från,till;..."` | Minsta avstånd mellan två spelare inom tidsfönstret |

Händelserna (pass, pickup, steal, shot, goal) visas med tid och plats. Jämför platserna med ritningen. Ett `q` efter en position betyder att spelaren står på bänken (kö) och är osynlig för motståndare.

Läs [motor.md](references/motor.md) innan du skriptar närkamper, köer eller flera puckar. Där finns motorns fallgropar.

## Översikt på helplan

Ett pass från en ritning ska ha `stations` med en placering per station. Appen bygger då en första övning, "Översikt: alla stationer". Den visar alla stationers uppställning på helplan med stationsnumret i rött, som på ritningen. Areor, automatisk spegling och etikettplacering beskrivs i [koordinater.md](references/koordinater.md). Samma övning kan stå på flera stationer, till exempel station 1 och 5. Varje station ska då också finnas i övningslistan, med en egen referens:

```json
{ "ref": "1-mot-1-styr-kamp", "id": "1-mot-1-styr-kamp-station-1", "mirror": true, "name": "1 mot 1: styr, kamp, gör mål (station 1)" }
```

Om två referenser pekar på samma övning måste de ha olika `id`, och stationens `exercise` pekar på det id:t. `mirror` sätter `settings.mirror` på övningen.

Hörnplanen har alltid sargen till höger och nedtill. Övningen i banken ritas därför som hörnet där ritningen har den orienteringen, och hörnet på andra sidan samma ände får `mirror: true`. Spegelvändningen gäller bara visningen i 2D, och simuleringen körs på samma data. I översikten speglas hörnen utifrån `area` och inte utifrån `settings.mirror`.

## Filer

| Fil | Innehåll |
|---|---|
| `ovningar/<id>.json` | En övning (Scenario) i övningsbanken |
| `ovningar/README.md` | Index över övningsbanken |
| `traningspass/<slug>.json` | Ett pass med `scenarios` (referenser eller hela övningar) och `stations` |
| `traningspass/README.md` | Tabell över passen |
| `app/src/editor/library.ts` | Löser upp referenser och bygger översikten via `overview.ts` |

Övningsbanken visas också i appen under *Inbyggda pass – Övningsbank*, grupperad per plan. Nya filer kräver omstart av vite (eager glob).
