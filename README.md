# Rechtsprechung Explorer

Search, filter and understand German court decisions — **with zero paid API tokens**.

- Interface in **English, Deutsch or 繁體中文** (switch top right): labels, court names, decision types, badges and
  machine-translated result excerpts (with a "show German original" toggle)
- Search in **English, German or Chinese (Traditional 繁體 or Simplified 简体)** — a **legal glossary** maps everyday
  terms to German legal ones first ("laid off" → „betriebsbedingte Kündigung“, „車禍賠償“ → „Verkehrsunfall“ + „Schadensersatz“);
  remaining words are translated by your own **LibreTranslate**
- Order by **relevance, newest or oldest**, plus a **year range** filter
- Data from the free **Open Legal Data API** (de.openlegaldata.io)
- Filters: **Bundesland**, **city**, **court type / legal area**
- **Rule-based outcome badges** from the *Tenor* + *Kostenentscheidung* (no LLM)
- Case view always shows the **original German text**, metadata and **cited laws** (regex)
- Optional **EN / 繁體中文 (Traditional Chinese) breakdown** by your own **Ollama** model, cached per `caseId + language`
- **Mock mode** with 3 fictional cases (labour, traffic accident, tax) incl. pre-computed EN / 繁體中文 breakdowns and multilingual keyword lists (DE / EN / 繁體 / 简体)
- RDG disclaimer (no legal advice)

> Informational / research tool only. Not legal advice within the meaning of the Rechtsdienstleistungsgesetz (RDG).

---

## 1. Folder structure

```
german-case-explorer/
├─ .env.example                  ← copy to .env.local
├─ scripts/parser-selftest.ts    ← npm run test:parser (regex checks)
├─ scripts/glossary-selftest.ts  ← npm run test:glossary (query → German legal terms)
├─ scripts/build-showcase.mjs    ← npm run showcase -- <ids>: pre-generate AI summaries for the online demo
├─ data/showcase.json            ← featured cases + their EN/繁中 summaries (bundled into the site)
└─ src/
   ├─ app/
   │  ├─ layout.tsx, page.tsx, globals.css
   │  └─ api/
   │     ├─ search/route.ts      ← query → LibreTranslate → OLDP search → badges → filters
   │     ├─ cases/[id]/route.ts  ← DE text + metadata + citations; AI summary for lang=de|en|zh (stored)
   │     ├─ cases/[id]/fulltext/route.ts ← one batch of the paragraph-by-paragraph translation
   │     ├─ filters/route.ts     ← Bundesländer → cities, court types (from OLDP courts/states/cities)
   │     ├─ translate/route.ts   ← DE → EN / 繁體中文 for result excerpts (LibreTranslate, cached)
   │     └─ health/route.ts      ← status of OLDP, LibreTranslate, Ollama (+ model pulled?)
   ├─ components/
   │  ├─ CaseExplorer.tsx        ← page state: UI language, search, filters, order/years, mock toggle, excerpt translation
   │  ├─ SearchControls.tsx      ← search bar + state / city / court-type filters
   │  ├─ ResultsList.tsx         ← result cards with outcome badges + highlighted snippets
   │  ├─ CaseDrawer.tsx          ← detail drawer: metadata, cited laws, summary DE/EN/繁中, full-text switch
   │  ├─ FullTextView.tsx        ← German original, optionally side by side with the EN/繁中 translation
   │  ├─ OutcomeBadge.tsx, Disclaimer.tsx
   └─ lib/
      ├─ legal-parser.ts         ← citation regex, Tenor extraction, outcome classifier (pure TS)
      ├─ legal-glossary.ts       ← ~60 legal concepts: EN / 繁體 / 简体 / everyday DE → German search terms
      ├─ i18n.ts                 ← UI texts + rule-based court-name, place and decision-type translation
      ├─ showcase.ts             ← loads data/showcase.json (featured cases for the online demo)
      ├─ oldp.ts                 ← Open Legal Data client, court index (24 h cache), normalisation
      ├─ translate.ts            ← DeepL → LibreTranslate (local) → Mistral/Groq chain, monthly budget, cached permanently
      ├─ ollama.ts               ← local model: prompt, JSON parsing, long-text fitting, 繁體 check + retry
      ├─ cloud-ai.ts             ← Mistral (DE+EN summary in one call) → Groq fallback; last-resort full-text translator
      ├─ summaries.ts            ← summary pipeline: showcase → store → generate (繁中 = EN translated)
      ├─ fulltext.ts             ← paragraph batches for the full-text translation
      ├─ store.ts                ← Upstash Redis (online) / files (local): cache, budgets, rate limits
      ├─ courts.ts               ← court-type inference, static Bundesländer/cities fallback
      ├─ mock-data.ts            ← 3 fictional cases with DE text + EN/ZH breakdowns
      ├─ config.ts, html.ts, types.ts
```

