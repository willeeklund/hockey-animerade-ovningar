# Animerade hockey övningar

Animerade hockeyövningar är ett verktyg för att skapa animerade hockeyövningar. Tränaren ritar upp en övning eller ett spelscenario i 2D och ser sedan hur spelarna rör sig när det spelas upp.

Spelarna kan antingen följa de rörelser tränaren ritar eller agera själva som autonoma botar. Botarna följer rimliga hockeyregler utifrån medspelare, motståndare och var pucken är.

https://willeeklund.github.io/hockey-animerade-ovningar/

## Funktioner

- **Spelyta:** hel rink i IIHF-mått (60 × 30 m) eller zonspel, där man spelar på bredden i en zon med burarna mot varandra. Zonspelsplanen är 30 × 20,5 m och slutar två meter före blålinjen. Burarna står i höjd med tekningscirklarnas mitt, 3 m från sargen.
- **Objekt:** spelare för två lag, målvakter, puckar, koner, målburar och skumsarg (2 m långa bitar som delar av isen; spelarna åker runt och puckar studsar mot dem).
- **Målburar:** ställ ut extra målburar var som helst med verktyget Målbur. Markera en målbur, även de vanliga, för att flytta den, vrida den 90° eller ta bort den (knappen eller Delete). Ett lag anfaller målburarna på sin anfallssida.
- **Instruktioner:** rita åkvägar (lugnt, normalt eller fullt tempo), passningar och skott. I JSON finns dessutom *vänta på pucken* (`wait` med `untilPuck`), *spela fritt* (`play`, spelaren beter sig som en bot i ett visst antal sekunder) och *lägg undan pucken* (`drop`, pucken blir en reservpuck). De används av de inbyggda övningarna. Linjerna ritas enligt hockeystandard: vågig linje med puck, streckad för pass och dubbel för skott.
- **Autonoma botar:**
  - Puckföraren söker mål, skjuter eller passar.
  - Har laget ingen målbur att anfalla blir det passningsmatch: laget håller pucken inom laget, spelarna utan puck söker en ledig stor yta och puckföraren passar en fri lagkamrat. Motståndarna pressar puckföraren och stänger passningsvägarna.
  - Medspelarna stöttar.
  - Försvararna pressar och täcker.
  - Målvakten följer pucken.
  - Alla åker runt koner.
  - Alla följer offsideregeln (utom i övningar med `offside: false`, till exempel uppvärmningar): spelare utan puck väntar vid offensiv blålinje och anpassar farten efter puckföraren tills pucken har passerat linjen. Hamnar någon ändå offside visas det på tidslinjen.
