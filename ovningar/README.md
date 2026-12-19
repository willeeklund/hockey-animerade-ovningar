# Övningsbank

Standardövningar som återanvänds i träningspassen. Varje fil är en övning (Scenario) i samma format som appen använder. Passen i `traningspass/` refererar till övningarna med `{ "ref": "<id>" }`, och kan ge dem ett annat namn eller en annan beskrivning för just det passet med `name` och `notes`. En hörnövning kan visas spegelvänd med `"mirror": true`.

Beskrivningen i en övning är allmän. Det som gäller en viss station, till exempel var den står och vilket nummer den har, skrivs i passet.

I appen finns övningarna under *Inbyggda pass – Övningsbank*, grupperade per plan. Starta om `npm run dev` efter att en ny fil har lagts till.

| Id | Namn | Plan | Innehåll | Används i |
|---|---|---|---|---|
| `1-mot-1-styr-kamp` | 1 mot 1: styr, kamp, gör mål | Hörn | F med puck och D runt varsin kon medurs, F runt tredje hindret, D med gap control längs sargen, 1 mot 1 till mål | 2026-12-01 |
| `2-mot-2-avlastare-horn` | 2 mot 2 med avlastare | Hörn | 2 mot 2 med en avlastare per lag, två mål mot varandra i hörnet | 2026-12-01, 2026-12-11 |
| `2-mot-2-med-avlastare` | Spel: 2 mot 2 med avlastare | Zonspel | 2 mot 2 med avlastare bakom målen, hela zonen | 2026-12-07 |
| `2-mot-2-passningsmatch` | 2 mot 2 passningsmatch | Hörn | 2 mot 2 utan mål, flest passningar inom laget | 2026-12-10 |
| `4-pass-avslut-1v1` | 4 passningar och avslut 1 mot 1 | Hörn | Fyra passningar, vändning runt däck, avslut och 1 mot 1 | 2026-12-10 |
| `baklangesakning` | Skridskoåkning: baklängesåkning | Mittzon | Baklängesåkning runt tre öar med kon, sarg och kon | 2026-12-07 |
| `fortnite` | Fortnite: sista man med puck | Hörn | Tävling i tekningscirkeln: skydda din puck och peta bort de andras | 2026-12-01, 2026-12-10 |
| `give-and-go-dack` | Give & go med däck och avslut | Hörn | Tre positioner som roterar: passa och gå, väggspel via sargen, vändning runt däck och avslut förbi en sargbit | 2026-12-14 |
| `give-and-go-uppspel` | Give & Go: uppspel grund | Zonspel | Give & go i uppspel, två speglade banor med back bakom mållinjen | 2026-12-07 |
| `kungens-kurva` | Kungens kurva | Mittzon | Ett led mitt för målet. F1 åker moturs (högerfattad) eller medurs (vänsterfattad) runt målet, fintar mål köksvägen så att målvakten går över och passar parallellt med mållinjen till F2, som följer med åt samma håll i en lugn vid båge och får öppet mål | 2026-12-19 |
| `passningar-och-vanda` | Passningar och vända | Hörn | Passningar och vändningar med väggspel runt hinder, avslut | 2026-12-10 |
| `passningar-runt-hinder` | Passningar runt hinder | Mittzon | Fyra par med ett hinder emellan: den som åker tar emot och passar tillbaka på var sida om hindret i ett U, roller byts efter fjärde passningen | 2026-12-11 |
| `passningar-ta-emot-kontroll` | Passningar, ta emot, kontroll, gör mål | Mittzon | Passningskedja med mottagning baklänges och i fart, passningar i farten, avslut | 2026-12-01 |
| `pollys-corner` | Pollys corner | Zonspel | Pollys corner: passningar med tränaren, vändningar runt däck och skott | 2026-12-10 |
| `skridsko-slalom-koner` | Skridskoövning: slalom med puck | Zonspel | Två köer åker slalom med puck genom var sin rad med sex koner och tillbaka på utsidan | 2026-12-11 |
| `skydda-puck-1v1` | Skydda puck 1 mot 1 | Mittzon | F skyddar pucken runt sitt lilla mål, D pressar, 1 mot 1 mot två små mål | 2026-12-11 |
| `start-tavling-bakat` | Start tävling: fram, bakåt och vinn pucken | Hörn | Två spelare åker fram, vänder och åker baklänges tillbaka, tränaren spelar in en puck och den som vinner den skjuter | 2026-12-11 |
| `styrspel-1v1` | Styrspel 1 mot 1 | Hörn | F med puck och D åker moturs runt varsin kon och går ut åt samma håll, F försöker komma förbi och D stoppar | 2026-12-14 |
| `teknik-kontroll-bana-1` | Teknik och kontroll: bana 1 | Mittzon | Halva mittzonen: runt däck, slalom förbi koner och klubba, runt hinder och sargbit, skott | 2026-12-14 |
| `teknik-kontroll-bana-2` | Teknik och kontroll: bana 2 | Mittzon | Halva mittzonen: slalom mellan tre däck, sargbitar vid sidan, runt hinder och sargbit, skott | 2026-12-14 |
| `zonspel-3-mot-3` | Zonspel 3 mot 3 med målvakt | Zonspel | Vanligt spel 3 mot 3 tvärs över zonen med en målvakt i varje mål | 2026-12-19 |
| `zon-1v1-angling` | Zonspel 1 mot 1 - angling | Zonspel | Zonspel 1 mot 1 där försvararen anglar mot sargen | zonspel-1-mot-1 |
| `zon-1v1` | Zonspel 1 mot 1 | Zonspel | Zonspel 1 mot 1 rakt på mål | zonspel-1-mot-1 |
