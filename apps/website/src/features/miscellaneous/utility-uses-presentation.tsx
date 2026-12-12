import { m } from "@/paraglide/messages.js";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { utilityDyeingUses } from "./utility-uses";

export function utilityUseSections(dyeing?: ReturnType<typeof utilityDyeingUses>): DetailSection[] {
  if (!dyeing?.length) return [];
  return [
    {
      id: "dyeing-cost-uses",
      title: m.dyeing_cost(),
      content: (
        <ul className="divide-y text-sm">
          {dyeing.map(({ groupId, name, field, quantity }) => (
            <li
              key={`${groupId}:${field}`}
              className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2"
            >
              <span>{name ?? m.color_group_id({ id: groupId })}</span>
              <span className="text-muted-foreground tabular-nums">
                {field === "unlockCost" ? m.unlock_palette() : m.hair_dyeing()} · {quantity}{" "}
                {m.quantity_unit()}
              </span>
            </li>
          ))}
        </ul>
      ),
    },
  ];
}
