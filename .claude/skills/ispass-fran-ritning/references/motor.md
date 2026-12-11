# Motorns fallgropar

Det här har gått fel tidigare. Koden finns i `app/src/engine/`.

- **Farter:** slow 3,2 m/s, normal 5,6 m/s och fast 7,6 m/s.
- **Passningar leder mottagaren.** Passningen siktar på var mottagaren är när pucken kommer fram, utifrån mottagarens fart. Tima passarens `wait` så att mottagaren når punkten på ritningen när pucken kommer. Läs pickup-platsen i tidslinjen.
- **`wait untilPuck`** väntar tills spelaren har pucken eller tiden gått ut. Spelaren åker mot en inkommande passning. Om passaren är för sen står mottagaren still, och det är fel.
- **Lösa puckar plockas upp** av den som åker förbi dem. En passning som slås för tidigt tas därför emot tidigare på banan än tänkt.
- **Köspelare** (`idle`) sitter på bänken, osynliga för motståndare, under varje vanlig `wait` (inte `untilPuck`). De ritas bleka. Ska en köspelare synas för en motståndare medan den väntar, till exempel för att bli petad, använd en långsam skate i stället för `wait`.
- **`knockAway`:** den som tappar pucken går vidare till nästa del av sin skate. Slutar den skaten i en lång `wait` hamnar spelaren på bänken och fryser. Lägg returvägen som nästa skate.
- **`poke`:**
  - ger upp efter cirka 4 s
  - fungerar bara mot spelare på isen, inte mot dem som sitter på bänken
  - `awayFrom` styr åt vilket håll pucken petas
- **Lyftpassning:** en passning med `lift: true` (`pas(..., lift=True)`) går över sargbitar i stället för att studsa. Utan `lift` studsar pucken mot en sargbit.
- **`play`** låter spelaren spela fritt i N sekunder. `keepPuck` gör att spelaren behåller pucken i stället för att passa.
- **`mark`** tar aldrig slut. Lägg det sist.
- **Skott:** `aim` är sidled i meter från målets mitt. Målet är ±0,9 m. Använd det när en scriptad avslutning ska bli mål eller räddning. Kontrollera utfallet i tidslinjen.
- **Mål avslutar simuleringen** om det inte finns reservpuckar. Lägg reservpuckar (`spare`) i en hög om övningen ska fortsätta.
- **Tränaren** (roll C) räknas inte som spelare eller motståndare. En skate som slutar inom 1,5 m från en reservpuck plockar upp den, och så hämtar tränaren en ny puck.
- **Avlastare** (`support: true`) håller sin plats, glider i sidled och spelar till spelarna ute på isen. Används de inte av sig själva, scripta en passning till avlastaren.
- **`autonomous: true`** gör att spelare utan instruktioner spelar själva. Det används i spel som 2 mot 2. I en drill med bara scriptade spelare spelar det ingen roll, men inga spelare ska stå utan instruktioner om de inte ska spela själva.
- **Nya filer i `ovningar/` eller `traningspass/`** kräver omstart av vite.
- **Tillfälliga testfiler i `app/src`** som använder `node:fs` får `tsc -b` att fallera. Använd `app/scripts/inspect.test.ts`, som ligger utanför `src`.
