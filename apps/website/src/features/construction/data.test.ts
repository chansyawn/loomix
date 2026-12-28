import { expect, test } from "vite-plus/test";
import { catalogFixture, imageIndexFixture } from "@/features/omnidex/data/fixture";
import { createOmnidexIndex } from "@/features/omnidex/data/omnidex";
import { projectOmnidexBrowse } from "@/features/omnidex/browse/data";
import { buildShopData, selectShop } from "@/features/shops/data";
import { projectConstruction, withDecalCovers } from "./data";

test("印花组在建设列表、图鉴与商店共用横图，原始物品保留自己的图标", () => {
  const icon = { assetId: "item", variant: "icon" } as const;
  const cover = { assetId: "cover", variant: "illustration" } as const;
  const { catalog, gameplayTags } = catalogFixture({}, [
    { id: 10, name: "落雪时", kind: "decalGroupUnlock", image: icon },
    { id: 11, name: "碎钱", kind: "material" },
  ]);
  catalog.shops.push({ id: "glennsGoods", name: "格连商店" });
  catalog.sellPrices.push({
    id: "glennsGoods:10",
    itemId: 10,
    shopId: "glennsGoods",
    currencyItemId: 11,
    price: { kind: "base", amount: 20 },
  });
  const decalGroups = [{ id: 1, name: "落雪时", unlockItemId: 10, image: cover }];
  const projected = withDecalCovers(catalog, decalGroups);
  const images = imageIndexFixture(projected);
  const index = createOmnidexIndex(projected, images, gameplayTags);
  const construction = projectConstruction(
    { areaLoad: null, roads: [], decalGroups, decals: [] },
    index,
  );
  const shop = selectShop(buildShopData(projected, images, index.tagIndex), "glennsGoods");
  expect(catalog.items[0]?.image).toEqual(icon);
  expect(construction.decalGroups[0]?.image).toBe("cover");
  expect(index.byId.get(10)?.image).toBe("cover");
  expect(projectOmnidexBrowse(index, new Map()).rows[0]?.image).toBe("cover");
  expect(shop?.rowsByItemId.get(10)).toMatchObject({ image: "cover", thumbnailSize: "wide" });
});
