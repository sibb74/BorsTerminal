import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity,
  Archive,
  ArrowRight,
  Code2,
  Database,
  ExternalLink,
  FileText,
  Github,
  KeyRound,
  PieChart,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { borsapiUrl, safeJsonLd } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Vad är Börsterminal? — Om projektet',
  description:
    'Lär dig hur Börsterminal fungerar: en öppen svensk börsterminal (MIT) byggd 100 % på BörsAPI:s primärkälledata med rapporter, fonder, avnoterade bolag, insynshandel, blankning och BYOK-realtid.',
  alternates: {
    canonical: 'https://borsterminal.se/om',
  },
}

const FAQS = [
  {
    q: 'Varifrån kommer all data på Börsterminal?',
    a: 'All finansiell data hämtas i realtid eller via ISR direkt från BörsAPI (borsapi.se/api/v1/*), som strukturerar officiella PDF- och iXBRL-rapporter, fondinnehav, insynshandel, blankningspositioner och rapportdatum från Finansinspektionen, MFN, Cision, GlobeNewswire och SEC EDGAR.',
  },
  {
    q: 'Varför visas inga dagsaktuella aktiekurser idag?',
    a: 'Börsterminal fokuserar idag på verifierad fundamentaldata, ägarstrukturer, insynshandel, blankning och rapportkalendrar direkt från primärkällor — områden där datakvalitet och historik utan survivorship bias är avgörande. Aktiekurser kräver separata börslicenser och kan läggas till i ett senare steg.',
  },
  {
    q: 'Är det säkert att klistra in min egen BörsAPI-nyckel (BYOK)?',
    a: 'Ja. Nyckeln sparas enbart i din egen webbläsares localStorage och skickas aldrig till Börsterminals server. När du använder BYOK går anropen direkt från webbläsaren via CORS till https://borsapi.se/api/v1/* med din egen kvot.',
  },
  {
    q: 'Kostar Börsterminal något att använda?',
    a: 'Själva webbterminalen är gratis och öppen källkod under MIT-licens. Publikt visas Sandbox-målen (VOLV-A/B, SKF-A/B och Spiltan SE0004297927) samt rapportkalendern alltid i realtid, medan övriga bolag och fonder har 30 dagars fördröjning. Vill du ha full realtid och CSV-export för alla bolag ansluter du en egen BörsAPI-nyckel.',
  },
]

const COVERAGE_CARDS = [
  {
    icon: FileText,
    title: 'Finansiella rapporter',
    body: 'Kvartals- och helårsrapporter (RR, BR, KA) för svenska börsbolag på Nasdaq Stockholm, First North, Spotlight och Nordic SME, S&P 500 samt avnoterade svenska bolag utan survivorship bias.',
    href: '/bolag',
    cta: 'Utforska bolag',
  },
  {
    icon: PieChart,
    title: 'Fonder & omvänt ägande',
    body: 'Över 1 000 svenska och nordiska fonder med avgifter, AUM, riskmått, NAV-historik, KID/PRIIP-dokument och fullständiga portföljinnehav korslänkade till respektive bolagssida.',
    href: '/fonder',
    cta: 'Utforska fonder',
  },
  {
    icon: Activity,
    title: 'Insyn, blankning & kalender',
    body: 'Insynsaffärer och blankningspositioner från Finansinspektionen samt en primärkällebaserad rapport- och utdelningskalender som alltid uppdateras i realtid.',
    href: '/kalender',
    cta: 'Öppna kalendern',
  },
  {
    icon: Code2,
    title: 'API-inspektör & MCP',
    body: 'Varje panel har en </> API-knapp som visar exakt cURL-kommando, TypeScript-kod, JSON-respons och motsvarande MCP-verktyg i @borsapi/mcp-server för AI-agenter.',
    href: '/bolag/VOLV-B',
    cta: 'Testa på VOLV-B',
  },
]

