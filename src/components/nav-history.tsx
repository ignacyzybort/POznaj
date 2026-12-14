"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const KEY = "pz:nav-depth";

/**
 * Counts client-side navigations in the current tab. A fresh document (opened
 * from Google, a shared link or a typed URL) starts at depth 1; every in-app
 * transition bumps it. Detail screens use this to tell an external landing
 * apart from an in-app history: on an external landing the back button should
 * lead to the homepage instead of returning to the search results.
 */
export function hasInAppHistory(): boolean {
  try {
    return Number(window.sessionStorage.getItem(KEY) ?? "0") > 1;
  } catch {
    return false;
  }
}

export default function NavHistory() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  const firstRun = useRef(true);

  useEffect(() => {
    // React replays effects in dev StrictMode for the same pathname.
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;

    try {
      if (firstRun.current) {
        // A full page load starts with no in-app history, even if the browser
        // tab has entries from before the reload.
        firstRun.current = false;
        window.sessionStorage.setItem(KEY, "1");
        return;
      }
      const current = Number(window.sessionStorage.getItem(KEY) ?? "1");
      window.sessionStorage.setItem(KEY, String((Number.isFinite(current) ? current : 1) + 1));
    } catch {
      // Storage disabled — hasInAppHistory falls back to the homepage.
    }
  }, [pathname]);

  return null;
}
