import { useState, useEffect, useEffectEvent, useRef } from "react";
import { Link } from "@tanstack/react-router";
import type { CropQuotes } from "@loomix/schema/market";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { belowMd, useMediaQuery } from "@/ui/hooks/use-media-query";
import { Button } from "@/ui/components/button";
import { CheckboxField } from "@/ui/components/checkbox";
import { TableBody, TableCell, TableHead, TableRow } from "@/ui/components/table";
import { ResourceImage } from "@/features/resources/resource-image";
import { useGameServer } from "@/features/game-server/use-game-server";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import type { ShopSearch } from "@/features/shops/query";
import { ResultsTable } from "@/features/wiki-pages/list-page/results-table";
import { ListChoiceSelect } from "@/features/wiki-pages/list-page/choice-filter";
import { OfferDialog, OfferStatus } from "./offers";
import { marketUrl, useMarketBoard, useOffers } from "./data";
import { ContactActions, MarketStamp, MarketToolbar } from "./display";
import { CropContent, type CropContentProps } from "./crops";
type SearchProps = {
  search: ShopSearch;
  change: (patch: Partial<ShopSearch>, replace?: boolean) => void;
};
function CropTable({ board, market, crops, search, change }: CropContentProps & SearchProps) {
  const compact = useMediaQuery(belowMd);
  const selected = crops.find((item) => item.id === search.crop);
  const page = search.page ?? 1;
  const params = new URLSearchParams({
    version: board.version!,
    page: String(page),
    priceOrder: search.priceOrder ?? "desc",
    onlyWithCode: String(search.codes ?? false),
  });
  if (selected) params.set("itemId", String(selected.id));
  const path = marketUrl(market.server, "crops/offers?" + params);
  const result = useOffers<CropQuotes>(
    board.contactUntil ? path : null,
    board.contactUntil,
    market.mismatch,
    selected ? board.checkedAt[selected.id] : JSON.stringify(board.checkedAt),
  );
  const data = result?.data;
  const [selectedRow, selectRow] = useState<{
    path: string;
    index: number;
    itemId: number;
    stamp: string;
  }>();
  const selectedCrop =
    selectedRow?.path === path ? crops.find((crop) => crop.id === selectedRow.itemId) : undefined;
  const selectedOffer =
    selectedRow?.path === path && selectedRow.stamp === JSON.stringify(board.checkedAt)
      ? data?.offers[selectedRow.index]
      : undefined;
  const ascending = search.priceOrder === "asc";
  const SortIcon = ascending ? ArrowUpIcon : ArrowDownIcon;
  if (!board.contactUntil) return null;
  return (
    <>
      <div data-list-toolbar="" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ListChoiceSelect
          label={m.market_crops()}
          allLabel={m.scope_all()}
          options={crops.map((c) => ({ value: String(c.id), label: c.name }))}
          value={selected ? String(selected.id) : ""}
          onChange={(value) => change({ crop: value ? Number(value) : undefined, page: undefined })}
        />
        <div className="min-w-0">
          <CheckboxField
            inline
            checked={!!search.codes}
            onCheckedChange={(value) => change({ codes: value || undefined, page: undefined })}
          >
            {m.market_only_code()}
          </CheckboxField>
        </div>
        <span className="ms-auto type-caption text-muted-foreground">
          {data && m.list_total({ count: formatCount(data.matchedOfferCount) })}
        </span>
      </div>
      {!data ? (
        <OfferStatus result={result} />
      ) : data.offers.length === 0 ? (
        <p role="status">{m.market_no_offer()}</p>
      ) : (
        <ResultsTable
          label={m.market_crops()}
          rowCount={data.offers.length}
          resultKey={path}
          columns={[
            { id: "crop", width: compact ? 88 : 118 },
            { id: "price", width: compact ? 82 : 142 },
            { id: "nickname", width: compact ? 100 : 145 },
            ...(compact ? [] : [{ id: "visit", width: 230 }]),
          ]}
          header={
            <TableRow>
              <TableHead className="wrap-anywhere whitespace-normal">
                <span className="hyphens-auto">{m.reward_crops()}</span>
              </TableHead>
              <TableHead aria-sort={ascending ? "ascending" : "descending"}>
                <button
                  type="button"
                  className="inline-flex max-w-full items-center gap-1 rounded-sm text-start wrap-anywhere hyphens-auto whitespace-normal hover:text-foreground focus-visible:control-focus"
                  onClick={() =>
                    change({ priceOrder: ascending ? undefined : "asc", page: undefined })
                  }
                >
                  {m.market_buy()}
                  <SortIcon aria-hidden className="size-3.5 shrink-0" />
                </button>
              </TableHead>
              <TableHead className="wrap-anywhere whitespace-normal">
                <span className="hyphens-auto">
                  {compact ? m.market_visit() : m.name_nickname()}
                </span>
              </TableHead>
              {!compact && <TableHead className="text-end">{m.market_visit()}</TableHead>}
            </TableRow>
          }
        >
          <TableBody>
            {data.offers.map((row, index) => {
              const crop = crops.find((c) => c.id === row.itemId);
              if (!crop) return null;
              return (
                <TableRow key={row.itemId + "-" + row.uid}>
                  <TableCell>
                    <Link
                      {...omnidexEntryLocation(crop)}
                      className="inline-flex max-w-full items-center gap-1 inline-link"
                    >
                      <ResourceImage
                        className="size-6 shrink-0 md:size-7"
                        variant="sticker"
                        image={crop.image}
                        alt=""
                      />
                      <span className="min-w-0 wrap-anywhere hyphens-auto whitespace-normal">
                        {crop.name}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <strong className="tabular-nums">{row.price}</strong>
                  </TableCell>
                  <TableCell className="wrap-anywhere whitespace-normal">
                    <button
                      type="button"
                      className="grid max-w-full cursor-pointer rounded-sm text-start focus-visible:control-focus"
                      onClick={() =>
                        selectRow({
                          path,
                          index,
                          itemId: row.itemId,
                          stamp: JSON.stringify(board.checkedAt),
                        })
                      }
                    >
                      <bdi className="inline-link wrap-anywhere">{row.nickname}</bdi>
                      {compact && (
                        <span className="type-caption text-muted-foreground">
                          {row.visitCode ? m.market_visit_code() : "UID"}
                        </span>
                      )}
                    </button>
                  </TableCell>
                  {!compact && (
                    <TableCell>
                      <ContactActions inline offer={row} deadline={data.contactUntil} />
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </ResultsTable>
      )}
      {selectedCrop && (
        <OfferDialog
          item={{ id: selectedCrop.id, name: selectedCrop.name, category: "crops" }}
          {...market}
          board={board}
          publisher={selectedOffer}
          close={() => selectRow(undefined)}
        />
      )}
      {data && (page > 1 || data.hasMore) && (
        <div data-list-toolbar="" className="flex flex-wrap items-center justify-end gap-2">
          <Button
            size="sm"
            disabled={page <= 1}
            onClick={() => change({ page: page === 2 ? undefined : page - 1 })}
          >
            {m.market_prev()}
          </Button>
          <span className="type-caption tabular-nums">{page}</span>
          <Button size="sm" disabled={!data.hasMore} onClick={() => change({ page: page + 1 })}>
            {m.market_next()}
          </Button>
        </div>
      )}
    </>
  );
}

export function CropMarket(props: SearchProps) {
  const server = useGameServer();
  const { data, demo } = useMarketBoard("crops");
  const version = data?.crops.version;
  const previous = useRef({ server, version });
  const reset = useEffectEvent(() => {
    if (props.search.page) props.change({ page: undefined }, true);
  });
  useEffect(() => {
    const last = previous.current;
    if (server !== last.server || (last.version && version && last.version !== version)) reset();
    if (version || server !== last.server) previous.current = { server, version };
  }, [server, version]);
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <MarketToolbar>
        {data?.crops.asOf && <MarketStamp board={data.crops} demo={demo} />}
      </MarketToolbar>
      <CropContent key={server}>{(content) => <CropTable {...props} {...content} />}</CropContent>
    </section>
  );
}
