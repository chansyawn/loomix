import { m } from "@/paraglide/messages.js";
import { Suspense, useEffect, useRef, useState } from "react";
import { lazyRouteComponent } from "@tanstack/react-router";
import { CircleXIcon, SearchIcon, XIcon } from "lucide-react";
import { HeaderAction } from "@/features/site-shell/header-action";
import { Button } from "@/ui/components/button";
import { Command, CommandDialog, CommandInput } from "@/ui/components/command";
import { useSearchDraft } from "@/ui/hooks/use-search-draft";

const Panel = lazyRouteComponent(() => import("./panel"), "SearchPanel");

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const previous = useRef<HTMLElement | null>(null);
  function show() {
    previous.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  }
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
      <HeaderAction
        label={m.search()}
        shortcut={
          <>
            <span className="hidden in-data-apple:inline">⌘K</span>
            <span className="in-data-apple:hidden">Ctrl K</span>
          </>
        }
        onPointerEnter={() => void Panel.preload?.()}
        onFocus={() => void Panel.preload?.()}
        onClick={show}
        aria-label={m.global_search()}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SearchIcon aria-hidden="true" />
      </HeaderAction>
      {open && (
        <SearchDialog
          close={() => {
            setOpen(false);
            previous.current?.focus();
          }}
        />
      )}
    </>
  );
}

function fitSearchViewport(panel: HTMLDivElement | null) {
  const viewport = window.visualViewport;
  if (!panel) return;
  panel.dataset.searchPanel = "";
  if (!viewport) return;
  const update = () => {
    panel.style.setProperty("--search-viewport-top", `${viewport.offsetTop}px`);
    panel.style.setProperty("--search-viewport-height", `${viewport.height}px`);
  };
  update();
  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  return () => {
    viewport.removeEventListener("resize", update);
    viewport.removeEventListener("scroll", update);
  };
}

function SearchDialog({ close }: { close: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState("");
  const { clear, ...draft } = useSearchDraft(keyword, setKeyword);
  return (
    <CommandDialog
      open
      contentRef={fitSearchViewport}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={m.global_search()}
      description={m.search_help()}
    >
      <Command
        shouldFilter={false}
        label={m.global_search()}
        onKeyDownCapture={(event) => {
          if (
            event.key === "Enter" &&
            (event.nativeEvent.isComposing ||
              event.keyCode === 229 ||
              event.target instanceof HTMLButtonElement)
          )
            event.stopPropagation();
        }}
      >
        <div className="mb-2 shrink-0">
          <CommandInput ref={input} autoFocus placeholder={m.search_placeholder()} {...draft}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={draft.value ? m.clear_search() : m.close()}
              onClick={() => {
                if (!draft.value) return close();
                void clear();
                input.current?.focus();
              }}
            >
              {draft.value ? <CircleXIcon /> : <XIcon className="size-5" />}
            </Button>
          </CommandInput>
        </div>
        <Suspense
          fallback={
            <div role="status" className="py-6 text-center">
              {m.search_loading()}
            </div>
          }
        >
          <Panel keyword={keyword} input={input} close={close} />
        </Suspense>
      </Command>
    </CommandDialog>
  );
}
