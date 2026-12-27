import assert from "node:assert/strict";
import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import { fieldSource, textSource } from "../../evidence/table.ts";
import type { ClientReadRecords, ObservedItemOf, SourceProof } from "../../model.ts";
import type { TableRow } from "../../types.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import { readRelatedItemDetails } from "./related-item-details.ts";
import { splitTags } from "./model.ts";

export function readConstruction(
  { tables, main }: ContentContext,
  images: ReturnType<typeof imageCollector>,
  tagIds: (id: number) => number[],
) {
  const config = profile.construction;
  const { playerTable, limitKey } = profile.areaLoad;
  const limit = tables.byId(playerTable).get(limitKey);
  const defaultLimit = tables.uint(limit, 1);
  assert.ok(limit && defaultLimit, "Missing outdoor area load limit");
  const data: ClientReadRecords["construction"]["data"] = {
    areaLoad: { defaultLimit },
    roads: [],
    decalGroups: [],
    decals: [],
  };
  const proofs: ClientReadRecords["construction"]["proofs"] = [];
  const items: ObservedItemOf<"roadUnlock" | "decalGroupUnlock">[] = [];
  const itemProofs: SourceProof[] = [];
  const displays = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const ruleId = "client.construction";
  proofs.push({
    entity: { collection: "construction", id: "config" },
    fieldPath: "areaLoad.defaultLimit",
    sources: [fieldSource(limit, [0, 1])],
    status: "confirmed",
    ruleId: "client.construction.areaLoad",
    reasonCode: null,
  });
  function pattern(kind: "roads" | "decalGroups" | "decals", row: TableRow) {
    const id = tables.id(row);
    const name = tables.text(row, 1);
    assert.ok(name, `Missing ${kind} name ${id}`);
    const entity = { collection: `construction.${kind}`, id };
    proofs.push({
      entity,
      fieldPath: "name",
      sources: [fieldSource(row, [1]), textSource(tables, tables.uint(row, 1)!, name)],
      status: "confirmed",
      ruleId,
      reasonCode: null,
    });
    const field = config[kind].icon;
    const image = {
      use: images.configured(
        { kind, id, field: "image" },
        tables.string(row, field),
        kind === "decalGroups" ? "illustration" : "icon",
        [fieldSource(row, [0, field])],
      ),
    };
    return { id, name, image };
  }
  for (const key of ["roads", "decalGroups"] as const) {
    const { table, unlock } = config[key];
    const exception = key === "roads" ? config.unlinkedRoad : config.unlinkedGroup;
    for (const row of tables.rows(table)) {
      const unlockItemId = tables.uint(row, unlock);
      if (tables.id(row) === exception.id) {
        assert.equal(unlockItemId, null, `Remove obsolete ${key} exception`);
        assert.equal(tables.text(row, 1), exception.name);
      } else if (unlockItemId === null) continue;
      const entry = pattern(key, row);
      data[key].push({ ...entry, unlockItemId });
      const relation = fieldSource(row, [0, unlock]);
      proofs.push({
        entity: { collection: `construction.${key}`, id: entry.id },
        fieldPath: "unlockItemId",
        sources: [relation],
        status: unlockItemId === null ? "absent" : "confirmed",
        ruleId,
        reasonCode: unlockItemId === null ? "not_configured" : null,
      });
      if (unlockItemId === null) continue;
      const id = unlockItemId;
      const item = main.get(id);
      const field = profile.fields.items.tagType;
      assert.ok(
        item && splitTags(tables.string(item, field)).includes("道路解锁"),
        `Invalid construction unlock ${id}`,
      );
      const rows = displays.get(id) ?? [];
      const details = readRelatedItemDetails(tables, id, item, rows, itemProofs, ruleId);
      const kind = key === "roads" ? "roadUnlock" : "decalGroupUnlock";
      itemProofs.push({
        owner: "item",
        id,
        field: "kind",
        sources: [relation, fieldSource(item, [0, field])],
        status: "confirmed",
        ruleId,
        reasonCode: null,
      });
      const paths = [
        ...new Set(
          rows.flatMap((display) =>
            [5, 4].flatMap((column) => tables.string(display, column) || []),
          ),
        ),
      ];
      const image = {
        use: images.itemIcon(
          id,
          paths,
          rows.length
            ? rows.map((display) => fieldSource(display, [0, 4, 5]))
            : [{ kind: "tableScan", table: profile.roots.ui, file: "prepared/ed.obb" }],
        ),
      };
      items.push({ ...details, kind, image, tagIds: tagIds(id) });
    }
  }
  for (const row of tables.rows(config.decals.table)) {
    const entry = pattern("decals", row);
    const field = config.decals.group;
    const groupId = tables.uint(row, field);
    assert.ok(groupId, `Missing decal group ${entry.id}`);
    data.decals.push({ ...entry, groupId });
    proofs.push({
      entity: { collection: "construction.decals", id: entry.id },
      fieldPath: "groupId",
      sources: [fieldSource(row, [0, field])],
      status: "confirmed",
      ruleId,
      reasonCode: null,
    });
  }
  return { items, itemProofs, construction: { data, proofs } };
}
