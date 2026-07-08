import { Button } from "@template-cloudflare/ui/components/button";
import { MoonIcon, SunIcon } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Prerender-safe theme toggle.
 *
 * The static landing template avoids SSR-time store hooks (next-themes uses
 * useSyncExternalStore, which breaks during prerender), so this toggle drives
 * the `dark` class on <html> directly. The no-flash script in __root applies
 * the saved preference before hydration; this only flips it on click.
 */
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // ignore storage failures (private mode, etc.)
    }
    setIsDark(next);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Toggle theme"
      onClick={toggle}
      suppressHydrationWarning
    >
      {isDark ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
    </Button>
  );
}
