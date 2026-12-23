# Börsterminal

**Sveriges öppna börsterminal — direkt i webbläsaren.**  
En blixtsnabb, tangentbordsstyrd och MIT-licensierad terminal för svensk och amerikansk börsdata, driven 100 % av [BörsAPI](https://borsapi.se?utm_source=borsterminal&utm_medium=readme&utm_campaign=oss).

- **Live:** [https://borsterminal.se](https://borsterminal.se)
- **Datakatalog:** 2 250+ noterade bolag (SE + S&P 500), 750+ avnoterade bolag *(utan survivorship bias)*, ~1 020 fonder, rapportkalender, insynshandel & blankningsregister.
- **API Inspector:** Varje vy har en inbyggd `</> API`-knapp med färdig `cURL`, `TypeScript` och **BörsAPI MCP**-anrop.

---

## Funktioner & vyer

| Rutt | Beskrivning |
| :--- | :--- |
| `/` | Startsida med snabbsök (`Cmd+K`) och genvägar till terminalens vyer |
| `/bolag` | Bolagslistor (Nasdaq Stockholm som standard, First North, Spotlight, Nordic SME & S&P 500) |
| `/bolag/[ticker]` | Bolagssida med helårsöversikt som standard, kvartal, TTM, insyn, blankning & kalender |
| `/screener` | Fundamental aktiescreener med filter på börslista, omsättning, marginaler, soliditet, fritt kassaflöde, presets & direktval till jämförelse |
| `/jamfor` | Jämför 2–4 bolag sida vid sida i nyckeltalsmatris och grafer (t.ex. `/jamfor?t=VOLV-B,SKF-B`) |
| `/avnoterade` | 750+ avnoterade bolag (`only_delisted=true`) för historiska analyser utan survivorship bias |
| `/fonder` & `/fonder/[isin]` | ~1 020 svenska och nordiska fonder med avgifter, NAV-historik, innehav & KID-faktablad |
| `/kalender` | Rapportkalender med kommande delårs- och bokslutskommunikéer |
| `/insynshandel` | Sökbart insynsregister från Finansinspektionen |
| `/blankning` | Aktiva publika blankningspositioner (≥ 0,5 %) |
| `/om` | Om Börsterminal, datakällor och öppen källkod |

---

## Arkitektur & säkerhet

Börsterminal kombinerar snabba, SEO-optimerade serverrenderade sidor (Next.js 15 App Router + ISR) med **BYOK (Bring Your Own Key)** direkt från webbläsaren via CORS mot BörsAPI.

```mermaid
flowchart LR
  User["Webbläsare"]
  Next["Börsterminal (Next.js 15 ISR)"]
  API["BörsAPI (borsapi.se/api/v1/*)"]

  User -->|"Publik / 30d + Sandbox (0 kvot)"| Next
  Next -->|"BORSTERMINAL_SERVICE_KEY (server-only, GET/HEAD)"| API
  User -->|"BYOK Realtid (direkt CORS, lokal nyckel)"| API
```

- **Server-only nyckel:** `BORSTERMINAL_SERVICE_KEY` lämnar aldrig servern och är begränsad till läsoperationer (`GET`/`HEAD`).
- **BYOK i webbläsaren:** Egna API-nycklar sparas enbart i användarens `localStorage` och anropar BörsAPI direkt via CORS utan att passera Börsterminals server.
- **Caching & snabbsök:** Kataloger och screeningdata cachas med Next.js `unstable_cache`, och `/api/search` söker i minnet utan att trigga live-anrop mot BörsAPI per knapptryckning.
- **Säkerhetsheaders:** Content-Security-Policy (CSP) och övriga säkerhetsheaders sätts i `next.config.ts`.
- **Delad API-klient:** `packages/api-client` är en helt ramverksoberoende TypeScript-klient som bara talar med BörsAPI:s publika REST-endpoints.

---

## Projektstruktur

```text
packages/
  api-client/          # Ramverksoberoende TypeScript-klient & typer för BörsAPI v1
src/
  app/                 # Next.js 15 App Router-sidor, metadata, sitemap & /api/search
  components/
    inspector/         # </> API-inspektör (cURL, TypeScript, MCP)
    panels/            # Bolags-, fond-, screener-, jämför-, insyns- och blankningsvyer
    terminal/          # Skal, Cmd+K-kommandopalett & BYOK-modal
  lib/                 # Server-API, caching (company-catalog, screener-data), format & utils
```

---

## Kom igång lokalt på 1 minut

### 1. Klona & installera

```bash
git clone https://github.com/sibb74/BorsTerminal.git
cd BorsTerminal
npm install
```

### 2. Konfigurera miljövariabler

```bash
cp .env.example .env.local
```

Fyll i en gratis API-nyckel från [borsapi.se/register](https://borsapi.se/register?utm_source=borsterminal&utm_medium=readme&utm_campaign=quickstart):

```env
BORSTERMINAL_SERVICE_KEY=ditt_borsapi_nyckel_varde
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **Tips (Sandbox · 0 kvot):** Även med en helt gratis nyckel fungerar följande objekt alltid i realtid utan att förbruka din månadskvot:
> - **Volvo:** `VOLV-B`, `VOLV-A`
> - **SKF:** `SKF-B`, `SKF-A`
> - **Spiltan Aktiefond Investmentbolag:** `SE0004297927`

### 3. Starta utvecklingsservern

```bash
npm run dev
```

Öppna [http://localhost:3000](http://localhost:3000). Även utan `BORSTERMINAL_SERVICE_KEY` bygger och startar appen rent — då kan du ansluta din nyckel direkt i webbläsaren via tangenten **`K`**.

---

## Tangentbordsgenvägar

| Genväg | Åtgärd |
| :--- | :--- |
| `Cmd+K` / `Ctrl+K` / `/` | Öppna snabbsök (bolag, avnoterade, fonder & kommandon) |
| `K` | Öppna BYOK-modalen (anslut/byt BörsAPI-nyckel) |
| `G` + `B` | Gå till **Bolagslistan** (`/bolag`) |
| `G` + `S` | Gå till **Aktiescreener** (`/screener`) |
| `G` + `J` | Gå till **Jämför bolag** (`/jamfor`) |
| `G` + `A` | Gå till **Avnoterade bolag** (`/avnoterade`) |
| `G` + `F` | Gå till **Fonder & innehav** (`/fonder`) |
| `G` + `K` | Gå till **Rapportkalender** (`/kalender`) |
| `G` + `I` | Gå till **Insynshandel** (`/insynshandel`) |
| `G` + `C` | Gå till **Blankning** (`/blankning`) |
| `G` + `O` | Gå till **Om Börsterminal** (`/om`) |
| `Esc` | Stäng aktiv modal, drawer eller sökpalett |

---

## Deploy till Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsibb74%2FBorsTerminal&env=BORSTERMINAL_SERVICE_KEY,NEXT_PUBLIC_SITE_URL)

| Variabel | Krävs | Beskrivning |
| :--- | :---: | :--- |
| `BORSTERMINAL_SERVICE_KEY` | Ja (för SSR) | Server-only BörsAPI-nyckel för ISR & `/api/search`. Exponeras aldrig till klienten. |
| `BORSAPI_API_KEY` | Nej | Fallback-namn om `BORSTERMINAL_SERVICE_KEY` inte är satt. |
| `BORSAPI_BASE_URL` | Nej | Server-side bas-URL (standard: `https://borsapi.se`). |
| `NEXT_PUBLIC_BORSAPI_BASE_URL` | Nej | Publik bas-URL för BYOK-anrop (standard: `https://borsapi.se`). |
| `NEXT_PUBLIC_SITE_URL` | Rekommenderas | Publik domän för `metadataBase`, `robots.txt` och `sitemap.xml`. |
| `NEXT_PUBLIC_GA_ID` | Nej | Valfri Google Analytics 4-mätning (`G-XXXXXXXXXX`). |

---

## Skript

```bash
npm run dev        # Starta lokal Next.js-utvecklingsserver
npm run typecheck  # Kontrollera TypeScript-typer (tsc --noEmit)
npm run lint       # Kör ESLint
npm run build      # Produktionsbygge
```

---

## Roadmap

- **`Cmd+J` AI-terminal:** Inbyggd chat-/analyspanel kopplad till `@borsapi/mcp-server` för att ställa frågor direkt mot bolagsrapporter, fonder, insyn och blankning.
- **`npx borsterminal` CLI / TUI:** Terminalbaserad klient som återanvänder `packages/api-client` för snabba tabeller och skriptbar börsdata direkt i shell.
- **Exporter & bevakningslistor:** CSV/Parquet-export från screener och jämförelsevyn samt lokala bevakningslistor och utökade nyckeltal.

---

## Bidra & säkerhet

- Vill du bidra med buggfixar eller nya funktioner? Se [CONTRIBUTING.md](./CONTRIBUTING.md).
- Hittat en säkerhetsbrist? Rapportera enligt [SECURITY.md](./SECURITY.md) (skapa inte ett publikt issue).

---

## Licens

Publicerad under **MIT License** — se [LICENSE](./LICENSE) för detaljer.  
Börsdata levereras via [BörsAPI](https://borsapi.se?utm_source=borsterminal&utm_medium=readme&utm_campaign=license).
