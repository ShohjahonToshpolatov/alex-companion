import { z } from "zod";

const article = z.object({
  title: z.string(),
  description: z.string().nullable(),
  url: z.string().url().refine((url) => /^https?:\/\//i.test(url)),
  publishedAt: z.string().datetime({ offset: true }),
  source: z.object({ name: z.string() }),
});
type Article = z.infer<typeof article>;
type Feed = { title: "UK headlines" | "News about London/UK"; articles: Article[] };

const ukTitle = "UK headlines";
let cache: { expires: number; feed: Feed } | undefined;
let pending: Promise<Feed> | undefined;

async function fetchArticles(key: string, endpoint: string, params: Record<string, string>) {
  const response = await fetch("https://newsapi.org/v2/" + endpoint + "?" + new URLSearchParams({ ...params, pageSize: "8" }), {
    headers: { "X-Api-Key": key },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("NewsAPI returned " + response.status);
  const payload = z.object({ status: z.literal("ok"), articles: z.array(z.unknown()) }).parse(await response.json());
  return payload.articles.flatMap((entry) => {
    const parsed = article.safeParse(entry);
    return parsed.success && parsed.data.title !== "[Removed]" ? [parsed.data] : [];
  });
}

async function fetchNews(key: string): Promise<Feed> {
  const headlines = await fetchArticles(key, "top-headlines", { country: "gb" }).catch(() => undefined);
  if (headlines && headlines.length >= 3) return { title: ukTitle, articles: headlines };
  try {
    const articles = await fetchArticles(key, "everything", {
      q: 'London OR "United Kingdom"', sortBy: "publishedAt", language: "en",
    });
    if (articles.length || !headlines?.length) return { title: "News about London/UK", articles };
  } catch (error) {
    if (!headlines?.length) throw error;
  }
  return { title: ukTitle, articles: headlines ?? [] };
}

export async function readNews() {
  const key = process.env.NEWS_API_KEY;
  if (!key) return { status: "unconfigured", title: ukTitle, articles: [] };
  if (cache && cache.expires > Date.now()) return { status: "live", ...cache.feed };
  try {
    pending ??= fetchNews(key).then((feed) => {
      cache = { feed, expires: Date.now() + 30 * 60_000 };
      return feed;
    }).finally(() => { pending = undefined; });
    return { status: "live", ...await pending };
  } catch {
    return { status: cache ? "cached" : "unavailable", ...(cache?.feed ?? { title: ukTitle, articles: [] }) };
  }
}
