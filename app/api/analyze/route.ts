import { NextRequest } from "next/server";
import { GoogleGenAI, Type, Tool } from "@google/genai";
import axios from "axios";

import { MerchantReport } from "@/lib/types";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

const SUBPAGE_KEYWORDS = [
  "privacy",
  "terms",
  "tos",
  "legal",
  "pricing",
  "refund",
  "return",
  "cancellation",
  "shipping",
  "about",
  "contact",
  "kyc",
  "compliance",
];

const MAX_SUBPAGES = 6;
const MAX_AGENT_TURNS = 4;

type StreamEvent =
  | { type: "stage"; id: string; status: "start" | "done"; label?: string }
  | { type: "thought"; text: string }
  | { type: "tool_call"; tool: string; input: any; summary: string }
  | { type: "tool_result"; tool: string; summary: string }
  | { type: "complete"; data: MerchantReport }
  | { type: "error"; error: string };

type Emit = (event: StreamEvent) => void;

// ------------------------------
// Tool declarations
// ------------------------------
const TOOLS: Tool[] = [
  {
    functionDeclarations: [
      {
        name: "fetch_page",
        description:
          "Fetch and extract content from a specific URL on the merchant's own site that has not been analyzed yet. Use this when you suspect a pricing, legal, refund, or compliance page exists at a specific path but it wasn't in the pages already provided, or when a page's content was too thin to draw a conclusion from.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            url: {
              type: Type.STRING,
              description: "Full absolute URL to fetch, must be on the merchant's own domain.",
            },
            reason: {
              type: Type.STRING,
              description: "One sentence on why this page is needed.",
            },
          },
          required: ["url", "reason"],
        },
      },
      {
        name: "check_domain_age",
        description:
          "Look up how old the merchant's domain registration is via RDAP. Newly registered domains (under ~90 days) are a meaningful fraud signal for payment onboarding. Use this at least once per analysis.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            domain: {
              type: Type.STRING,
              description: "Bare domain name, e.g. example.com (no protocol, no path).",
            },
          },
          required: ["domain"],
        },
      },
      {
        name: "search_web",
        description:
          "Search the open web for independent signals about this specific merchant entity: fraud reports, scam complaints, regulatory or legal actions, news coverage, negative reviews. WARNING: many businesses share common brand names, a generic brand search can return an unrelated company. Only call this after you have looked at the merchant's own legal/about/registration pages (via fetch_page if needed) so you have their exact legal entity name, registration number, or city/state to disambiguate with. If you don't have any of that yet, fetch a legal or about page first instead of guessing.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description:
                "Specific search query. Prefer the merchant's exact registered/legal entity name if you found one. If only a generic brand name is available, append disambiguating context (industry + city, or industry + country) to the query itself.",
            },
            entity_context: {
              type: Type.STRING,
              description:
                "The specific identifying detail you're using to confirm results refer to THIS merchant and not a same-named unrelated company: exact legal name, registration number, address, or 'no disambiguating info found, brand name only' if that's genuinely all you have.",
            },
          },
          required: ["query", "entity_context"],
        },
      },
      {
        name: "flag_for_manual_review",
        description:
          "Escalate this merchant for human review instead of guessing when signals genuinely conflict and you cannot confidently resolve risk from available information, e.g. a high-risk-sounding category alongside strong compliance signals, or search results that can't be confirmed as the same entity. Use sparingly, only for real unresolved conflicts, not as a default safety net.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            reason: {
              type: Type.STRING,
              description: "The specific conflicting or unresolved signals that justify escalation.",
            },
          },
          required: ["reason"],
        },
      },
    ],
  },
];

// ------------------------------
// Tool implementations
// ------------------------------
async function fetchPageTool(url: string, alreadyFetched: Set<string>): Promise<any> {
  if (alreadyFetched.has(url)) {
    return { url, note: "Already fetched earlier in this analysis, reuse that result." };
  }
  if (alreadyFetched.size >= MAX_SUBPAGES + 3) {
    return { url, error: "Page fetch budget exhausted for this analysis." };
  }

  alreadyFetched.add(url);

  try {
    const [result] = await extractUrlsWithParallelAI([url]);
    return {
      url,
      title: result?.title || "Untitled",
      excerpt: (result?.excerpts || []).join("\n").slice(0, 2500),
    };
  } catch (err) {
    return { url, error: "Failed to fetch this page." };
  }
}