- **Markering:** ange att en spelare ska markera en motståndare. Markeraren följer sin spelare på målsidan med lagom avstånd (gap control), både när du flyttar motståndaren i ritläget och när övningen spelas upp. Principerna beskrivs i [MARKERING.md](MARKERING.md).
- **Huvudperson:** välj en spelare som scenens huvudperson. Den får en guldring och en guldfärgad svans, så att genomgången kan följa just den spelarens resa.
- **Rundor:** pausa mitt i ett förlopp och ge nästa runda instruktioner utifrån läget just då. En runda kan byta lagens anfallsriktning, till exempel när försvararna vinner pucken och blir anfallare mot samma mål.
- **Tränare och kö:** en tränare (T) står still, tar bara emot pass som är riktade till honom och passar när du ritar det. Spelare som står i kö syns blekta och deltar inte i förloppet. En köspelare som har instruktioner står blekt i kön så länge den väntar, och botarna låter den vara. När väntan är slut kliver den in i övningen, och en ny väntan skickar den tillbaka till kön. Köspelare kan ha en egen puck med sig i kön. Den syns inte för botarna förrän spelaren kliver in. Puckar som är markerade som reservpuckar (`spare`) ligger kvar tills en spelare åker dit enligt sin instruktion och plockar upp en, eller tills en tränare utan puck tar en ur högen bredvid sig.
- **Beskrivning:** varje scenario kan ha en text om syfte och upplägg. I helskärm visas namnet uppe till vänster, och beskrivningen fälls ut med ⓘ.
- **Uppspelning:** spela, pausa, spola och ändra hastighet. Pass, skott, räddningar och mål markeras på tidslinjen, och spåren visar hur spelarna har åkt.
- **Trimma slutet:** dra den röda markeringen ⟧ i slutet av tidslinjen åt vänster för att korta scenen, eller förbi slutet åt höger för att förlänga den (ungefär en sekund per 20 pixlar, högst 30 s åt gången). Du kan också pausa och trycka ✂ Sluta här. Scenen stannar vid slutet och startar om från början när du trycker play igen.
- **3D-läge:** knappen **3D** uppe till höger visar övningen i en hockeyarena med spelare i lagens tröjfärger. Tidslinjen, play och spolning fungerar som i 2D. Tre vyer: *Översikt* (snett uppifrån, dra för att vrida och scrolla för att zooma), *Skytten* (från puckföraren mot målet) och *Målvakten* (från målvaktens mask, med en liten bild av hur skytten ser målet). I målet lyser det grönt där pucken får plats förbi målvakten, och en mätare visar hur många procent av målet skytten ser. Flyttar man målvakten ändras siffran direkt, och en coach säger om han står för djupt eller bra, uppmuntrar honom att gå ut och säger om han står mitt i vinkeln. Med *Frys före skott* pausar uppspelningen precis före varje skott. Trycker man sedan S väljer skytten själv: skjuter direkt mot ett stort hål, åker runt en målvakt som står långt ute eller chansar. Utfallet beror på var målvakten står och om han hinner tillbaka. Räddningar och mål räknas, och det finns ljud som går att stänga av. Saknar övningen målvakt läggs en tillfällig in när man flyttar målvakten.
- **Spara och dela:** spara i webbläsaren eller exportera och importera som JSON.
- **Träningspass och helskärm:** sätt ihop dagens övningar i en lista och visa dem i helskärm för spelarna. I helskärm fyller planen hela skärmen, och play/paus, börja om och tidslinjen ligger i en smal genomskinlig list ovanpå. Under uppspelning tonas kontrollerna bort efter ett par sekunder, och på en telefon i liggande läge redan en halv sekund efter play. Ett tryck var som helst tar tillbaka dem utan att pausa. Syns kontrollerna pausar ett tryck på planen. På telefon (smal eller låg skärm) döljs verktygen. Kvar blir en smal list med val av pass, val av övning och knappen ⛶ Helskärm. Läget är anpassat för telefon i liggande läge och tar hänsyn till notch och webbläsarlister. På iPhone tillåter iOS inte webbsidor att gå in i helskärm, i någon webbläsare. Det fungerar bara för video och på iPad. Lägg i stället till sidan på hemskärmen (Dela → Lägg till på hemskärmen) och öppna den därifrån. Då körs den som en webbapp utan adressfält. Appen har ett manifest och en ikon för detta. Saknar webbläsaren stöd för helskärm visas ett tips om detta i helskärmsläget, och tipset går att stänga. Bläddra mellan övningarna med väljaren uppe till höger eller med piltangenterna. Ett helt pass kan exporteras och importeras som JSON.
- **Inbyggda träningspass:** i panelen Träningspass väljer man mellan sitt eget pass och inbyggda pass, till exempel gruppernas pass från BU2-kursen. Ett inbyggt pass kan visas i helskärm direkt eller kopieras till det egna passet för att ändras. Övningarna och de inskannade förlagorna finns i [`hockey-BU2-ovningar`](hockey-BU2-ovningar/README.md). Egna inbyggda pass ligger som JSON-filer i [`traningspass`](traningspass/README.md) och visas under *Egna pass*.
- **Länkar och Dela:** adressen visar vilket inbyggt pass, vilken övning eller mall och om helskärm är vald. Knappen **Dela** finns i verktygsfältet och uppe till höger i helskärm. Den ger en länk till det du tittar på, och du väljer om den ska öppnas direkt i helskärm. Är övningen ändrad eller din egen packas hela övningen, eller i helskärm hela passet, in i länken, så att mottagaren ser exakt samma sak.
  - `#!/pass/bu2/grupp2` väljer passet.
  - `#!/pass/bu2/grupp2/ovning/3` öppnar passets tredje övning.
  - `#!/pass/egna/2026-12-01/oversikt` öppnar översikten för ett pass som har stationer. Översikten räknas inte som en övning, så `ovning/1` är alltid den första övningen.
  - `#!/pass/bu2/grupp2/helskarm` visar passet i helskärm från första övningen.
  - `#!/pass/bu2/grupp2/ovning/3/helskarm` visar passet i helskärm från tredje övningen.
  - `#!/mall/2v1` öppnar en mall, med `/helskarm` direkt i helskärm.
  - `#!/data/…` innehåller en eller flera övningar och skapas av Dela. Ett delat pass med flera övningar visas som *Delat pass* i panelen Träningspass, och mottagaren kan kopiera det till sitt eget pass.

  I Dela väljer du om länken gäller **Övningen** eller **Hela passet**. Knappen 🔗 Dela passet i panelen Träningspass väljer hela passet direkt. Innehållet komprimeras (deflate) och koordinaterna avrundas till centimeter. Ett pass med fem övningar blir ungefär 3 000 tecken, och alla 24 BU2-övningar i ett pass ungefär 10 000 tecken. Allt efter `#` skickas aldrig till servern, så webbläsarens gräns är den enda tekniska gränsen (Chrome klarar 2 MB). Däremot kan chattar, sms och e-post korta av eller bryta långa länkar, så Dela varnar när länken är längre än 4 000 tecken.

  Webbläsaren tillåter inte äkta helskärm förrän sidan har fått ett klick. Länken öppnar därför helskärmsläget i fönstret, och första klicket gör det till äkta helskärm.
