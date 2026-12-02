"use client";

import { useEffect, useState } from "react";
import {
  Search,
  Calendar,
  ExternalLink,
  Newspaper,
  RefreshCw,
  Sparkles,
  Scale,
  X,
  ArrowUpRight,
  ChevronRight,
  Radio,
  User,
} from "lucide-react";
import { fetchAPI } from "@/lib/api";

interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: string;
  author?: string;
  image_url?: string;
  published_at: string;
}

const CATEGORIES = [
  "All",
  "Bar & Bench",
  "Supreme Court & Courts",
  "Corporate & Regulatory",
  "Criminal & Statutory",
];

function getCategoryTheme(category: string) {
  switch (category) {
    case "Bar & Bench":
      return {
        gradient: "from-[#1e293b] via-[#0f172a] to-[#312e81]",
        pill: "bg-amber-50 text-amber-900 border-amber-200",
        dot: "bg-amber-500",
      };
    case "Supreme Court & Courts":
      return {
        gradient: "from-[#0b1b3b] via-primary to-[#1e3a8a]",
        pill: "bg-blue-50 text-primary border-blue-200",
        dot: "bg-blue-600",
      };
    case "Corporate & Regulatory":
      return {
        gradient: "from-[#064e3b] via-[#065f46] to-[#0f766e]",
        pill: "bg-emerald-50 text-emerald-800 border-emerald-200",
        dot: "bg-emerald-600",
      };
    default:
      return {
        gradient: "from-[#1e1b4b] via-[#312e81] to-[#1e293b]",
        pill: "bg-indigo-50 text-indigo-900 border-indigo-200",
        dot: "bg-indigo-600",
      };
  }
}

