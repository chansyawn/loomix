import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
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
import { HintTooltip } from "@/ui/components/tooltip";
import { belowMd, useMediaQuery } from "@/ui/hooks/use-media-query";
import { serverNames } from "@/features/game-server/servers";
import { ResourceImage } from "@/features/resources/resource-image";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { useOfferList, type OfferSource } from "./data";
import { OfficialLink } from "./display";
import { MarketHeading } from "./heading";
import { OfferTable, offerSlots } from "./offer-table";
import { OfferItemLink, OfferToolbar } from "./offer-toolbar";
import { CropPrice, RangeValue, RegularPrice } from "./prices";
import styles from "./offers.module.css";

type Props = OfferSource & {
  close: () => void;
  fromDetail?: boolean;
  initialCodes?: boolean;
};

function OfferHeading({
  item,
  fromDetail,
  close,
  list: { codes, ascending, price },
}: Pick<Props, "item" | "fromDetail" | "close"> & { list: ReturnType<typeof useOfferList> }) {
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
            <RegularPrice item={item} />
            {crop && item.range && (
              <span className="inline-flex max-w-full items-center gap-1">
                <HintTooltip label={m.market_range()} content={m.market_range_hint()} />
                <RangeValue range={item.range} />
              </span>
            )}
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
                className="inline-flex min-h-6 items-center inline-link"
              >
                {crop ? m.market_open() : m.market_open_shop()}
                <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />
              </Link>
            )}
            {!crop && !fromDetail && <span className="sr-only">{m.market_shops()}</span>}
          </span>
        </DialogDescription>
      </DialogHeader>
    </div>
  );
}

function OfferList(props: Props) {
  const { item, server, board } = props;
  const [codes, setCodes] = useState(!!props.initialCodes);
  const [ascending, setAscending] = useState(false);
  const list = useOfferList(props, codes, ascending);
  // 只按打开时的发布人数预留行数，刷新、筛选和重试均不改变弹窗尺寸。
  const [slots] = useState(() => offerSlots(list.count));
  return (
    <div className={styles.dialog}>
      <OfferHeading {...props} list={list} />
      <OfferToolbar source={props} count={list.count}>
        <CheckboxField
          inline
          className="w-fit max-w-full"
          checked={codes}
          onCheckedChange={setCodes}
        >
          {m.market_only_code()}
        </CheckboxField>
      </OfferToolbar>
      <OfferTable
        list={list}
        slots={slots}
        onSort={() => setAscending(!ascending)}
        showAll={() => setCodes(false)}
      />
      <div className="flex items-center justify-between gap-2 type-caption text-muted-foreground">
        <MarketHeading
          kind={item.category === "crops" ? "crops" : "shop"}
          board={board}
          loading={false}
          className="flex-1"
        >
          {serverNames[server]()}
        </MarketHeading>
        <OfficialLink />
      </div>
    </div>
  );
}

export function OfferDialog(props: Props) {
  const mobile = useMediaQuery(belowMd);
  // 先聚焦弹窗本身，避免键盘打开时首个价格提示遮住标题。
  const popup = useRef<HTMLDivElement>(null);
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
        <DialogPopup
          ref={popup}
          initialFocus={popup}
          side={mobile ? "bottom" : undefined}
          className="md:max-w-184"
        >
          <OfferList
            key={props.server + "/" + props.board.version + "/" + props.item.id}
            {...props}
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
