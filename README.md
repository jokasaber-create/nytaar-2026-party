# 🎉 MIDNAT 2026 — Nytårsshowet

Et festligt Jackbox-stil partygame til nytårsaften med **storskærm (TV/laptop) + mobiler på samme Wi-Fi**. Ingen drukregler, intet frækt — designet til ca. **1 times samlet spilletid**, også når mange i gruppen ikke kender hinanden så godt!

## Sådan starter I

1. Dobbeltklik på **`START_SPIL.bat`** (eller kør `node server.js` i mappen).
2. Et sort terminalvindue starter serveren, og **storskærmen åbner automatisk** på `http://localhost:3000/host`.
3. Lad alle gæster **scanne QR-koden** på storskærmen med deres mobilkamera (på samme Wi-Fi).
4. Hvis I har flere netværksadresser (fx Ethernet/Wi-Fi/VPN), kan værten vælge den rigtige Wi-Fi-adresse i dropdown-menuen under QR-koden.
5. Vælg **Hurtig (~30m)**, **Normal (~1t)** eller **Lang (~75m)**, og tryk **Start Nytårsshowet!** — eller vælg et enkelt spil direkte.

> **Vil du teste alene først?** Klik på **🤖 Tilføj testspillere** i lobbyen. Så kobler 6 automatiske testspillere sig på, så du kan prøve alle 6 spil igennem uden mobiler — og fjerne dem igen med ét klik før festen starter.

> **Tip om Windows Firewall:** Første gang serveren starter, spørger Windows måske om adgang. Sæt flueben ved **Private netværk** og klik **Tillad adgang**, så mobilerne kan få forbindelse.

## Tilføj jeres egne minder & spørgsmål

Klik på **✏️ Rediger egne minder** i lobbyen (eller åbn `http://localhost:3000/editor`).

Her kan du tilføje:
- **Tidslinje-minder** (med dato i 2026)
- **Hvem i rummet?**-udsagn
- **Hot Takes**-påstande
- **Nytårs-Bluff**-opgaver

Når du klikker **Gem ændringer**, er de klar i spillet med det samme (uden genstart).

## De 6 spil i Nytårsshowet (~10 min pr. spil)

1. **⚖️ Hot Takes (Gæt Rummet):** Vælg **Enig / Uenig** på en sjov hverdagspåstand og gæt, hvor mange i rummet der er enige. Præcist gæt giver **+200 pt** (±1 giver **+100 pt**).
2. **👀 Hvem i Rummet?:** Førstehåndsindtryk og fælles grin! Stem hemmeligt på, hvem udsagnet passer bedst på. Alle, der rammer flertallet, scorer **+150 pt**.
3. **📰 Sandt eller Opdigtet 2026?:** Skøre overskrifter fra 2026 blandet med troværdige løgne. Rigtigt svar giver **+150 pt** (+50 pt lyn-bonus til den hurtigste!).
4. **📅 Årets Tidslinje 2026 (Tur-baseret overlevelse):** 26 verificerede begivenheder fra 2026! Ét minde dukker op ad gangen, og spillerne skiftes til at placere det rigtigt. Placér rigtigt for at blive inde (**+100 pt**) — den sidste overlevende vinder (**+300 pt bonus**; #2: **+150 pt**, #3: **+75 pt**).
5. **📊 Tættest på!:** Skøre tal og estimater, ingen behøver at kunne udenad. #1 får **+250 pt** (+100 pt ved præcist gæt), #2 får **+150 pt**, #3 får **+75 pt**.
6. **🎭 Nytårs-Bluff:** Alle skriver et anonymt sjovt svar og stemmer på favoritten (man må ikke stemme på sit eget).

Til sidst kåres **top 3-podiet** og op til 4 sjove priser (*Rum-Læseren*, *Fakttjekkeren*, *Tidslinje-Overlever*, *Skarpeste Øjemål*, *Årets Komiker* og *Årets Målskive*).

Godt nytår! 🎆
