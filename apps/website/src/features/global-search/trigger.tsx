import { m } from "@/paraglide/messages.js";
import { Suspense, useEffect, useRef, useState } from "react";
import { lazyRouteComponent } from "@tanstack/react-router";
import { SearchIcon } from "lucide-react";
import { HeaderAction } from "@/features/site-shell/header-action";

const Panel = lazyRouteComponent(() => import("./panel"), "SearchPanel");

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState<string | null>(null);
  const previous = useRef<HTMLElement | null>(null);
  async function show() {
    previous.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await Panel.preload?.();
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
      <HeaderAction
        label={m.search()}
        shortcut={shortcutLabel}
        onClick={() => void show()}
        aria-label={m.global_search()}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SearchIcon aria-hidden="true" />
      </HeaderAction>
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
