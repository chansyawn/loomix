import type { GatheringSources } from "@loomix/schema/website-resources";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { m } from "@/paraglide/messages.js";
import { activityLocation } from "../../location";

export function gatheringSourceFields(item: number, sources?: GatheringSources): DetailField[] {
  if (!sources) return [];
  const fields: DetailField[] = [];
  if (sources.mining)
    fields.push({
      kind: "inlineEntries",
      label: m.handbook_mining(),
      value: sources.mining.map(({ id, name }) => ({
        key: id,
        name,
        destination: activityLocation("mining", { source: id, item }),
      })),
    });
  // 树木详情已有来源树木列表，此处提供按产物定位到手册的入口。
  for (const activity of ["felling", "digging"] as const) {
    if (!sources[activity]) continue;
    fields.push({
      kind: "inlineEntries",
      label: activity === "felling" ? m.handbook_felling() : m.handbook_digging(),
      value: [
        {
          key: activity,
          name: m.handbook_open(),
          destination: activityLocation(activity, { item }),
        },
      ],
    });
  }
  return fields;
}