## 2. Data flow

```
Search box ("unfair dismissal" / "車禍賠償" / "Schmerzensgeld")
   │
   ▼  /api/search
Legal glossary  "laid off" → ("betriebsbedingte Kündigung" OR Sozialauswahl OR Massenentlassung)
   ▼                (only words it does not know go on to LibreTranslate)
LibreTranslate  POST localhost:5000/translate {source:"auto", target:"de"}
   │   ├─ detected "de"  → use query as typed
   │   └─ offline/error  → use query as typed (+ warning)        ← German always works
   ▼                strict query (all concepts) → automatic relaxed fallback (any term) if nothing is found
   ▼
Open Legal Data  GET /api/cases/search/?text=…&return_text=1&order_by=relevance|date&start_date&end_date
   │   (no keyword? → GET /api/cases/?court_id=… for courts matching the filters)
   ▼
Regex: Tenor → outcome badge      +   post-filter by Bundesland / city / court type
   │                                   (court index from /api/courts/, /states/, /cities/, cached 24 h)
   ▼
Fill gaps: hits without file number / resolvable court code / clear Tenor → /api/cases/:id (max 20, cached)
   ▼
Results list  (EN/DE/繁中: court names by rule, excerpts via /api/translate → LibreTranslate DE→en|zt)
   │
   ──click──▶  /api/cases/:id?lang=none        → DE text + metadata + cited laws (no AI)
                          /api/cases/:id?lang=en|zh       → .cache hit? return : Ollama /api/chat (format:"json") → cache
```

Why post-filtering: the OLDP full-text endpoint does not accept court/state filters on REST, so the server
scans up to 125 hits per request and keeps the matching ones; "Load more" continues the scan.

## 3. Setup

