import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { m } from "@/paraglide/messages.js";
import type { OfferSource } from "./data";
import type { SelectedItem } from "./format";
import { RefreshOffer } from "./refresh";

export function OfferItemLink({ item, close }: { item: SelectedItem; close?: () => void }) {
  return (
    <Link
      {...priceEntryLocation(item.id, item.category !== "crops")}
      onClick={close}
      aria-label={[item.name, m.market_detail()].join(" · ")}
      className="inline-flex min-h-7 max-w-full items-center inline-link"
    >
      <span className="min-w-0 wrap-anywhere hyphens-auto">{item.name}</span>
      <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />
    </Link>
  );
}

export function OfferToolbar({
  source,
  count,
  children,
}: {
  source: OfferSource;
  count: number;
  children: ReactNode;
}) {
  return (
    <div
      data-list-toolbar=""
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_fit-content(42%)_auto] items-center gap-1 type-body"
    >
      {children}
      <span className="text-end text-balance wrap-anywhere hyphens-auto text-muted-foreground tabular-nums">
        {source.item.category === "crops"
          ? m.market_players({ count })
          : m.market_shared_by({ count })}
      </span>
      <RefreshOffer {...source} countdown />
    </div>
  );
}
