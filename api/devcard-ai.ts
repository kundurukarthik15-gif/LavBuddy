/// <reference types="node" />
/**
 * Optional Gemini AI enhancement for Card Buddy (`POST /api/devcard-ai`).
 *
 * Uses the standard Gemini REST API via fetch (zero new npm dependencies).
 * Reads GEMINI_API_KEY (or GOOGLE_API_KEY fallback) from server env only —
 * the key never reaches the client bundle or GitHub.
 */

export interface AiCardRequest {
  name: string;
  login: string;
  bio?: string | null;
  persona?: string;
  tier?: string;
  skills?: string[];
  repos?: number;
  followers?: number;
  topRepos?: { name: string; stars: number; description?: string | null }[];
  streak?: number;
}

export interface AiCardResponse {
  bio: string;
  vibe: string;
  funFact: string;
}

const DEFAULT_MODEL = "gemini-2.5-flash";

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || undefined;
}

function getModel(): string {
  const custom = process.env.GEMINI_MODEL?.trim();
  return custom && /^[a-z0-9._-]+$/i.test(custom) ? custom : DEFAULT_MODEL;
}

function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function buildPrompt(input: AiCardRequest): string {
  const reposList = (input.topRepos ?? [])
    .slice(0, 3)
    .map((r) => `- ${clip(r.name, 60)} (${Number(r.stars) || 0} stars): ${clip(r.description, 120) || "No description"}`)
    .join("\n");

  return [
    "You write crisp, authentic copy for a GitHub Developer Card.",
    "Return ONLY valid JSON with these exact keys: bio, vibe, funFact.",
    "Rules:",
    "- bio: max 16 words, punchy professional developer bio (no hashtags, no emojis).",
    "- vibe: max 14 words, stylish one-liner describing their engineering identity.",
    "- funFact: max 16 words, concrete highlight based strictly on the provided stats/repos.",
    "- Do NOT invent companies, degrees, or stats that are not listed below.",
    "",
    `Name: ${clip(input.name, 80)}`,
    `Handle: @${clip(input.login, 40)}`,
    `Current bio: ${clip(input.bio, 200) || "None"}`,
    `Persona: ${clip(input.persona, 60) || "Developer"}`,
    `Tier: ${clip(input.tier, 60) || "GitHub Enthusiast"}`,
    `Top skills: ${(input.skills ?? []).slice(0, 5).map((s) => clip(s, 30)).join(", ") || "Open Source"}`,
    `Public original repos: ${Number(input.repos) || 0}`,
    `Followers: ${Number(input.followers) || 0}`,
    `Current streak days: ${Number(input.streak) || 0}`,
    reposList ? `Top repos:\n${reposList}` : "Top repos: None",
  ].join("\n");
}

function parseAiJson(raw: string): AiCardResponse | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const bio = clip(parsed.bio, 180);
    const vibe = clip(parsed.vibe, 160);
    const funFact = clip(parsed.funFact, 180);
    if (!bio || !vibe || !funFact) return null;
    return { bio, vibe, funFact };
  } catch {
    return null;
  }
}

export async function handle(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json(
      { code: "METHOD_NOT_ALLOWED", message: "Use POST /api/devcard-ai." },
      { status: 405, headers: { Allow: "POST" } },
    );
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return Response.json(
      {
        code: "AI_NOT_CONFIGURED",
        message: "Gemini AI is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables (or local .env).",
      },
      { status: 503 },
    );
  }

  let body: AiCardRequest;
  try {
    body = (await request.json()) as AiCardRequest;
  } catch {
    return Response.json({ code: "INVALID_JSON", message: "Request body must be valid JSON." }, { status: 400 });
  }

  const name = clip(body?.name, 80);
  const login = clip(body?.login, 40);
  if (!name || !login) {
    return Response.json({ code: "INVALID_INPUT", message: "name and login are required." }, { status: 400 });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(getModel())}:generateContent`;
  const prompt = buildPrompt({ ...body, name, login });

  try {
    const upstream = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 256,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : 502;
      return Response.json(
        {
          code: "AI_UPSTREAM_ERROR",
          message: upstream.status === 429
            ? "Gemini rate limit reached. Please wait a moment and try again."
            : "Gemini could not generate text right now. Please try again.",
        },
        { status },
      );
    }

    const payload = (await upstream.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const result = parseAiJson(text);
    if (!result) {
      return Response.json(
        { code: "AI_BAD_RESPONSE", message: "Gemini returned an unexpected format. Please try again." },
        { status: 502 },
      );
    }

    return Response.json(result, { status: 200 });
  } catch {
    return Response.json(
      { code: "AI_NETWORK_ERROR", message: "Could not reach the Gemini API. Please try again." },
      { status: 502 },
    );
  }
}

export const POST = (request: Request) => handle(request);
