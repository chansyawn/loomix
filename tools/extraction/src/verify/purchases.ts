import assert from "node:assert/strict";
import type {
  PurchaseCatalog,
  PurchaseOffer,
  PurchaseOfferSource,
  PurchasePrice,
  Shop,
} from "@loomix/schema/catalog";
import type {
  EvidenceSource,
  FieldProvenance,
  TableFieldSource,
} from "../extraction/evidence/domain-schema.ts";
import {
  fieldSource,
  magicTicketPayment,
  textSource,
} from "../extraction/source/catalog/purchases/channels.ts";
import { isHistoricalGlennsPage } from "../extraction/source/catalog/purchases/glenns-quotes.ts";
import type { GlennsShopUi } from "../extraction/source/catalog/purchases/glenns-ui.ts";
import type { readPurchaseOffers } from "../extraction/source/catalog/purchases/read.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { TableRow } from "../extraction/types.ts";
import { verifyFieldSources } from "./evidence.ts";
import { profile } from "../profile.ts";

const purchaseTables = profile.purchases;

type Diagnostics = ReturnType<typeof readPurchaseOffers>["diagnostics"];
type Entrance = Diagnostics["entrances"][number];

function frozenEntrances(tables: Tables, diagnostics: Diagnostics) {
  const entrances: Entrance[] = [];
  const stores = tables.byId(purchaseTables.stores);
  for (const page of tables.rows(purchaseTables.pages)) {
    const owner = tables.uint(page, 1);
    if (owner !== 1 && owner !== 8) continue;
    const store = stores.get(owner);
    assert.ok(store);
    assert.equal(tables.string(store, 1), owner === 8 ? "STORE_TYPE_NPC_FRIEND" : "STORE_TYPE_NPC");
    const groupId = tables.uint(page, 6);
    assert.ok(groupId);
    entrances.push({
      shopId: owner === 8 ? "neighborWardrobe" : "glennsGoods",
      pageId: tables.id(page),
      groupId,
      startsAt: tables.string(page, 11),
      endsAt: tables.string(page, 12),
      sources: [fieldSource(store, [0, 1]), fieldSource(page, [0, 1, 6])],
      currency:
        owner === 8 ? null : { id: 200002, source: textSource(tables, 2798898123, "用碎钱购买") },
    });
  }

  const tvStores = tables.byId(purchaseTables.tvStores);
  const pages = tables.byId(purchaseTables.tvPages);
  const links: Diagnostics["tvPageLinks"] = [];
  for (const tab of tables.rows(purchaseTables.tvTabs)) {
    const store = tvStores.get(tables.uint(tab, 1));
    assert.ok(store);
    const storeId = tables.id(store);
    const storeName = tables.text(store, 2);
    assert.ok(storeName);
    const testStore = /测试|test/i.test(storeName);
    if (storeId !== 1 && !testStore) continue;
    const pageList = tables.string(tab, 6);
    const tabId = tables.id(tab);
    const tabSources = [fieldSource(store, [0, 2]), fieldSource(tab, [0, 1, 6])];
    const pageIds = pageList
      ? pageList.split(",").map((token) => {
          assert.match(token, /^\d+$/);
          return Number(token);
        })
      : [null];
    for (const pageId of pageIds) {
      const page = pages.get(pageId);
      const groupId = tables.uint(page, 6);
      const pageName = tables.text(page, 4);
      if (page && groupId) assert.ok(pageName);
      const sources = page ? [...tabSources, fieldSource(page, [0, 4, 6])] : tabSources;
      const reason =
        pageId === null
          ? "empty_tab"
          : !page
            ? "missing_page"
            : !groupId
              ? "empty_page"
              : testStore || /测试|test/i.test(pageName!)
                ? "test_page"
                : "linked";
      links.push({ storeId, tabId, pageList, pageId, groupId, sources, reason });
      if (reason !== "linked") continue;
      const payment = tables.uint(store, 3);
      entrances.push({
        shopId: "loomixMart",
        pageId: pageId!,
        groupId: groupId!,
        startsAt: null,
        endsAt: null,
        sources,
        currency: payment === null ? null : { id: payment, source: fieldSource(store, [0, 3]) },
      });
    }
  }
  assert.deepEqual(diagnostics.tvPageLinks, links, "Frozen TV page links");
  const missingPages = new Set(
    links.filter((link) => link.reason === "missing_page").map((link) => link.pageId!),
  );
  assert.deepEqual(
    diagnostics.missingTvPages,
    [...missingPages].sort((left, right) => left - right),
    "Frozen missing TV pages",
  );

  const labels = tables.byId(purchaseTables.npcLabels);
  for (const page of tables.rows(purchaseTables.npcShops)) {
    const pageId = tables.id(page);
    const label = labels.get(pageId);
    const groupId = tables.uint(page, 1);
    assert.ok(label && groupId);
    assert.equal(tables.uint(label, 6), groupId);
    entrances.push({
      shopId: "galacticBazaar",
      pageId,
      groupId,
      startsAt: null,
      endsAt: null,
      currency: null,
      sources: [fieldSource(page, [0, 1]), fieldSource(label, [0, 4, 6])],
    });
  }
  assert.deepEqual(diagnostics.entrances, entrances, "Frozen purchase entrances");
  const groups = new Map<number, Map<Shop["id"], Entrance[]>>();
  for (const entry of entrances) {
    const shops = groups.get(entry.groupId) ?? new Map<Shop["id"], Entrance[]>();
    shops.set(entry.shopId, [...(shops.get(entry.shopId) ?? []), entry]);
    groups.set(entry.groupId, shops);
  }
  const testGroups = new Set(
    links.filter((link) => link.reason === "test_page").map((link) => link.groupId),
  );
  return { groups, testGroups };
}

