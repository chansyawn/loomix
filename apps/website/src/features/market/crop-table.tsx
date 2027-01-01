import { useEffect, useEffectEvent } from "react";
import { m } from "@/paraglide/messages.js";
import { CheckboxField } from "@/ui/components/checkbox";
import { ServerSwitch } from "@/features/game-server/server-switch";
import type { ShopSearch } from "@/features/shops/query";
import { useMarketBoard, useOfferList, type OfferSource } from "./data";
import { CropContent, CropPicker, type CropContentProps } from "./crops";
import { MarketHeading } from "./heading";
import { CropPlaceholder } from "./loading";
import { OfferTable } from "./offer-table";
import { OfferItemLink, OfferToolbar } from "./offer-toolbar";
import { RegularPrice } from "./prices";
import styles from "./crops.module.css";

type SearchProps = {
  search: ShopSearch;
  change: (patch: Partial<ShopSearch>, replace?: boolean) => void;
};

function CropHeading({ item }: Pick<OfferSource, "item">) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 type-title">
      <OfferItemLink item={item} />
      <span className="type-caption text-muted-foreground tabular-nums">
        <RegularPrice item={item} />
      </span>
    </div>
  );
}

function CropOffers({ source, search, change }: { source: OfferSource } & SearchProps) {
  const ascending = search.priceOrder === "asc";
  const list = useOfferList(source, !!search.codes, ascending);
  return (
    <>
      <OfferToolbar source={source} count={list.count}>
        <CropHeading item={source.item} />
      </OfferToolbar>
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
        <div data-list-toolbar="" className="flex flex-wrap items-center justify-between gap-2">
          <CropHeading item={selected} />
          {board.status === "delayed" && (
            <span className="type-caption text-muted-foreground">{m.market_delayed()}</span>
          )}
        </div>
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
      <div data-list-toolbar="" className={styles.toolbar}>
        <MarketHeading
          kind="crops"
          board={board}
          loading={loading}
          className={loading || interactive ? undefined : "col-span-2"}
        />
        {(loading || interactive) && (
          <CheckboxField
            inline
            checked={!!props.search.codes}
            disabled={loading}
            onCheckedChange={(checked) => props.change({ codes: checked || undefined })}
            className="w-fit max-w-full"
          >
            {m.market_only_code()}
          </CheckboxField>
        )}
        <div className="grid min-w-0 @lg/page:@container/server">
          <ServerSwitch server={server} />
        </div>
      </div>
      <CropContent key={server} market={market} fallback={<CropPlaceholder />}>
        {(content) => <CropTable {...props} {...content} />}
      </CropContent>
    </section>
  );
}
