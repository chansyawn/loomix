import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Kbd } from "@/ui/components/kbd";

const Panel = lazy(async () => ({ default: (await import("./panel")).SearchPanel }));

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");
  const previous = useRef<HTMLElement | null>(null);
  function show() {
    previous.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  }
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcutLabel("⌘K");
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
      if (!event.repeat && !open) show();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={show}
        aria-label="全站搜索"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SearchIcon />
        <span className="hidden md:inline">搜索</span>
        <Kbd className="hidden md:inline-flex">{shortcutLabel}</Kbd>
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
