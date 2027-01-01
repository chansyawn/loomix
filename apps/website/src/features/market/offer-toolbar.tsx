import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { m } from "@/paraglide/messages.js";
import { CheckboxField } from "@/ui/components/checkbox";
import type { OfferSource } from "./data";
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
    <CheckboxField inline className="w-fit max-w-full" checked={checked} onCheckedChange={onChange}>
      {m.market_only_code()}
    </CheckboxField>
  );
}

export function OfferActions({ source, count }: { source: OfferSource; count: number }) {
  return (
    <>
      <span className="text-end text-balance wrap-anywhere hyphens-auto text-muted-foreground tabular-nums">
        {source.item.category === "crops"
          ? m.market_players({ count })
          : m.market_shared_by({ count })}
      </span>
      <RefreshOffer {...source} />
    </>
  );
}
