import { expect, test } from "vite-plus/test";
import type { CropItem, MarketOffer, ShopItem } from "@loomix/schema/market";
import { offerSummary, priceChange, sortCropOffers } from "./format";

test("菜市涨跌幅按同品相常规售价取整，半个百分点远离零，缺价不显示", () => {
  expect(priceChange(18, 12)).toBe(50);
  expect(priceChange(17, 12)).toBe(42);
  expect(priceChange(48, 24)).toBe(100);
  expect(priceChange(47, 24)).toBe(96);
  expect(priceChange(9, 12)).toBe(-25);
  expect(priceChange(9, 8)).toBe(13);
  expect(priceChange(7, 8)).toBe(-13);
  expect(priceChange(12, 12)).toBe(0);
  expect(priceChange(999, 1000)).toBe(0);
  expect(priceChange(12, 0)).toBeUndefined();
  expect(priceChange(12, undefined)).toBeUndefined();
});

test("仅看有星空码时，最高价与人数都只取有星空码的报价", () => {
  const quote: CropItem = {
    itemId: 1,
    publisherCount: 3,
    withCodeCount: 2,
    minPrice: 9,
    maxPrice: 18,
    maxPriceWithCode: 17,
  };
  expect(offerSummary(quote, false)).toEqual({ price: 18, count: 3 });
  expect(offerSummary(quote, true)).toEqual({ price: 17, count: 2 });
  expect(offerSummary({ ...quote, withCodeCount: 0, maxPriceWithCode: null }, true)).toEqual({
    price: null,
    count: 0,
  });
  expect(offerSummary(undefined, false)).toEqual({ price: null, count: 0 });
});

test("商店分享按同一筛选条件统计人数，不展示作物最高收购价", () => {
  const item: ShopItem = {
    itemId: 2,
    publisherCount: 5,
    withCodeCount: 2,
    minPrice: 60,
    maxPrice: 60,
    sources: [],
  };
  expect(offerSummary(item, false)).toEqual({ price: null, count: 5 });
  expect(offerSummary(item, true)).toEqual({ price: null, count: 2 });
  expect(offerSummary({ ...item, withCodeCount: null }, true)).toEqual({ price: null, count: 0 });
});

test("反转收购价排序时仍然同价优先展示星空码，保持原始顺序可复用", () => {
  const row = (uid: string, price: number, visitCode: string | null = null): MarketOffer => ({
    nickname: uid,
    uid,
    lastSeenAt: new Date(0).toISOString(),
    price,
    goodsId: null,
    visitCode,
    visitCodeExpiresAt: null,
  });
  const rows = [row("A", 9), row("B", 18), row("C", 9, "demo")];
  expect(sortCropOffers(rows, false).map((item) => item.uid)).toEqual(["B", "C", "A"]);
  expect(sortCropOffers(rows, true).map((item) => item.uid)).toEqual(["C", "A", "B"]);
  expect(rows.map((item) => item.uid)).toEqual(["A", "B", "C"]);
});
