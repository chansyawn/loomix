import { useSearch } from "@tanstack/react-router";
import { Button } from "@/ui/components/button";
import type { MarketDebugMode } from "./market";

export function MarketDebugBar() {
  const { marketDebug } = useSearch({ from: "__root__" });
  if (!marketDebug) return null;

  function change(mode?: MarketDebugMode) {
    if (mode === marketDebug) return;
    const url = new URL(location.href);
    if (mode) url.searchParams.set("marketDebug", mode);
    else url.searchParams.delete("marketDebug");
    // 整页切换，确保原有报价、弹窗和未完成的请求不跨场景复用。
    location.replace(url);
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-1 border-b border-dashed border-border bg-card px-2 py-1.5 type-caption sm:gap-2">
      <span>
        <span className="max-sm:sr-only">市集 Cookie </span>失效模拟
      </span>
      <Button size="sm" aria-pressed={marketDebug === "paused"} onClick={() => change("paused")}>
        本轮未结束
      </Button>
      <Button size="sm" aria-pressed={marketDebug === "expired"} onClick={() => change("expired")}>
        本轮已结束
      </Button>
      <Button size="sm" onClick={() => change()}>
        <span>
          退出<span className="max-sm:sr-only">模拟</span>
        </span>
      </Button>
    </div>
  );
}