function getSourceInitials(source: string): string {
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export default function NewsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastSynced, setLastSynced] = useState<string>("");
  const [tickerIdx, setTickerIdx] = useState(0);

  const loadNews = async (force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setErrorMsg("");

    try {
      const data = await fetchAPI(`/news${force ? "?refresh=true" : ""}`);
      if (Array.isArray(data?.articles)) {
        setArticles(data.articles);
        setLastSynced(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
      } else {
        setArticles([]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to fetch live legal news right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadNews(false);
  }, []);

  // Auto-rotate breaking legal wire ticker every 4.5s
  useEffect(() => {
    if (articles.length < 2) return;
    const t = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % Math.min(articles.length, 6));
    }, 4500);
    return () => clearInterval(t);
  }, [articles.length]);

  const filtered = articles.filter((n) => {
    const matchesCategory =
      selectedCategory === "All" ||
      n.category.toLowerCase() === selectedCategory.toLowerCase();
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.category.toLowerCase().includes(q) ||
      n.source.toLowerCase().includes(q) ||
      n.summary.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const showBento =
    !loading && selectedCategory === "All" && !searchTerm.trim() && filtered.length >= 4;

  // Prefer a photo-backed story for the Lead Bento card
  const leadStory = showBento
    ? filtered.find((a) => Boolean(a.image_url)) || filtered[0]
    : null;
  const sideBriefs = showBento
    ? filtered.filter((a) => a.id !== leadStory?.id).slice(0, 3)
    : [];
  const usedIds = new Set<string>([
    ...(leadStory ? [leadStory.id] : []),
    ...sideBriefs.map((b) => b.id),
  ]);
  const gridArticles = showBento
    ? filtered.filter((a) => !usedIds.has(a.id))
    : filtered;

  const tickerArticle = articles[tickerIdx] || null;

  return (
    <div className="bg-[#f6f4ef] min-h-screen pb-24">
      {/* Breaking News Live Wire Ticker */}
      {!loading && tickerArticle && (
        <div className="bg-[#09152e] text-white border-b border-gold/25">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-600 text-white font-extrabold uppercase tracking-wider text-[10px] shrink-0">
                <Radio className="h-3 w-3 animate-pulse" /> Live Wire
              </span>
              <a
                href={tickerArticle.url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-blue-100 hover:text-gold font-medium transition"
              >
                <span className="text-gold font-bold mr-1.5">[{tickerArticle.source}]</span>
                {tickerArticle.title}
              </a>
            </div>
            <button
              type="button"
              onClick={() =>
                setTickerIdx((prev) => (prev + 1) % Math.min(articles.length, 6))
              }
              className="text-[11px] text-gray-300 hover:text-white shrink-0 inline-flex items-center gap-0.5"
              title="Next headline"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Magazine Hero Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b1b3b] via-primary to-[#132d5e] text-white py-12 md:py-16 px-4 border-b border-gold/30">
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-gold/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-blue-400/10 blur-3xl" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-gold/35 text-gold text-[11px] font-bold uppercase tracking-widest mb-4">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Auto-Updated Daily • Live Legal Journalism
          </div>

          <h1 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight mb-3">
            Legal News &amp; Judicial Insights
          </h1>
          <p className="text-blue-100/85 max-w-2xl mx-auto mb-7 text-sm sm:text-base leading-relaxed">
            Supreme Court &amp; High Court verdicts, Bar &amp; Bench reporting, and regulatory updates synced automatically from live legal newsrooms.
          </p>

          <div className="max-w-2xl mx-auto relative flex items-center">
            <Search className="absolute left-4 text-gray-400 h-5 w-5" />
            <input
              type="text"
              placeholder="Search Supreme Court rulings, Bar & Bench, SEBI, BNS..."
              className="w-full pl-12 pr-11 py-3.5 rounded-2xl text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-gold shadow-xl text-sm sm:text-base"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="absolute right-3.5 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {!loading && articles.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-blue-100/80">
              <span className="inline-flex items-center gap-1.5">
                <Newspaper className="h-3.5 w-3.5 text-gold" />
                <strong className="text-white">{articles.length}</strong> Live Stories
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-gold" />
                Updates automatically every day
              </span>
              {lastSynced && (
                <>
                  <span>•</span>
                  <span>Synced {lastSynced}</span>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-8">
        {/* Category Bar & Refresh */}
        <div className="bg-white border border-gray-200/90 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const count =
                cat === "All"
                  ? articles.length
                  : articles.filter((a) => a.category.toLowerCase() === cat.toLowerCase()).length;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                    active
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-slate-50 text-slate-700 border-gray-200 hover:border-primary/40 hover:bg-white"
                  }`}
                >
                  <span>{cat}</span>
                  {!loading && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        active ? "bg-white/20 text-white" : "bg-gray-200/80 text-gray-600"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => loadNews(true)}
            disabled={refreshing}
            className="btn-outline text-xs py-2 px-4 font-bold inline-flex items-center gap-1.5 bg-white rounded-xl"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh Live News"}
          </button>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="rounded-2xl overflow-hidden bg-white border border-gray-200 animate-pulse"
              >
                <div className="h-44 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-24 bg-slate-200 rounded-full" />
                  <div className="h-5 w-full bg-slate-200 rounded" />
                  <div className="h-5 w-3/4 bg-slate-200 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="card p-14 text-center bg-white border border-gray-200 rounded-2xl">
            <Newspaper className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-slate-900 font-bold text-base mb-1">No matching news articles found</p>
            <p className="text-xs text-gray-500 mb-5">
              Try clearing your search or switching back to all legal categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("All");
              }}
              className="btn-primary text-xs px-5 py-2.5 font-semibold"
            >
              Show All News
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* MAGAZINE BENTO SHOWCASE (Top Lead Story + 3 Court Briefs) */}
            {showBento && leadStory && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left 7 Cols: Lead Story with Real Image */}
                <article className="lg:col-span-7 group bg-white rounded-2xl overflow-hidden border border-gray-200 shadow-md hover:shadow-xl transition-all flex flex-col">
                  <div className="relative h-64 sm:h-72 bg-slate-900 overflow-hidden">
                    {leadStory.image_url ? (
                      <img
                        src={leadStory.image_url}
                        alt={leadStory.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0b1b3b] via-primary to-[#1e3a8a] flex items-center justify-center">
                        <Scale className="h-20 w-20 text-gold/25" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-gold text-slate-950 shadow">
                        <Sparkles className="h-3 w-3" /> Lead Story
                      </span>
                      <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-black/65 text-white backdrop-blur-xs border border-white/15">
                        {leadStory.source}
                      </span>
                    </div>
                    <div className="absolute bottom-4 left-5 right-5 text-white">
                      <span className="text-[11px] uppercase tracking-widest text-gold font-bold">
                        {leadStory.category}
                      </span>
                      <h2 className="text-xl sm:text-2xl font-serif font-bold leading-snug mt-1 line-clamp-2">
                        {leadStory.title}
                      </h2>
                    </div>
                  </div>

                  <div className="p-6 flex flex-col flex-1 justify-between">
                    <p className="text-gray-600 text-sm sm:text-base leading-relaxed line-clamp-3">
                      {leadStory.summary}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-5 mt-5 border-t border-gray-100">
                      <div className="flex items-center gap-3 text-xs text-gray-500 font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-primary" /> {leadStory.published_at}
                        </span>
                        {leadStory.author && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3.5 w-3.5 text-primary" /> {leadStory.author}
                          </span>
                        )}
                      </div>
                      <a
                        href={leadStory.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary py-2.5 px-5 text-xs font-bold inline-flex items-center gap-1.5 rounded-xl shadow-sm"
                      >
                        Read Full Article <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </article>

                {/* Right 5 Cols: Top Court Briefs */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-gold" /> Top Legal Briefs
                      </h3>
                      <span className="text-[11px] font-semibold text-gray-400">Latest Updates</span>
                    </div>

                    <div className="divide-y divide-gray-100 space-y-4">
                      {sideBriefs.map((brief, idx) => (
                        <article
                          key={`${brief.id}-brief-${idx}`}
                          className={idx > 0 ? "pt-4" : ""}
                        >
                          <div className="flex gap-3.5 items-start">
                            {brief.image_url ? (
                              <img
                                src={brief.image_url}
                                alt={brief.title}
                                className="w-20 h-20 rounded-xl object-cover shrink-0 border border-gray-200"
                              />
                            ) : (
                              <div
                                className={`w-20 h-20 rounded-xl bg-gradient-to-br ${
                                  getCategoryTheme(brief.category).gradient
                                } text-white flex flex-col items-center justify-center shrink-0 shadow-xs`}
                              >
                                <span className="text-sm font-serif font-bold text-gold">
                                  {getSourceInitials(brief.source)}
                                </span>
                                <span className="text-[9px] uppercase tracking-wider text-white/75 mt-0.5">
                                  News
                                </span>
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-[10px] font-bold mb-1">
                                <span className="text-emerald-700">{brief.source}</span>
                                <span className="text-gray-300">•</span>
                                <span className="text-gray-500">{brief.published_at}</span>
                              </div>
                              <h4 className="font-serif font-bold text-sm text-slate-900 leading-snug line-clamp-2 mb-1.5">
                                <a
                                  href={brief.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-primary transition-colors"
                                >
                                  {brief.title}
                                </a>
                              </h4>
                              <a
                                href={brief.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                              >
                                Read Full Article <ArrowUpRight className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 text-[11px] text-gray-500 flex items-center justify-between">
                    <span>Auto-synced from live court &amp; Bar feeds</span>
                    <span className="font-semibold text-primary">Daily Live</span>
                  </div>
                </div>
              </div>
            )}

            {/* Main 3-Column Visual Editorial Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridArticles.map((article, idx) => {
                const theme = getCategoryTheme(article.category);
                return (
                  <article
                    key={`${article.id}-${idx}`}
                    className="group bg-white rounded-2xl border border-gray-200/90 shadow-xs hover:shadow-xl hover:border-primary/30 hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
                  >
                    {/* Visual Card Header (Real Photo if available, else sleek editorial monogram cover) */}
                    <div className="relative h-40 overflow-hidden bg-slate-900">
                      {article.image_url ? (
                        <img
                          src={article.image_url}
                          alt={article.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div
                          className={`w-full h-full bg-gradient-to-br ${theme.gradient} p-5 flex items-end justify-between relative`}
                        >
                          <Scale className="h-16 w-16 text-white/10 absolute right-4 top-4" />
                          <div className="relative z-10 flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 text-gold font-serif font-bold text-sm flex items-center justify-center">
                              {getSourceInitials(article.source)}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white leading-tight">
                                {article.source}
                              </p>
                              <p className="text-[10px] text-blue-100/80 uppercase tracking-wider">
                                Legal Dispatch
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="absolute top-3 left-3">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border shadow-xs ${theme.pill}`}
                        >
                          {article.category}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 flex flex-col flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 font-semibold mb-2">
                        <span className="text-emerald-700 truncate">{article.source}</span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <Calendar className="h-3 w-3 text-primary" /> {article.published_at}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-serif font-bold text-slate-900 group-hover:text-primary transition-colors mb-2 leading-snug line-clamp-3">
                        {article.title}
                      </h3>

                      <p className="text-gray-600 mb-5 text-xs sm:text-sm flex-grow line-clamp-3 leading-relaxed">
                        {article.summary}
                      </p>

                      <div className="flex items-center justify-between pt-3.5 border-t border-gray-100 mt-auto">
                        <span className="text-[11px] text-gray-400 font-medium truncate max-w-[130px]">
                          {article.author ? `By ${article.author}` : "Live Legal News"}
                        </span>
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary bg-blue-50 hover:bg-primary hover:text-white px-3 py-1.5 rounded-lg transition-colors shrink-0"
                        >
                          Read Full Article <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
