# Bidra till Börsterminal

Tack för att du vill bidra! Börsterminal är ett MIT-licensierat open source-projekt som fungerar som en ren publik webbklient ovanpå [BörsAPI](https://borsapi.se).

---

## Lokal miljö

1. Klona repot och installera beroenden:
   ```bash
   git clone https://github.com/sibb74/BorsTerminal.git
   cd BorsTerminal
   npm install
   ```
2. Kopiera miljövariablerna:
   ```bash
   cp .env.example .env.local
   ```
3. Lägg in din egen BörsAPI-nyckel i `BORSTERMINAL_SERVICE_KEY` (eller anslut den direkt i webbläsaren med tangenten `K` via BYOK).
4. Starta utvecklingsservern:
   ```bash
   npm run dev
   ```

> **Committa aldrig `.env.local` eller riktiga API-nycklar.** Kontrollera alltid `git status` och `git diff` innan du pushar.

---

## Testa med Developer Sandbox (0 kvot)

Med en gratis API-nyckel från [borsapi.se/register](https://borsapi.se/register) kan du testa följande objekt fritt i realtid utan att förbruka din månadskvot:

- **Volvo:** `VOLV-B`, `VOLV-A`
- **SKF:** `SKF-B`, `SKF-A`
- **Spiltan Aktiefond Investmentbolag:** `SE0004297927`

---

## Kod- & designprinciper

- **Återanvänd `packages/api-client`:** Lägg nya REST-anrop och typer i den ramverksoberoende klienten i `packages/api-client/` så att de kan återanvändas mellan webbappen och framtida CLI/TUI-verktyg.
- **Ingen egen backend-databas:** Börsterminal konsumerar enbart publika endpoints under `https://borsapi.se/api/v1/*`.
- **Strikt ticker-formatering:** Skriv alltid tickers med versaler och bindestreck mellan aktieslag (`VOLV-B`, `SKF-B`, `ATCO-A`) — aldrig med punkt (`VOLV.B`) eller sammandragning (`VOLVB`).
- **Håll PR:s fokuserade:** En tydlig förändring per Pull Request. Undvik att lägga till nya npm-paket utan kort motivering i ett issue eller i PR-beskrivningen.
- **Säkerhet:** Exponera aldrig `BORSTERMINAL_SERVICE_KEY` i klientkomponenter (`'use client'`), och sanitera alltid externa länkar samt JSON-LD-data.

---

## Verifiering innan Pull Request

Kör följande kontroller lokalt innan du öppnar en PR:

```bash
npm run typecheck
npm run lint
npm run build
```

---

## Frågor eller idéer?

Öppna gärna ett issue på GitHub eller kontakta [info@borsapi.se](mailto:info@borsapi.se).
