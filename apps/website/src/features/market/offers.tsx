import { useState } from "react";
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
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { useOfferList, type OfferSource } from "./data";
import { OfficialLink } from "./display";
import { RefreshOffer } from "./refresh";
import { OfferTable, offerSlots } from "./offer-table";
import { CropPrice, OfferMeta, RangeValue } from "./prices";
import styles from "./offers.module.css";

type Props = OfferSource & {
  close: () => void;
  fromDetail?: boolean;
  initialCodes?: boolean;
};

function OfferLink({
  item,
  fromDetail,
  close,
  codes,
  ascending,
}: Pick<Props, "item" | "fromDetail" | "close"> & {
  codes: boolean;
  ascending: boolean;
}) {
  const crop = item.category === "crops";
  const location = !fromDetail
    ? omnidexEntryLocation(item)
    : {
        ...shopLocation(defaultShopId),
        search: crop
          ? {
              view: "crops" as const,
              crop: item.id,
              codes: codes || undefined,
              priceOrder: ascending ? ("asc" as const) : undefined,
            }
          : {
              q: item.name,
              quote: "dailyRefresh" as const,
              market: codes ? ("coded" as const) : undefined,
            },
      };
  return (
    <Link
      {...location}
      onClick={close}
      className="inline-flex items-center inline-link type-caption"
    >
      {!fromDetail ? m.market_detail() : crop ? m.market_open() : m.market_open_shop()}
      <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />
    </Link>
  );
}

function OfferList(props: Props) {
  const { item, server } = props;
  const [codes, setCodes] = useState(!!props.initialCodes);
  const [ascending, setAscending] = useState(false);
  const list = useOfferList(props, codes, ascending);
  // 只按打开时的发布人数预留行数，刷新、筛选和重试均不改变弹窗尺寸。
  const [slots] = useState(() => offerSlots(list.count));
  return (
    <div className={styles.dialog}>
      <div className={styles.header}>
        <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
          <ResourceImage image={item.image} variant="sticker" alt="" className="size-11 shrink-0" />
          <DialogHeader>
            <DialogTitle>
              <span className="flex flex-wrap items-center gap-x-2">
                {item.name}
                <OfferLink {...props} codes={codes} ascending={ascending} />
              </span>
            </DialogTitle>
            <DialogDescription>
              <span className="type-caption tabular-nums">
                {serverNames[server]()} · <OfferMeta item={item} count={list.count} />
              </span>
            </DialogDescription>
          </DialogHeader>
        </div>
        {item.category === "crops" && (
          <dl className={styles.summary}>
            <div>
              <dt className={styles.bestLabel}>
                <span aria-hidden={codes}>{m.market_max()}</span>
                <span aria-hidden={!codes}>{m.market_code_max()}</span>
              </dt>
              <dd>
                {list.price !== null ? <CropPrice crop={item} amount={list.price} coin /> : "—"}
              </dd>
            </div>
            {item.range && (
              <div>
                <dt>
                  <HintTooltip label={m.market_range()} content={m.market_range_hint()} />
                </dt>
                <dd>
                  <RangeValue range={item.range} />
                </dd>
              </div>
            )}
          </dl>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <CheckboxField inline className="w-fit" checked={codes} onCheckedChange={setCodes}>
          {m.market_only_code()}
        </CheckboxField>
        <RefreshOffer {...props} labelled />
      </div>
      <OfferTable
        list={list}
        slots={slots}
        onSort={() => setAscending(!ascending)}
        showAll={() => setCodes(false)}
      />
      <div className="flex justify-end">
        <OfficialLink />
      </div>
    </div>
  );
}

export function OfferDialog(props: Props) {
  const mobile = useMediaQuery(belowMd);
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
        <DialogPopup side={mobile ? "bottom" : undefined} className="md:max-w-184">
          <OfferList
            key={props.server + "/" + props.board.version + "/" + props.item.id}
            {...props}
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
