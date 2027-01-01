import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { OriginalImage } from "../extraction/images/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";

// 只有完整快照能判断例外是否还存在。印花组有名称佐证，路面则只能核对图标。
export function verifyUnlinkedPatterns(
  { roads, decalGroups }: Dataset["construction"],
  originals: readonly OriginalImage[],
) {
  const { unlinkedRoad, unlinkedGroup } = profile.construction;
  const unlinked = (entries: typeof roads) =>
    entries.filter(({ unlockItemId }) => unlockItemId === null);
  const identity = ({ id, name }: { id: number; name: string }) => ({ id, name });
  const candidates = unlinked(roads);
  assert.deepEqual(
    candidates.map(identity),
    [identity(unlinkedRoad)],
    "未关联解锁物品的路面变化，请复核收录依据",
  );
  assert.deepEqual(
    unlinked(decalGroups).map(identity),
    [unlinkedGroup],
    "未关联解锁物品的印花组变化，请复核收录依据",
  );
  const icon = candidates[0]!.image;
  assert.equal(
    originals.find(({ object }) => object === icon?.assetId)?.sha256,
    unlinkedRoad.iconSha256,
    "未关联解锁物品的路面图标变化，请对照实机截图复核",
  );
}

export function verifyConstruction(dataset: Dataset, tables: Tables) {
  const ids: number[] = [];
  const config = profile.construction;
  for (const key of ["roads", "decalGroups", "decals"] as const) {
    const rows = tables.rows(config[key].table);
    const expected = rows.flatMap<{
      id: number;
      name: string | null;
      groupId?: number | null;
      unlockItemId?: number | null;
    }>((row) => {
      const id = tables.id(row);
      const name = tables.text(row, 1);
      if (key === "decals") return [{ id, name, groupId: tables.uint(row, 2) }];
      const unlockItemId = tables.uint(row, key === "roads" ? 5 : 3);
      if (
        unlockItemId === null &&
        id !== (key === "roads" ? config.unlinkedRoad.id : config.unlinkedGroup.id)
      )
        return [];
      if (unlockItemId !== null) {
        ids.push(unlockItemId);
        assert.equal(
          dataset.catalog.items.find((item) => item.id === unlockItemId)?.kind,
          key === "roads" ? "roadUnlock" : "decalGroupUnlock",
        );
      }
      return [{ id, name, unlockItemId }];
    });
    assert.deepEqual(
      dataset.construction[key].map(({ image: _image, ...entry }) => entry),
      expected,
      `Construction ${key}`,
    );
  }
  return ids;
}
