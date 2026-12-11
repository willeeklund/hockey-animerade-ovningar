# Ritsymboler

Ritningarna görs oftast i Ice Hockey Systems (IHS) ritverktyg och följer de vanliga beteckningarna. Källor: [Reading Ice Hockey Diagrams](https://learn-ice-hockey.com/reading-diagrams/reading_ice_hockey_diagrams/), [Hockey drill diagram symbols explained](https://benchiq.org/guides/hockey-drill-diagram-symbols), [ClickPlays](https://clickplays.com/sports/ice-hockey).

| Symbol | Betyder | I appen |
|---|---|---|
| Heldragen linje med pil | Åkning framlänges utan puck | `skate` |
| Vågig linje | Åkning framlänges med puck | `skate` medan spelaren har pucken |
| Rad av små bågar ( ( ( | Åkning baklänges utan puck | `backward` |
| Bågar med en prick i | Baklänges med puck | `backward` medan spelaren har pucken |
| Streckad linje | Passning, från där linjen börjar till där den slutar | `pass`, timad så att mottagaren är på plats |
| Dubbel linje | Skott | `shoot` med `goalId` och eventuellt `aim` |
| Två korta tvärstreck ⊥ | Stopp | Kort `wait` (0,1–0,3 s), men bara precis där tecknet står |
| Liten vinkel ⌐ eller ^ i slutet av en linje | Pilspets eller vändning (pivot) | Byte mellan framlänges och baklänges |
| Tjockt svart streck mellan två spelare som passar | Hinder (klubba eller sargbit på isen). Fråga hur det används: passningar vid sidan om i ett U (2026-12-11) eller lyftpassningar över | Sargbit (`divider`), och `pas(..., lift=True)` för lyft |
| Rött mål (två bågar och ett rakt streck) | Mål. Den raka sidan är öppningen, den rundade sidan är nätet | `goal` med `angle` åt den raka sidans håll. Två små mål står ofta mot varandra |
| Små svarta prickar | Puckar | Puckar, reservpuckar i högar |
| Ring med X | Spelare i en tävling eller ett spel | Spelare |

Läs alltid:
- **Riktningen** på varje varv, medurs eller moturs. Pilspetsen eller vändningstecknet visar var varvet slutar.
- **Var linjetypen byter.** Där en heldragen linje blir vågig tar spelaren emot pucken. Där en vågig linje slutar och en streckad börjar slås passningen.
- **Vilken passning som tas emot var.** Ofta går flera streckade linjer från samma passare. Följ varje linje till sin pilspets.
- **Två linjer som startar i samma kö** brukar vara samma spelares två moment efter varandra. Följ pilarna.

Röda siffror i hörnen är stationsnummer. Gula siffror vid köerna brukar vara positioner eller grupper inom stationen.
