"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getTelegramWebApp } from "@/lib/telegramLaunch";
import { CHROME_COLOR, DEFAULT_THEME, THEME_STORAGE_KEY } from "@/lib/themeDefaults";

export type ThemeMode = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

interface ThemeContextType {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [savedTheme, setThemeState] = useState<ThemeMode | null>(null);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(DEFAULT_THEME);
  const theme = savedTheme ?? DEFAULT_THEME;

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Restricted storage uses the default.
    }
    setThemeState(stored === "dark" || stored === "light" || stored === "system" ? stored : DEFAULT_THEME);
  }, []);

  useEffect(() => {
    if (!savedTheme) return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const root = document.documentElement;
    let active = true;

    const applyTheme = () => {
      const effectiveTheme = savedTheme === "system" ? (mediaQuery.matches ? "dark" : "light") : savedTheme;
      setResolvedTheme(effectiveTheme);
      root.classList.toggle("light", effectiveTheme === "light");
      root.classList.toggle("dark", effectiveTheme === "dark");
      root.dataset.theme = effectiveTheme;
      root.style.colorScheme = effectiveTheme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", CHROME_COLOR[effectiveTheme]);

      void getTelegramWebApp().then((tg) => {
        if (!active || !tg || root.dataset.theme !== effectiveTheme) return;
        tg.setHeaderColor?.(CHROME_COLOR[effectiveTheme]);
        tg.setBackgroundColor?.(CHROME_COLOR[effectiveTheme]);
      }).catch(() => {
        // The Telegram bridge may be unavailable.
      });
    };

    applyTheme();
    if (savedTheme === "system") mediaQuery.addEventListener("change", applyTheme);
    return () => {
      active = false;
      mediaQuery.removeEventListener("change", applyTheme);
    };
  }, [savedTheme]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {
      // Storage might be restricted
    }
  };

  const toggleTheme = () => {
    // If currently dark (or resolved dark), toggle to light. Otherwise toggle to dark.
    const nextTheme: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
