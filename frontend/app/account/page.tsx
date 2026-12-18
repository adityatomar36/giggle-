"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePreferences } from "@/components/PreferencesProvider";

export default function AccountPage() {
  const { profile, saveProfile, clearProfile } = usePreferences();

  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [formError, setFormError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    setNameInput(profile.name);
    setEmailInput(profile.email);
  }, [profile.name, profile.email]);

  const avatarLetter = (
    profile.name.trim()[0] ||
    profile.email.trim()[0] ||
    "G"
  ).toUpperCase();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim();

    if (!cleanName && !cleanEmail) {
      setFormError("Please enter your name or Gmail address.");
      setSavedMessage("");
      return;
    }

    if (cleanEmail && !cleanEmail.includes("@")) {
      setFormError("Please enter a valid Gmail address (e.g. name@gmail.com).");
      setSavedMessage("");
      return;
    }

    saveProfile({ name: cleanName, email: cleanEmail });
    setFormError("");
    setSavedMessage("Account details saved.");
  };

  const handleRemove = () => {
    clearProfile();
    setNameInput("");
    setEmailInput("");
    setFormError("");
    setSavedMessage("Account removed.");
  };

  return (
    <main className="giggle-home min-h-screen relative flex items-center justify-center px-5 py-10 overflow-x-hidden text-white">
      <div className="cosmic-background" aria-hidden="true">
        <div className="cosmic-glow cosmic-glow-one" />
        <div className="cosmic-glow cosmic-glow-two" />
        <div className="cosmic-stars" />
      </div>

      <div className="relative z-10 w-full max-w-xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <span className="nav-avatar">{avatarLetter}</span>
            <div>
              <p className="text-xs uppercase tracking-widest text-slate-400">
                Giggle Profile
              </p>
              <h1 className="text-2xl font-semibold">Account</h1>
            </div>
          </div>

          <Link
            href="/"
            className="px-4 py-2 rounded-full text-sm font-medium border bg-white/10 border-white/15 text-white hover:bg-white/15 transition"
          >
            ← Back to Home
          </Link>
        </div>

        <section className="rounded-2xl border p-6 backdrop-blur-xl bg-[#090f24]/80 border-white/15 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-slate-300">
                Your Name
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition bg-white/5 border-white/15 text-white placeholder:text-slate-400 focus:border-pink-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5 text-slate-300">
                Gmail Address
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition bg-white/5 border-white/15 text-white placeholder:text-slate-400 focus:border-pink-400"
              />
            </div>

            {formError && (
              <p className="text-xs text-rose-400 font-medium">{formError}</p>
            )}
            {savedMessage && (
              <p className="text-xs text-emerald-400 font-medium">
                {savedMessage}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              {profile.name || profile.email ? (
                <button
                  type="button"
                  onClick={handleRemove}
                  className="text-xs text-rose-400 hover:underline cursor-pointer"
                >
                  Remove Account
                </button>
              ) : (
                <span />
              )}

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition"
                style={{ backgroundColor: "var(--accent)" }}
              >
                Save Account
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}