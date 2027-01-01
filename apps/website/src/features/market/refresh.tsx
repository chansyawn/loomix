import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { RefreshCwIcon } from "lucide-react";
import type { GameServer } from "@loomix/schema/game-servers";
import { emptyRefreshCooldown, refreshCooldown, type MarketBoard } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { marketUrl, refreshOffers } from "./data";
import type { SelectedItem } from "./format";

type Props = {
  server: GameServer;
  board: MarketBoard;
  item: Pick<SelectedItem, "id" | "name" | "category">;
  mismatch: () => void;
  entryChecked?: RefObject<boolean>;
};

export function RefreshOffer(props: Props) {
  const { board, server, item } = props;
  if (!board.version || !board.contactUntil || board.status !== "fresh") return null;
  const url = marketUrl(server, item.category + "/" + item.id + "/offers?version=" + board.version);
  return <RefreshButton key={url} {...props} url={url} deadline={board.contactUntil} />;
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

function RefreshButton({
  board,
  item,
  entryChecked,
  mismatch,
  url,
  deadline,
}: Props & { url: string; deadline: string }) {
  const { rootProps, triggerProps } = useHintTooltip();
  const tooltipId = useId();
  const stamp = board.checkedAt[item.id];
  const checked = Date.parse(stamp ?? "");
  const seconds = useCooldown(checked + refreshCooldown, rootProps.open);
  const cooling = seconds > 0;
  const [attempt, setAttempt] = useState<{ stamp?: string; status: number }>();
  const status = attempt?.stamp === stamp ? attempt?.status : undefined;

  async function submit(automatic: boolean) {
    if (entryChecked) entryChecked.current = true;
    setAttempt({ stamp, status: 0 });
    const code = await refreshOffers(url, deadline, automatic);
    if (code === 409) mismatch();
    setAttempt({ stamp, status: code });
  }

  const checkEmpty = useEffectEvent(() => {
    if (!entryChecked || document.hidden || entryChecked.current) return;
    entryChecked.current = true;
    if (board.items.some((row) => row.itemId === item.id)) return;
    if (!(checked + emptyRefreshCooldown > Date.now())) void submit(true);
  });
  useEffect(() => {
    if (!entryChecked) return;
    checkEmpty();
    if (entryChecked.current) return;
    const visible = () => checkEmpty();
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [entryChecked]);
  const pending = status === 0;
  const label = pending
    ? m.loading()
    : item.category === "crops"
      ? m.market_check()
      : m.market_refresh_shares();
  const title = [item.name, label].join(" · ");
  const error =
    status && status !== 200 && status !== 409
      ? status === 429
        ? m.market_slow()
        : m.market_check_error()
      : null;
  return (
    <>
      <Tooltip {...rootProps} disabled={!cooling}>
        <Button
          size="sm"
          iconOnly
          aria-label={title}
          title={cooling ? undefined : title}
          aria-describedby={cooling && rootProps.open ? tooltipId : undefined}
          disabled={pending || cooling}
          focusableWhenDisabled
          aria-busy={pending}
          className={cooling ? "cursor-not-allowed aria-disabled:pointer-events-auto" : undefined}
          render={<TooltipTrigger {...(cooling && triggerProps)} render={<button />} />}
          onClick={() => void submit(false)}
        >
          <RefreshCwIcon aria-hidden className={pending ? "motion-safe:animate-spin" : undefined} />
        </Button>
        {cooling && (
          <TooltipContent id={tooltipId} role="tooltip">
            <span className="tabular-nums">{m.market_cooldown({ seconds })}</span>
          </TooltipContent>
        )}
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
