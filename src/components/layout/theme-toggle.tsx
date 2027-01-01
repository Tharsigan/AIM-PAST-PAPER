"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

type ThemeToggleProps = {
  messages: Messages;
};

export function ThemeToggle({ messages }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const isDark = resolvedTheme === "dark";
  const label = isDark
    ? messages.header.switchToLight
    : messages.header.switchToDark;

  return (
    <button
      aria-label={label}
      className="border-border text-foreground hover:bg-surface-raised focus-visible:outline-accent inline-flex size-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      disabled={!mounted}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      suppressHydrationWarning
      type="button"
    >
      {mounted && isDark ? (
        <Sun aria-hidden="true" size={18} />
      ) : (
        <Moon aria-hidden="true" size={18} />
      )}
    </button>
  );
}
