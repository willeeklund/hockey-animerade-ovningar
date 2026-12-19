# Egna träningspass

JSON-filerna här byggs in i appen och visas under *Inbyggda pass – Egna pass* i panelen Träningspass. Filnamnet blir passets adress, till exempel `#!/pass/egna/zonspel-1-mot-1`. Starta om `npm run dev` efter att en ny fil har lagts till.

Ett pass har ett namn, en beskrivning och en lista `scenarios`. Varje post är antingen en referens till en övning i övningsbanken (`ovningar/`), `{ "ref": "<id>" }`, eller en hel övning i samma format som när man exporterar ett pass från appen (Träningspass → Exportera). En referens kan få ett eget namn och en egen beskrivning med `name` och `notes`. Med `"mirror": true` visas en hörnövning spegelvänd, för hörnet på andra sidan. Om samma övning finns två gånger i passet behöver referenserna olika `id`.

Ett pass från en ritning har också `stations`. Då visar appen först en översikt på helplan med alla stationers uppställning och stationsnumren som på ritningen. Placeringarna beskrivs i skillen `.claude/skills/ispass-fran-ritning`.

| Fil | Pass |
|---|---|
| zonspel-1-mot-1.json | 1 mot 1 med angling: zonspel 1 mot 1, först rakt på mål och sedan med angling |
| stoppa-frilagen.json | Stoppa frilägena: tre försvarsuppdrag (1 mot 1, 2 mot 1, 2 mot 2) där röda saknar instruktioner från start och ska få en taktik som stoppar blå |
| 2026-12-19.json | 2026-12-19: översikt och tre stationer. Zonspel 3 mot 3 med målvakt i båda zonerna (station 1 och 3) och Kungens kurva med fint köksvägen och pass till fria F2 i mittzonen (station 2) |
| 2026-12-14-del-1.json | 2026-12-14: översikt och sex stationer. Give & go med däck och avslut (station 1 och 6, hörn), två teknikbanor för puckkontroll (station 2 och 3, mittzon) och styrspel 1 mot 1 (station 4 och 5, hörn) |
| 2026-12-11.json | 2026-12-11: översikt och fem stationer. passningar runt hinder i ett U (station 1, mittzon), skridskoövning med puck i slalom runt koner (station 2, zon), skydda puck 1 mot 1 med två små mål (station 3, mittzon), 2 mot 2 med avlastare (station 4, hörn) och start tävling fram, bakåt och vinn pucken (station 5, hörn) |
| 2026-12-10.json | 2026-12-10: översikt och fem övningar. 4 passningar och avslut 1 mot 1, passningar och vända med väggspel runt hinder, 2 mot 2 passningsmatch och Fortnite med puckvinnande i tekningscirkeln (alla fyra i ett hörn), samt Pollys corner (zonspel) med vändningar runt däck och skott |
| 2026-12-07.json | 2026-12-07: översikt och tre stationer. Give & Go uppspel grund med två speglade banor och rotation, baklängesåkning runt tre öar med sarg och koner (mittzon), och 2 mot 2 med avlastare bakom målen |
| 2026-12-01.json | 2026-12-01: översikt och stationsträning. 1 mot 1 styr, kamp, gör mål (station 1 och 5, hörn), passningar, ta emot, kontroll och avslut (station 2, mittzon), 2 mot 2 med avlastare (station 3, hörn) och tävlingen sista man med puck (station 4, hörn) |