function frozenCurrencies(tables: Tables) {
  const names = new Map([
    [200002, "碎钱"],
    [200003, "足迹"],
    [200005, "万象礼券"],
    [200006, "街乐果冻"],
    [200014, "友邻服饰币"],
  ]);
  const rows = tables.byId(profile.roots.items, undefined, new Set(names.keys()));
  return (id: number | null) => {
    if (id === null || !names.has(id)) return null;
    const row = rows.get(id);
    const textKey = tables.uint(row, 1);
    assert.ok(row && textKey !== null, `Missing frozen currency ${id}`);
    assert.equal(tables.uint(row, 2), 99, `Frozen currency type ${id}`);
    const name = names.get(id)!;
    assert.equal(tables.textmap[textKey]?.nameZh, name, `Frozen currency name ${id}`);
    return [fieldSource(row, [0, 1, 2]), textSource(tables, textKey, name)];
  };
}

function frozenPrice(
  tables: Tables,
  row: TableRow,
  tier: TableRow | undefined,
): PurchasePrice | null {
  if (!tier) {
    const amount = tables.uint(row, 10);
    return amount === null ? null : { kind: "fixed", amount };
  }
  assert.equal(tables.string(tier, 1), "SHOP_GOODS_PRICE_TYPE_DAILY_COUNT");
  const raw = tables.string(tier, 2);
  assert.ok(raw);
  let previous = -1;
  const entries = raw.split(",").map((part) => {
    const match = /^(\d+):(\d+)$/.exec(part);
    assert.ok(match, `Invalid frozen daily price ${raw}`);
    const purchasedToday = Number(match[1]);
    const amount = Number(match[2]);
    assert.ok(
      Number.isSafeInteger(purchasedToday) &&
        purchasedToday > previous &&
        Number.isSafeInteger(amount),
    );
    previous = purchasedToday;
    return { purchasedToday, amount };
  });
  return { kind: "dailyPurchaseCount", entries };
}

