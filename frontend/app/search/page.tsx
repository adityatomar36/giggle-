"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePreferences } from "@/components/PreferencesProvider";

interface SearchResult {
  title?: string;
  url?: string;
  link?: string;
  embed_url?: string;
  snippet?: string;
  description?: string;
  thumbnail?: string;
  img_src?: string;
  image?: string;
  price?: string;
  source?: string;
  publisher?: string;
  duration?: string;
  date?: string;
}

interface SearchData {
  query: string;
  category: string;
  ai_overview?: string | null;
  results: SearchResult[];
  error?: string;
}

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "videos", label: "Videos" },
  { id: "images", label: "Images" },
  { id: "news", label: "News" },
  { id: "shopping", label: "Shopping" },
  { id: "maps", label: "Maps" },
];

function cleanExternalUrl(rawUrl?: string): string {
  if (!rawUrl) return "#";
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return "#";
}

function getDomain(rawUrl: string): string {
  const safe = cleanExternalUrl(rawUrl);
  if (safe === "#") return "web-result";
  try {
    return new URL(safe).hostname.replace(/^www\./, "");
  } catch {
    return "web-result";
  }
}

function extractYouTubeId(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "").trim();
      return id || null;
    }
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) =>
        ["embed", "shorts", "live", "v"].includes(p)
      );
      if (embedIdx !== -1 && parts[embedIdx + 1]) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

type VideoSectionKey = "YouTube" | "Movies" | "Instagram" | "X";

function detectVideoSection(item: SearchResult, rawUrl: string): VideoSectionKey {
  const explicit = (item.publisher || item.source || "").toLowerCase();
  const lowUrl = rawUrl.toLowerCase();

  if (
    lowUrl.includes("instagram.com") ||
    explicit.includes("instagram")
  ) {
    return "Instagram";
  }
  if (
    lowUrl.includes("x.com") ||
    lowUrl.includes("twitter.com") ||
    explicit === "x" ||
    explicit === "twitter"
  ) {
    return "X";
  }
  if (
    lowUrl.includes("imdb.com") ||
    lowUrl.includes("rottentomatoes.com") ||
    explicit.includes("movie") ||
    explicit.includes("trailer")
  ) {
    return "Movies";
  }
  return "YouTube";
}

