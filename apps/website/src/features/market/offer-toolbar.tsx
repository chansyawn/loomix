import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { m } from "@/paraglide/messages.js";
import { Toggle } from "@/ui/components/toggle";
import { Skeleton } from "@/ui/components/skeleton";
import type { OfferList } from "./use-offers";
import type { SelectedItem } from "./format";
import { RefreshOffer } from "./refresh";

export function OfferItemLink({ item, close }: { item: SelectedItem; close?: () => void }) {
  return (
    <Link
      {...priceEntryLocation(item.id, item.category !== "crops")}
      onClick={close}
      aria-label={[item.name, m.market_detail()].join(" · ")}
      className="arrow-link min-h-7"
    >
      <span className="min-w-0 hyphens-auto">{item.name}</span>
      <ChevronRightIcon aria-hidden />
    </Link>
  );
}

export function OfferCodeFilter({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Toggle
      size="sm"
      className="h-auto min-h-7 w-fit max-w-full"
      pressed={checked}
      onPressedChange={onChange}
    >
      <span className="min-w-0 wrap-anywhere hyphens-auto whitespace-normal">
        {m.market_only_code()}
      </span>
    </Toggle>
  );
}

export function OfferActions({ list }: { list: OfferList }) {
  const { item, count, hasOffers, loading } = list;
  return (
    <>
      {!hasOffers && loading ? (
        <Skeleton className="h-4 w-14 max-w-full justify-self-end" />
      ) : (
        <span className="text-end text-balance wrap-anywhere hyphens-auto text-muted-foreground tabular-nums">
          {count === null || (!hasOffers && list.refresh.error)
            ? "—"
            : item.category === "crops"
              ? m.market_players({ count })
              : m.market_shared_by({ count })}
        </span>
      )}
      <RefreshOffer list={list} />
    </>
  );
}