function verifyShelfNotes(
  offers: PurchaseOffer[],
  tables: Tables,
  groups: ReturnType<typeof frozenEntrances>["groups"],
  evidence: Map<string | number, FieldProvenance[]>,
) {
  const groupKey = (offer: PurchaseOffer) =>
    `${offer.shopId}:${offer.currencyItemId}:${offer.deliveredItemId}`;
  const prices = new Map<string, Set<string>>();
  for (const offer of offers) {
    const key = groupKey(offer);
    const rules = prices.get(key) ?? new Set<string>();
    const price = offer.price;
    rules.add(
      price.kind === "fixed"
        ? `fixed:${price.amount}`
        : price.entries
            .map(({ purchasedToday, amount }) => `${purchasedToday}:${amount}`)
            .join(","),
    );
    prices.set(key, rules);
  }
  const goods = tables.byId(purchaseTables.goods);
  const tiers = tables.byId(purchaseTables.tiers);
  const npcPages = tables.byId(purchaseTables.pages);
  for (const offer of offers) {
    const sources: EvidenceSource[] = [];
    const shelfSources: EvidenceSource[] = [];
    if (prices.get(groupKey(offer))!.size > 1 && offer.shopId !== "giftarium") {
      const goodsId = Number(offer.id.split(":")[1]);
      const row = goods.get(goodsId)!;
      const configuredPages = groups.get(tables.uint(row, 1)!)!.get(offer.shopId)!;
      const pages =
        offer.shopId === "glennsGoods"
          ? configuredPages.filter((page) => !isHistoricalGlennsPage(page))
          : configuredPages;
      const tier = tiers.get(goodsId);
      sources.push(fieldSource(row, [0, 1, 2, 10, 11]), ...pages.flatMap((page) => page.sources));
      if (tier) sources.push(fieldSource(tier, [0, 1, 2]));
      const starts = new Set(pages.map((page) => page.startsAt));
      const ends = new Set(pages.map((page) => page.endsAt));
      const [start] = starts;
      const [end] = ends;
      const date = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
      if (
        starts.size === 1 &&
        ends.size === 1 &&
        start &&
        end &&
        date.test(start) &&
        date.test(end) &&
        start < end
      ) {
        shelfSources.push(
          ...pages.map((page) => fieldSource(npcPages.get(page.pageId)!, [11, 12])),
        );
      }
    }
    const proofs = (evidence.get(offer.id) ?? []).filter((proof) => proof.fieldPath === "note");
    assert.equal(
      offer.note,
      shelfSources.length ? "任务/限时货架" : undefined,
      `Frozen shelf note ${offer.id}`,
    );
    assert.equal(
      proofs.length,
      shelfSources.length ? 1 : 0,
      `Frozen shelf note evidence ${offer.id}`,
    );
    if (proofs.length)
      verifyFieldSources(proofs, "catalog.purchaseOffers", offer.id, "note", [
        ...sources,
        ...shelfSources,
      ]);
  }
}

function verifyShopSources(
  catalog: PurchaseCatalog,
  fields: FieldProvenance[],
  tables: Tables,
  glennsShopUi: GlennsShopUi,
) {
  const evidence = new Map<string | number, FieldProvenance[]>();
  for (const field of fields) {
    if (
      field.entity.collection !== "catalog.purchaseOffers" &&
      field.entity.collection !== "catalog.shops"
    )
      continue;
    const proofs = evidence.get(field.entity.id) ?? [];
    proofs.push(field);
    evidence.set(field.entity.id, proofs);
  }
  const names = [
    ["glennsGoods", "格连商店", 34261523],
    ["loomixMart", "络米电视购", 180227290],
    ["neighborWardrobe", "友邻衣橱", 157822501],
    ["galacticBazaar", "星空街市", 1783769208],
    ["giftarium", "万礼馆", 1415967509],
  ] as const;
  assert.deepEqual(catalog.shops.map((shop) => shop.id).sort(), names.map(([id]) => id).sort());
  for (const [id, name, key] of names) {
    const shop = catalog.shops.find((entry) => entry.id === id)!;
    const proofs = evidence.get(id) ?? [];
    assert.equal(shop.name, name);
    verifyFieldSources(proofs, "catalog.shops", id, "name", [textSource(tables, key, name)]);
    assert.deepEqual(shop.tabs, id === "glennsGoods" ? glennsShopUi.tabs : undefined);
    if (id === "glennsGoods")
      verifyFieldSources(proofs, "catalog.shops", id, "tabs", glennsShopUi.tabEvidence);
  }
  return evidence;
}

