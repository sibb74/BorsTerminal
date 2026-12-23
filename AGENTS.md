# AGENTS.md — Börsterminal

Riktlinjer för AI-agenter som arbetar i det publika MIT-repot **Börsterminal** (`borsterminal.se`).

> **Publikt repo:** Committa aldrig hemligheter, API-nycklar, `.env.local` eller interna driftdetaljer för BörsAPI.

---

## 1. Arkitekturgräns
* **Ren publik API-konsument:** Börsterminal har ingen egen databas och inga privata backend-genvägar. All data hämtas från `https://borsapi.se/api/v1/*` via `packages/api-client/`.
* **Autentisering:** Alla anrop mot BörsAPI använder headern `Authorization: Bearer <token>`.
* **Delad klient:** Lägg nya endpoint-metoder och typer i `packages/api-client/` så att de kan återanvändas mellan webbappen och framtida CLI/TUI-verktyg.

---

## 2. Prestanda & caching
* **Cachade kataloger:** Använd Next.js `unstable_cache` samt befintliga moduler i `src/lib/company-catalog.ts` och `src/lib/screener-data.ts` för katalog- och screeningdata.
* **Inga live-anrop per knapptryckning:** `/api/search` ska fortsätta söka i minnet mot den cachade katalogen — trigga inte nya BörsAPI-anrop för varje sökterm.

---

## 3. Säkerhet
* **Server-only nyckel:** `BORSTERMINAL_SERVICE_KEY` (och fallback `BORSAPI_API_KEY`) får **aldrig** importeras eller läsas i klientkomponenter (`'use client'`).
* **BYOK:** Egna användarnycklar lagras enbart i `localStorage` och anropar BörsAPI direkt via CORS från webbläsaren.
* **Headers & sanitering:** Behåll CSP- och säkerhetsheaders i `next.config.ts`. Använd alltid `safeJsonLd()` och `safeExternalUrl()` från `src/lib/format.ts` när JSON-LD eller externa URL:er renderas.

---

## 4. Domän & konventioner
* **Sandbox-exempel:** Använd alltid BörsAPI:s kvotfria Sandbox-objekt i exempel, tester och dokumentation:
  * Volvo: `VOLV-B`, `VOLV-A`
  * SKF: `SKF-B`, `SKF-A`
  * Spiltan Aktiefond Investmentbolag: `SE0004297927`
* **Ticker-formatering:** Skriv alltid tickers med versaler och bindestreck mellan aktieslag (`VOLV-B`, `SKF-B`, `ATCO-A`). Använd aldrig punkt (`VOLV.B`) eller sammandragning (`VOLVB`).
* **Prislänk till BörsAPI:** Länka till `https://borsapi.se/#priser` (inte `/pricing`).
* **Inga fejkade siffror:** Visa aldrig uppskattade eller påhittade finansiella nyckeltal — saknad data ska visas tydligt som saknad.
* **Tangentbordsgenvägar:** Håll `CommandPalette.tsx` och tabellen i `README.md` synkroniserade när nya rutter eller kortkommandon läggs till.

---

## 5. Beroenden & verifiering
* **Inga nya npm-paket utan godkännande:** Maximera användningen av befintlig stack (`next`, `react`, `recharts`, `cmdk`, `lucide-react`, `tailwindcss`).
* **Verifiering vid kodändringar:** Kör alltid följande innan uppgiften avslutas (ej nödvändigt vid rena `.md`-ändringar):
  ```bash
  npm run typecheck
  npm run lint
  npm run build
  ```
