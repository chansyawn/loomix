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
import { useDetailResource } from "../../ui/detail-page/use-detail-resource";
import { searchLocation } from "./location";
import { findResults, scopes, type Scope, type SearchTarget } from "./search";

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
  const [scope, setScope] = useState<Scope>("全部");
  const [limit, setLimit] = useState(pageSize);
  const data = useDetailResource(loadSearchRows);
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
      title="全站搜索"
      description="按名称或拼音搜索，选择结果查看详情"
    >
      <Command
        shouldFilter={false}
        label="全站搜索"
        onKeyDownCapture={(event) => {
          if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229))
            event.stopPropagation();
        }}
      >
        <CommandInput
          ref={input}
          autoFocus
          placeholder="搜索名称、昵称或拼音…"
          value={keyword}
          onValueChange={(value) => {
            setKeyword(value);
            setLimit(pageSize);
          }}
        />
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
              aria-label="搜索范围"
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
                  {value}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value={scope}>
            <CommandList>
              {!data || data.status === "loading" ? (
                <CommandEmpty>正在加载搜索资料…</CommandEmpty>
              ) : data.status === "error" ? (
                <CommandGroup heading="搜索资料加载失败">
                  <CommandItem value="retry" onSelect={data.retry}>
                    重新加载
                  </CommandItem>
                </CommandGroup>
              ) : (
                <>
                  <CommandEmpty>没有找到相关内容，试试其他名称或搜索范围。</CommandEmpty>
                  <CommandGroup
                    heading={!keyword.trim() && scope === "全部" ? "搜索示例" : undefined}
                    aria-label="搜索结果"
                  >
                    {rows.slice(0, limit).map(({ key, target, label }) => (
                      <CommandItem key={key} value={key} onSelect={() => select(target)}>
                        {target.name}
                        <CommandShortcut>{label}</CommandShortcut>
                      </CommandItem>
                    ))}
                    {rows.length > limit && (
                      <CommandItem value="more" onSelect={() => setLimit(limit + pageSize)}>
                        显示更多（已显示 {limit} / {rows.length}）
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
