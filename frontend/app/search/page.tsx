"use client";

import { useEffect, useState } from "react";

interface SearchResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  thumbnail?: string;
  img_src?: string;
  image?: string;
}

interface SearchData {
  query: string;
  category: string;
  results: SearchResult[];
  error?: string;
}

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "images", label: "Images" },
  { id: "news", label: "News" },
];

export default function SearchPage() {
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentCategory, setCurrentCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const q = urlParams.get("q") || "";
    const cat = urlParams.get("category") || "all";

    setQuery(q);
    setSearchInput(q);
    setCurrentCategory(cat);

    if (!q) {
      setError("Please enter a search query.");
      setLoading(false);
      return;
    }

    fetchSearchResults(q, cat);
  }, []);

  const fetchSearchResults = (q: string, category: string) => {
    setLoading(true);
    setError("");

    fetch(
      `http://127.0.0.1:8000/api/search?q=${encodeURIComponent(q)}&category=${category}`
    )
      .then((response) => {
        if (!response.ok) throw new Error("Backend request failed");
        return response.json();
      })
      .then((result: SearchData) => {
        setData(result);
      })
      .catch(() => {
        setError("Backend se connection nahi ho paya. Kripya FastAPI server check karein.");
      })
      .finally(() => setLoading(false));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setQuery(searchInput);
    const newUrl = `/search?q=${encodeURIComponent(searchInput)}&category=${currentCategory}`;
    window.history.pushState({}, "", newUrl);
    fetchSearchResults(searchInput, currentCategory);
  };

  const handleCategoryChange = (catId: string) => {
    setCurrentCategory(catId);
    const newUrl = `/search?q=${encodeURIComponent(query)}&category=${catId}`;
    window.history.pushState({}, "", newUrl);
    fetchSearchResults(query, catId);
  };

  return (
    <main className="min-h-screen text-gray-100 pb-20 relative overflow-hidden bg-gradient-to-br from-[#090314] via-[#15082a] to-[#05020a]">
      {/* Background Ambient Neon Glow Orbs */}
      <div className="pointer-events-none fixed top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-purple-600/20 blur-[140px]" />
      <div className="pointer-events-none fixed bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-500/20 blur-[140px]" />

      {/* Top Header with Glassmorphism */}
      <header className="border-b border-white/10 px-6 py-4 flex items-center justify-between sticky top-0 bg-[#090314]/70 backdrop-blur-xl z-20 shadow-[0_4px_30px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-6 w-full max-w-6xl mx-auto justify-between">
          <div className="flex items-center gap-6">
            <a href="/" className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-300 via-purple-400 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(168,85,247,0.4)]">
              Giggle
            </a>
            <div className="text-gray-400 text-sm hidden sm:block">
              Results for: <span className="font-semibold text-purple-200">{query}</span>
            </div>
          </div>

          {/* Search bar inside header for quick re-searching */}
          <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center bg-white/[0.07] border border-white/20 rounded-full px-4 py-1.5 backdrop-blur-md focus-within:border-purple-400/70 transition-all">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="bg-transparent text-white text-xs focus:outline-none w-48"
            />
          </form>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 pt-6 relative z-10">
        {/* Category Tabs */}
        <div className="flex gap-3 border-b border-white/10 pb-4 mb-8 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleCategoryChange(cat.id)}
              className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 cursor-pointer ${
                currentCategory === cat.id
                  ? "bg-gradient-to-r from-purple-600/90 to-indigo-600/90 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)] border border-purple-300/40"
                  : "bg-white/[0.04] text-gray-300 hover:bg-white/[0.1] border border-white/10 backdrop-blur-md"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="flex items-center gap-3 p-12 text-purple-300">
            <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm">Searching across the web...</span>
          </div>
        )}

        {/* Error Notification */}
        {error && <div className="p-4 bg-red-950/40 border border-red-500/30 text-red-200 rounded-2xl mb-6 backdrop-blur-md">{error}</div>}

        {/* Results View */}
        {!loading && !error && (
          <>
            {currentCategory === "images" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5 pb-12">
                {data?.results?.map((item, index) => {
                  const imgUrl = item.thumbnail || item.img_src || item.image || item.url;
                  const targetUrl = item.url || item.link || "#";
                  if (!imgUrl) return null;

                  return (
                    <a
                      key={index}
                      href={targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block bg-white/[0.04] backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden hover:border-purple-400/50 hover:shadow-[0_0_25px_rgba(168,85,247,0.25)] transition duration-300"
                    >
                      <div className="h-44 bg-black/50 overflow-hidden relative">
                        <img
                          src={imgUrl}
                          alt={item.title || "Image"}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                      </div>
                      <div className="p-3 text-xs text-gray-300 truncate font-medium">
                        {item.title || "View Image"}
                      </div>
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4 max-w-3xl pb-12">
                {data?.results?.map((item, index) => {
                  const itemUrl = item.url || item.link || "#";

                  return (
                    <article
                      key={index}
                      className="p-5 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:bg-white/[0.07] hover:border-purple-400/40 hover:shadow-[0_8px_30px_rgba(88,28,135,0.2)] transition duration-300"
                    >
                      <span className="text-xs text-indigo-300/80 block truncate mb-1">
                        {itemUrl}
                      </span>
                      <a
                        href={itemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-purple-100 text-lg font-semibold hover:text-amber-200 transition block leading-snug"
                      >
                        {item.title}
                      </a>
                      <p className="text-gray-400 text-sm mt-2 line-clamp-2 leading-relaxed">
                        {item.snippet || item.description}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            {!loading && data?.results?.length === 0 && (
              <p className="text-gray-400 py-12">No results found for this category.</p>
            )}
          </>
        )}
      </div>
    </main>
  );
}