async function checkDomainAgeTool(domain: string): Promise<any> {
  try {
    const response = await axios.get(`https://rdap.org/domain/${domain}`, { timeout: 5000 });
    const events = response.data?.events ?? [];
    const registration = events.find((e: any) => e.eventAction === "registration");

    if (!registration?.eventDate) {
      return { domain, found: false, note: "No registration event in RDAP response." };
    }

    const registrationDate = new Date(registration.eventDate);
    const ageInDays = Math.floor((Date.now() - registrationDate.getTime()) / 86400000);

    return {
      domain,
      found: true,
      registrationDate: registration.eventDate,
      ageInDays,
      isNewlyRegistered: ageInDays < 90,
    };
  } catch (err) {
    return { domain, found: false, error: "RDAP lookup failed or unsupported registry." };
  }
}

// NOTE: endpoint/response shape for Parallel AI's search product is assumed
// to mirror their extract API (same auth header, similar results[] shape).
// Verify against your actual Parallel AI account/docs — if the search
// endpoint or field names differ, this is the one function to adjust.
async function searchWebTool(query: string, entityContext: string): Promise<any> {
  const apiKey = process.env.PARALLEL_AI_API_KEY;

  if (!apiKey) {
    return { query, error: "Web search unavailable, PARALLEL_AI_API_KEY missing." };
  }

  try {
    const response = await axios.post(
      "https://api.parallel.ai/v1/search",
      {
        search_queries: [query],
        objective: `Find independent, real-world signals about this specific business entity for payment-risk onboarding: fraud reports, scam complaints, regulatory or legal actions, news coverage, negative reviews. Disambiguating context provided by the analyst: ${entityContext}. Only consider results that plausibly match this context, ignore unrelated companies that merely share the name.`,
        advanced_settings: { max_results: 5 },
      },
      {
        headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
        timeout: 15000,
      }
    );

    const results = response.data?.results ?? [];

    return {
      query,
      entityContext,
      results: results.slice(0, 5).map((r: any) => ({
        title: r.title,
        url: r.url,
        snippet: (r.excerpts ?? []).join(" ").slice(0, 400),
      })),
    };
  } catch (err) {
    console.error("[ParallelAI Search]", err);
    return { query, error: "Web search failed." };
  }
}

// ------------------------------
// Parallel AI Extract
// ------------------------------
async function extractUrlsWithParallelAI(urls: string[]): Promise<any[]> {
  if (urls.length === 0) return [];

  try {
    const apiKey = process.env.PARALLEL_AI_API_KEY;

    if (!apiKey) {
      console.warn("[API] PARALLEL_AI_API_KEY missing. Falling back to scraping.");
      return Promise.all(urls.map((u) => fallbackScrape(u)));
    }

    const response = await axios.post(
      "https://api.parallel.ai/v1/extract",
      {
        urls,
        advanced_settings: { full_content: false },
        objective:
          "summary of the merchant's website, including business model, products, pricing, target customers, payment methods, geographic presence, refund policy, compliance information, and risk signals.",
      },
      {
        headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
        timeout: 20000,
      }
    );

    const results = response.data?.results ?? [];

    return results.map((extracted: any, i: number) => ({
      url: urls[i],
      title: extracted.title || "Untitled",
      excerpts: extracted.excerpts ?? [],
      rawText: (extracted.excerpts ?? []).join("\n\n"),
    }));
  } catch (err) {
    console.error("[ParallelAI]", err);
    return Promise.all(urls.map((u) => fallbackScrape(u)));
  }
}

