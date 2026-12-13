import { prepareNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { Suspense, useEffect, useRef, useState } from "react";
import { lazyRouteComponent } from "@tanstack/react-router";
import { SearchIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Kbd } from "@/ui/components/kbd";

const Panel = lazyRouteComponent(() => import("./panel"), "SearchPanel");

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState<string | null>(null);
  const previous = useRef<HTMLElement | null>(null);
  async function show() {
    previous.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await Promise.all([Panel.preload?.(), prepareNameSearch()]);
    setOpen(true);
  }
  useEffect(() => {
    setShortcutLabel(/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K");
  }, []);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      event.preventDefault();
      if (!event.repeat && !open) void show();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void show()}
        aria-label={m.global_search()}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SearchIcon />
        <span className="hidden md:inline">{m.search()}</span>
        <Kbd className="hidden w-11 whitespace-nowrap md:inline-flex" aria-hidden={!shortcutLabel}>
          {shortcutLabel}
        </Kbd>
      </Button>
      {open && (
        <Suspense>
          <Panel
            close={() => {
              setOpen(false);
              previous.current?.focus();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
