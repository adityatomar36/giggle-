"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ThemeOption = "cosmic" | "midnight";
export type AccentOption = "pink" | "blue" | "emerald" | "amber";

export interface UserProfile {
  name: string;
  email: string;
}

interface PreferencesContextValue {
  theme: ThemeOption;
  accent: AccentOption;
  profile: UserProfile;
  setTheme: (theme: ThemeOption) => void;
  setAccent: (accent: AccentOption) => void;
  saveProfile: (profile: UserProfile) => void;
  clearProfile: () => void;
  resetPreferences: () => void;
}

const STORAGE_KEY = "giggle_preferences_v1";

const DEFAULT_PREFERENCES: {
  theme: ThemeOption;
  accent: AccentOption;
  profile: UserProfile;
} = {
  theme: "cosmic",
  accent: "pink",
  profile: {
    name: "",
    email: "",
  },
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<ThemeOption>(
    DEFAULT_PREFERENCES.theme
  );
  const [accent, setAccentState] = useState<AccentOption>(
    DEFAULT_PREFERENCES.accent
  );
  const [profile, setProfile] = useState<UserProfile>(
    DEFAULT_PREFERENCES.profile
  );
  const [hydrated, setHydrated] = useState(false);

  const applyDomAttributes = useCallback(
    (nextTheme: ThemeOption, nextAccent: AccentOption) => {
      if (typeof document === "undefined") return;
      document.documentElement.setAttribute("data-theme", nextTheme);
      document.documentElement.setAttribute("data-accent", nextAccent);
    },
    []
  );

  const persistToStorage = useCallback(
    (
      nextTheme: ThemeOption,
      nextAccent: AccentOption,
      nextProfile: UserProfile
    ) => {
      if (typeof window === "undefined") return;
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: nextTheme,
          accent: nextAccent,
          profile: nextProfile,
        })
      );
    },
    []
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          theme: ThemeOption;
          accent: AccentOption;
          profile: UserProfile;
        }>;
        const loadedTheme: ThemeOption =
          parsed.theme === "cosmic" || parsed.theme === "midnight"
            ? parsed.theme
            : DEFAULT_PREFERENCES.theme;
        const loadedAccent: AccentOption =
          parsed.accent === "pink" ||
          parsed.accent === "blue" ||
          parsed.accent === "emerald" ||
          parsed.accent === "amber"
            ? parsed.accent
            : DEFAULT_PREFERENCES.accent;
        const loadedProfile: UserProfile = {
          name: typeof parsed.profile?.name === "string" ? parsed.profile.name : "",
          email:
            typeof parsed.profile?.email === "string" ? parsed.profile.email : "",
        };

        setThemeState(loadedTheme);
        setAccentState(loadedAccent);
        setProfile(loadedProfile);
        applyDomAttributes(loadedTheme, loadedAccent);
      } else {
        applyDomAttributes(
          DEFAULT_PREFERENCES.theme,
          DEFAULT_PREFERENCES.accent
        );
      }
    } catch {
      applyDomAttributes(DEFAULT_PREFERENCES.theme, DEFAULT_PREFERENCES.accent);
    } finally {
      setHydrated(true);
    }
  }, [applyDomAttributes]);

  useEffect(() => {
    if (!hydrated) return;
    applyDomAttributes(theme, accent);
    persistToStorage(theme, accent, profile);
  }, [theme, accent, profile, hydrated, applyDomAttributes, persistToStorage]);

  const setTheme = (nextTheme: ThemeOption) => {
    setThemeState(nextTheme);
  };

  const setAccent = (nextAccent: AccentOption) => {
    setAccentState(nextAccent);
  };

  const saveProfile = (nextProfile: UserProfile) => {
    setProfile({
      name: nextProfile.name.trim(),
      email: nextProfile.email.trim(),
    });
  };

  const clearProfile = () => {
    setProfile({ name: "", email: "" });
  };

  const resetPreferences = () => {
    setThemeState(DEFAULT_PREFERENCES.theme);
    setAccentState(DEFAULT_PREFERENCES.accent);
  };

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        accent,
        profile,
        setTheme,
        setAccent,
        saveProfile,
        clearProfile,
        resetPreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}