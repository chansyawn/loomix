import assert from "node:assert/strict";
import { readEnvironment } from "@loomix/resources/environment";
import {
  hasMarketData,
  marketPrefix,
  type CropOverview,
  type ItemOffers,
  type RefreshedItem,
  type ShopOverview,
} from "@loomix/schema/market";
import type { PlatformView } from "../src/market/admin.ts";

// 只检查运行中的本地演示服务。配置与实际绑定都确认是 demo 后才允许补采。
assert.equal(readEnvironment().LOOMIX_DEV_MARKET, "demo", "请先用 demo 模式启动 vp run dev");
const origin = "http://localhost:3250";
const admin = await fetch("http://localhost:3251/api/market/accounts", { redirect: "error" });
assert.equal(admin.status, 200);
assert.equal(admin.headers.get("Cache-Control"), "no-store");
const platforms = (await admin.json()) as PlatformView[];
assert.equal(platforms.length, 2);
assert(
  platforms.every((platform) => platform.demo),
  "管理后台应绑定本地演示市集",
);

async function request<T>(path: string, method = "GET") {
  const response = await fetch(origin + marketPrefix + path, {
    method,
    redirect: "error",
    headers: { Origin: origin, "Cache-Control": "no-cache" },
  });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get("X-Loomix-Sample"), "demo", "网站应绑定本地演示市集");
  if (path.includes("?")) assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  return (await response.json()) as T;
}

const { crops } = await request<CropOverview>("cn/crops");
const { furniture, clothing } = await request<ShopOverview>("asia/shop");
assert(hasMarketData(crops) && crops.items.length && crops.canRefresh, "国服菜市尚未完成定时采集");
assert(hasMarketData(furniture) && hasMarketData(clothing), "亚服商店尚未完成定时采集");
const { itemId } = furniture.items[0];
const path = `asia/furniture/${itemId}/`;
const query = "?version=" + furniture.version;
const result = await request<RefreshedItem>(path + "refresh" + query, "POST");
assert(result.checkedAt && result.item);
const { offers } = await request<ItemOffers>(path + "offers" + query);
assert.equal(offers.length, result.item.publisherCount);
assert.deepEqual(result.offers, offers);
assert.equal(result.endsAt, furniture.endsAt);
const reread = await request<ShopOverview>("asia/shop");
assert(hasMarketData(reread.furniture));
assert.equal(reread.furniture.checkedAt[itemId], result.checkedAt);
console.log("演示市集的本地调度、网站和后台绑定、单品补采与重读通过");