export default function OmPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        name: 'Vad är Börsterminal?',
        url: 'https://borsterminal.se/om',
        description:
          'Öppen svensk börsterminal (MIT) byggd helt ovanpå BörsAPI:s REST-API för bolagsrapporter, fonder, avnoterade bolag, insynshandel, blankning och rapportkalender.',
        isPartOf: {
          '@type': 'WebSite',
          name: 'Börsterminal',
          url: 'https://borsterminal.se',
        },
        creator: {
          '@type': 'Organization',
          name: 'BörsAPI',
          url: 'https://borsapi.se',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-1 py-4 sm:px-2">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.09),transparent_45%)]" />
        <div className="relative space-y-4">
          <div className="inline-flex items-center gap-2 rounded border border-terminal-emerald/35 bg-terminal-emerald/10 px-2.5 py-1 font-mono text-[11px] font-medium text-terminal-emerald">
            <Terminal className="h-3.5 w-3.5" />
            <span>OM PROJEKTET · MIT OPEN SOURCE</span>
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-terminal-text sm:text-4xl">
            Vad är Börsterminal?
          </h1>

          <p className="max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            Börsterminal är en snabb, tangentbordsstyrd och öppen svensk börsterminal byggd 100 % ovanpå{' '}
            <a
              href={borsapiUrl('/', 'about_hero', 'borsterminal')}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-terminal-emerald underline decoration-terminal-emerald/40 underline-offset-2 hover:decoration-terminal-emerald"
            >
              BörsAPI
            </a>
            . Syftet är tvådelat: att ge investerare och analytiker ett rent gränssnitt för svensk primärkälledata — och att fungera som en levande, öppen referensapp som visar exakt vad man kan bygga med BörsAPI.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/bolag/VOLV-B"
              className="inline-flex items-center gap-1.5 rounded bg-terminal-emerald px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Öppna VOLV-B (Realtid)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <a
              href="https://github.com/sibb74/BorsTerminal"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3.5 py-2 font-mono text-xs text-zinc-200 transition hover:border-zinc-500 hover:text-terminal-text"
            >
              <Github className="h-3.5 w-3.5" />
              Källkod på GitHub
            </a>
          </div>
        </div>
      </section>

      {/* Coverage cards */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-muted">
          <Database className="h-3.5 w-3.5 text-terminal-emerald" />
          <span>Vad som finns i terminalen</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {COVERAGE_CARDS.map((card) => {
            const Icon = card.icon
            return (
              <div
                key={card.title}
                className="flex flex-col justify-between rounded-lg border border-terminal-border bg-terminal-panel p-5"
              >
                <div>
                  <div className="mb-2.5 flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded border border-terminal-border bg-zinc-900 text-terminal-emerald">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-semibold text-terminal-text">{card.title}</h2>
                  </div>
                  <p className="text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
                    {card.body}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-terminal-border-subtle">
                  <Link
                    href={card.href}
                    className="inline-flex items-center gap-1 font-mono text-xs text-terminal-emerald transition hover:underline"
                  >
                    {card.cta}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Data freshness & BYOK */}
      <section className="rounded-lg border border-terminal-border bg-terminal-panel p-6">
        <div className="mb-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-emerald">
          <KeyRound className="h-3.5 w-3.5" />
          <span>Realtid, Sandbox & BYOK</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded border border-emerald-500/25 bg-emerald-500/5 p-4">
            <p className="font-mono text-[11px] font-semibold text-emerald-400">
              SANDBOX · 0 KVOT
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              <Link href="/bolag/VOLV-B" className="font-mono text-emerald-400 hover:underline">VOLV-A/B</Link>,{' '}
              <Link href="/bolag/SKF-B" className="font-mono text-emerald-400 hover:underline">SKF-A/B</Link>,{' '}
              <Link href="/fonder/SE0004297927" className="font-mono text-emerald-400 hover:underline">Spiltan (SE0004297927)</Link>{' '}
              samt <Link href="/kalender" className="text-emerald-400 hover:underline">rapportkalendern</Link> visas alltid i 100 % realtid — utan inloggning eller API-kvot.
            </p>
          </div>

          <div className="rounded border border-amber-500/25 bg-amber-500/5 p-4">
            <p className="font-mono text-[11px] font-semibold text-amber-400">
              PUBLIKT · 30 DAGAR
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              För övriga bolag och fonder visas historisk data publikt med 30 dagars fördröjning, vilket speglar BörsAPI:s kostnadsfria Basic-nivå.
            </p>
          </div>

          <div className="rounded border border-terminal-border bg-zinc-900/60 p-4">
            <p className="font-mono text-[11px] font-semibold text-zinc-200">
              BYOK · EGEN NYCKEL
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              Tryck <kbd className="rounded border border-terminal-border bg-zinc-950 px-1 py-0.5 font-mono text-[10px]">K</kbd> och klistra in din BörsAPI-nyckel (Hobby/Pro) för realtidsdata och CSV-export. Nyckeln stannar i din webbläsares <code className="font-mono text-zinc-200">localStorage</code>.
            </p>
          </div>
        </div>
      </section>

      {/* Open source & roadmap */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-terminal-border bg-terminal-panel p-5">
          <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-muted">
            <Archive className="h-3.5 w-3.5 text-amber-400" />
            <span>Arkitektur & licens</span>
          </div>
          <h2 className="text-base font-semibold text-terminal-text">Inga dolda databaser</h2>
          <p className="mt-2 text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
            Börsterminal har ingen egen databas — all data kommer direkt via BörsAPI:s officiella REST-endpoints. Hela projektet (inkl. den ramverksoberoende TypeScript-klienten i <code className="rounded bg-zinc-950 px-1 py-0.5 font-mono text-[11px] text-zinc-300">packages/api-client</code>) är släppt under MIT-licens och fritt att forka eller köra lokalt.
          </p>
        </div>

        <div className="rounded-lg border border-terminal-border bg-terminal-panel p-5">
          <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-muted">
            <Sparkles className="h-3.5 w-3.5 text-terminal-emerald" />
            <span>Vad som kommer härnäst</span>
          </div>
          <h2 className="text-base font-semibold text-terminal-text">AI-terminal & CLI/TUI</h2>
          <p className="mt-2 text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
            Kodbasen är förberedd för nästa steg: en inbyggd AI-sidopanel kopplad till BörsAPI:s MCP-server (<code className="rounded bg-zinc-950 px-1 py-0.5 font-mono text-[11px] text-zinc-300">/api/mcp</code>) samt ett snabbt kommandoradsverktyg (TUI) som återanvänder samma TypeScript-klient.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-terminal-text">Vanliga frågor</h2>
        <div className="divide-y divide-terminal-border rounded-lg border border-terminal-border bg-terminal-panel">
          {FAQS.map((item) => (
            <div key={item.q} className="p-5">
              <h3 className="text-sm font-semibold text-terminal-text">{item.q}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-xs text-terminal-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
        <p className="leading-relaxed">
          Informationen på Börsterminal tillhandahålls enbart i informations- och analyssyfte och utgör inte finansiell rådgivning eller köp-/säljrekommendationer. Kontrollera alltid officiella primärkällor inför investeringsbeslut.
        </p>
      </div>

      {/* CTA Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-terminal-emerald/30 bg-gradient-to-r from-emerald-500/10 via-terminal-panel to-terminal-panel p-5">
        <div>
          <h2 className="text-base font-semibold text-terminal-text">
            Vill du bygga något eget med samma data?
          </h2>
          <p className="mt-1 text-xs text-terminal-text-secondary sm:text-sm">
            Skaffa en gratis BörsAPI-nyckel (100 anrop/mån + fri Sandbox) eller utforska API-dokumentationen.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={borsapiUrl('/documentation', 'about_cta', 'borsterminal')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3.5 py-2 font-mono text-xs text-zinc-200 transition hover:border-zinc-500 hover:text-terminal-text"
          >
            API-dokumentation
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={borsapiUrl('/#priser', 'about_cta', 'borsterminal')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded bg-terminal-emerald px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Skaffa API-nyckel
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </section>
    </div>
  )
}
