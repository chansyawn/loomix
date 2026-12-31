import { useLayoutEffect, useRef, useState, type Ref } from "react";
import type { CropBoard } from "@loomix/schema/market";
import { ChevronRightIcon, ClockAlertIcon, ClockIcon } from "lucide-react";
import { EntryIconLink } from "@/features/entry-relations/links";
import { useMarketStamp } from "@/features/market/display";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";

function useCompactTime(hasTime: boolean) {
  const areaRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [compact, setCompact] = useState(true);

  useLayoutEffect(() => {
    const area = areaRef.current;
    const text = textRef.current;
    if (!area || !text) return;

    // 收起后仍测量文字原宽，字体、语言或剩余分钟变化时都能重新展开。
    const measure = () => {
      setCompact(text.getBoundingClientRect().width > area.getBoundingClientRect().width);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(text);
    measure();
    return () => observer.disconnect();
  }, [hasTime]);

  return { areaRef, textRef, compact };
}

function MarketTime({
  board,
  compact,
  textRef,
}: {
  board: CropBoard;
  compact: boolean;
  textRef: Ref<HTMLSpanElement>;
}) {
  const stamp = useMarketStamp(board, "crops");
  if (!stamp) return null;
  const delayed = board.status === "delayed";
  const label = delayed ? m.market_update_delayed() : (stamp.change?.label ?? stamp.updated);
  const Icon = delayed ? ClockAlertIcon : ClockIcon;
  return (
    <HintTooltip
      label={label}
      content={
        <span className="grid gap-1 text-center text-pretty tabular-nums">
          {delayed && <strong>{m.market_delayed()}</strong>}
          {stamp.sample}
          {stamp.change && (
            <span>
              {(compact || delayed) && <span className="block">{stamp.change.label}</span>}
              {stamp.change.detail}
            </span>
          )}
          <span>{m.market_sample_max()}</span>
        </span>
      }
    >
      <span className="flex min-h-6 min-w-6 items-center justify-center">
        <span className={compact ? "invisible w-0 overflow-clip" : undefined}>
          <span ref={textRef} data-hint-label className="inline-block w-max whitespace-nowrap">
            {label}
          </span>
        </span>
        {compact && <Icon className="size-4" aria-hidden />}
      </span>
    </HintTooltip>
  );
}

export function HomeMarketHeader({ board, loading }: { board?: CropBoard; loading: boolean }) {
  const { areaRef, textRef, compact } = useCompactTime(!!board?.asOf);
  return (
    <div
      className={cn(
        "flex min-h-6 gap-2 px-2",
        board?.asOf && !compact ? "items-baseline" : "items-center",
      )}
    >
      <h2 className="min-w-0 type-title wrap-anywhere hyphens-auto">
        <span className="journal-marker">{m.market_crops()}</span>
      </h2>
      {loading && <Skeleton aria-hidden className="h-2.5 max-w-24 min-w-6 flex-1" />}
      {board?.asOf && (
        <div
          ref={areaRef}
          className="-my-0.5 flex min-w-6 flex-1 items-baseline type-caption text-muted-foreground tabular-nums"
        >
          <MarketTime board={board} compact={compact} textRef={textRef} />
        </div>
      )}
      <EntryIconLink
        label={m.market_all_offers()}
        destination={{ ...shopLocation(defaultShopId), search: { view: "crops" } }}
        className="ms-auto size-6 self-center link-label"
      >
        <ChevronRightIcon className="size-4.5" aria-hidden />
      </EntryIconLink>
    </div>
  );
}
