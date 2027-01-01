import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { ClockAlertIcon, ClockIcon } from "lucide-react";
import type { MarketBoard } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { useMarketStamp } from "./display";

type Kind = "crops" | "shop";

function MarketTime({
  board,
  kind,
  compact,
  textRef,
}: {
  board: MarketBoard;
  kind: Kind;
  compact: boolean;
  textRef: Ref<HTMLSpanElement>;
}) {
  const stamp = useMarketStamp(board, kind);
  if (!stamp) return null;
  const delayed = board.status === "delayed";
  const label = delayed ? m.market_update_delayed() : (stamp.change?.label ?? stamp.updated);
  const Icon = delayed ? ClockAlertIcon : ClockIcon;
  return (
    <HintTooltip
      label={label}
      content={
        <span className="grid gap-1 text-center text-pretty tabular-nums">
          {delayed && !board.contactUntil && <strong>{m.market_delayed()}</strong>}
          {stamp.sample}
          {stamp.change && (
            <span>
              {(compact || delayed) && <span className="block">{stamp.change.label}</span>}
              {stamp.change.detail}
            </span>
          )}
          <span>{kind === "crops" ? m.market_sample_max() : m.market_shop_sample()}</span>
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

export function MarketHeading({
  board,
  kind,
  loading,
  children,
  className,
}: {
  board?: MarketBoard;
  kind: Kind;
  loading: boolean;
  children?: ReactNode;
  className?: string;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [compact, setCompact] = useState(true);
  const hasTime = !!board?.asOf;

  useLayoutEffect(() => {
    const area = areaRef.current;
    const title = titleRef.current;
    const text = textRef.current;
    if (!area || !text) return;

    // 标题含右侧间距。收起后仍测量时间原宽，字体、语言或剩余分钟变化时都能重新展开。
    const measure = () => {
      const available =
        area.getBoundingClientRect().width - (title?.getBoundingClientRect().width ?? 0);
      setCompact(text.getBoundingClientRect().width > available);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    if (title) observer.observe(title);
    observer.observe(text);
    measure();
    return () => observer.disconnect();
  }, [hasTime]);

  return (
    <div
      ref={areaRef}
      className={cn(
        "flex min-w-0",
        hasTime && !compact ? "items-baseline" : "items-center",
        className,
      )}
    >
      {children && (
        <div
          ref={titleRef}
          className={cn(
            "min-w-0 wrap-anywhere hyphens-auto whitespace-normal",
            (hasTime || loading) && "max-w-[calc(100%-1.5rem)] shrink-0 pe-2",
          )}
        >
          {children}
        </div>
      )}
      {loading && <Skeleton aria-hidden className="h-2.5 max-w-24 min-w-6 flex-1" />}
      {hasTime && (
        <div className="-my-0.5 flex min-w-6 items-baseline type-caption text-muted-foreground tabular-nums">
          <MarketTime board={board} kind={kind} compact={compact} textRef={textRef} />
        </div>
      )}
    </div>
  );
}
