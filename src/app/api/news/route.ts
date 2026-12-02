import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getUserFromRequest, syncFromSupabase } from "@/lib/dataStore";

export interface LiveNewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: string;
  author?: string;
  image_url?: string;
  published_at: string;
  published_ts: number;
}

const NEWS_FEEDS = [
  {
    url: "https://www.barandbench.com/feed",
    defaultSource: "Bar & Bench",
    category: "Bar & Bench",
    limit: 12,
  },
  {
    url: "https://news.google.com/rss/search?q=Supreme+Court+of+India+OR+High+Court+verdict+legal+news&hl=en-IN&gl=IN&ceid=IN:en",
    defaultSource: "Google News Legal",
    category: "Supreme Court & Courts",
    limit: 14,
  },
  {
    url: "https://news.google.com/rss/search?q=Indian+corporate+law+OR+SEBI+OR+RBI+regulatory+news&hl=en-IN&gl=IN&ceid=IN:en",
    defaultSource: "Google News Regulatory",
    category: "Corporate & Regulatory",
    limit: 10,
  },
  {
    url: "https://news.google.com/rss/search?q=Bharatiya+Nyaya+Sanhita+OR+Bar+Council+of+India+legal+update&hl=en-IN&gl=IN&ceid=IN:en",
    defaultSource: "Google News Statutory",
    category: "Criminal & Statutory",
    limit: 10,
  },
];

const CACHE_TTL_MS = 5 * 60 * 1000;
const g = globalThis as unknown as {
  __thelawgo_news_cache?: { fetchedAt: number; articles: LiveNewsArticle[] };
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .trim();
}

function stripHtmlTags(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i");
  const match = block.match(re);
  return match ? match[1].trim() : "";
}

function extractImageUrl(block: string): string | undefined {
  const mediaMatch = block.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch?.[1]) return decodeHtmlEntities(mediaMatch[1]);

  const enclosureMatch = block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i);
  if (enclosureMatch?.[1]) return decodeHtmlEntities(enclosureMatch[1]);

  const imgMatch = block.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch?.[1]) return decodeHtmlEntities(imgMatch[1]);

  return undefined;
}

function parseRssItems(
  xml: string,
  defaultSource: string,
  category: string,
  limit: number
): LiveNewsArticle[] {
  const items: LiveNewsArticle[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const rawItem of itemMatches.slice(0, limit)) {
    const rawTitle = stripHtmlTags(extractTag(rawItem, "title"));
    const rawLink = decodeHtmlEntities(extractTag(rawItem, "link"));
    const rawPubDate = stripHtmlTags(extractTag(rawItem, "pubDate"));
    const rawSource = stripHtmlTags(extractTag(rawItem, "source"));
    const rawAuthor =
      stripHtmlTags(extractTag(rawItem, "atom:name")) ||
      stripHtmlTags(extractTag(rawItem, "dc:creator"));
    const rawDesc = stripHtmlTags(extractTag(rawItem, "description"));
    const rawEncoded = stripHtmlTags(extractTag(rawItem, "content:encoded"));
    const imageUrl = extractImageUrl(rawItem);

    if (!rawTitle || !rawLink) continue;

    // Google News titles often append " - Source Name" at the end
    let cleanTitle = rawTitle;
    let resolvedSource = rawSource || defaultSource;
    if (!rawSource && rawTitle.includes(" - ")) {
      const idx = rawTitle.lastIndexOf(" - ");
      const maybeSource = rawTitle.slice(idx + 3).trim();
      if (maybeSource.length > 1 && maybeSource.length <= 45) {
        resolvedSource = maybeSource;
        cleanTitle = rawTitle.slice(0, idx).trim();
      }
    } else if (rawSource && cleanTitle.endsWith(` - ${rawSource}`)) {
      cleanTitle = cleanTitle.slice(0, -(` - ${rawSource}`).length).trim();
    }

    const candidateSummary = rawEncoded || rawDesc;
    const titlePrefix = cleanTitle.toLowerCase().slice(0, 32);
    const repeatsTitle =
      !candidateSummary ||
      candidateSummary.toLowerCase() === cleanTitle.toLowerCase() ||
      (titlePrefix.length > 12 && candidateSummary.toLowerCase().startsWith(titlePrefix));

    const summary = repeatsTitle
      ? `Coverage from ${resolvedSource} under ${category}. Read the complete court report and legal analysis.`
      : candidateSummary.slice(0, 260) + (candidateSummary.length > 260 ? "..." : "");

    const parsedDate = rawPubDate ? new Date(rawPubDate) : new Date();
    const publishedTs = Number.isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();
    const publishedAt = new Date(publishedTs).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    items.push({
      id: crypto.createHash("sha256").update(rawLink).digest("hex").slice(0, 16),
      title: cleanTitle,
      summary,
      url: rawLink,
      source: resolvedSource,
      category,
      author: rawAuthor || undefined,
      image_url: imageUrl,
      published_at: publishedAt,
      published_ts: publishedTs,
    });
  }

  return items;
}

async function fetchLiveLegalNews(forceRefresh = false): Promise<LiveNewsArticle[]> {
  if (
    !forceRefresh &&
    g.__thelawgo_news_cache &&
    Date.now() - g.__thelawgo_news_cache.fetchedAt < CACHE_TTL_MS &&
    g.__thelawgo_news_cache.articles.length > 0
  ) {
    return g.__thelawgo_news_cache.articles;
  }

  const results = await Promise.allSettled(
    NEWS_FEEDS.map(async (feed) => {
      const res = await fetch(feed.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; TheLawGoNewsBot/1.0)",
          Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return [];
      const xml = await res.text();
      return parseRssItems(xml, feed.defaultSource, feed.category, feed.limit);
    })
  );

  const combined: LiveNewsArticle[] = [];
  const seenTitles = new Set<string>();

  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const article of r.value) {
      const normTitle = article.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
      if (seenTitles.has(normTitle)) continue;
      seenTitles.add(normTitle);
      combined.push(article);
    }
  }

  combined.sort((a, b) => b.published_ts - a.published_ts);

  if (combined.length > 0) {
    g.__thelawgo_news_cache = {
      fetchedAt: Date.now(),
      articles: combined,
    };
  }

  return combined;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") || "All";
    const query = (searchParams.get("q") || "").trim().toLowerCase();
    const forceRefresh = searchParams.get("refresh") === "true";

    let articles = await fetchLiveLegalNews(forceRefresh);

    if (category && category !== "All") {
      articles = articles.filter((a) => a.category.toLowerCase() === category.toLowerCase());
    }

    if (query) {
      articles = articles.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.summary.toLowerCase().includes(query) ||
          a.source.toLowerCase().includes(query) ||
          a.category.toLowerCase().includes(query)
      );
    }

    return NextResponse.json({
      articles,
      sources: ["Bar & Bench", "Google News Legal India"],
      fetched_at: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to load live legal news", articles: [] },
      { status: 500 }
    );
  }
}