async function fallbackScrape(url: string): Promise<any> {
  try {
    const response = await axios.get(url, { timeout: 5000, headers: { "User-Agent": "Mozilla/5.0" } });
    const html = response.data;
    const title = html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1] ?? "Unknown";
    const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? "";

    return {
      url,
      title,
      excerpts: [description].filter(Boolean),
      rawText: description,
      hasSSL: url.startsWith("https"),
      contentLength: html.length,
    };
  } catch {
    return { url, title: "Unavailable", excerpts: [], rawText: "", hasSSL: url.startsWith("https") };
  }
}

async function findSubPageLinks(baseUrl: string): Promise<string[]> {
  try {
    const response = await axios.get(baseUrl, { timeout: 5000, headers: { "User-Agent": "Mozilla/5.0" } });
    const html: string = response.data;
    const base = new URL(baseUrl);
    const hrefMatches = [...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => m[1]);
    const candidates = new Set<string>();

    for (const href of hrefMatches) {
      const lower = href.toLowerCase();
      if (!SUBPAGE_KEYWORDS.some((kw) => lower.includes(kw))) continue;
      try {
        const resolved = new URL(href, base).toString();
        if (new URL(resolved).hostname !== base.hostname) continue;
        candidates.add(resolved);
      } catch {
        continue;
      }
    }

    return Array.from(candidates).slice(0, MAX_SUBPAGES);
  } catch (err) {
    console.error("[SubPageLinks]", err);
    return [];
  }
}

async function getDomainInfo(domain: string) {
  try {
    const response = await axios.get(`https://dns.google/resolve?name=${domain}&type=A`);
    return { domain, hasValidDNS: response.data.Answer?.length > 0, registrar: "Unknown" };
  } catch {
    return { domain, hasValidDNS: false, registrar: "Unknown" };
  }
}

function mergeWebsiteData(mainResult: any, subResults: any[]) {
  const pages = [mainResult, ...subResults];
  const combinedExcerpts = pages
    .map((p) => {
      const label = p.url ? `[${p.url}]` : "";
      const text = (p.excerpts ?? []).join("\n");
      return text ? `${label}\n${text}` : "";
    })
    .filter(Boolean);

  return {
    title: mainResult.title,
    excerpts: combinedExcerpts,
    rawText: combinedExcerpts.join("\n\n"),
    pagesAnalyzed: pages.map((p) => p.url).filter(Boolean),
  };
}

