import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { GameServer } from "@loomix/schema/game-servers";
import type { ItemOffers, MarketCategory, MarketBoard, MarketOffer } from "@loomix/schema/market";
import { Button } from "@/ui/components/button";
import { CheckboxField } from "@/ui/components/checkbox";
import {
  Dialog,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogHeader,
  DialogDescription,
} from "@/ui/components/dialog";
import { belowMd, useMediaQuery } from "@/ui/hooks/use-media-query";
import { m } from "@/paraglide/messages.js";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { marketUrl, requestLookup, useOffers } from "./data";
import { ContactActions, OfficialLink, marketTime } from "./display";

export type SelectedItem = { category: MarketCategory; id: number; name: string };

type Props = {
  item: SelectedItem;
  server: GameServer;
  board: MarketBoard;
  demo: boolean;
  mismatch: () => void;
  close: () => void;
  lookup?: boolean;
  publisher?: MarketOffer;
};

function Lookup({
  url,
  mismatch,
  deadline,
}: {
  url: string;
  mismatch: () => void;
  deadline: string;
}) {
  const [state, setState] = useState<number>();
  async function submit() {
    setState(0);
    try {
      const status = await requestLookup(url, deadline);
      if (status === 409) mismatch();
      setState(status);
    } catch {
      setState(503);
    }
  }
  if (state)
    return (
      <p role="status" className="type-caption">
        {state === 202 ? m.market_queued() : state === 429 ? m.market_slow() : m.market_down()}
      </p>
    );
  return (
    <Button size="sm" disabled={state === 0} onClick={submit}>
      {m.market_lookup()}
    </Button>
  );
}

export function OfferStatus({
  result,
}: {
  result?: { status: number; retry: () => void; limited: boolean };
}) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 type-body">
      {!result ? m.loading() : result.status === 429 ? m.market_slow() : m.market_down()}
      {result && (result.status === 429 || result.status >= 500) && (
        <Button size="sm" onClick={result.retry} disabled={result.limited}>
          {m.retry()}
        </Button>
      )}
    </div>
  );
}

function OfferList({ item, server, board, mismatch, lookup, close, demo, publisher }: Props) {
  const [codes, setCodes] = useState(false);
  const [page, setPage] = useState(1);
  const path = marketUrl(server, `${item.category}/${item.id}/`);
  const params = new URLSearchParams({ version: board.version!, onlyWithCode: String(codes) });
  const result = useOffers<ItemOffers>(
    publisher ? null : path + "offers?" + params + "&page=" + page,
    board.contactUntil,
    mismatch,
  );
  const data = publisher
    ? {
        offers: [publisher],
        contactUntil: board.contactUntil!,
        hasMore: false,
        matchedPublisherCount: 1,
      }
    : result?.data;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{item.name}</DialogTitle>
        <DialogDescription>
          {demo && m.market_demo() + " · "}
          {item.category === "crops" ? m.market_crops() : m.market_shops()}
        </DialogDescription>
      </DialogHeader>
      {publisher ? (
        <div />
      ) : (
        <CheckboxField
          inline
          checked={codes}
          onCheckedChange={(checked) => {
            setCodes(checked);
            setPage(1);
          }}
        >
          {m.market_only_code()}
        </CheckboxField>
      )}
      <div className="grid min-h-0 gap-2 overflow-y-auto p-0.5" aria-live="polite">
        {!data ? (
          <OfferStatus result={result} />
        ) : (
          <>
            {data.offers.length === 0 && <p>{m.market_no_offer()}</p>}
            {data.offers.map((offer) => (
              <article
                className="grid min-w-0 gap-1 rounded-lg border border-border p-2.5"
                key={offer.uid}
              >
                <div className="flex items-baseline justify-between gap-2 type-name">
                  <bdi className="wrap-anywhere">{offer.nickname}</bdi>
                  <strong className="shrink-0 tabular-nums">{offer.price}</strong>
                </div>
                <ContactActions offer={offer} deadline={data.contactUntil} />
              </article>
            ))}
            {(page > 1 || data.hasMore) && (
              <div className="flex items-center justify-center gap-2">
                <Button size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  {m.market_prev()}
                </Button>
                <span className="type-caption tabular-nums">{page}</span>
                <Button size="sm" disabled={!data.hasMore} onClick={() => setPage(page + 1)}>
                  {m.market_more()}
                </Button>
              </div>
            )}
            {lookup &&
              !publisher &&
              (codes ? data.matchedPublisherCount === 0 : data.matchedPublisherCount < 3) && (
                <Lookup
                  key={String(codes)}
                  url={path + "lookup?" + params}
                  mismatch={mismatch}
                  deadline={data.contactUntil}
                />
              )}
          </>
        )}
      </div>
      <div className="grid gap-1 type-caption text-muted-foreground">
        <p>{m.market_until({ time: marketTime(server, board.contactUntil!) })}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link {...omnidexEntryLocation(item)} onClick={close} className="inline-link">
            {m.detail()}
          </Link>
          <OfficialLink />
        </div>
      </div>
    </>
  );
}
export function OfferDialog(props: Props) {
  const mobile = useMediaQuery(belowMd);
  if (!props.board.contactUntil || !props.board.version) return null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.close();
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup side={mobile ? "bottom" : undefined} className="md:max-w-md">
          <div className="grid max-h-[min(90dvh,44rem)] grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-3 p-4">
            <OfferList key={props.board.version} {...props} />
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
