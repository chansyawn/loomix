import type { GatheringSources } from "@loomix/schema/website-resources";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { m } from "@/paraglide/messages.js";
import { dropLocation, mineLocation } from "./location";

export function gatheringSourceFields(item: number, sources?: GatheringSources): DetailField[] {
  if (!sources) return [];
  const fields: DetailField[] = [];
  if (sources.mining?.length)
    fields.push({
      kind: "entries",
      wide: true,
      label: m.handbook_mining(),
      value: sources.mining.map(({ id, name }) => ({
        key: id,
        name,
        destination: mineLocation(id),
      })),
    });
  const activities = (["felling", "digging"] as const).filter((activity) => sources[activity]);
  if (activities.length)
    fields.push({
      kind: "entries",
      wide: true,
      label: m.handbook_gathering(),
      value: activities.map((activity) => ({
        key: activity,
        name: activity === "felling" ? m.handbook_felling() : m.handbook_digging(),
        destination: dropLocation(activity, item),
      })),
    });
  return fields;
}
