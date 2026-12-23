# Säkerhetspolicy

Vi tar säkerheten i Börsterminal på allvar. Här beskriver vi hur projektet skyddar användarnas API-nycklar och hur du rapporterar eventuella sårbarheter.

---

## Arkitekturprinciper för säkerhet

- **Server-only tjänstenyckel:** `BORSTERMINAL_SERVICE_KEY` används enbart på servern (ISR/SSR och `/api/search`) och exponeras aldrig till webbläsaren. Nyckeln är dessutom begränsad till läsoperationer (`GET`/`HEAD`).
- **Lokal BYOK-hantering:** Användare som klistrar in sin egen BörsAPI-nyckel lagrar den enbart lokalt i webbläsarens `localStorage`. BYOK-anrop går direkt från webbläsaren till `https://borsapi.se/api/v1/*` via CORS och passerar inte Börsterminals server.
- **CSP & säkerhetsheaders:** Content-Security-Policy (CSP) och kompletterande HTTP-säkerhetsheaders konfigureras i `next.config.ts`.
- **Sanitering & skydd mot missbruk:** Externa URL:er och inbäddad JSON-LD saneras innan rendering, och `/api/search` söker mot en server-side `unstable_cache`-katalog för att förhindra att sökfrågor triggar okontrollerade API-anrop.

---

## Rapportera en sårbarhet

Om du hittar en säkerhetsbrist i Börsterminal eller i hur applikationen hanterar API-nycklar:

- **Skapa inte ett publikt GitHub-issue.**
- Skicka i stället en beskrivning till **[info@borsapi.se](mailto:info@borsapi.se)** med:
  1. Vad som händer och vilken påverkan det har.
  2. Steg för att återskapa problemet (gärna med Sandbox-objekt som `VOLV-B` eller `SKF-B`).
  3. Eventuellt förslag på åtgärd.

Vi bekräftar mottagandet så snart som möjligt och återkopplar när problemet är analyserat och åtgärdat.
