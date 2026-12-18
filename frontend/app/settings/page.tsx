"use client";

import React from "react";
import Link from "next/link";
import {
  AccentOption,
  ThemeOption,
  usePreferences,
} from "@/components/PreferencesProvider";

const THEME_CARDS: {
  id: ThemeOption;
  title: string;
  desc: string;
  previewBg: string;
}[] = [
  {
    id: "cosmic",
    title: "Cosmic Nebula",
    desc: "Dark space atmosphere with Loki background",
    previewBg: "from-[#090d1e] via-[#1b1440] to-[#3b1548]",
  },
  {
    id: "midnight",
    title: "Midnight Deep",
    desc: "Deeper navy overlay for high focus",
    previewBg: "from-[#030712] via-[#071633] to-[#0c254f]",
  },
];

const ACCENT_CARDS: {
  id: AccentOption;
  label: string;
  swatch: string;
}[] = [
  { id: "pink", label: "Cosmic Pink", swatch: "#ec4899" },
  { id: "blue", label: "Electric Blue", swatch: "#3b82f6" },
  { id: "emerald", label: "Aurora Emerald", swatch: "#10b981" },
  { id: "amber", label: "Solar Amber", swatch: "#f59e0b" },
];

export default function SettingsPage() {
  const {
    theme,
    accent,
    profile,
    setTheme,
    setAccent,
    resetPreferences,
  } = usePreferences();

  return (
    <main className="giggle-home min-h-screen relative flex items-center justify-center px-5 py-10 overflow-x-hidden text-white">
      <div className="cosmic-background" aria-hidden="true">
        <div className="cosmic-glow cosmic-glow-one" />
        <div className="cosmic-glow cosmic-glow-two" />
        <div className="cosmic-stars" />
      </div>

      <div className="relative z-10 w-full max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-slate-400">
              Giggle Preferences
            </p>
            <h1 className="text-2xl md:text-3xl font-semibold mt-1">
              Settings
            </h1>
          </div>

          <Link
            href="/"
            className="px-4 py-2 rounded-full text-sm font-medium border bg-white/10 border-white/15 text-white hover:bg-white/15 transition"
          >
            ← Back to Home
          </Link>
        </div>

        {/* Theme Selection */}
        <section className="rounded-2xl border p-6 mb-6 backdrop-blur-xl bg-[#090f24]/80 border-white/15 shadow-xl">
          <h2 className="text-lg font-semibold mb-1">Appearance Theme</h2>
          <p className="text-sm mb-5 text-slate-300">
            Choose how Giggle looks across your browser. Changes save automatically.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {THEME_CARDS.map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  className={`text-left rounded-xl p-4 border transition cursor-pointer ${
                    active
                      ? "border-[var(--accent)] ring-2 ring-[var(--accent-soft)]"
                      : "border-white/10 hover:border-white/30"
                  }`}
                >
                  <div
                    className={`h-14 w-full rounded-lg bg-gradient-to-r ${item.previewBg} mb-3 border border-white/10`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{item.title}</span>
                    {active && (
                      <span
                        className="text-[11px] px-2 py-0.5 rounded-full text-white font-medium"
                        style={{ backgroundColor: "var(--accent)" }}
                      >
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-1 text-slate-400">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Accent Color Selection */}
        <section className="rounded-2xl border p-6 mb-6 backdrop-blur-xl bg-[#090f24]/80 border-white/15 shadow-xl">
          <h2 className="text-lg font-semibold mb-1">Accent Color</h2>
          <p className="text-sm mb-5 text-slate-300">
            Customize your profile badge and highlight color.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ACCENT_CARDS.map((item) => {
              const active = accent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAccent(item.id)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 border text-left transition cursor-pointer ${
                    active
                      ? "border-[var(--accent)] ring-2 ring-[var(--accent-soft)]"
                      : "border-white/10 hover:border-white/30"
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 border border-white/40"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <span className="text-sm font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Account Summary & Reset */}
        <section className="rounded-2xl border p-6 backdrop-blur-xl bg-[#090f24]/80 border-white/15 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Account Profile</h2>
            <p className="text-sm mt-0.5 text-slate-300">
              {profile.name || profile.email
                ? `${profile.name || "User"} (${profile.email || "No Gmail set"})`
                : "No account added yet. Open Account to add your Name & Gmail."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={resetPreferences}
              className="px-4 py-2 rounded-lg text-sm font-medium border transition cursor-pointer border-white/20 text-slate-200 hover:bg-white/10"
            >
              Reset Theme
            </button>
            <Link
              href="/account"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white transition"
              style={{ backgroundColor: "var(--accent)" }}
            >
              Edit Account
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}