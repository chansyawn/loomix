import { useId, type ReactNode } from "react";
import { ClockAlertIcon, RotateCwClockIcon } from "lucide-react";
import { hasMarketData, marketUpdatedAt, type MarketBoard } from "@loomix/schema/market";
import { serverZone } from "@/features/game-server/servers";
import { useGameServer } from "@/features/game-server/use-game-server";
import { useMinuteTime } from "@/lib/use-minute-time";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { marketCountdown, marketTime, marketWarning, updateLabel } from "./time";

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
  const change = marketCountdown(server, kind, end, now);
  const warning = marketWarning(board);
  const label =
    !updatedAt || !Number.isFinite(updated)
      ? undefined
      : warning
        ? m.market_last_update({ time: marketTime(server, updated, now) })
        : updateLabel(updated, sampleTime);
  if (!warning && !label) return null;
  const lastUpdate = updatedAt && label && <time dateTime={updatedAt}>{label}</time>;
  return (
    <span className="grid gap-1 text-pretty tabular-nums">
      {warning && <strong>{warning}</strong>}
      {warning && lastUpdate}
      {change && endsAt && <time dateTime={endsAt}>{change}</time>}
      {!warning && lastUpdate}
      {active && (
        <span>
          {m.server_time()} {serverZone(server)}
        </span>
      )}
    </span>
  );
}

export function MarketClock({ board, kind, itemId, clothing }: ClockProps) {
  const { rootProps, triggerProps } = useHintTooltip();
  const tooltipId = useId();
  const warning = marketWarning(board) ?? (clothing && marketWarning(clothing));
  const Icon = warning ? ClockAlertIcon : RotateCwClockIcon;
  return (
    <Tooltip {...rootProps}>
      <TooltipTrigger
        {...triggerProps}
        type="button"
        className={cn(clockSlot, "cursor-help")}
        aria-label={warning ?? (kind === "shop" ? m.market_shops() : m.market_crops())}
        aria-describedby={rootProps.open ? tooltipId : undefined}
      >
        <Icon
          className={cn("size-3.5", warning ? "text-warning" : "text-muted-foreground")}
          aria-hidden
        />
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip">
        <span className="grid gap-2 text-start">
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
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-1", className)}>
      <div className="min-w-0 wrap-anywhere hyphens-auto whitespace-normal">{children}</div>
      {loading ? (
        <MarketClockSkeleton />
      ) : (
        board && <MarketClock clothing={clothing} board={board} kind={kind} itemId={itemId} />
      )}
    </div>
  );
}
