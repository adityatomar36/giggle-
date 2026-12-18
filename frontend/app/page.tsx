"use client";

import { useState } from "react";
import Link from "next/link";
import GiggleLogo from "@/components/Hero/GiggleLogo";
import SearchBar from "@/components/Searchbar/SearchBar";
import { usePreferences } from "@/components/PreferencesProvider";

type InfoModalType = "privacy" | "terms" | "about" | null;

export default function HomePage() {
  const { profile } = usePreferences();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);

  const avatarLetter = (
    profile.name.trim()[0] ||
    profile.email.trim()[0] ||
    "G"
  ).toUpperCase();

  return (
    <main className="giggle-home min-h-screen relative flex flex-col justify-between overflow-x-hidden text-white">
      {/* Cosmic background */}
      <div className="cosmic-background" aria-hidden="true">
        <div className="cosmic-glow cosmic-glow-one" />
        <div className="cosmic-glow cosmic-glow-two" />
        <div className="cosmic-stars" />
      </div>

      {/* Top navigation */}
      <header className="relative z-20 w-full px-6 md:px-10 py-5 flex items-center justify-end gap-6 text-sm text-gray-200 shrink-0">
        <Link
          href="/search?q=latest+news&category=news"
          className="hover:text-white transition"
        >
          News
        </Link>
        <Link
          href="/search?q=nature+wallpapers&category=images"
          className="hover:text-white transition"
        >
          Images
        </Link>
        <Link
          href="/search?q=trending+videos&category=videos"
          className="hover:text-white transition"
        >
          Videos
        </Link>
        <Link href="/settings" className="hover:text-white transition">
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
      </header>

      {/* Center logo + search bar (locked in place, zero shift) */}
      <section className="relative z-30 flex-1 flex flex-col items-center justify-center px-5 py-8">
        <div className="mb-7">
          <GiggleLogo size="large" />
        </div>

        <div className="w-full max-w-[640px] relative">
          <SearchBar onDropdownChange={setIsSearchOpen} />
        </div>
      </section>

      {/* Bottom footer (visually hidden while search is open, keeps layout locked) */}
      <footer
        aria-hidden={isSearchOpen}
        className={`relative z-10 w-full shrink-0 border-t px-6 md:px-10 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs backdrop-blur-xl border-white/10 bg-[#080419]/50 text-gray-400 transition-opacity duration-150 ${
          isSearchOpen
            ? "opacity-0 invisible pointer-events-none"
            : "opacity-100 visible"
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="footer-status" />
          <span>India</span>
          <span className="opacity-50">•</span>
          <span>Powered by Giggle Engine</span>
        </div>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setInfoModal("privacy")}
            className="hover:text-gray-200 transition cursor-pointer"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => setInfoModal("terms")}
            className="hover:text-gray-200 transition cursor-pointer"
          >
            Terms
          </button>
          <button
            type="button"
            onClick={() => setInfoModal("about")}
            className="hover:text-gray-200 transition cursor-pointer"
          >
            About Giggle
          </button>
        </div>
      </footer>

      {/* Privacy / Terms / About Giggle Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#11152b] text-white border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <h2 className="text-base sm:text-lg font-semibold">
                {infoModal === "privacy" && "Giggle Privacy Policy"}
                {infoModal === "terms" && "Giggle Terms of Service"}
                {infoModal === "about" && "About Giggle"}
              </h2>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-3 py-1 rounded-lg text-xs sm:text-sm bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <div className="p-5 max-h-[75vh] overflow-y-auto space-y-3 text-sm text-gray-200 leading-relaxed">
              {infoModal === "privacy" && (
                <>
                  <p>
                    At Giggle, your privacy is a top priority. We design this platform so your personal data, searches, and prompts remain private and are never sold or shared for unauthorized tracking.
                  </p>
                  <p>
                    <strong>No Unwanted Data Sharing:</strong> Your search queries, AI messages, and uploaded or camera-captured photos are processed only to fulfill your request and are not sold to third-party advertisers.
                  </p>
                  <p>
                    <strong>Camera &amp; Microphone Control:</strong> Live camera and voice input only activate when you explicitly click the Camera or Voice button. Camera streams run in your browser session and are stopped as soon as you close the camera or clear the photo.
                  </p>
                  <p>
                    <strong>Local Preferences &amp; Control:</strong> Display preferences stay under your control, and you can clear inputs, close panels, or stop camera/voice access anytime.
                  </p>
                </>
              )}

              {infoModal === "terms" && (
                <>
                  <p>
                    By using Giggle, you agree to use the search and AI features responsibly and lawfully.
                  </p>
                  <p>
                    <strong>Acceptable Use:</strong> Do not use Giggle search, voice, camera, or AI tools for illegal activities, harmful content, spam, or attempts to disrupt the service.
                  </p>
                  <p>
                    <strong>AI Responses &amp; Accuracy:</strong> AI-generated answers are provided for general information and assistance. Always verify important facts, code, or decisions independently before relying on them.
                  </p>
                  <p>
                    <strong>Features &amp; Updates:</strong> Because Giggle is an actively developed project, features, UI labels, and backend models may change or be updated over time.
                  </p>
                </>
              )}

              {infoModal === "about" && (
                <>
                  <p>
                    Giggle is a modern search and AI project built as an interactive search engine where users can look up topics and use AI assistance in one place.
                  </p>
                  <p>
                    <strong>Search + AI Together:</strong> Combine classic search queries with AI help for quick answers, explanations, and ideas.
                  </p>
                  <p>
                    <strong>Smart Tools:</strong> Includes voice input, live camera capture, and a dedicated AI panel so you can ask questions with text or images.
                  </p>
                  <p>
                    <strong>Project Purpose:</strong> Created as a hands-on web application combining a clean search interface with AI capabilities.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}