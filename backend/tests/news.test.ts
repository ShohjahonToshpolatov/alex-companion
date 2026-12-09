import { afterEach, expect, it, vi } from "vitest";

const article = {
  title: "UK sample story",
  description: null,
  url: "https://example.org/story",
  publishedAt: "2026-01-01T12:00:00Z",
  source: { name: "Example" },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("falls back to English London/UK coverage and caches it for subsequent calls", async () => {
  vi.stubEnv("NEWS_API_KEY", "fixture-only");
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ status: "ok", articles: [article] }))
    .mockResolvedValueOnce(Response.json({ status: "ok", articles: [article] }));
  vi.stubGlobal("fetch", fetch);
  const { readNews } = await import("../src/services/news");

  const result = await readNews();
  expect(result).toMatchObject({ title: "News about London/UK", status: "live", articles: [article] });
  const top = new URL(fetch.mock.calls[0][0]);
  expect(top.pathname).toBe("/v2/top-headlines");
  expect(top.searchParams.get("country")).toBe("gb");
  const fallback = new URL(fetch.mock.calls[1][0]);
  expect(fallback.pathname).toBe("/v2/everything");
  expect(Object.fromEntries(fallback.searchParams)).toMatchObject({
    q: 'London OR "United Kingdom"', sortBy: "publishedAt", language: "en",
  });
  expect(await readNews()).toEqual(result);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("keeps the UK title when top headlines supply at least three stories", async () => {
  vi.stubEnv("NEWS_API_KEY", "fixture-only");
  const fetch = vi.fn().mockResolvedValue(Response.json({
    status: "ok", articles: [article, { ...article, url: article.url + "/2" }, { ...article, url: article.url + "/3" }],
  }));
  vi.stubGlobal("fetch", fetch);
  const { readNews } = await import("../src/services/news");
  expect(await readNews()).toMatchObject({ title: "UK headlines", status: "live" });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("returns an empty unavailable feed when both requests fail", async () => {
  vi.stubEnv("NEWS_API_KEY", "fixture-only");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  const { readNews } = await import("../src/services/news");
  expect(await readNews()).toEqual({ title: "UK headlines", status: "unavailable", articles: [] });
});
