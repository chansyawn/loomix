import { expect, test } from "vite-plus/test";
import type { Dataset } from "@loomix/schema/dataset";
import type { OriginalImage } from "../extraction/images/model.ts";
import { profile } from "../profile.ts";
import { verifyUnlinkedPatterns } from "./construction.ts";

function fixture() {
  const { unlinkedRoad, unlinkedGroup } = profile.construction;
  const { id, name, iconSha256 } = unlinkedRoad;
  const data: Dataset["construction"] = {
    areaLoad: null,
    roads: [{ id, name, image: { assetId: "road", variant: "icon" }, unlockItemId: null }],
    decalGroups: [{ ...unlinkedGroup, image: null, unlockItemId: null }],
    decals: [],
  };
  const original: OriginalImage = {
    object: "road",
    sha256: iconSha256,
    file: "road.png",
    width: 256,
    height: 256,
  };
  return { data, original, check: () => verifyUnlinkedPatterns(data, [original]) };
}

test("实机截图只确认了路面图标，图像替换或缺失时重新核对", () => {
  const { check, original, data } = fixture();
  expect(check).not.toThrow();
  original.sha256 = "a".repeat(64);
  expect(check).toThrow("路面图标变化");
  original.sha256 = profile.construction.unlinkedRoad.iconSha256;
  data.roads[0]!.image = null;
  expect(check).toThrow("路面图标变化");
});

test("例外消失、名称变化或补齐解锁物品时要求复核", () => {
  const { data, check } = fixture();
  data.decalGroups[0]!.name = "其他印花组";
  expect(check).toThrow("印花组变化");
  data.decalGroups.length = 0;
  expect(check).toThrow("印花组变化");
  data.roads[0]!.unlockItemId = 5;
  expect(check).toThrow("路面变化");
  data.roads.length = 0;
  expect(check).toThrow("路面变化");
});