### Requirements
- Node.js ≥ 20.9 (22 recommended)
- Optional: Python 3.10+ or Docker (LibreTranslate), [Ollama](https://ollama.com) (summaries)

### Install & run (mock mode works with nothing else running)
```bash
cd german-case-explorer
cp .env.example .env.local      # adjust if needed
npm install
npm run dev                     # http://localhost:3000
```
The app starts in **mock mode** (toggle top right). Switch it off to search Open Legal Data.

### Open Legal Data token (optional, recommended)
Create a free account at https://de.openlegaldata.io, copy your API token into `.env.local`:
```
OLDP_API_TOKEN=your_token
```
The first live request builds a court index (a few API calls) and stores it in `.cache/oldp-court-index.json` for 24 h.

### LibreTranslate (for EN/ZH queries)
```bash
# Docker
docker run -d --name libretranslate -p 5000:5000 libretranslate/libretranslate --load-only en,de,zh,zt

# or pip
pip install libretranslate
libretranslate --host 127.0.0.1 --port 5000 --load-only en,de,zh,zt
```
First start downloads the language models. Check: `curl localhost:5000/languages`.
`zt` = Traditional Chinese (繁體), `zh` = Simplified (简体); load both so either script is auto-detected.
If your LibreTranslate version uses `zh-Hant` / `zh-Hans` instead, use `--load-only en,de,zh-Hans,zh-Hant`.

### Ollama (for EN/ZH summaries)
```bash
ollama pull qwen2.5:7b      # ~4.7 GB; good German + Traditional Chinese
ollama serve                # usually already running as a service
```
Other models: set `OLLAMA_MODEL` (e.g. `qwen2.5:14b` for better quality, `qwen2.5:3b` for slow machines).
Long rulings are trimmed to `OLLAMA_MAX_CHARS` (beginning + Entscheidungsgründe + end).
The ZH summary is always Traditional Chinese (繁體中文, Taiwan-style legal terms). If the model answers in Simplified
characters, the server detects it and asks once more; larger models (`qwen2.5:14b`) follow this more reliably.

### Useful commands
```bash
npm test              # parser + glossary self-tests
npm run test:parser   # regex self-test (citations, Tenor, outcome badges incl. appeal direction)
npm run test:glossary # query → German legal terms
npm run typecheck
npm run build && npm start
```
Delete `.cache/summaries/` to clear cached breakdowns, or use "regenerate" in the drawer.

## 4. Notes & limits
- **Search syntax:** the app checks once (two cheap requests, remembered for 7 days) whether the live Open Legal Data
  search treats `OR` as an operator. If not, it searches with plain words that must all appear
  (e.g. "car accident damages" → `Verkehrsunfall Schadensersatz`, broadened to `Verkehrsunfall` if nothing is found).
- **Example hints ("Try: …")** are verified: each candidate (see `src/lib/examples.ts`) is searched with the exact query a
  click would run and shown only if it finds at least 5 decisions. Checked once a week; in mock mode only hints that
  match a sample case are shown. If Open Legal Data is unreachable, no hints are shown.
- **AI summaries** focus on the result and the court's reasons: the model gets the Tenor and the reasons
  (Entscheidungsgründe) in full, the facts section is shortened first. The app asks Mistral/Groq which models your
  account has and picks one automatically. If no AI answer can be created, readers see the translated verdict, a
  retry button and (folded) the technical reason per provider.
- **Outcome badges and appeals:** a rejected appeal is attributed to whoever appealed. „Die Berufung der Beklagten wird
  zurückgewiesen“ means the defendant lost the appeal, so the badge shows *Plaintiff / Appellant Won* (the original claimant
  prevails). When the appellant is not named, the cost decision decides. "Plaintiff" always means the side that started the case.
- **Oldest first** with a keyword: Open Legal Data does not document the direction of `order_by=date`. The app detects it
  from real results and, for the other direction, pages from the end of the hit list. That only works for ≤ 10,000 hits
  (an Elasticsearch limit); above that you get newest-first plus a hint to use the year filter.
- **Excerpt translation** uses LibreTranslate (DE → en / zt), cached in `.cache/translations/`. Excerpts are fragments,
  so translations are rough; the German original is one click away. Without LibreTranslate the excerpts stay German.
- **Court names** are translated by rule (court type + place), e.g. Landesarbeitsgericht Hamm → *Regional Labour Court
  Hamm* / *哈姆邦勞動法院*; the German name is always shown underneath. Server warnings are in English.
- **Extra API calls:** search hits missing a file number, court name or clear Tenor are completed from the detail endpoint
  (≤ 20 per search). Turn off with `OLDP_ENRICH_RESULTS=false`.
- Outcome badges are heuristics on the Tenor (e.g. „Die Klage wird abgewiesen“, „im Übrigen … abgewiesen“,
  „Auf die Berufung der Beklagten … abgeändert“, cost quotas). Hover a badge to see which phrases matched.
  Criminal convictions count as „Plaintiff / Appellant Won“ (prosecution), acquittals as „Defendant Won“.
- Court type, city and state come from the OLDP court index, with court-name heuristics as fallback.
- Without a token OLDP rate-limits anonymous use; you'll see a 429 hint in the UI.
- Mock cases are invented for testing and are labelled as fictional. Mock search matches each case against keyword
  lists in German, English, Traditional and Simplified Chinese (`keywords` in `src/lib/mock-data.ts`), tolerating word
  forms ("fired", "dismissed", "Kündigungsschutzverfahren") and CJK phrases without spaces ("車禍賠償").

## 5. Put it online (free, no credit card): GitHub + Vercel + Mistral + Groq + DeepL + Upstash

For a portfolio viewed by a few people. Every service below has a free tier; nothing is charged.

| Feature online | Service | Free limit |
|---|---|---|
| Search, filters, badges, cited laws, sorting, EN/DE/繁中 interface, glossary | Vercel + Open Legal Data | — |
| AI summary **Deutsch + English** (one call per case) | Mistral API "Experiment" plan → **Groq** as fallback | generous; the site caps new summaries at `AI_DAILY_LIMIT`/day |
| AI summary **繁體中文** | English summary → DeepL | ~2–3k characters per case from the DeepL budget |
| **Full text** paragraph by paragraph, excerpts, key passages | DeepL Free → Mistral → Groq | 500K characters/month via DeepL, then AI |
| Saving everything permanently (generated once, then instant for everyone) | Upstash Redis | 256 MB, 500K commands/month |

How the full text is paid for: the first ~2 batches (≈ 10–20 paragraphs) translate when the reader opens the
translation; the rest only when they click *Translate more* / *Translate everything*. Each paragraph is translated
once and stored. When the monthly DeepL budget (`DEEPL_MONTHLY_CHAR_LIMIT`, default 480,000) is reached, Mistral
(then Groq) translates instead — slower, but free.

### a) Mistral API key (AI summaries, main engine)
1. Sign up at https://console.mistral.ai (no credit card; you may be asked to verify a phone number).
2. Activate the free plan: Admin / Subscription → *Experiment for free*.
3. *API Keys* → *Create new key* → copy it → `MISTRAL_API_KEY`.

Note: on the free plan Mistral may use the requests to train its models. The app only sends public court decisions,
never anything a visitor types.

### b) Groq API key (free fallback)
1. Sign up at https://console.groq.com with e-mail or Google (no credit card).
2. https://console.groq.com/keys → *Create API Key* → copy it (starts with `gsk_`) → `GROQ_API_KEY`.

Groq is used when Mistral fails or is rate-limited. Its free plan has small per-minute limits, so it receives a
shorter excerpt (`GROQ_MAX_CHARS`) and one language per request.

### c) DeepL API Free key (translation) — you already have it
`DEEPL_API_KEY` (ends with `:fx`).

### d) Upstash Redis (permanent storage)
1. https://console.upstash.com → sign up (no credit card) → *Create Database* → type **Redis**, any name, a region
   in Europe (e.g. Frankfurt), plan **Free**.
2. On the database page, section **REST API**: copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

(Alternative: Vercel → Project → **Storage** → *Upstash for Redis* → Free plan → *Connect*; Vercel then adds
`KV_REST_API_URL` / `KV_REST_API_TOKEN` itself.)

Without Upstash the site still works, but on Vercel the cache lives in `/tmp` and is lost on every restart — summaries
and translations would be generated (and paid from the free quotas) again.

### e) Vercel environment variables
Project → Settings → Environment Variables:

| Name | Value |
|---|---|
| `OLDP_API_TOKEN` | your Open Legal Data token |
| `DEEPL_API_KEY` | your DeepL Free key |
| `MISTRAL_API_KEY` | from a) |
| `GROQ_API_KEY` | from b) |
| `UPSTASH_REDIS_REST_URL` | from d) |
| `UPSTASH_REDIS_REST_TOKEN` | from d) |
| `NEXT_PUBLIC_DEFAULT_MOCK_MODE` | `false` |

