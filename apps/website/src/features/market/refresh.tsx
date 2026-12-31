import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { CheckIcon, RefreshCwIcon } from "lucide-react";
import type { GameServer } from "@loomix/schema/game-servers";
import { emptyRefreshCooldown, refreshCooldown, type MarketBoard } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { marketUrl, refreshOffers } from "./data";
import type { SelectedItem } from "./offers";

type Props = {
  server: GameServer;
  board: MarketBoard;
  item: SelectedItem;
  mismatch: () => void;
  entryChecked?: RefObject<boolean>;
  labelled?: boolean;
  className?: string;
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
  labelled,
  className,
  mismatch,
  url,
  deadline,
}: Props & { url: string; deadline: string }) {
  const [status, setStatus] = useState<number>();
  const checked = Date.parse(board.checkedAt[item.id] ?? "");
  const until = checked + refreshCooldown;
  const [cooled, setCooled] = useState(0);
  const cooling = until > cooled && until > Date.now();
  useEffect(() => {
    if (!cooling) return;
    const timer = window.setTimeout(() => setCooled(until), Math.max(0, until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [cooling, until]);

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
  const label = pending ? m.loading() : cooling ? m.market_checked() : m.market_check();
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
        className={className}
        size="sm"
        iconOnly={!labelled}
        aria-label={title}
        title={title}
        disabled={pending || cooling}
        aria-busy={pending}
        onClick={() => void submit(false)}
      >
        {cooling ? (
          <CheckIcon aria-hidden />
        ) : (
          <RefreshCwIcon aria-hidden className={pending ? "motion-safe:animate-spin" : undefined} />
        )}
        {labelled && label}
      </Button>
      {error && (
        <span
          role="status"
          className="basis-full px-1 pb-1 type-caption wrap-anywhere hyphens-auto text-muted-foreground"
        >
          {error}
        </span>
      )}
    </>
  );
}
