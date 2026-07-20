# Merchant Risk Intelligence Agent

Merchant Risk Intelligence Agent is an agentic AI system that analyzes a merchant's website and public footprint to generate a structured payment onboarding risk assessment. Starting from only a merchant URL, the agent gathers evidence, performs external verification, reasons using Gemini function calling, and produces an explainable risk report with supporting evidence, red flags, recommendations, and an auditable tool trace. 

Built for the Razorpay AI Builders challenge- by Navya Nayer

Given just a merchant URL, the agent autonomously crawls the site, checks domain registration age, searches the web for independent fraud/compliance signals, and reasons step-by-step (via Gemini function calling) to produce a risk-scored report with evidence, red flags, and recommended actions — streamed live to the client as it works.

**Live demo:** [https://merchant-risk-agent.vercel.app](https://merchant-risk-agent.vercel.app) *(placeholder — will be updated with the actual deployment link)*

---
## Problem Statement

Payment service providers receive thousands of onboarding requests from merchants every day. Manual review is expensive and slow, while fully automated approval risks fraud and compliance failures. This project demonstrates how agentic AI can accelerate merchant onboarding by automatically collecting evidence, verifying public signals, explaining its reasoning, and identifying cases that still require human review.

---
## Highlights

- 🤖 Agentic AI workflow powered by Gemini function calling
- 🌐 Parallel AI Extract for merchant website understanding
- 🔎 Parallel AI Search for external verification
- ⚠️ Explainable evidence-backed risk assessment
- 🧑 Human review escalation when confidence is insufficient
- 📈 Live streamed analysis
---
## How it works

### 1. Evidence Collection
- The merchant's homepage is fetched and summarized via **Parallel AI's Extract API** (with a raw-scrape fallback if no API key is set).
- The site is crawled for likely sub-pages (`privacy`, `terms`, `pricing`, `refund`, `kyc`, `about`, etc.) up to `MAX_SUBPAGES` (6).
- A basic DNS check confirms the domain resolves.

### 2. Agentic reasoning loop
All of the above is handed to **Gemini (`gemini-3.1-flash-lite`)** as context, along with four tools it can call over up to `MAX_AGENT_TURNS` (4) turns:

| Tool | Purpose |
|---|---|
| `fetch_page` | Pull a specific page on the merchant's own domain the agent suspects exists (e.g. a legal page not caught by the crawl) or wants more detail on. |
| `check_domain_age` | RDAP lookup for domain registration age — newly registered domains (<90 days) are treated as a fraud signal. Expected to be called at least once. |
| `search_web` | Searches the open web (via Parallel AI Search) for independent signals — fraud reports, regulatory actions, news, reviews. The agent is instructed to first establish the merchant's exact legal entity name (via `fetch_page` on legal/about pages) before searching, to avoid conflating same-named but unrelated businesses. |
| `flag_for_manual_review` | Escalates to a human reviewer when signals genuinely conflict and can't be confidently resolved — used sparingly, not as a default. |

The model narrates its reasoning in plain text before each tool call or before finalizing, so a human reviewer can see *why* it did what it did.

### 3. Self-check pass
Before returning a final answer, the agent runs one guaranteed self-consistency pass, checking:
- Does `riskScore` match the severity distribution of `riskFlags`?
- Does `confidence` appropriately reflect unresolved items in `missingInformation`?
- Is every `riskFlag` traceable to actual evidence or a tool result (not assumed)?
- If `search_web` was used, does the `entity_context` genuinely support that the results are about *this* merchant (not a same-named unrelated company)?

Any inconsistencies are corrected before the final JSON report is returned.

### 4. Streaming output
The API streams **NDJSON** (newline-delimited JSON) events as the analysis progresses, so a frontend can render live progress rather than waiting on a single blocking response.

---

## Agent architecture

```
                         ┌─────────────────────────┐
                         │   POST /api/analyze      │
                         │   { url }                 │
                         └────────────┬─────────────┘
                                      │
                 ┌────────────────────┼────────────────────┐
                 ▼                    ▼                    ▼
         ┌───────────────┐   ┌────────────────┐   ┌────────────────┐
         │  Extract main  │   │  Crawl sub-page │   │   DNS check    │
         │  page (Parallel│   │  links (privacy,│   │  (dns.google)  │
         │  AI Extract)   │   │  terms, pricing…)│  │                │
         └───────┬────────┘   └────────┬────────┘   └───────┬────────┘
                 └─────────────────────┼─────────────────────┘
                                       ▼
                         ┌─────────────────────────┐
                         │   Merge website context  │
                         └────────────┬─────────────┘
                                      ▼
        ┌───────────────────────────────────────────────────────┐
        │                 Agentic reasoning loop                 │
        │              (Gemini function calling)                 │
        │                                                         │
        │   turn 1..N (max 4):                                    │
        │     model reasons in plain text ──▶ decides to either   │
        │       (a) call a tool, or (b) finalize                  │
        │                                                         │
        │   Tools available to the model:                        │
        │     • fetch_page             — pull a specific page     │
        │     • check_domain_age       — RDAP lookup               │
        │     • search_web             — independent web signals   │
        │     • flag_for_manual_review — escalate on conflict       │
        │                                                         │
        │   Each tool call + result is streamed to the client      │
        │   live as a `tool_call` / `tool_result` event            │
        └───────────────────────────┬─────────────────────────────┘
                                     ▼
                       ┌─────────────────────────┐
                       │   Self-check pass         │
                       │   (consistency review of  │
                       │   riskScore, confidence,   │
                       │   evidence traceability)   │
                       └────────────┬─────────────┘
                                    ▼
                       ┌─────────────────────────┐
                       │   Final MerchantReport    │
                       │   streamed as `complete`  │
                       └─────────────────────────┘
```

**Design principle:** the model isn't handed a single prompt and asked to guess — it's given tools and told to *go find out*. It decides for itself when it has enough signal to stop, narrating its reasoning at each step so the tool-call trace (`agentActivity`) doubles as an audit trail a human risk reviewer can check.

**Why `gemini-3.1-flash-lite`:** chosen over a larger Gemini model primarily due to budget constraints for this build — it's cheap enough to run multiple reasoning turns plus a guaranteed self-check pass per analysis without costs scaling out of control, while still being capable enough to reliably drive function calling and produce consistent structured JSON. Swapping to a stronger model is a one-line change if accuracy needs to be traded up against cost.


**Why `Parallel AI`:**Parallel AI powers high-quality extraction of JavaScript-heavy merchant websites as well as targeted web search for independent verification signals. Rather than relying solely on homepage scraping, the agent can extract legal, pricing, and compliance pages and combine those with external evidence.

---

## Screenshots

**Case 1 — standard analysis (no web search needed):**

![Normal case screenshot placeholder](./docs/screenshots/normal-case.png)
*Placeholder — screenshot of a run where the agent had enough signal from the site + domain age check alone, without needing `search_web`.*

**Case 2 — `search_web` tool invoked:**

![Search tool called screenshot placeholder](./docs/screenshots/search-tool-case.png)
*Placeholder — screenshot of a run where the agent first pulled the merchant's legal/about page to get an exact entity name, then called `search_web` to check for independent fraud/regulatory signals before finalizing.*

---

## API

### `POST /api/analyze`

**Request body:**
```json
{ "url": "https://example-merchant.com" }
```

**Response:** `Content-Type: application/x-ndjson`, streamed line-by-line. Each line is one JSON event:

| Event type | Shape | Meaning |
|---|---|---|
| `stage` | `{ id, status: "start"\|"done", label? }` | High-level pipeline stage (`search`, `crawl`, `analyze`, `generate`) |
| `thought` | `{ text }` | The agent's own reasoning narration before a tool call or self-check |
| `tool_call` | `{ tool, input, summary }` | A tool the agent decided to invoke, with a human-readable summary |
| `tool_result` | `{ tool, summary }` | Outcome of that tool call |
| `complete` | `{ data: MerchantReport }` | Final structured report (see below) |
| `error` | `{ error }` | Terminal failure message |

### `MerchantReport` shape (final `complete` payload)

```ts
{
  merchantName: string;
  website: string;
  industry: string;
  businessModel: string;
  description: string;
  evidence: { source: string; description: string; confidence: number }[];
  riskFlags: { category: string; severity: string; description: string }[];
  missingInformation: string[];
  paymentProducts: { name: string; status: string; indicators: string[] }[];
  followUpQuestions: string[];
  recommendations: { title: string; description: string; priority: string }[];
  analysisReasoning: string;
  analysisDate: string;       // ISO timestamp
  confidence: number;         // 0–1
  riskScore: number;          // 0–100
  domainAge: { ageInDays: number | null; isNewlyRegistered: boolean };
  requiresManualReview: boolean;
  manualReviewReason?: string;
  agentActivity: { tool: string; input: any; summary: string }[]; // full tool-call trace
}
```

---

## Tech stack

- **Next.js** App Router — `route.ts` API handler with a streamed `ReadableStream` response
- **Gemini (`@google/genai`)** — agentic reasoning + function calling, model `gemini-3.1-flash-lite`
- **Parallel AI** — `extract` (page summarization) and `search` (web search) APIs
- **RDAP** (`rdap.org`) — domain registration age lookups
- **Google Public DNS** (`dns.google`) — basic DNS resolution check
- **axios** — HTTP client for all external calls

---

## Design notes / known limitations

- **Tool call budget**: capped at `MAX_AGENT_TURNS` (4) turns and `MAX_SUBPAGES + 3` (9) total page fetches per analysis, to bound latency and cost. If the model runs out of turns without finalizing, it's forced to return its best-effort JSON on an extra turn.
- **Entity disambiguation is best-effort**: the agent is prompted to avoid confusing same-named but unrelated businesses when web-searching, but this depends on the model's judgment and the quality of `entity_context` it constructs — not a hard guarantee.
- **No persistence**: each request is stateless; nothing is stored or cached between analyses.
- **Fallback scraping is minimal**: if `PARALLEL_AI_API_KEY` isn't set, page content extraction degrades to just `<title>` and meta description — risk analysis quality will drop noticeably.

---

## Possible next steps

- Persist reports (and full `agentActivity` traces) for audit/compliance history
- Add a confidence-weighted retry when `flag_for_manual_review` fires, instead of immediately finalizing
- Rate-limit / cache repeated analyses of the same domain