// ------------------------------
// Agentic analysis loop
// ------------------------------
function buildInitialPrompt(merchantName: string, website: string, websiteData: any, domainInfo: any) {
  return `
You are an AI Merchant Intelligence Agent working for a fintech company like Razorpay.

Your job is to analyze merchants for payment onboarding.

Only use information provided to you directly or returned by your tools. Never invent facts.

You have four tools available:
- fetch_page: fetch a specific page on the merchant's own site you suspect exists but wasn't given to you, or to get more detail on a page that was too thin.
- check_domain_age: RDAP lookup for domain registration age. Call this at least once, newly registered domains are a meaningful fraud signal.
- search_web: search the open web for independent signals (fraud reports, regulatory actions, news, reviews). Many businesses share common brand names, so before calling this, try to establish the merchant's exact legal entity name or registration number from their own legal/about pages via fetch_page. If you only have a generic brand name, say so explicitly in entity_context rather than pretending you've confirmed identity.
When using search_web, investigate:

- bankruptcy
- liquidation
- insolvency
- sanctions
- regulatory enforcement
- lawsuits
- license revocation
- cease-and-desist orders
- major fraud reports
- criminal investigations
- active business status

Do not search only for fraud.

Search for any publicly available information that materially affects onboarding risk.
- flag_for_manual_review: escalate to a human when signals genuinely conflict and you can't confidently resolve them yourself. Use sparingly.

Briefly narrate your reasoning in plain text before you decide to call a tool or finalize, so a reviewer can see why. Use tools only when they would materially change your assessment, not "just in case."

Once you have enough signal, stop calling tools and respond with ONLY the final JSON object described below, no prose, no markdown fences.

If information is missing even after tool use, note it in "missingInformation" and generate relevant "followUpQuestions" a payments risk analyst would ask the merchant.

For each recommended action, generate BOTH a short "title" (under 8 words) AND a separate "description" (1-2 sentences). Title and description must not be the same text or one a substring of the other.

Merchant Name (parsed from domain, may not be the exact legal name):
${merchantName}

Website:
${website}

Pages Already Analyzed:
${(websiteData.pagesAnalyzed || [website]).join("\n")}

Website Title:
${websiteData.title}

Combined Content So Far:
${websiteData.excerpts.join("\n\n")}

DNS Valid:
${domainInfo.hasValidDNS ? "Yes" : "No"}

Merchant Viability

Determine whether the business is:

- actively operating
- temporarily suspended
- bankrupt
- under liquidation
- dissolved
- acquired and shut down
- sanctioned
- permanently closed

If the merchant is no longer operating,
increase risk significantly regardless of domain age or website quality.

### Risk Scoring Rules

The risk score should reflect whether the merchant is suitable for payment onboarding, not merely whether information is reliable.

Increase the risk score when:

- the merchant is bankrupt
- the merchant is undergoing liquidation
- the business has ceased operations
- payment services have been shut down
- regulatory enforcement has halted operations
- sanctions exist
- severe compliance violations exist
- fraud indicators are confirmed

Do NOT assign a low risk score simply because the information is certain.

Confidence measures certainty of the analysis.

Risk score measures onboarding risk.

These are independent values.

When you are done gathering information, return exactly this JSON schema and nothing else:

{
  "industry":"",
  "businessModel":"",
  "description":"",
  "confidence":0.0,
  "riskScore":0,
  "paymentMethods":[],
  "recommendedActions":[
    { "title":"", "description":"", "priority":"" }
  ],
  "aiReasoning":"",
  "evidence":[
    { "source":"", "description":"", "confidence":0.0 }
  ],
  "riskFlags":[
    { "category":"", "severity":"", "description":"" }
  ],
  "missingInformation":[],
  "followUpQuestions":[],
  "domainAge":{ "ageInDays": null, "isNewlyRegistered": false },
  "requiresManualReview": false,
  "manualReviewReason": ""
}
`;
}

const SELF_CHECK_PROMPT = `
Before finalizing, self-check your draft answer against your own gathered evidence:
- Does riskScore roughly match the severity distribution of riskFlags (e.g. a high riskScore with only "low" flags is inconsistent)?
IMPORTANT:
Do not equate a legitimate website with a low-risk merchant.
A merchant may have:
- a legitimate domain,
- professional website,
- strong documentation,
and still represent an unacceptable onboarding risk.
Risk score must reflect onboarding risk rather than website authenticity.
- Does confidence reflect how much of missingInformation is populated (more unresolved gaps should mean lower confidence, not higher)?
- Is every riskFlag traceable to something in the evidence or a tool result, not assumed?
- If you called search_web, does entity_context actually support treating those results as this merchant, or could they belong to an unrelated same-named company? If uncertain, remove that evidence rather than keep it.

If anything is inconsistent, revise it now. Then return ONLY the corrected final JSON object, no prose, no markdown fences.
`;

interface AgentActivityEntry {
  tool: string;
  input: any;
  summary: string;
}