function createOfferCheck(
  catalog: PurchaseCatalog,
  evidence: ReturnType<typeof verifyShopSources>,
) {
  const remaining = new Map(catalog.purchaseOffers.map((offer) => [offer.id, offer]));
  assert.equal(remaining.size, catalog.purchaseOffers.length, "Duplicate published purchase offer");
  function check(
    expected: PurchaseOffer,
    sources: {
      [K in keyof Omit<PurchaseOffer, "id" | "note">]: K extends "sources"
        ? EvidenceSource[]
        : TableFieldSource[];
    },
  ) {
    const actual = remaining.get(expected.id);
    assert.ok(actual, `Frozen purchase ${expected.id}`);
    const { note: _note, ...base } = actual;
    assert.deepEqual(base, expected, `Frozen purchase ${expected.id}`);
    remaining.delete(expected.id);
    for (const [key, value] of Object.entries(sources))
      verifyFieldSources(
        evidence.get(expected.id) ?? [],
        "catalog.purchaseOffers",
        expected.id,
        key,
        value,
      );
  }
  return { check, remaining };
}

type CheckOffer = ReturnType<typeof createOfferCheck>["check"];
function verifyGiftOffers(
  tables: Tables,
  diagnostics: Diagnostics,
  currencyIdentity: ReturnType<typeof frozenCurrencies>,
  check: CheckOffer,
) {
  const giftRows = tables.rows(purchaseTables.gifts);
  assert.equal(diagnostics.giftRows.length, giftRows.length, "Frozen gift coverage");
  for (const [index, row] of giftRows.entries()) {
    const goodsId = tables.id(row);
    const itemId = tables.uint(row, 1);
    const amount = tables.uint(row, 4);
    const currency = tables.uint(row, 5);
    const identity = currencyIdentity(currency);
    const reasons = [];
    if (!itemId) reasons.push("delivered_item_missing");
    if (!identity) reasons.push("currency_unconfirmed");
    if (amount === null) reasons.push("amount_missing");
    if (!reasons.length) {
      reasons.push("admitted");
      check(
        {
          id: `giftarium:${goodsId}:${itemId}`,
          shopId: "giftarium",
          deliveredItemId: itemId!,
          currencyItemId: currency!,
          price: { kind: "fixed", amount: amount! },
        },
        {
          shopId: [fieldSource(row, [0, 1, 5]), textSource(tables, 1415967509, "万礼馆")],
          deliveredItemId: [fieldSource(row, [0, 1])],
          price: [fieldSource(row, [0, 4])],
          currencyItemId: [fieldSource(row, [0, 5]), ...identity!],
        },
      );
    }
    assert.deepEqual(
      diagnostics.giftRows[index],
      {
        goodsId,
        itemId,
        amount,
        currency,
        reasons,
        numericCandidates: [2, 3, 6].map((field) => ({
          field,
          nativeValue: tables.uint(row, field),
        })),
        source: fieldSource(row, [0, 1, 2, 3, 4, 5, 6]),
      },
      `Frozen gift diagnostic ${goodsId}:${itemId}`,
    );
  }
}

