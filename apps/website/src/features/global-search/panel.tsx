import { useSearchDraft } from "@/ui/hooks/use-search-draft";
import { m } from "@/paraglide/messages.js";
import { useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/ui/components/command";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { loadSearchRows } from "./data";
import { useResource } from "@/features/resources/use-resource";
import { searchLocation } from "./location";
import { findResults, scopes, scopeLabels, type Scope, type SearchTarget } from "./search";

const pageSize = 20;

function fitSearchViewport(panel: HTMLDivElement | null) {
  if (!panel) return;
  panel.dataset.searchPanel = "";
  const viewport = window.visualViewport;
  if (!viewport) return;

  const updateViewport = () => {
    panel.style.setProperty("--search-viewport-top", `${viewport.offsetTop}px`);
    panel.style.setProperty("--search-viewport-height", `${viewport.height}px`);
  };

  updateViewport();
  viewport.addEventListener("resize", updateViewport);
  viewport.addEventListener("scroll", updateViewport);
  return () => {
    viewport.removeEventListener("resize", updateViewport);
    viewport.removeEventListener("scroll", updateViewport);
  };
}

export function SearchPanel({ close }: { close: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [limit, setLimit] = useState(pageSize);
  const { clear: _clear, ...draft } = useSearchDraft(keyword, (value) => {
    setKeyword(value);
    setLimit(pageSize);
  });
  const data = useResource(loadSearchRows);
  const rows = data?.status === "ready" ? findResults(data.value, keyword, scope) : [];
  function select(target: SearchTarget) {
    const location = searchLocation(target, router.state.location);
    close();
    void router.navigate(location);
  }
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
          if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229))
            event.stopPropagation();
        }}
      >
        <CommandInput ref={input} autoFocus placeholder={m.search_placeholder()} {...draft} />
        <Tabs
          value={scope}
          onValueChange={(value) => {
            const next = scopes.find((item) => item === value);
            if (next) {
              setScope(next);
              setLimit(pageSize);
            }
          }}
        >
          <div
            className="@container/scopes shrink-0 px-1 pt-2"
            onKeyDown={(event) => {
              if (event.key !== "Escape") event.stopPropagation();
            }}
          >
            <TabsList
              aria-label={m.search_scope()}
              activateOnFocus
              className="grid h-auto! w-full grid-cols-3 @min-[19rem]/scopes:flex"
            >
              {scopes.map((value) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="h-7"
                  onClick={(event) => {
                    if (event.detail > 0) input.current?.focus();
                  }}
                >
                  {scopeLabels[value]()}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value={scope}>
            <CommandList>
              {!data || data.status === "loading" ? (
                <CommandEmpty>{m.search_loading()}</CommandEmpty>
              ) : data.status === "error" ? (
                <CommandGroup heading={m.search_error()}>
                  <CommandItem value="retry" onSelect={data.retry}>
                    {m.reload()}
                  </CommandItem>
                </CommandGroup>
              ) : (
                <>
                  <CommandEmpty>{m.search_empty()}</CommandEmpty>
                  <CommandGroup
                    heading={!keyword.trim() && scope === "all" ? m.search_samples() : undefined}
                    aria-label={m.search_results()}
                  >
                    {rows.slice(0, limit).map(({ key, target, label }) => (
                      <CommandItem key={key} value={key} onSelect={() => select(target)}>
                        {target.name}
                        <CommandShortcut>{label}</CommandShortcut>
                      </CommandItem>
                    ))}
                    {rows.length > limit && (
                      <CommandItem value="more" onSelect={() => setLimit(limit + pageSize)}>
                        {m.search_more({ shown: limit, total: rows.length })}
                      </CommandItem>
                    )}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </TabsContent>
        </Tabs>
      </Command>
    </CommandDialog>
  );
}