- **Mallar**, ordnade efter spelyta:
  - *Hel rink:* tom rink, 2 mot 1, 3 mot 2, 1 mot 1 med gap control, uppspel mot forechecking, 5 mot 5, powerplay 5 mot 4, markering 3 mot 3 och konslalom.
  - *Zonspel:* tom zon, 1 mot 1, 2 mot 2, 3 mot 2 (överläge) och 3 mot 3.

## Kortkommandon

| Tangent | Funktion |
|---|---|
| Mellanslag | Starta / pausa |
| V | Välj / flytta |
| Å | Åk |
| P | Passa |
| S | Skjut |
| K | Kon |
| M | Markera |
| Delete | Ta bort vald spelare (i runda 1 före start) |
| R | Börja om från början |
| Cmd/Ctrl + Z | Ångra (Shift för gör om) |
| Esc | Avbryt och gå tillbaka till Välj |

I helskärmsläget:

| Tangent | Funktion |
|---|---|
| Mellanslag | Starta / pausa (eller klicka på planen) |
| R | Börja om |
| → / PageDown | Nästa övning i passet |
| ← / PageUp | Föregående övning i passet |
| Esc | Lämna helskärm |

I 3D-läget:

| Tangent | Funktion |
|---|---|
| A / D | Föregående / nästa vy (Översikt, Skytten, Målvakten) |
| 1 / 2 / 3 | Översikt / Skytten / Målvakten |
| ↑ / ↓ | Målvakten går närmare pucken / bakåt mot målet |
| ← / → | Målvakten tar ett steg åt vänster / höger (han tittar alltid mot pucken) |
| S | Skytten skjuter (eller åker runt) |
| Mellanslag | Starta / pausa, eller skjut när uppspelningen har frusit före ett skott |
| 0 | Målvakten tillbaka till sin plats i övningen |

