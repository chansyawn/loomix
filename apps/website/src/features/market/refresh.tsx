import { useCallback, useId, useSyncExternalStore } from "react";
import { RefreshCwIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import type { OfferList } from "./use-offers";

export function useCooldown(until: number, showSeconds = false) {
  const subscribe = useCallback(
    (update: () => void) => {
      let timer: number | undefined;
      function schedule() {
        const remaining = until - Date.now();
        if (!(remaining > 0)) return;
        // 只有打开提示的按钮逐秒更新，其他按钮只在冷却到期时唤醒。
        const delay = showSeconds ? remaining % 1000 || 1000 : remaining;
        timer = window.setTimeout(() => {
          schedule();
          update();
        }, delay);
      }
      schedule();
      return () => window.clearTimeout(timer);
    },
    [until, showSeconds],
  );
  return useSyncExternalStore(subscribe, () => {
    const remaining = until - Date.now();
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  });
}

export function RefreshOffer({ list }: { list: OfferList }) {
  const { board, item, refresh, result } = list;
  const { started, submit } = refresh;
  const { rootProps, triggerProps } = useHintTooltip();
  const tooltipId = useId();
  const seconds = useCooldown(list.availableAt, rootProps.open);
  const cooling = seconds > 0;
  const pending = refresh.pending || !!result?.updating;
  const label = item.category === "crops" ? m.market_check() : m.market_refresh_shares();
  const error =
    refresh.error === 429 ? cooling && m.market_slow() : refresh.error && m.market_check_error();
  const hint = !board.canRefresh
    ? m.market_refresh_unavailable()
    : pending
      ? m.market_refreshing()
      : cooling
        ? m.market_cooldown({ seconds })
        : label;
  return (
    <>
      <Tooltip {...rootProps}>
        <Button
          size="sm"
          iconOnly
          aria-label={[item.name, label].join(" · ")}
          aria-describedby={rootProps.open ? tooltipId : undefined}
          disabled={!board.canRefresh || pending || cooling}
          focusableWhenDisabled
          aria-busy={pending}
          className="aria-disabled:pointer-events-auto! aria-disabled:cursor-not-allowed"
          render={<TooltipTrigger {...triggerProps} render={<button />} />}
          onClick={submit}
        >
          {/* 请求完成后将动画收至一圈，快速响应也有完整反馈，不延迟数据更新。 */}
          <RefreshCwIcon
            key={started}
            aria-hidden
            className={
              started !== undefined
                ? "motion-safe:animate-spin motion-safe:animation-duration-[500ms]"
                : undefined
            }
            style={{ animationIterationCount: pending ? "infinite" : 1 }}
          />
        </Button>
        <TooltipContent id={tooltipId} role="tooltip">
          <span className="tabular-nums">{hint}</span>
        </TooltipContent>
      </Tooltip>
      {list.hasOffers && error && (
        <span
          role="status"
          className="col-span-full basis-full px-1 pb-1 type-caption wrap-anywhere hyphens-auto text-muted-foreground"
        >
          {error}
        </span>
      )}
    </>
  );
}
