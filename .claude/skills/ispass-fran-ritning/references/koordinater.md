# Planer och koordinater

Alla mått är i meter. Skärmens y pekar nedåt, så medurs på skärmen betyder ökande vinkel. Värdena kommer från `app/src/model/rink.ts`.

| Plan (`settings.layout`) | x | y | Sarg | Öppet | Standardmål |
|---|---|---|---|---|---|
| `full` (helplan) | ±30 längs isen | ±15 | runt om | – | mållinjer x = ±26 |
| `zone` (zonspel) | ±15 tvärs över isen | ±10,25, sargen nedtill (y = +10,25) | sidor och nederkant | överkant (blålinjen) | – |
| `corner` (hörn) | ±7,5 | ±10,25 | höger sida och nederkant, rundat hörn nere till höger | överkant och vänster (mot isens mitt) | (−4, 6,25), riktat uppåt |
| `neutral` (mittzon) | ±8,75 längs isen | ±15 | överkant och nederkant | vänster och höger (blålinjerna) | inga |

- **Hörnet** är högra halvan av en zon: hörn-x = zon-x − 7,5. Målet står 4 m från mitten, så att hörnet bredvid kan ha ett eget mål.
- **Två mål mot varandra** i samma övning måste ha olika x. Motorn avgör målets sida med `pos.x < 0` när målet inte pekar längs x. Förskjut dem cirka 0,6 m åt var sitt håll.
- **Mål:** `angle` är riktningen målet öppnar sig åt. −π/2 betyder att målet öppnar uppåt.

## Från bild till plan

Rotera ritningen så att stationens plan hamnar i appens orientering:
- **zone och corner:** sargen bakom mål nedåt
- **neutral:** blålinjerna till vänster och höger

Använd `calibrate()` i `scripts/drill.py` med tre eller fyra referenspunkter som syns tydligt i bilden. Bra referenser är koner, mål, tekningsprickar och cirkelns mitt. Funktionen roterar och skalar men speglar aldrig.

Kontrollera skalan: en tekningscirkel har radien 4,5 m.

## Stationer i översikten (`stations` i passfilen)

```json
"stations": [
  { "station": "1", "exercise": "1-mot-1-styr-kamp", "area": "topLeft" },
  { "station": "2", "exercise": "baklangesakning", "area": "neutral", "label": { "x": 1.6, "y": -13 } }
]
```

- `exercise` är id:t på en övning i passet.
- `area` är en av:

| `area` | Del av isen | Etikettens standardplats |
|---|---|---|
| `topLeft` | Övre vänstra hörnet | (−24,5, −12,4) |
| `bottomLeft` | Nedre vänstra hörnet | (−24,5, 12,4) |
| `topRight` | Övre högra hörnet | (24,5, −12,4) |
| `bottomRight` | Nedre högra hörnet | (24,5, 12,4) |
| `leftZone` | Hela vänstra zonen | (−11,5, 12,6) |
| `rightZone` | Hela högra zonen | (11,5, 12,6) |
| `neutral` | Mittzonen | (−4, −12,6) |
| `full` | Helplan | (0, −12,6) |

Så placeras de olika planerna:
- **Hörn i `topLeft` och `bottomRight`** speglas automatiskt i översikten, eftersom hörnet på andra sidan av samma ände är en spegelbild. Lägg till `"mirror": true` om ritningen visar den andra varianten.
- **Zon i ändarna:** sargen bakom mål vänds mot isens ände. Zonens x blir isens y.
- **Zon i `neutral`:** roteras ett kvarts varv. Det fungerar bara om övningen ryms inom ±9,5 m längs isen. Bygg hellre övningen på Mittzon-planen.
- **Hörn i `neutral`:** hörnets sarg nedtill hamnar mot nedre sargen.
- **`offset`** flyttar stationen, till exempel `{ "x": 1, "y": 0 }`.
- **`label`** flyttar stationsnumret. Lägg det där ritningen har det, och så att det inte täcker en kon eller ett mål.
