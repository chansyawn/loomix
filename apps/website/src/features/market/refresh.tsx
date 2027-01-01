import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { RefreshCwIcon } from "lucide-react";
import type { GameServer } from "@loomix/schema/game-servers";
import { emptyRefreshCooldown, refreshCooldown, type ActiveBoard } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { refreshOffers } from "./data";
import type { SelectedItem } from "./format";

type Props = {
  server: GameServer;
  board: ActiveBoard;
  item: Pick<SelectedItem, "id" | "name" | "category">;
  entryChecked?: RefObject<boolean>;
  shareButton?: RefObject<HTMLButtonElement | null>;
};

export function RefreshOffer(props: Props) {
  const { board, server, item } = props;
  return (
    <RefreshButton key={[server, item.category, item.id, board.version].join("/")} {...props} />
  );
}

function useCooldown(until: number, showSeconds: boolean) {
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

function RefreshButton({ board, item, entryChecked, shareButton, server }: Props) {
  const { rootProps, triggerProps } = useHintTooltip();
  const tooltipId = useId();
  const stamp = board.checkedAt[item.id];
  const checked = Date.parse(stamp ?? "");
  const seconds = useCooldown(checked + refreshCooldown, rootProps.open);
  const cooling = seconds > 0;
  const [attempt, setAttempt] = useState<{ stamp?: string; status: number; started: number }>();
  const status = attempt?.stamp === stamp ? attempt?.status : undefined;
  const trigger = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = trigger.current;
    return () => {
      // 补采成功后刷新按钮会卸载，等同一商品的分享入口挂载后再移交键盘焦点。
      if (shareButton && button?.matches(":focus-visible")) {
        queueMicrotask(() => shareButton.current?.focus({ preventScroll: true }));
      }
    };
  }, [shareButton]);

  async function submit(automatic: boolean) {
    if (!board.canRefresh) return;
    if (entryChecked) entryChecked.current = true;
    const started = performance.now();
    setAttempt({ stamp, status: 0, started });
    const code = await refreshOffers(server, item, board, automatic);
    setAttempt({ stamp, status: code, started });
  }

  const checkEmpty = useEffectEvent(() => {
    if (!entryChecked || !board.canRefresh || document.hidden || entryChecked.current) return;
    entryChecked.current = true;
    if (!(checked + emptyRefreshCooldown > Date.now())) void submit(true);
  });
  useEffect(() => {
    if (!entryChecked || !board.canRefresh) return;
    checkEmpty();
    if (entryChecked.current) return;
    const visible = () => checkEmpty();
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [entryChecked, board.canRefresh]);
  const pending = status === 0;
  const label = item.category === "crops" ? m.market_check() : m.market_refresh_shares();
  const error =
    board.canRefresh && status && status !== 200 && status !== 409
      ? status === 429
        ? m.market_slow()
        : m.market_check_error()
      : null;
  const hint = !board.canRefresh
    ? m.market_refresh_unavailable()
    : pending
      ? m.market_refreshing()
      : cooling
        ? m.market_cooldown({ seconds })
        : (error ?? label);
  return (
    <>
      <Tooltip {...rootProps}>
        <Button
          ref={trigger}
          size="sm"
          iconOnly
          aria-label={[item.name, label].join(" · ")}
          aria-describedby={rootProps.open ? tooltipId : undefined}
          disabled={!board.canRefresh || pending || cooling}
          focusableWhenDisabled
          aria-busy={pending}
          className="aria-disabled:pointer-events-auto aria-disabled:cursor-not-allowed"
          render={<TooltipTrigger {...triggerProps} render={<button />} />}
          onClick={() => void submit(false)}
        >
          {/* 请求完成后将动画收至一圈，快速响应也有完整反馈，不延迟数据更新。 */}
          <RefreshCwIcon
            key={attempt?.started}
            aria-hidden
            className={attempt && "motion-safe:animate-spin motion-safe:animation-duration-[500ms]"}
            style={{ animationIterationCount: pending ? "infinite" : 1 }}
          />
        </Button>
        <TooltipContent id={tooltipId} role="tooltip">
          <span className="tabular-nums">{hint}</span>
        </TooltipContent>
      </Tooltip>
      {error && (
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
