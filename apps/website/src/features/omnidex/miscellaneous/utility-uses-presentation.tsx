import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { UtilityPaymentTable } from "./utility-payment-table";
import type {
  utilityDyeingUses,
  utilityPaymentUses,
} from "@loomix/schema/website-views/omnidex/miscellaneous/utility-uses";

type PaymentUses = ReturnType<typeof utilityPaymentUses>;
type DyeingUses = ReturnType<typeof utilityDyeingUses>;

export function utilityUseSections(
  payments: PaymentUses,
  dyeing: DyeingUses | undefined,
): DetailSection[] {
  const sections: DetailSection[] = [];
  if (dyeing?.length) {
    sections.push({
      id: "dyeing-cost-uses",
      title: "染发消耗",
      content: (
        <ul className="divide-y text-sm">
          {dyeing.map(({ groupId, name, field, quantity }) => (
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
