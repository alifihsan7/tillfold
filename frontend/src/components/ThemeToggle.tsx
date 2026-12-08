"use client";

import React, { useEffect, useState } from "react";
import { Sun, Moon } from "@/components/icons";
import { useTheme } from "./ThemeProvider";

interface ThemeToggleProps {
  size?: "sm" | "md";
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggle({
  size = "md",
  className = "",
  showLabel = false,
}: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = resolvedTheme === "light";
  const sizeClasses =
    size === "sm"
      ? "w-11 h-11 p-2.5"
      : "w-11 h-11 p-2.5";
  const iconSize = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";

  // Prevent layout shift during SSR hydration
  if (!mounted) {
    return (
      <div
        className={`${sizeClasses} rounded-full bg-luma-surface border border-luma-smokeline opacity-50 shrink-0 ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isLight ? "Beralih ke mode gelap" : "Beralih ke mode terang"}
      aria-label={isLight ? "Beralih ke mode gelap" : "Beralih ke mode terang"}
      className={`fold-theme-toggle relative ${sizeClasses} rounded-full flex items-center justify-center transition-colors group cursor-pointer shrink-0 select-none text-luma-ivory ${className}`}
    >
      <div className="relative flex items-center justify-center w-full h-full">
        {isLight ? (
          <Moon
            className={`${iconSize} text-luma-ivory`}
          />
        ) : (
          <Sun
            className={`${iconSize} text-luma-secondary`}
          />
        )}
      </div>

      {showLabel && (
        <span className="text-xs font-semibold ml-2 text-luma-ivory">
          {isLight ? "Mode Terang" : "Mode Gelap"}
        </span>
      )}
    </button>
  );
}
