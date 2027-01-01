import { useId, type ReactNode } from "react";
import { ClockAlertIcon, RotateCwClockIcon } from "lucide-react";
import { marketUpdatedAt, type MarketBoard } from "@loomix/schema/market";
import { serverZone } from "@/features/game-server/servers";
import { useGameServer } from "@/features/game-server/use-game-server";
import { useMinuteTime } from "@/lib/use-minute-time";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { marketCountdown, marketTime, updateLabel } from "./time";

type ClockProps = {
  kind: "crops" | "shop";
  board: MarketBoard;
  itemId?: number;
};

export function MarketClock({ board, kind, itemId }: ClockProps) {
  const server = useGameServer();
  const { rootProps, triggerProps } = useHintTooltip();
  const tooltipId = useId();
  const asOf = marketUpdatedAt(board, itemId);
  const updated = Date.parse(asOf ?? "");
  const end = Date.parse(board.refreshEndAt ?? "");
  const sampleTime = useMinuteTime({ anchor: updated });
  const now = useMinuteTime({ anchor: end });
  if (!asOf || !Number.isFinite(updated)) return null;
  const change = marketCountdown(server, kind, end, now);
  const delayed = board.status === "delayed";
  const Icon = delayed ? ClockAlertIcon : RotateCwClockIcon;
  const label = delayed
    ? m.market_last_update({ time: marketTime(server, updated, now) })
    : updateLabel(updated, sampleTime);
  return (
    <Tooltip {...rootProps}>
      <TooltipTrigger
        {...triggerProps}
        type="button"
        className="inline-flex size-6 shrink-0 cursor-help items-center justify-center"
        aria-label={delayed ? m.market_update_delayed() : (change ?? label)}
        aria-describedby={rootProps.open ? tooltipId : undefined}
      >
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip">
        <span className="grid gap-1 text-pretty tabular-nums">
          {change && board.refreshEndAt && <time dateTime={board.refreshEndAt}>{change}</time>}
          <span>
            {delayed && (
              <strong>
                {board.contactUntil ? m.market_update_delayed() : m.market_delayed()} ·{" "}
              </strong>
            )}
            <time dateTime={asOf}>{label}</time>
          </span>
          <span>
            {m.server_time()} {serverZone(server)}
          </span>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

export function MarketHeading({
  board,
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
        <Skeleton aria-hidden className="mx-1 size-4 shrink-0" />
      ) : (
        board?.asOf && <MarketClock board={board} kind={kind} itemId={itemId} />
      )}
    </div>
  );
}
