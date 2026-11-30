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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { loadSearchRows } from "./data";
import { useDetailResource } from "../detail-page/use-detail-resource";
import { searchLocation } from "./location";
import { findResults, scopes, type Scope, type SearchTarget } from "./search";

const pageSize = 20;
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
        <div onKeyDown={(event) => event.stopPropagation()}>
          <Select
            value={scope}
            items={scopes.map((value) => ({ label: value, value }))}
            onValueChange={(value) => {
              if (value) {
                setScope(value);
                setLimit(pageSize);
              }
            }}
          >
            <SelectTrigger aria-label="搜索范围" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent finalFocus={input}>
              <SelectGroup>
                {scopes.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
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
                heading={
                  keyword.trim()
                    ? `搜索结果 · ${rows.length}`
                    : scope === "全部"
                      ? "常用入口"
                      : scope
                }
              >
                {rows.slice(0, limit).map(({ key, target, label }) => (
                  <CommandItem key={key} value={key} onSelect={() => select(target)}>
                    {target.name}
                    <CommandShortcut>{label}</CommandShortcut>
                  </CommandItem>
                ))}
                {rows.length > limit && (
                  <CommandItem value="more" onSelect={() => setLimit(limit + pageSize)}>
                    显示更多结果
                  </CommandItem>
                )}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