function frozenGlennsSources(tables: Tables, ui: GlennsShopUi) {
  const pages = tables.byId(purchaseTables.pages);
  const displays = tables.byId(purchaseTables.displayGroups);
  const kinds: Record<string, PurchaseOfferSource["kind"]> = {
    STORE_PAGE_DAILY_REFRESH: "dailyRefresh",
    STORE_PAGE_FIXED: "fixedShelf",
    STORE_PAGE_CROP_SEED: "cropSeed",
  };
  return (entrances: readonly Entrance[]) => {
    const sources: PurchaseOfferSource[] = [];
    const proof: TableFieldSource[] = [];
    for (const { pageId, groupId } of entrances) {
      const page = pages.get(pageId)!;
      const kind = kinds[tables.string(page, 4)!];
      const shopLevel = tables.uint(page, 2);
      assert.ok(kind && shopLevel);
      const displayId = tables.uint(page, 15);
      proof.push(fieldSource(page, [0, 2, 4, 6, 7, 11, 12, 15]));
      if (displayId !== null) {
        const display = displays.get(displayId);
        assert.ok(display);
        const slots = tables.string(display, 1)!.split(",").map(Number);
        assert.ok(slots.every((slot) => Number.isSafeInteger(slot) && slot > 0));
        assert.equal(slots.length, new Set(slots).size);
        assert.equal(slots.length, tables.uint(page, 7));
        proof.push(fieldSource(display, [0, 1]));
      }
      const tabIds = [...(ui.tabIdsByGroup.get(groupId) ?? [])];
      const source = { kind, shopLevel, onDisplay: displayId !== null, tabIds };
      const existing = sources.find(
        (entry) => entry.kind === kind && entry.shopLevel === shopLevel,
      );
      if (existing) assert.deepEqual(existing, source);
      else sources.push(source);
    }
    sources.sort((a, b) => a.kind.localeCompare(b.kind) || a.shopLevel - b.shopLevel);
    return { sources, proof };
  };
}

