import { handle } from "../../api/devcard-ai";

const origKey = process.env.GEMINI_API_KEY;
const origGoogleKey = process.env.GOOGLE_API_KEY;

afterEach(() => {
  if (origKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = origKey;
  if (origGoogleKey === undefined) delete process.env.GOOGLE_API_KEY;
  else process.env.GOOGLE_API_KEY = origGoogleKey;
});

function makePost(body: unknown) {
  return new Request("http://localhost:5173/api/devcard-ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/devcard-ai", () => {
  it("rejects non-POST methods", async () => {
    const res = await handle(new Request("http://localhost:5173/api/devcard-ai", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("returns 503 when GEMINI_API_KEY is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    const res = await handle(makePost({ name: "Karthik", login: "karthik" }));
    expect(res.status).toBe(503);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe("AI_NOT_CONFIGURED");
  });

  it("returns 400 when name or login is missing", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const res = await handle(makePost({ name: "Karthik" }));
    expect(res.status).toBe(400);
  });

  it("calls Gemini with x-goog-api-key header and returns parsed JSON", async () => {
    process.env.GEMINI_API_KEY = "secret-test-key";
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      bio: "Builds fast TypeScript apps and open-source developer tools.",
                      vibe: "Shipping clean UI and sharp systems every day.",
                      funFact: "Maintains 12 original repos focused on TypeScript.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await handle(
      makePost({
        name: "Karthik",
        login: "karthik",
        skills: ["TypeScript", "React"],
        repos: 12,
      }),
      mockFetch,
    );

    expect(res.status).toBe(200);
    const data = (await res.json()) as { bio: string; vibe: string; funFact: string };
    expect(data.bio).toContain("TypeScript");
    expect(JSON.stringify(data)).not.toContain("secret-test-key");

    const [, init] = mockFetch.mock.calls[0];
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("secret-test-key");
  });
});
