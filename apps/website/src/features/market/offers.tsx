import { useRef, useState } from "react";
import { hasMarketData, type CropBoard, type ShopBoard } from "@loomix/schema/market";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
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
import { serverNames } from "@/features/game-server/servers";
import { ResourceImage } from "@/features/resources/resource-image";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { useOfferList, type OfferSource } from "./use-offers";
import { OfficialLink, OfferEmpty, emptyLabel } from "./display";
import { currentMarketItem } from "./validity";
import { MarketHeading } from "./heading";
import { OfferTable } from "./offer-table";
import { OfferActions, OfferCodeFilter, OfferItemLink } from "./offer-toolbar";
import { CropPrice, CropPriceInfo } from "./prices";
import styles from "./offers.module.css";

type Props = Omit<OfferSource, "board"> & {
  board?: CropBoard | ShopBoard;
  loading: boolean;
  reload: () => void;
  close: () => void;
  fromDetail?: boolean;
  initialCodes?: boolean;
};

function OfferHeading({
  item,
  fromDetail,
  close,
  codes,
  ascending,
  price,
}: Pick<Props, "item" | "fromDetail" | "close"> & {
  codes: boolean;
  ascending: boolean;
  price: number | null;
}) {
  const crop = item.category === "crops";
  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
      <ResourceImage image={item.image} variant="sticker" alt="" className="size-12 shrink-0" />
      <DialogHeader>
        <DialogTitle
          aria-label={[item.name, crop ? m.market_crops() : m.market_shops()].join(" · ")}
        >
          <span className="flex min-w-0 flex-wrap items-center gap-x-2">
            {fromDetail ? item.name : <OfferItemLink item={item} close={close} />}
            {crop && (
              // 为四位数价格和涨跌幅留位，切换到无报价时也保持标题折行位置。
              <span className="inline-flex min-h-7 min-w-30 items-center">
                <span className="sr-only">{codes ? m.market_code_max() : m.market_max()} </span>
                {price !== null ? <CropPrice crop={item} amount={price} coin /> : "—"}
              </span>
            )}
          </span>
        </DialogTitle>
        <DialogDescription>
          <span className="flex flex-wrap items-center gap-x-3 type-caption tabular-nums">
            <CropPriceInfo item={item} />
            {fromDetail && (
              <Link
                {...shopLocation(defaultShopId)}
                search={
                  crop
                    ? {
                        view: "crops",
                        crop: item.id,
                        codes: codes || undefined,
                        priceOrder: ascending ? "asc" : undefined,
                      }
                    : { q: item.name, quote: "dailyRefresh", market: codes ? "coded" : undefined }
                }
                onClick={close}
                className="arrow-link min-h-6"
              >
                {crop ? m.market_open() : m.market_open_shop()}
                <ChevronRightIcon aria-hidden />
              </Link>
            )}
            {!crop && !fromDetail && <span className="sr-only">{m.market_shops()}</span>}
          </span>
        </DialogDescription>
      </DialogHeader>
    </div>
  );
}

function OfferList(
  props: Props &
    OfferSource & {
      codes: boolean;
      ascending: boolean;
      setCodes: (codes: boolean) => void;
      onSort: () => void;
    },
) {
  const { codes, ascending, setCodes, onSort } = props;
  const list = useOfferList(props, codes, ascending);
  return (
    <>
      <OfferHeading {...props} price={list.price} />
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_fit-content(42%)_auto] items-center gap-1 type-body">
        <OfferCodeFilter checked={codes} onChange={setCodes} />
        <OfferActions list={list} />
      </div>
      <OfferTable inDialog list={list} onSort={onSort} showAll={() => setCodes(false)} />
    </>
  );
}

export function OfferDialog(props: Props) {
  const { item, server, board, loading } = props;
  // 换版只重置报价和联系方式，保留本次打开弹窗时的筛选与排序。
  const [codes, setCodes] = useState(!!props.initialCodes);
  const [ascending, setAscending] = useState(false);
  const current = currentMarketItem(board, item.id);
  const mobile = useMediaQuery(belowMd);
  // 先聚焦弹窗本身，避免键盘打开时首个价格提示遮住标题。
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.close();
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup
          ref={popup}
          initialFocus={popup}
          side={mobile ? "bottom" : undefined}
          className={styles.popup}
        >
          <div className={styles.dialog}>
            {/* 换版时明细按请求地址隔离，保留本次打开的补采状态。 */}
            {current ? (
              <OfferList
                key={server + "/" + item.id}
                {...props}
                board={current.board}
                codes={codes}
                ascending={ascending}
                setCodes={setCodes}
                onSort={() => setAscending(!ascending)}
              />
            ) : (
              <>
                <OfferHeading {...props} codes={codes} ascending={ascending} price={null} />
                <OfferEmpty
                  reload={!loading && !board ? props.reload : undefined}
                  message={
                    loading
                      ? m.loading()
                      : hasMarketData(board)
                        ? m.market_no_offer()
                        : emptyLabel(board?.status)
                  }
                />
              </>
            )}
            <div className="flex items-center justify-between gap-2 type-caption text-muted-foreground">
              <MarketHeading
                kind={item.category === "crops" ? "crops" : "shop"}
                board={board}
                loading={loading}
                itemId={item.id}
                className="flex-1"
              >
                {serverNames[server]()}
              </MarketHeading>
              <OfficialLink />
            </div>
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
