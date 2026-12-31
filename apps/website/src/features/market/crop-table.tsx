import { useEffect, useEffectEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import type { ShopSearch } from "@/features/shops/query";
import { useMarketBoard, useOfferList, type OfferSource } from "./data";
import { ContactDeadline, MarketStamp, MarketToolbar } from "./display";
import { CropContent, CropPicker, type CropContentProps } from "./crops";
import { OfferControls, OfferTable } from "./offer-table";
import { OfferMeta } from "./prices";

type SearchProps = {
  search: ShopSearch;
  change: (patch: Partial<ShopSearch>, replace?: boolean) => void;
};

function CropOffers({ source, search, change }: { source: OfferSource } & SearchProps) {
  const { item, board } = source;
  const codes = !!search.codes;
  const ascending = search.priceOrder === "asc";
  const list = useOfferList(source, codes, ascending);
  const onCodes = (checked: boolean) => change({ codes: checked || undefined });
  return (
    <>
      <OfferControls source={source} codes={codes} onCodes={onCodes}>
        <p className="min-w-0 type-body wrap-anywhere text-muted-foreground tabular-nums">
          <strong className="type-title text-foreground">{item.name}</strong>
          {" · "}
          <OfferMeta item={item} count={list.count} />
        </p>
      </OfferControls>
      <OfferTable
        list={list}
        onSort={() => change({ priceOrder: ascending ? undefined : "asc" })}
        showAll={() => onCodes(false)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ContactDeadline until={board.contactUntil!} />
        <Link
          {...omnidexEntryLocation(item)}
          className="inline-flex items-center inline-link type-caption"
        >
          {m.market_detail()}
          <ChevronRightIcon aria-hidden className="size-3.5" />
        </Link>
      </div>
    </>
  );
}

function CropTable({ board, market, crops, search, change }: CropContentProps & SearchProps) {
  const selected = crops.find((item) => item.id === search.crop) ?? crops[0];
  const clearCrop = useEffectEvent(() => change({ crop: undefined }, true));
  useEffect(() => {
    if (search.crop && selected.id !== search.crop) clearCrop();
  }, [search.crop, selected.id]);
  const interactive = !!board.contactUntil && !!board.version;
  return (
    <>
      <CropPicker
        crops={crops}
        selected={selected.id}
        codes={interactive && !!search.codes}
        select={(crop) => change({ crop })}
      />
      {interactive && (
        <CropOffers source={{ ...market, board, item: selected }} search={search} change={change} />
      )}
    </>
  );
}

export function CropMarket(props: SearchProps) {
  const market = useMarketBoard("crops");
  const { server, data } = market;
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <MarketToolbar>
        {data?.crops.asOf && <MarketStamp board={data.crops} kind="crops" />}
      </MarketToolbar>
      <CropContent key={server} market={market}>
        {(content) => <CropTable {...props} {...content} />}
      </CropContent>
    </section>
  );
}