export function verifyPurchaseOffers(
  catalog: PurchaseCatalog,
  fields: FieldProvenance[],
  tables: Tables,
  diagnostics: Diagnostics,
  glennsShopUi: GlennsShopUi,
) {
  const { groups, testGroups } = frozenEntrances(tables, diagnostics);
  const currencyIdentity = frozenCurrencies(tables);
  const evidence = verifyShopSources(catalog, fields, tables, glennsShopUi);
  const { check, remaining } = createOfferCheck(catalog, evidence);
  const tiers = tables.byId(purchaseTables.tiers);
  const goods = tables.byId(purchaseTables.goods);
  const glennsSourcesFor = frozenGlennsSources(tables, glennsShopUi);
  const goodsGroups = new Set<number>();
  for (const id of tiers.keys()) assert.ok(goods.has(id), `Orphan frozen daily price ${id}`);
  assert.equal(diagnostics.rows.length, goods.size, "Frozen goods coverage");
  const records = new Map(diagnostics.rows.map((entry) => [entry.goodsId, entry]));
  let usedTicketText = false;
  for (const row of goods.values()) {
    const goodsId = tables.id(row);
    const groupId = tables.uint(row, 1);
    const itemId = tables.uint(row, 2);
    assert.ok(groupId && itemId);
    goodsGroups.add(groupId);
    const tier = tiers.get(goodsId);
    const price = frozenPrice(tables, row, tier);
    const currency = tables.uint(row, 11);
    const outcomes: Diagnostics["rows"][number]["outcomes"] = [];
    const shops = groups.get(groupId);
    if (!shops)
      outcomes.push({
        shopId: null,
        reason: testGroups.has(groupId) ? "test_page" : "unlinked_goods_group",
      });
    for (const [shopId, configuredPages] of shops ?? []) {
      const glenns = shopId === "glennsGoods";
      const pages = glenns
        ? configuredPages.filter((page) => !isHistoricalGlennsPage(page))
        : configuredPages;
      if (!pages.length) {
        outcomes.push({ shopId, reason: "historical_shelf" });
        continue;
      }
      const shopSources = [fieldSource(row, [0, 1]), ...pages.flatMap((entry) => entry.sources)];
      let payment = currency;
      let currencyFromText = false;
      let source = fieldSource(row, [0, 11]);
      if (currency === null) {
        const configured = pages[0]!.currency;
        assert.ok(pages.every((page) => page.currency?.id === configured?.id));
        if (configured) {
          payment = configured.id;
          currencyFromText = glenns;
          source = configured.source;
        }
      }
      if (shopId === magicTicketPayment.shopId && goodsId === magicTicketPayment.goodsId) {
        assert.equal(itemId, magicTicketPayment.itemId, "魔术券交付物变化");
        assert.equal(payment, null, "魔术券已有商品或店页货币，请移除文本推断");
        payment = magicTicketPayment.currencyId;
        source = textSource(tables, magicTicketPayment.textHash, magicTicketPayment.text);
        usedTicketText = true;
        currencyFromText = true;
      }
      const identity = currencyIdentity(payment);
      if (identity === null) outcomes.push({ shopId, reason: "currency_unconfirmed" });
      if (price === null) outcomes.push({ shopId, reason: "amount_missing" });
      if (identity && payment !== null && price) {
        const glennsSources = glenns ? glennsSourcesFor(pages) : undefined;
        check(
          {
            id: `${shopId}:${goodsId}`,
            shopId,
            deliveredItemId: itemId,
            currencyItemId: payment,
            ...(currencyFromText && { currencyFromText: true as const }),
            price,
            ...(glennsSources && { sources: glennsSources.sources }),
          },
          {
            shopId: shopSources,
            deliveredItemId: [fieldSource(row, [0, 2])],
            currencyItemId: [
              ...(currency === null ? [fieldSource(row, [0, 1, 2, 11]), ...shopSources] : []),
              source,
              ...identity,
            ],
            ...(currencyFromText && { currencyFromText: [fieldSource(row, [0, 11]), source] }),
            price: [tier ? fieldSource(tier, [0, 1, 2]) : fieldSource(row, [0, 10])],
            ...(glennsSources && {
              sources: [fieldSource(row, [0, 1]), ...glennsSources.proof, glennsShopUi.source],
            }),
          },
        );
        outcomes.push({ shopId, reason: "admitted" });
      }
    }
    const conditions = [17, 23]
      .map((field) => ({
        field,
        kind: tables.string(row, field),
        parameters: tables.string(row, field + 1),
      }))
      .filter(({ kind, parameters }) => kind !== null || parameters !== null);
    for (const condition of conditions)
      if (condition.kind) assert.match(condition.kind, /^SHOP_SALE_CONDITION_/);
    assert.deepEqual(
      records.get(goodsId),
      {
        goodsId,
        groupId,
        itemId,
        amount: tables.uint(row, 10),
        currency,
        rawTier: tables.string(tier, 2),
        tierSource: tier ? fieldSource(tier, [0, 1, 2]) : null,
        numericCandidates: [6, 7, 8, 9, 12, 13, 21, 22].map((field) => ({
          field,
          nativeValue: tables.uint(row, field),
        })),
        outcomes,
        conditions,
        source: fieldSource(row, [0, 1, 2, 6, 7, 8, 9, 10, 11, 12, 13, 17, 18, 21, 22, 23, 24]),
      },
      `Frozen goods diagnostic ${goodsId}`,
    );
  }
  assert.ok(usedTicketText, "魔术券报价入口已失效，请复核文本推断");
  assert.deepEqual(
    diagnostics.emptyGroups,
    [...groups.keys()].filter((id) => !goodsGroups.has(id)).sort((left, right) => left - right),
    "Frozen empty goods groups",
  );
  verifyGiftOffers(tables, diagnostics, currencyIdentity, check);
  assert.equal(remaining.size, 0, "Unexpected purchase records");
  verifyShelfNotes(catalog.purchaseOffers, tables, groups, evidence);
}
