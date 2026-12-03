import type { DetailSection } from "../../../ui/detail-page/detail-page";
import type { DetailResourceState } from "../../../ui/detail-page/use-detail-resource";
import { RelationLoadError } from "../entry-detail/item-relation-presentation";
import { UtilityPaymentTable } from "./utility-payment-table";
import type { utilityDyeingUses, utilityPaymentUses } from "./utility-uses";

type PaymentUses = ReturnType<typeof utilityPaymentUses>;
type DyeingUses = DetailResourceState<ReturnType<typeof utilityDyeingUses>>;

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
  if (payments) {
    sections.push({
      id: "payment-uses",
      title: "商店支付",
      content: <UtilityPaymentTable uses={payments} />,
    });
  }
  return sections;
}
