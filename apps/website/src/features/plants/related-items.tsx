import { m } from "@/paraglide/messages.js";
import { DetailFieldList } from "@/features/wiki-pages/detail-page/detail-field-list";
import { omnidexRelationEntry } from "@/features/omnidex/entry-detail/relation-fields";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { PlantDrop, PlantDrops } from "./model";

function dropFields(entries: PlantDrop[]): DetailField[] {
  const fields: DetailField[] = [];
  for (const source of ["fruit", "felling"] as const) {
    const items = entries.filter((entry) => entry.source === source);
    if (!items.length) continue;
    fields.push({
      kind: "entries",
      label: source === "fruit" ? m.fruit_yields() : m.tree_drops(),
      value: items.map(({ itemId, item }) =>
        item ? omnidexRelationEntry(item) : { key: itemId, name: m.unknown_item(), image: null },
      ),
    });
  }
  return fields;
}

export function PlantDropsInfo({ drops }: { drops: PlantDrops }) {
  return (
    <div className="grid min-w-0 gap-4">
      {drops.groups.map((group) => (
        <div key={group.treeId} className="grid min-w-0 gap-2">
          {drops.groups.length > 1 && <h3 className="type-name">{group.treeName}</h3>}
          <DetailFieldList fields={dropFields(group.entries)} />
        </div>
      ))}
    </div>
  );
}
