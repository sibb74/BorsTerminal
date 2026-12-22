# Börsterminal

**Sveriges öppna börsterminal — direkt i webbläsaren.**  
En blixtsnabb, tangentbordsstyrd och MIT-licensierad terminal för svensk och nordisk börsdata, driven av [BörsAPI](https://borsapi.se?utm_source=borsterminal&utm_medium=readme&utm_campaign=oss).

- **Live demo:** [https://borsterminal.se](https://borsterminal.se)
- **Datakatalog:** 2 250+ noterade bolag (SE + S&P 500), 750+ avnoterade bolag *(utan survivorship bias)*, ~1 020 fonder, rapportkalender, insynshandel & blankningsregister.
- **API Inspector:** Varje vy har en inbyggd `API`-knapp med färdig `cURL`, `TypeScript` och **BörsAPI MCP**-anrop.

---

## Arkitektur

Börsterminal kombinerar snabba, SEO-optimerade serverrenderade sidor (Next.js 15 App Router + ISR) med **BYOK (Bring Your Own Key)** direkt från webbläsaren via CORS mot BörsAPI.

```mermaid
flowchart LR
  User["Webbläsare"]
  Next["Börsterminal (Next.js 15 ISR)"]
  API["BörsAPI (borsapi.se/api/v1/*)"]

  User -->|"Publik / 30d + Sandbox (0 kvot)"| Next
  Next -->|"BORSTERMINAL_SERVICE_KEY (server-only)"| API
  User -->|"BYOK Realtid (direkt CORS, lokal nyckel)"| API
```

- **`BORSTERMINAL_SERVICE_KEY`** lämnar aldrig servern.
- **BYOK-nycklar** sparas enbart i användarens `localStorage` och anropar BörsAPI direkt utan att passera Börsterminals server.
- **`packages/api-client`** är en helt ramverksoberoende TypeScript-klient som delas mellan webben och framtida CLI/TUI-verktyg.

---

## Kom igång lokalt på 1 minut

### 1. Klona & installera

```bash
git clone https://github.com/borsapi/borsterminal.git
cd borsterminal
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
| `G` + `A` | Gå till **Avnoterade bolag** (`/avnoterade`) |
| `G` + `F` | Gå till **Fonder & innehav** (`/fonder`) |
| `G` + `K` | Gå till **Rapportkalender** (`/kalender`) |
| `G` + `I` | Gå till **Insynshandel** (`/insynshandel`) |
| `G` + `C` | Gå till **Blankning** (`/blankning`) |
| `Esc` | Stäng aktiv modal, drawer eller sökpalett |

---

## Deploy till Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fborsapi%2Fborsterminal&env=BORSTERMINAL_SERVICE_KEY,NEXT_PUBLIC_SITE_URL)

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

## Roadmap — Fas 2

- **`Cmd+J` AI-terminal:** Inbyggd chat-/analyspanel kopplad till `@borsapi/mcp-server` för att ställa frågor direkt mot bolagsrapporter, fonder, insyn och blankning.
- **`npx borsterminal` CLI / TUI:** Terminalbaserad klient som återanvänder `packages/api-client` för snabba tabeller och skriptbar börsdata direkt i shell.
- **Utökade jämförelsevyrer & exporter:** Multi-bolagsjämförelse (RR/BR/KA) samt CSV/Parquet-export.

---

## Licens

Publicerad under **MIT License** — se [LICENSE](./LICENSE) för detaljer.  
Börsdata levereras via [BörsAPI](https://borsapi.se?utm_source=borsterminal&utm_medium=readme&utm_campaign=license).