## Lokal utvecklingsmiljö

### Förutsättningar

- **Node.js 24** eller senare, med npm. Versionen står i [`.nvmrc`](.nvmrc). Med [nvm](https://github.com/nvm-sh/nvm) räcker det att köra `nvm use` i projektroten.
- **Git**.

Kontrollera versionen:

```bash
node --version
```

### Första gången

Klona repot och installera beroendena:

```bash
git clone git@github.com:willeeklund/hockey-animerade-ovningar.git
```

```bash
cd hockey-animerade-ovningar/app
```

```bash
npm ci
```

`npm ci` installerar exakt de versioner som står i `package-lock.json`. Använd `npm install` när du vill lägga till eller uppdatera ett paket.

### Starta appen

Från repots rot:

```bash
make dev
```

`make dev` installerar beroendena först om de saknas eller om `package-lock.json` har ändrats. Står du i `app/` fungerar `npm run dev` också.

Öppna adressen som visas i terminalen, normalt http://localhost:5173. Sidan laddas om automatiskt när du sparar en fil.

### Kommandon

Alla kommandon körs i mappen `app/`.

| Kommando | Beskrivning |
|---|---|
| `npm run dev` | Startar utvecklingsservern med automatisk omladdning |
| `npm test` | Kör testerna för simuleringsmotorn (Vitest) |
| `npm run lint` | Kör lint (oxlint) |
| `npm run build` | Typkontrollerar och bygger en produktionsversion till `app/dist` |
| `npm run preview` | Visar det byggda resultatet lokalt, så som det kommer att se ut publicerat |

Kör gärna `npm run lint`, `npm test` och `npm run build` innan du pushar. Det är samma steg som körs i GitHub Actions.

## Hockeyspelet på iPad och iPhone

Spelet finns på `/spel/` i webbläsaren och som app för iPad och iPhone i `ipad/`. Så installeras appen:

1. Anslut iPaden med kabel och kör `make ipad`. Spelet byggs och Xcode öppnas.
2. Lägg till ditt Apple-ID under Xcode → Settings → Accounts. Välj sedan ditt team under Signing & Capabilities.
3. Välj iPaden som mål och tryck på ▶.
4. Slå på Utvecklarläge på iPaden om den ber om det, och godkänn utvecklaren under Inställningar → Allmänt → VPN och enhetshantering.

Med ett gratis Apple-ID behöver appen installeras om var sjunde dag.

## Publicering på GitHub Pages

Appen byggs och publiceras automatiskt på GitHub Pages vid varje push till `main`. Arbetsflödet finns i [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) och gör följande:

1. installerar beroenden med `npm ci`
2. kör lint och tester
3. bygger appen
4. publicerar `app/dist`

Misslyckas lint, tester eller bygget publiceras ingenting.

## Inställningar

Visningsinställningar finns i [`app/src/config.ts`](app/src/config.ts), till exempel hur många sekunder spåret efter spelarna visas (`trailSeconds`) och hur stort gap markerande spelare håller (`markGapScale`).

## Projektstruktur

```
app/src/
  model/       Datamodell och rinkens geometri
  engine/      Simuleringsmotor: skridskofysik, puck, botar (ren TypeScript, testad med Vitest)
  editor/      Redigeringslogik: tillstånd, rundor, mallar
  components/  React-komponenter: rink, verktyg, tidslinje, bibliotek
```

Mer bakgrund finns i:

- [SPEC.md](SPEC.md): kravspecifikation
- [PLAN.md](PLAN.md): arkitektur och faser
- [PROGRESS.md](PROGRESS.md): status och nästa steg
- [SPELPLAN.md](SPELPLAN.md): plan för hockeyspelet på iPad

## Teknik

React, TypeScript, Vite, Zustand och Vitest. Rinken ritas i SVG. Simuleringen är deterministisk och körs i 30 Hz, så samma utgångsläge ger alltid samma förlopp.
