import { useId, type ReactNode } from "react";
import { ClockAlertIcon, InfoIcon } from "lucide-react";
import { hasMarketData, marketUpdatedAt, type MarketBoard } from "@loomix/schema/market";
import { serverZone, serverNames } from "@/features/game-server/servers";
import { useGameServer } from "@/features/game-server/use-game-server";
import { useMinuteTime } from "@/lib/use-minute-time";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { marketCountdown, marketTimes, marketWarning, updateLabel } from "./time";

type ClockProps = {
  kind: "crops" | "shop";
  board: MarketBoard;
  itemId?: number;
  clothing?: MarketBoard;
};

const clockSlot = "inline-flex size-6 shrink-0 items-center justify-center";

export function MarketClockSkeleton() {
  return (
    <div className={clockSlot} aria-hidden>
      <Skeleton className="size-3.5" />
    </div>
  );
}

function ClockDetails({ board, kind, itemId }: ClockProps) {
  const server = useGameServer();
  const active = hasMarketData(board);
  const updatedAt = active ? marketUpdatedAt(board, itemId) : undefined;
  const endsAt = active ? board.endsAt : undefined;
  const updated = Date.parse(updatedAt ?? "");
  const end = Date.parse(endsAt ?? "");
  const sampleTime = useMinuteTime({ anchor: updated });
  const now = useMinuteTime({ anchor: end });
  const warning = marketWarning(board);
  const times = end > now ? marketTimes(server, end, now) : undefined;
  const timeLabel = kind === "crops" ? m.market_price_at : m.market_shop_at;
  return (
    <span className="grid gap-1 text-pretty tabular-nums">
      {warning && <strong>{warning}</strong>}
      {times && (
        <>
          {times.localTime && (
            <time dateTime={endsAt}>
              {m.market_local_time()} · {timeLabel({ time: times.localTime })}
            </time>
          )}
          <time dateTime={endsAt}>
            {m.server_time()} ({serverZone(server)}) · {timeLabel({ time: times.serverTime })}
          </time>
        </>
      )}
      {updatedAt && <time dateTime={updatedAt}>{updateLabel(updated, sampleTime)}</time>}
    </span>
  );
}

export function MarketClock({ board, kind, itemId, clothing }: ClockProps) {
  const server = useGameServer();
  const { rootProps, triggerProps } = useHintTooltip();
  const tooltipId = useId();
  const warning = marketWarning(board) ?? (clothing && marketWarning(clothing));
  const Icon = warning ? ClockAlertIcon : InfoIcon;
  const end = hasMarketData(board) ? Date.parse(board.endsAt) : NaN;
  const now = useMinuteTime({ anchor: end });
  const countdown = marketCountdown(kind, end, now);
  const label = server === "cn" ? m.server_cn() : serverNames[server]();
  const split =
    clothing &&
    hasMarketData(clothing) &&
    clothing.endsAt !== (hasMarketData(board) ? board.endsAt : undefined);
  return (
    <Tooltip {...rootProps}>
      <TooltipTrigger
        {...triggerProps}
        type="button"
        className="min-w-0 cursor-help"
        aria-describedby={rootProps.open ? tooltipId : undefined}
      >
        <span
          className={cn(
            "inline-flex min-h-6 items-center gap-1 text-start type-caption wrap-anywhere hyphens-auto whitespace-normal tabular-nums",
            warning ? "text-warning" : "text-muted-foreground",
          )}
        >
          <span>
            {label}
            {warning && <> · {warning}</>}
            {countdown && (
              <>
                {" "}
                · {split && m.nav_furniture()} {countdown}
              </>
            )}
            {split && (
              <>
                {" "}
                · {m.nav_clothing()} {marketCountdown("shop", Date.parse(clothing.endsAt), now)}
              </>
            )}
          </span>
          <Icon aria-hidden className="size-3.5 shrink-0" />
        </span>
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip">
        <span className="grid max-w-72 gap-2 text-start">
          <span>
            {clothing && <strong>{m.nav_furniture()}</strong>}
            <ClockDetails board={board} kind={kind} itemId={itemId} />
          </span>
          {clothing && (
            <span>
              <strong>{m.nav_clothing()}</strong>
              <ClockDetails board={clothing} kind="shop" />
            </span>
          )}
          <span>{m.market_sample_note()}</span>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

export function MarketHeading({
  board,
  clothing,
  kind,
  itemId,
  loading,
  children,
  className,
}: Omit<ClockProps, "board"> & {
  board?: MarketBoard;
  loading?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-x-2", className)}>
      {children && (
        <div className="min-w-0 wrap-anywhere hyphens-auto whitespace-normal">{children}</div>
      )}
      {loading ? (
        <MarketClockSkeleton />
      ) : (
        board && <MarketClock clothing={clothing} board={board} kind={kind} itemId={itemId} />
      )}
    </div>
  );
}
