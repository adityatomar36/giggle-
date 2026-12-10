"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Sparkles } from "lucide-react";

interface SearchBarProps {
  initialQuery?: string;
  compact?: boolean;
}

export default function SearchBar({ initialQuery = "", compact = false }: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <form onSubmit={handleSearch} className={`w-full ${compact ? "max-w-2xl" : "max-w-xl"}`}>
      <div className="flex items-center w-full px-4 py-2.5 bg-white border border-gray-200 rounded-full shadow-sm hover:shadow-md focus-within:shadow-md transition-shadow">
        <Search className="w-5 h-5 text-gray-400 mr-3 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Giggle or ask AI..."
          className="w-full text-base text-gray-800 bg-transparent outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="p-1 text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        <div className="h-5 w-[1px] bg-gray-200 mx-2" />
        <button
          type="submit"
          title="AI-Powered Search"
          className="p-1.5 text-[#4285F4] hover:bg-blue-50 rounded-full transition"
        >
          <Sparkles className="w-5 h-5" />
        </button>
      </div>

      {!compact && (
        <div className="flex justify-center gap-3 mt-7">
          <button
            type="submit"
            className="px-5 py-2 text-sm text-gray-700 bg-[#f8f9fa] border border-transparent rounded hover:border-gray-300 hover:shadow-sm transition"
          >
            Giggle Search
          </button>
          <button
            type="button"
            onClick={() => router.push(`/search?q=${encodeURIComponent(query || "Trending AI News")}`)}
            className="px-5 py-2 text-sm text-gray-700 bg-[#f8f9fa] border border-transparent rounded hover:border-gray-300 hover:shadow-sm transition"
          >
            I&apos;m Feeling Curious
          </button>
        </div>
      )}
    </form>
  );
}