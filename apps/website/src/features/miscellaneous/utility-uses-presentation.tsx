import { Link } from "@tanstack/react-router";
import type { DetailSection } from "../detail-page/detail-page";
import type { DetailResourceState } from "../detail-page/use-detail-resource";
import { catalogEntryLocation } from "../omnidex/entry-location";
import { RelationLoadError } from "../omnidex/item-relation-presentation";
import { useOmnidexOrigin } from "../omnidex/navigation";
import { formatPurchasePrice } from "../omnidex/purchase-quotes";
import type { utilityDyeingUses, utilityPaymentUses } from "./utility-uses";

type PaymentUses = ReturnType<typeof utilityPaymentUses>;
type DyeingUses = DetailResourceState<ReturnType<typeof utilityDyeingUses>>;

function PaymentUsesList({ uses }: { uses: PaymentUses }) {
  const origin = useOmnidexOrigin();
  return (
    <div className="divide-y text-sm">
      {uses.map(({ shop, offers }) => (
        <details key={shop.id} className="py-2">
          <summary className="cursor-pointer font-medium">
            {shop.name} <span className="text-muted-foreground">（{offers.length} 条报价）</span>
          </summary>
          {shop.paymentNote && <p className="mt-2 text-muted-foreground">{shop.paymentNote}</p>}
          <ul className="mt-2 divide-y pl-3">
            {offers.map(({ id, item, price, note }) => (
              <li key={id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-1.5">
                {item.browsable ? (
                  <Link
                    {...catalogEntryLocation(item)}
                    state={{ omnidexOrigin: origin }}
                    className="underline underline-offset-2"
                  >
                    {item.name}
                  </Link>
                ) : (
                  <span>{item.name}</span>
                )}
                <span className="text-muted-foreground tabular-nums">
                  {formatPurchasePrice(price)}
                  {note && `（${note}）`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

export function utilityUseSections(
  payments: PaymentUses,
  dyeing: DyeingUses | undefined,
): DetailSection[] {
  const sections: DetailSection[] = [];
  if (dyeing?.status === "error" || (dyeing?.status === "ready" && dyeing.value.length)) {
    sections.push({
      id: "dyeing-cost-uses",
      title: "染发消耗",
      content:
        dyeing.status === "error" ? (
          <RelationLoadError label="染发用途" retry={dyeing.retry} />
        ) : (
          <ul className="divide-y text-sm">
            {dyeing.value.map(({ groupId, name, field, quantity }) => (
              <li
                key={`${groupId}:${field}`}
                className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2"
              >
                <span>{name ?? `色系 #${groupId}`}</span>
                <span className="text-muted-foreground tabular-nums">
                  {field === "unlockCost" ? "解锁色系" : "染发"} · {quantity} 件
                </span>
              </li>
            ))}
          </ul>
        ),
    });
  }
  if (payments.length) {
    sections.push({
      id: "payment-uses",
      title: "商店支付",
      content: <PaymentUsesList uses={payments} />,
    });
  }
  return sections;
}
