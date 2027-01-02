import { expect, test } from "vite-plus/test";
import { catalogFixture } from "@/features/omnidex/data/fixture";
import { defaultShopId } from "@/features/shops/location";
import { projectMarketCrops } from "./catalog";

test("作物按品相独立关联格连常规价与菜市区间，其他店铺和花卉不混入", () => {
  const { catalog } = catalogFixture({}, [
    { id: 1, name: "水稻", kind: "plant", category: "作物" },
    {
      id: 2,
      name: "奇异水稻",
      kind: "plant",
      category: "作物",
      marketPriceRange: { min: 12, max: 48 },
    },
    { id: 3, name: "花卉", kind: "plant", category: "花" },
    { id: 4, name: "碎钱", kind: "material" },
  ]);
  catalog.shops.push(
    { id: defaultShopId, name: "格连商店" },
    { id: "neighborWardrobe", name: "友邻衣橱" },
  );
  catalog.sellPrices.push(
    {
      id: "a",
      itemId: 1,
      shopId: "neighborWardrobe",
      price: { kind: "base", amount: 99 },
      currencyItemId: 4,
    },
    {
      id: "b",
      itemId: 2,
      shopId: defaultShopId,
      price: { kind: "base", amount: 25 },
      currencyItemId: 4,
    },
  );
  const crops = projectMarketCrops(catalog, () => null);
  expect(crops).toEqual([
    { id: 1, name: "水稻", image: null },
    {
      id: 2,
      name: "奇异水稻",
      image: null,
      range: { min: 12, max: 48 },
      regular: { amount: 25, currency: { name: "碎钱", image: null } },
    },
  ]);
});
