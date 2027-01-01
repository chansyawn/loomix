import { useEffect, useEffectEvent } from "react";
import type { ShopSearch } from "@/features/shops/query";
import { useMarketBoard, useOfferList, type OfferSource } from "./data";
import { CropContent, CropPicker, type CropContentProps } from "./crops";
import { MarketClock, MarketHeading } from "./heading";
import { CropPlaceholder } from "./loading";
import { OfferTable } from "./offer-table";
import { OfferActions, OfferCodeFilter, OfferItemLink } from "./offer-toolbar";
import { CropPriceInfo } from "./prices";
import styles from "./crops.module.css";

type SearchProps = {
  search: ShopSearch;
  change: (patch: Partial<ShopSearch>, replace?: boolean) => void;
};

function CropHeading({ item }: Pick<OfferSource, "item">) {
  return (
    <div className={styles.heading}>
      <OfferItemLink item={item} />
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 type-caption text-muted-foreground tabular-nums">
        <CropPriceInfo item={item} />
      </span>
    </div>
  );
}

function CropOffers({ source, search, change }: { source: OfferSource } & SearchProps) {
  const ascending = search.priceOrder === "asc";
  const list = useOfferList(source, !!search.codes, ascending);
  return (
    <>
      <div data-list-toolbar="" className={styles.toolbar}>
        <CropHeading item={source.item} />
        <div className={styles.filters}>
          <MarketClock kind="crops" board={source.board} itemId={source.item.id} />
          <OfferCodeFilter
            checked={list.codes}
            onChange={(checked) => change({ codes: checked || undefined })}
          />
        </div>
        <OfferActions source={source} count={list.count} />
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
      {interactive ? (
        <CropOffers source={{ ...market, board, item: selected }} search={search} change={change} />
      ) : (
        <div data-list-toolbar="" className="flex flex-wrap items-center gap-2">
          <MarketHeading kind="crops" board={board} itemId={selected.id}>
            <CropHeading item={selected} />
          </MarketHeading>
        </div>
      )}
    </>
  );
}

export function CropMarket(props: SearchProps) {
  const market = useMarketBoard("crops");
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <CropContent key={market.server} market={market} fallback={<CropPlaceholder />}>
        {(content) => <CropTable {...props} {...content} />}
      </CropContent>
    </section>
  );
}
