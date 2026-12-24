import { m } from "@/paraglide/messages.js";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { DetailRow } from "@/features/wiki-pages/detail-page/detail-field-list";
import { groupDyeingCosts, type utilityDyeingUses } from "./utility-uses";

export function utilityUseSections(dyeing?: ReturnType<typeof utilityDyeingUses>): DetailSection[] {
  if (!dyeing?.length) return [];
  return [
    {
      id: "dyeing-cost-uses",
      title: m.dyeing_cost(),
      content: (
        <dl className="@container grid gap-1">
          {Array.from(groupDyeingCosts(dyeing), ([key, { field, quantity, names }]) => (
            <DetailRow
              key={key}
              label={field === "unlockCost" ? m.unlock_palette() : m.hair_dyeing()}
            >
              <div className="flex items-baseline gap-3">
                <RelationQuantity value={quantity} />
                <span>
                  {Array.from(names, (name) => name ?? m.unnamed_palette()).join(
                    m.list_separator(),
                  )}
                </span>
              </div>
            </DetailRow>
          ))}
        </dl>
      ),
    },
  ];
}