export default function SearchPage() {
  const { profile } = usePreferences();
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentCategory, setCurrentCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [mapQuery, setMapQuery] = useState("");
  const [mapSearchInput, setMapSearchInput] = useState("");
  const [shopSearchInput, setShopSearchInput] = useState("");
  const [aiOverview, setAiOverview] = useState<string>("");
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [copiedAi, setCopiedAi] = useState<boolean>(false);
  const [activeVideoKey, setActiveVideoKey] = useState<string | null>(null);

  const searchCacheRef = useRef<Record<string, SearchData>>({});
  const aiCacheRef = useRef<Record<string, string>>({});
  const searchAbortRef = useRef<AbortController | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  const avatarLetter = (
    profile.name.trim()[0] ||
    profile.email.trim()[0] ||
    "G"
  ).toUpperCase();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const q = urlParams.get("q") || "";
    const cat = urlParams.get("category") || "all";

    setQuery(q);
    setSearchInput(q);
    setMapQuery(q);
    setMapSearchInput(q);
    setShopSearchInput(q);
    setCurrentCategory(cat);

    if (!q) {
      setError("Please enter a search query.");
      setLoading(false);
      return;
    }

    if (cat === "maps") {
      setLoading(false);
    } else {
      fetchSearchResults(q, cat);
    }

    return () => {
      searchAbortRef.current?.abort();
      aiAbortRef.current?.abort();
    };
  }, []);

  const fetchAiOverview = (q: string) => {
    const key = q.trim().toLowerCase();
    if (aiCacheRef.current[key]) {
      setAiOverview(aiCacheRef.current[key]);
      setAiLoading(false);
      return;
    }

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setAiLoading(true);
    setAiOverview("");

    fetch("http://127.0.0.1:8000/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        prompt: `Give a short, crisp 3-4 line overview about: "${q}". Keep it simple and fast.`,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.reply) {
          const text = String(json.reply).trim();
          aiCacheRef.current[key] = text;
          setAiOverview(text);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setAiLoading(false);
        }
      });
  };

  const fetchSearchResults = (q: string, category: string) => {
    setActiveVideoKey(null);

    if (category === "maps") {
      searchAbortRef.current?.abort();
      aiAbortRef.current?.abort();
      setMapQuery(q);
      setMapSearchInput(q);
      setLoading(false);
      setError("");
      return;
    }

    const cacheKey = `${category}:${q.trim().toLowerCase()}`;
    if (searchCacheRef.current[cacheKey]) {
      setData(searchCacheRef.current[cacheKey]);
      setLoading(false);
      setError("");
      if (category === "all") {
        fetchAiOverview(q);
      } else {
        setAiOverview("");
        setAiLoading(false);
      }
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setLoading(true);
    setError("");

    if (category === "all") {
      fetchAiOverview(q);
    } else {
      aiAbortRef.current?.abort();
      setAiOverview("");
      setAiLoading(false);
    }

    fetch(
      `http://127.0.0.1:8000/api/search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`,
      { signal: controller.signal }
    )
      .then((response) => {
        if (!response.ok) throw new Error("Backend request failed");
        return response.json();
      })
      .then((result: SearchData) => {
        searchCacheRef.current[cacheKey] = result;
        setData(result);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setError(
            "Backend se connection nahi ho paya. Kripya FastAPI server check karein."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setMapQuery(trimmed);
    setMapSearchInput(trimmed);
    setShopSearchInput(trimmed);
    const newUrl = `/search?q=${encodeURIComponent(trimmed)}&category=${currentCategory}`;
    window.history.pushState({}, "", newUrl);
    fetchSearchResults(trimmed, currentCategory);
  };

  const handleMapSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = mapSearchInput.trim();
    if (!trimmed) return;
    setMapQuery(trimmed);
    setQuery(trimmed);
    setSearchInput(trimmed);
    setShopSearchInput(trimmed);
    const newUrl = `/search?q=${encodeURIComponent(trimmed)}&category=maps`;
    window.history.pushState({}, "", newUrl);
  };

  const handleShopSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = shopSearchInput.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setSearchInput(trimmed);
    setMapQuery(trimmed);
    setMapSearchInput(trimmed);
    const newUrl = `/search?q=${encodeURIComponent(trimmed)}&category=shopping`;
    window.history.pushState({}, "", newUrl);
    fetchSearchResults(trimmed, "shopping");
  };

  const handleCategoryChange = (catId: string) => {
    if (!query) return;
    setCurrentCategory(catId);
    const newUrl = `/search?q=${encodeURIComponent(query)}&category=${catId}`;
    window.history.pushState({}, "", newUrl);
    fetchSearchResults(query, catId);
  };

  const activeMapTarget = mapQuery || query || "India";

  const videoSectionsConfig: {
    key: VideoSectionKey;
    title: string;
    directUrl: string;
    badgeStyle: string;
    accentBorder: string;
  }[] = [
    {
      key: "YouTube",
      title: "YouTube",
      directUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      badgeStyle: "bg-red-500/15 text-red-300 border-red-500/30",
      accentBorder: "hover:border-red-400/40",
    },
    {
      key: "Movies",
      title: "Movies & Trailers",
      directUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${query} movie trailer`
      )}`,
      badgeStyle: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      accentBorder: "hover:border-amber-400/40",
    },
    {
      key: "Instagram",
      title: "Instagram",
      directUrl: `https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent(
        query
      )}`,
      badgeStyle: "bg-pink-500/15 text-pink-300 border-pink-500/30",
      accentBorder: "hover:border-pink-400/40",
    },
    {
      key: "X",
      title: "X (Twitter)",
      directUrl: `https://x.com/search?q=${encodeURIComponent(query)}&f=video`,
      badgeStyle: "bg-sky-500/15 text-sky-300 border-sky-500/30",
      accentBorder: "hover:border-sky-400/40",
    },
  ];

  const quickStores = [
    {
      name: "Amazon.in",
      url: `https://www.amazon.in/s?k=${encodeURIComponent(query)}`,
      desc: "Electronics, gadgets & daily essentials",
      color: "hover:border-amber-400/60 hover:bg-amber-500/10 text-amber-300",
    },
    {
      name: "Flipkart",
      url: `https://www.flipkart.com/search?q=${encodeURIComponent(query)}`,
      desc: "Deals on phones, laptops & fashion",
      color: "hover:border-blue-400/60 hover:bg-blue-500/10 text-blue-300",
    },
    {
      name: "Croma",
      url: `https://www.croma.com/searchB?q=${encodeURIComponent(query)}%3Arelevance`,
      desc: "Computers, appliances & electronics",
      color: "hover:border-emerald-400/60 hover:bg-emerald-500/10 text-emerald-300",
    },
    {
      name: "Reliance Digital",
      url: `https://www.reliancedigital.in/search?q=${encodeURIComponent(query)}`,
      desc: "Latest tech & digital accessories",
      color: "hover:border-purple-400/60 hover:bg-purple-500/10 text-purple-300",
    },
    {
      name: "Myntra",
      url: `https://www.myntra.com/${encodeURIComponent(
        query.trim().toLowerCase().replace(/\s+/g, "-")
      )}`,
      desc: "Fashion, shoes & lifestyle",
      color: "hover:border-pink-400/60 hover:bg-pink-500/10 text-pink-300",
    },
  ];

  const groupedVideos: Record<VideoSectionKey, SearchResult[]> = {
    YouTube: [],
    Movies: [],
    Instagram: [],
    X: [],
  };

  if (currentCategory === "videos" && data?.results) {
    data.results.forEach((item) => {
      const rawCandidate = item.url || item.link || item.embed_url || "";
      const sec = detectVideoSection(item, rawCandidate);
      groupedVideos[sec].push(item);
    });
  }

  return (
    <main className="min-h-screen bg-[#0c0e14] text-[#e8eaed] pb-20">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0c0e14]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 pt-4 pb-3 sm:gap-8 sm:px-6">
          <Link
            href="/"
            className="flex shrink-0 items-center text-[26px] font-bold tracking-tight select-none"
            aria-label="Giggle Home"
          >
            <span className="text-[#4285F4]">G</span>
            <span className="text-[#EA4335]">i</span>
            <span className="text-[#FBBC05]">g</span>
            <span className="text-[#4285F4]">g</span>
            <span className="text-[#34A853]">l</span>
            <span className="text-[#EA4335]">e</span>
          </Link>

          <form
            onSubmit={handleSearchSubmit}
            className="flex max-w-2xl flex-1 items-center rounded-full border border-white/10 bg-[#1c1f29] px-4 py-2.5 shadow-sm transition hover:bg-[#222633] focus-within:border-blue-400/60 focus-within:bg-[#222633]"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Giggle..."
              className="flex-1 bg-transparent text-sm text-white placeholder-gray-400 focus:outline-none sm:text-base"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="cursor-pointer px-2 text-sm text-gray-400 hover:text-white"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
            <button
              type="submit"
              className="ml-1 cursor-pointer border-l border-white/10 pl-3 text-sm font-medium text-blue-400 hover:text-blue-300"
            >
              Search
            </button>
          </form>

          <div className="ml-auto hidden shrink-0 items-center gap-5 text-sm text-gray-300 md:flex">
            <Link href="/" className="transition hover:text-white">
              Home
            </Link>
            <Link href="/settings" className="transition hover:text-white">
              Settings
            </Link>
            <Link
              href="/account"
              title={
                profile.name || profile.email
                  ? `${profile.name || "Account"} (${profile.email || "No Gmail"})`
                  : "Set up Giggle Account (Name & Gmail)"
              }
              aria-label="Account page"
              className="nav-avatar"
            >
              {avatarLetter}
            </Link>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 sm:px-6 sm:pl-[122px]">
          {CATEGORIES.map((cat) => {
            const active = currentCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`cursor-pointer border-b-2 pb-2.5 text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? "border-blue-400 text-blue-400"
                    : "border-transparent text-gray-400 hover:text-gray-200"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pl-[122px]">
        {currentCategory === "maps" ? (
          <div className="max-w-5xl space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <form
                onSubmit={handleMapSearchSubmit}
                className="flex max-w-md flex-1 items-center rounded-full border border-white/15 bg-[#1c1f29] px-4 py-2 transition focus-within:border-blue-400/60"
              >
                <input
                  type="text"
                  value={mapSearchInput}
                  onChange={(e) => setMapSearchInput(e.target.value)}
                  placeholder="Search location on map..."
                  className="flex-1 bg-transparent text-sm text-white placeholder-gray-400 focus:outline-none"
                />
                {mapSearchInput && (
                  <button
                    type="button"
                    onClick={() => setMapSearchInput("")}
                    className="cursor-pointer px-2 text-xs text-gray-400 hover:text-white"
                    aria-label="Clear map search"
                  >
                    ✕
                  </button>
                )}
                <button
                  type="submit"
                  className="ml-1 cursor-pointer border-l border-white/10 pl-3 text-xs font-medium text-blue-400 hover:text-blue-300 sm:text-sm"
                >
                  Search Map
                </button>
              </form>

              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(activeMapTarget)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start rounded-full border border-blue-400/40 bg-blue-500/20 px-4 py-2 text-xs font-medium text-blue-300 transition hover:bg-blue-500/30 sm:self-auto sm:text-sm"
              >
                Open in Giggle Maps ↗
              </a>
            </div>

            <p className="text-xs text-gray-400">
              Showing map for{" "}
              <span className="font-medium text-gray-200">
                &ldquo;{activeMapTarget}&rdquo;
              </span>
            </p>

            <div className="h-[500px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#161922]">
              <iframe
                key={activeMapTarget}
                title={`Map for ${activeMapTarget}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(activeMapTarget)}&output=embed`}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-6 max-w-2xl rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                {error}
              </div>
            )}

            {!loading && !error && query && currentCategory !== "shopping" && (
              <p className="mb-5 text-xs text-gray-400">
                Showing {data?.results?.length || 0} results for{" "}
                <span className="font-medium text-gray-200">
                  &ldquo;{query}&rdquo;
                </span>
              </p>
            )}

            {loading &&
              (currentCategory === "images" ||
              currentCategory === "shopping" ||
              currentCategory === "videos" ? (
                <div className="grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-44 animate-pulse rounded-2xl bg-white/5"
                    />
                  ))}
                </div>
              ) : (
                <div className="max-w-2xl space-y-7 pt-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="animate-pulse space-y-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-5 w-5 rounded-full bg-white/10" />
                        <div className="h-3 w-40 rounded bg-white/10" />
                      </div>
                      <div className="h-5 w-3/4 rounded bg-white/15" />
                      <div className="h-3 w-full rounded bg-white/5" />
                      <div className="h-3 w-5/6 rounded bg-white/5" />
                    </div>
                  ))}
                </div>
              ))}

            {!loading && !error && (
              <>
                {/* SECTION-WISE VIDEOS VIEW */}
                {currentCategory === "videos" ? (
                  <div className="max-w-6xl space-y-8">
                    {videoSectionsConfig.map((sec) => {
                      const items = groupedVideos[sec.key] || [];
                      return (
                        <div
                          key={sec.key}
                          className="space-y-4 rounded-2xl border border-white/10 bg-[#121622] p-4 sm:p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`rounded-full border px-3 py-1 text-xs font-semibold ${sec.badgeStyle}`}
                              >
                                {sec.title}
                              </span>
                              <span className="text-xs text-gray-400">
                                {items.length} {items.length === 1 ? "item" : "items"}
                              </span>
                            </div>

                            <a
                              href={sec.directUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-blue-400 hover:text-blue-300"
                            >
                              More on {sec.title} ↗
                            </a>
                          </div>

                          {items.length > 0 ? (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                              {items.map((item, idx) => {
                                const uniqueKey = `${sec.key}-${idx}`;
                                const rawCandidate =
                                  item.url || item.link || item.embed_url || "";
                                const videoUrl = cleanExternalUrl(rawCandidate);
                                const ytId =
                                  extractYouTubeId(rawCandidate) ||
                                  extractYouTubeId(item.embed_url);
                                const watchUrl =
                                  videoUrl !== "#"
                                    ? videoUrl
                                    : ytId
                                    ? `https://www.youtube.com/watch?v=${ytId}`
                                    : sec.directUrl;
                                const thumbUrl =
                                  item.thumbnail ||
                                  item.image ||
                                  (ytId
                                    ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
                                    : "");
                                const isPlaying =
                                  activeVideoKey === uniqueKey && Boolean(ytId);

                                return (
                                  <div
                                    key={uniqueKey}
                                    className={`flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#171c2b] transition ${sec.accentBorder}`}
                                  >
                                    <div className="relative aspect-video bg-black/60">
                                      {isPlaying && ytId ? (
                                        <iframe
                                          src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                                          title={item.title || `${query} video`}
                                          className="h-full w-full border-0"
                                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                          allowFullScreen
                                        />
                                      ) : (
                                        <>
                                          {thumbUrl ? (
                                            <img
                                              src={thumbUrl}
                                              alt={item.title || query}
                                              loading="lazy"
                                              className="h-full w-full object-cover"
                                            />
                                          ) : (
                                            <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
                                              {query}
                                            </div>
                                          )}
                                          {item.duration && (
                                            <span className="absolute right-2 bottom-2 rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-white">
                                              {item.duration}
                                            </span>
                                          )}
                                        </>
                                      )}
                                    </div>

                                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                                      <div className="space-y-1">
                                        <a
                                          href={watchUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="line-clamp-2 text-sm font-semibold text-gray-100 hover:text-[#8ab4f8]"
                                        >
                                          {item.title || `${query} on ${sec.title}`}
                                        </a>
                                        {(item.snippet || item.description) && (
                                          <p className="line-clamp-2 text-xs text-gray-400">
                                            {item.snippet || item.description}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex items-center justify-between border-t border-white/5 pt-2 text-xs">
                                        {ytId ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setActiveVideoKey(
                                                isPlaying ? null : uniqueKey
                                              )
                                            }
                                            className="cursor-pointer font-medium text-blue-400 hover:text-blue-300"
                                          >
                                            {isPlaying
                                              ? "Close Player"
                                              : "Play Here ▶"}
                                          </button>
                                        ) : (
                                          <span className="text-gray-400">
                                            {sec.title}
                                          </span>
                                        )}

                                        <a
                                          href={watchUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="font-medium text-blue-400 hover:text-blue-300"
                                        >
                                          Open ↗
                                        </a>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-4 py-3 text-xs text-gray-400">
                              <span>
                                Search &ldquo;{query}&rdquo; directly on {sec.title}.
                              </span>
                              <a
                                href={sec.directUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg bg-white/10 px-3 py-1.5 font-medium text-white hover:bg-white/15"
                              >
                                Open {sec.title} ↗
                              </a>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : currentCategory === "shopping" ? (
                  <div className="max-w-5xl space-y-6">
                    <div className="space-y-4 rounded-2xl border border-white/10 bg-gradient-to-br from-[#161b2a] to-[#11141e] p-4 sm:p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <form
                          onSubmit={handleShopSearchSubmit}
                          className="flex max-w-md flex-1 items-center rounded-full border border-white/15 bg-[#0c0e14]/80 px-4 py-2 transition focus-within:border-blue-400/70"
                        >
                          <input
                            type="text"
                            value={shopSearchInput}
                            onChange={(e) => setShopSearchInput(e.target.value)}
                            placeholder="Search laptops, phones, shoes..."
                            className="flex-1 bg-transparent text-sm text-white placeholder-gray-400 focus:outline-none"
                          />
                          {shopSearchInput && (
                            <button
                              type="button"
                              onClick={() => setShopSearchInput("")}
                              className="cursor-pointer px-2 text-xs text-gray-400 hover:text-white"
                              aria-label="Clear shopping search"
                            >
                              ✕
                            </button>
                          )}
                          <button
                            type="submit"
                            className="ml-1 cursor-pointer border-l border-white/10 pl-3 text-xs font-medium text-blue-400 hover:text-blue-300 sm:text-sm"
                          >
                            Shop
                          </button>
                        </form>

                        <span className="text-xs text-gray-400">
                          {data?.results?.length || 0} deals found for{" "}
                          <span className="font-medium text-white">
                            &ldquo;{query}&rdquo;
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-1 text-[11px] tracking-wider text-gray-500 uppercase">
                          Direct stores:
                        </span>
                        {quickStores.map((store) => (
                          <a
                            key={store.name}
                            href={store.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium transition ${store.color}`}
                          >
                            {store.name} ↗
                          </a>
                        ))}
                      </div>
                    </div>

                    {data?.results && data.results.length > 0 && (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {data.results.map((item, index) => {
                          const itemUrl = cleanExternalUrl(item.url || item.link);
                          const imgUrl =
                            item.thumbnail || item.img_src || item.image;
                          const domain = item.source || getDomain(itemUrl);

                          return (
                            <a
                              key={index}
                              href={itemUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141824] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/50 hover:bg-[#191f30]"
                            >
                              {imgUrl && (
                                <div className="aspect-[16/10] overflow-hidden bg-white/5">
                                  <img
                                    src={imgUrl}
                                    alt={item.title || "Product"}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                  />
                                </div>
                              )}

                              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <img
                                        src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
                                        alt=""
                                        loading="lazy"
                                        className="h-4 w-4 shrink-0 rounded-sm"
                                      />
                                      <span className="truncate text-xs font-medium text-gray-300">
                                        {domain}
                                      </span>
                                    </div>
                                    {item.price && (
                                      <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                                        {item.price}
                                      </span>
                                    )}
                                  </div>

                                  <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-gray-100 transition group-hover:text-[#8ab4f8]">
                                    {item.title}
                                  </h3>

                                  {(item.snippet || item.description) && (
                                    <p className="line-clamp-2 text-xs leading-relaxed text-gray-400">
                                      {item.snippet || item.description}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center justify-between border-t border-white/5 pt-2 text-xs font-medium">
                                  <span className="text-blue-400 group-hover:text-blue-300">
                                    View deal
                                  </span>
                                  <span className="text-gray-500 transition group-hover:text-blue-300">
                                    ↗
                                  </span>
                                </div>
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : currentCategory === "images" ? (
                  data?.results && data.results.length > 0 ? (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {data.results.map((item, index) => {
                        const imgUrl =
                          item.thumbnail ||
                          item.img_src ||
                          item.image ||
                          item.url;
                        const targetUrl = cleanExternalUrl(item.url || item.link);
                        if (!imgUrl) return null;

                        return (
                          <a
                            key={index}
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group block overflow-hidden rounded-xl border border-white/5 bg-[#161922] transition hover:border-blue-400/40"
                          >
                            <div className="aspect-[4/3] overflow-hidden bg-black/40">
                              <img
                                src={imgUrl}
                                alt={item.title || "Image"}
                                loading="lazy"
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                              />
                            </div>
                            <div className="p-2.5">
                              <p className="truncate text-xs font-medium text-gray-200">
                                {item.title || "View Image"}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-gray-500">
                                {getDomain(targetUrl)}
                              </p>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="max-w-xl rounded-2xl border border-white/10 bg-[#141824] p-5 text-sm text-gray-300">
                      No images found right now. Try searching again or check a broader keyword.
                    </div>
                  )
                ) : (
                  <div className="max-w-2xl space-y-6">
                    {currentCategory === "all" && (aiLoading || aiOverview) && (
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-500/60 via-purple-500/60 to-pink-500/60 p-[1.5px] shadow-[0_0_35px_rgba(99,102,241,0.18)] transition-all duration-500">
                        <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-r from-blue-500/30 via-purple-500/30 to-pink-500/30 blur-xl" />

                        <div className="relative space-y-3.5 rounded-[15px] bg-[#0f1320]/95 p-5 backdrop-blur-xl">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-pink-500/20 px-3 py-1 text-xs font-semibold text-blue-200 shadow-inner">
                                <span className="animate-spin [animation-duration:6s]">
                                  ✦
                                </span>
                                Giggle AI
                              </span>
                              <span className="text-xs font-medium text-gray-400">
                                AI Overview
                              </span>
                            </div>

                            {aiLoading ? (
                              <div className="flex items-center gap-1.5 text-xs text-purple-300">
                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400 [animation-delay:-0.2s]" />
                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-purple-400 [animation-delay:-0.1s]" />
                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-pink-400" />
                                <span className="ml-1 text-[11px] font-medium">
                                  Thinking...
                                </span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (navigator.clipboard?.writeText) {
                                    navigator.clipboard
                                      .writeText(aiOverview)
                                      .catch(() => {});
                                  }
                                  setCopiedAi(true);
                                  setTimeout(() => setCopiedAi(false), 1800);
                                }}
                                className="cursor-pointer rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-gray-300 transition hover:bg-white/[0.12] hover:text-white"
                              >
                                {copiedAi ? "Copied ✓" : "Copy"}
                              </button>
                            )}
                          </div>

                          {aiLoading && !aiOverview ? (
                            <div className="space-y-2.5 pt-1">
                              <div className="h-3.5 w-full animate-pulse rounded-full bg-gradient-to-r from-white/5 via-white/15 to-white/5" />
                              <div className="h-3.5 w-11/12 animate-pulse rounded-full bg-gradient-to-r from-white/5 via-white/15 to-white/5 [animation-delay:150ms]" />
                              <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-gradient-to-r from-white/5 via-white/15 to-white/5 [animation-delay:300ms]" />
                            </div>
                          ) : (
                            <div className="whitespace-pre-line text-[14.5px] leading-relaxed tracking-[0.01em] text-[#e8eaed] transition-opacity duration-500">
                              {aiOverview}
                            </div>
                          )}

                          {!aiLoading && aiOverview && (
                            <div className="flex items-center justify-between border-t border-white/5 pt-2 text-[11px] text-gray-500">
                              <span>Generated instantly by Giggle AI</span>
                              <span className="text-blue-400/80">
                                Fast Overview
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {data?.results?.map((item, index) => {
                      const itemUrl = cleanExternalUrl(item.url || item.link);
                      const domain = getDomain(itemUrl);

                      return (
                        <article key={index} className="group">
                          <a
                            href={itemUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mb-1 flex items-center gap-2.5"
                          >
                            <img
                              src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
                              alt=""
                              loading="lazy"
                              className="h-5 w-5 rounded-full bg-white/10"
                            />
                            <span className="truncate text-xs text-gray-400">
                              {item.source || domain}
                            </span>
                          </a>

                          <a
                            href={itemUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-lg font-medium text-[#8ab4f8] group-hover:underline"
                          >
                            {item.title || itemUrl}
                          </a>

                          {(item.snippet || item.description) && (
                            <p className="mt-1 text-sm leading-relaxed text-gray-300">
                              {item.snippet || item.description}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}