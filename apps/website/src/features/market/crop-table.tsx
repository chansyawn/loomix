import { useEffect, useEffectEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { CheckboxField } from "@/ui/components/checkbox";
import { ServerSwitch } from "@/features/game-server/server-switch";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import type { ShopSearch } from "@/features/shops/query";
import { useMarketBoard, useOfferList, type OfferSource } from "./data";
import { CropContent, CropPicker, type CropContentProps } from "./crops";
import { MarketHeading } from "./heading";
import { CropPlaceholder } from "./loading";
import { OfferTable } from "./offer-table";
import { OfferMeta } from "./prices";
import { RefreshOffer } from "./refresh";

type SearchProps = {
  search: ShopSearch;
  change: (patch: Partial<ShopSearch>, replace?: boolean) => void;
};

function CropOffers({ source, search, change }: { source: OfferSource } & SearchProps) {
  const { item } = source;
  const ascending = search.priceOrder === "asc";
  const list = useOfferList(source, !!search.codes, ascending);
  return (
    <>
      <div data-list-toolbar="" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="min-w-0 type-body wrap-anywhere hyphens-auto text-muted-foreground tabular-nums">
          <Link
            {...omnidexEntryLocation(item)}
            aria-label={[item.name, m.market_detail()].join(" · ")}
            className="inline-flex min-h-7 max-w-full items-center inline-link type-title"
          >
            <span className="min-w-0">{item.name}</span>
            <ArrowUpRightIcon aria-hidden className="size-3.5 shrink-0" />
          </Link>
          <span aria-hidden> · </span>
          <OfferMeta item={item} count={list.count} />
        </p>
        <RefreshOffer
          {...source}
          labelled
          className="@max-lg/page:w-7 @max-lg/page:[&>span]:sr-only"
        />
      </div>
      <OfferTable
        list={list}
        onSort={() => change({ priceOrder: ascending ? undefined : "asc" })}
        showAll={() => change({ codes: undefined })}
      />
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
  const { server, data, loading } = market;
  const board = data?.crops;
  const interactive = !!board?.contactUntil && !!board.version;
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div
        data-list-toolbar=""
        className="grid grid-cols-2 items-center gap-x-2 @xl/page:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
      >
        <MarketHeading
          kind="crops"
          board={board}
          loading={loading}
          className="col-start-1 row-start-1"
        />
        {(loading || interactive) && (
          <CheckboxField
            inline
            checked={!!props.search.codes}
            disabled={loading}
            onCheckedChange={(checked) => props.change({ codes: checked || undefined })}
            className="col-span-full row-start-2 w-fit max-w-full @xl/page:col-span-1 @xl/page:row-start-1"
          >
            {m.market_only_code()}
          </CheckboxField>
        )}
        <div className="@container/server -col-start-2 row-start-1 grid w-full max-w-60 justify-self-end">
          <ServerSwitch server={server} />
        </div>
      </div>
      <CropContent key={server} market={market} fallback={<CropPlaceholder />}>
        {(content) => <CropTable {...props} {...content} />}
      </CropContent>
    </section>
  );
}