async function runAgenticAnalysis(
  merchantName: string,
  website: string,
  websiteData: any,
  domainInfo: any,
  domain: string,
  emit: Emit
): Promise<{ text: string; agentActivity: AgentActivityEntry[] }> {
  const agentActivity: AgentActivityEntry[] = [];
  const fetchedUrls = new Set<string>(websiteData.pagesAnalyzed || []);

  let contents: any[] = [
    { role: "user", parts: [{ text: buildInitialPrompt(merchantName, website, websiteData, domainInfo) }] },
  ];

  let finalText = "";

  for (let turn = 0; turn < MAX_AGENT_TURNS; turn++) {
    const result = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents,
      config: { tools: TOOLS },
    });

    const candidate = result.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const functionCalls = parts.filter((p: any) => p.functionCall);

    // Surface the model's own reasoning text, if any, before acting or finalizing.
    // Only emit this when there ARE function calls this turn — otherwise the
    // "text" part is the raw final JSON, which shouldn't be shown as prose.
    if (functionCalls.length > 0) {
      const reasoningText = parts
        .filter((p: any) => p.text && p.text.trim())
        .map((p: any) => p.text.trim())
        .join(" ");
      if (reasoningText) {
        emit({ type: "thought", text: reasoningText });
      }
    }

    if (functionCalls.length === 0) {
      finalText = parts.map((p: any) => p.text || "").join("");
      contents.push({ role: "model", parts });
      break;
    }

    contents.push({ role: "model", parts });

    const responseParts: any[] = [];
    for (const fc of functionCalls) {
      const call = fc.functionCall;
      if (!call) continue;
      const { name, args: rawArgs } = call;
      const args: any = rawArgs ?? {};
      let output: any;

      if (name === "fetch_page") {
        const summary = `Fetching ${args.url}${args.reason ? ` — ${args.reason}` : ""}`;
        emit({ type: "tool_call", tool: "fetch_page", input: args, summary });
        output = await fetchPageTool(args.url, fetchedUrls);
        agentActivity.push({ tool: "fetch_page", input: args, summary });
        emit({
          type: "tool_result",
          tool: "fetch_page",
          summary: output?.error ? `Failed: ${output.error}` : `Got content from ${args.url}`,
        });
      } else if (name === "check_domain_age") {
        const targetDomain = args.domain || domain;
        const summary = `Checking domain age for ${targetDomain}`;
        emit({ type: "tool_call", tool: "check_domain_age", input: args, summary });
        output = await checkDomainAgeTool(targetDomain);
        agentActivity.push({ tool: "check_domain_age", input: args, summary });
        emit({
          type: "tool_result",
          tool: "check_domain_age",
          summary: output?.found
            ? `Domain is ${output.ageInDays} days old${output.isNewlyRegistered ? " (newly registered)" : ""}`
            : "Domain age lookup unavailable",
        });
      } else if (name === "search_web") {
        const summary = `Searching web for "${args.query}" (context: ${args.entity_context})`;
        emit({ type: "tool_call", tool: "search_web", input: args, summary });
        output = await searchWebTool(args.query, args.entity_context);
        agentActivity.push({ tool: "search_web", input: args, summary });
        emit({
          type: "tool_result",
          tool: "search_web",
          summary: output?.error ? `Failed: ${output.error}` : `Found ${output.results?.length ?? 0} results`,
        });
      } else if (name === "flag_for_manual_review") {
        const summary = `Flagged for manual review: ${args.reason}`;
        emit({ type: "tool_call", tool: "flag_for_manual_review", input: args, summary });
        output = { acknowledged: true };
        agentActivity.push({ tool: "flag_for_manual_review", input: args, summary });
        emit({ type: "tool_result", tool: "flag_for_manual_review", summary: "Noted for report" });
      } else {
        output = { error: `Unknown tool ${name}` };
      }

      responseParts.push({ functionResponse: { name, response: output } });
    }

    contents.push({ role: "user", parts: responseParts });
  }

  if (!finalText) {
    contents.push({
      role: "user",
      parts: [{ text: "You have used your available tool calls. Return your final JSON answer now, no more tool calls." }],
    });
    const forced = await ai.models.generateContent({ model: "gemini-3.1-flash-lite", contents });
    finalText = forced.text ?? "";
    contents.push({ role: "model", parts: [{ text: finalText }] });
  }

  // Guaranteed self-check pass, independent of the tool-call turn budget above.
  emit({ type: "thought", text: "Running a consistency self-check before finalizing..." });
  contents.push({ role: "user", parts: [{ text: SELF_CHECK_PROMPT }] });

  const selfCheckResult = await ai.models.generateContent({ model: "gemini-3.1-flash-lite", contents });
  const selfCheckText = selfCheckResult.text ?? "";

  return { text: selfCheckText || finalText, agentActivity };
}

