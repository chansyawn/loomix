import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { CheckIcon, RefreshCwIcon } from "lucide-react";
import type { GameServer } from "@loomix/schema/game-servers";
import { emptyRefreshCooldown, refreshCooldown, type MarketBoard } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { marketUrl, refreshOffers } from "./data";
import type { SelectedItem } from "./format";

type Props = {
  server: GameServer;
  board: MarketBoard;
  item: Pick<SelectedItem, "id" | "name" | "category">;
  mismatch: () => void;
  entryChecked?: RefObject<boolean>;
  countdown?: boolean;
};

export function RefreshOffer(props: Props) {
  const { board, server, item } = props;
  if (!board.version || !board.contactUntil || board.status !== "fresh") return null;
  const url = marketUrl(server, item.category + "/" + item.id + "/offers?version=" + board.version);
  return (
    <RefreshButton
      key={url + "/" + (board.checkedAt[item.id] ?? "")}
      {...props}
      url={url}
      deadline={board.contactUntil}
    />
  );
}

function RefreshButton({
  board,
  item,
  entryChecked,
  countdown,
  mismatch,
  url,
  deadline,
}: Props & { url: string; deadline: string }) {
  const [status, setStatus] = useState<number>();
  const checked = Date.parse(board.checkedAt[item.id] ?? "");
  const until = checked + refreshCooldown;
  const [now, setNow] = useState(Date.now);
  const seconds = Math.ceil((until - now) / 1000);
  const cooling = seconds > 0;
  useEffect(() => {
    if (!cooling) return;
    const delay = Math.max(0, until - Date.now());
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      countdown ? Math.min(1000, delay) : delay,
    );
    return () => window.clearTimeout(timer);
  }, [cooling, until, countdown, now]);

  async function submit(automatic: boolean) {
    if (entryChecked) entryChecked.current = true;
    setStatus(0);
    const code = await refreshOffers(url, deadline, automatic);
    if (code === 409) mismatch();
    setStatus(code);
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
    : cooling
      ? countdown
        ? m.market_cooldown({ seconds })
        : m.market_checked()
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
      <Button
        size="sm"
        iconOnly
        aria-label={title}
        title={title}
        disabled={pending || cooling}
        aria-busy={pending}
        onClick={() => void submit(false)}
      >
        {cooling && countdown ? (
          <span className="type-caption tabular-nums">{m.market_cooldown_short({ seconds })}</span>
        ) : cooling ? (
          <CheckIcon aria-hidden />
        ) : (
          <RefreshCwIcon aria-hidden className={pending ? "motion-safe:animate-spin" : undefined} />
        )}
      </Button>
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
