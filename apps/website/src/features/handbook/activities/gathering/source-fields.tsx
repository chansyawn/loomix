import type { GatheringSources } from "@loomix/schema/website-resources";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { m } from "@/paraglide/messages.js";
import { HandbookLink } from "../../handbook-link";
import { dropLocation, mineLocation } from "./location";

export function gatheringSourceFields(item: number, sources?: GatheringSources): DetailField[] {
  if (!sources) return [];
  const fields: DetailField[] = [];
  if (sources.mining?.length)
    fields.push({
      kind: "content",
      wide: true,
      label: m.handbook_mining(),
      value: (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {sources.mining.map(({ id, name }) => (
            <HandbookLink key={id} label={name} destination={mineLocation(id)} />
          ))}
        </div>
      ),
    });
  // 树木详情已有来源树木列表，此处提供按产物定位到手册的入口。
  for (const activity of ["felling", "digging"] as const) {
    if (!sources[activity]) continue;
    fields.push({
      kind: "content",
      wide: true,
      label: activity === "felling" ? m.handbook_felling() : m.handbook_digging(),
      value: <HandbookLink label={m.handbook_open()} destination={dropLocation(activity, item)} />,
    });
  }
  return fields;
}