async function generateMerchantReportWithAI(
  merchantName: string,
  website: string,
  websiteData: any,
  domainInfo: any,
  domain: string,
  emit: Emit
): Promise<MerchantReport> {
  const { text, agentActivity } = await runAgenticAnalysis(merchantName, website, websiteData, domainInfo, domain, emit);

  const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();

  let analysisData: any = {};
  try {
    analysisData = JSON.parse(cleaned);
  } catch {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      analysisData = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error("Gemini did not return valid JSON after agentic loop.");
    }
  }

  const rawActions = analysisData.recommendedActions;
  const normalizedActions = Array.isArray(rawActions)
    ? rawActions.map((a: any) =>
        typeof a === "string"
          ? { title: a, description: a, priority: "medium" }
          : {
              title: a.title || "Untitled recommendation",
              description: a.description || a.title || "",
              priority: a.priority || "medium",
            }
      )
    : [];

  return {
    merchantName,
    website,
    industry: analysisData.industry || "Unknown",
    businessModel: analysisData.businessModel || "Unknown",
    description: analysisData.description || "Merchant analysis completed.",
    evidence: (analysisData.evidence || []).map((e: any) => ({
      source: e.source,
      description: e.description,
      confidence: e.confidence,
    })),
    riskFlags: (analysisData.riskFlags || []).map((r: any) => ({
      category: r.category,
      severity: r.severity,
      description: r.description,
    })),
    missingInformation: analysisData.missingInformation || [],
    paymentProducts: (analysisData.paymentMethods || []).map((method: string) => ({
      name: method,
      status: "detected",
      indicators: ["Public website signal"],
    })),
    followUpQuestions: analysisData.followUpQuestions || [],
    recommendations: normalizedActions.map((a: any) => ({
      title: a.title,
      description: a.description,
      priority: a.priority,
    })),
    analysisReasoning: analysisData.aiReasoning || "Generated using Gemini.",
    analysisDate: new Date().toISOString(),
    confidence: analysisData.confidence ?? 0.8,
    riskScore: analysisData.riskScore ?? 40,
    domainAge: analysisData.domainAge ?? { ageInDays: null, isNewlyRegistered: false },
    requiresManualReview: analysisData.requiresManualReview ?? false,
    manualReviewReason: analysisData.manualReviewReason || undefined,
    agentActivity,
  } as MerchantReport;
}

// ------------------------------
// POST Route — streams NDJSON events as analysis progresses
// ------------------------------
export async function POST(request: NextRequest) {
  const { url } = await request.json();

  if (!url) {
    return new Response(JSON.stringify({ type: "error", error: "URL is required" }) + "\n", {
      status: 400,
      headers: { "Content-Type": "application/x-ndjson" },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const emit: Emit = (event) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        const normalizedUrl = url.startsWith("http") ? url : `https://${url}`;
        const parsedUrl = new URL(normalizedUrl);
        const merchantName = parsedUrl.hostname.replace("www.", "").split(".")[0];
        const domain = parsedUrl.hostname;

        emit({ type: "stage", id: "search", status: "start", label: "Searching merchant data" });
        const [mainResult] = await extractUrlsWithParallelAI([normalizedUrl]);
        emit({ type: "stage", id: "search", status: "done" });

        emit({ type: "stage", id: "crawl", status: "start", label: "Crawling website" });
        const subUrls = await findSubPageLinks(normalizedUrl);
        const subResults = await extractUrlsWithParallelAI(subUrls);
        emit({ type: "stage", id: "crawl", status: "done" });

        emit({ type: "stage", id: "analyze", status: "start", label: "Analyzing content" });
        const websiteData = mergeWebsiteData(mainResult, subResults);
        const domainInfo = await getDomainInfo(domain);
        emit({ type: "stage", id: "analyze", status: "done" });

        emit({ type: "stage", id: "generate", status: "start", label: "Agent reasoning & report generation" });
        const report = await generateMerchantReportWithAI(
          merchantName,
          normalizedUrl,
          websiteData,
          domainInfo,
          domain,
          emit
        );
        emit({ type: "stage", id: "generate", status: "done" });

        emit({ type: "complete", data: report });
      } catch (error) {
        console.error("[Analyze API]", error);
        emit({ type: "error", error: error instanceof Error ? error.message : "Analysis failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
      "Transfer-Encoding": "chunked",
    },
  });
}