Then **Deployments → ⋯ → Redeploy** (new variables only apply to a new deployment).

Check: the header shows green dots for **DeepL** and **Mistral · Groq**. Hovering shows this month's DeepL usage and
today's number of new AI summaries.

### f) Optional: featured cases
Featured cases (★) load instantly and cost nothing, so HR sees the best examples first:
```bash
npm run dev                                   # locally, with your keys in .env.local (or Ollama running)
npm run showcase -- 123456 234567 345678      # Case IDs from the case view
git add data/showcase.json && git commit -m "Featured cases" && git push
```

### Local development
Locally (no Upstash keys) everything is stored in `.cache/`. With `MISTRAL_API_KEY` in `.env.local` the local app uses
Mistral too; set `SUMMARY_PROVIDER=ollama` to use your local model instead. Local and online share budgets and stored
summaries only if both use the same Upstash database.

### Limits & safeguards
- `DEEPL_MONTHLY_CHAR_LIMIT` stops DeepL slightly below its free 500,000 characters; then Mistral → Groq translate.
  When everything is used up, the text stays German with a notice.
- `AI_DAILY_LIMIT` caps new summaries per day for the whole site; per visitor and hour: `LIMIT_SUMMARIES_PER_HOUR`,
  `LIMIT_FULLTEXT_BATCHES_PER_HOUR`, `LIMIT_EXCERPT_BATCHES_PER_HOUR`.
- Vercel Hobby is for personal, non-commercial projects. Mistral's and Groq's free plans are meant for evaluation and
  prototypes — fine for a portfolio, not for a production service.
