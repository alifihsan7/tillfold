"use client";

import { useEffect } from "react";
import { getTelegramWebApp } from "@/lib/telegramLaunch";
import { CHROME_COLOR } from "@/lib/themeDefaults";

export function ChromeColor({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void getTelegramWebApp().then((tg) => {
      tg?.setHeaderColor?.(CHROME_COLOR);
      tg?.setBackgroundColor?.(CHROME_COLOR);
    }).catch(() => {
      // The Telegram bridge may be unavailable.
    });
  }, []);

  return <>{children}</>;
}
