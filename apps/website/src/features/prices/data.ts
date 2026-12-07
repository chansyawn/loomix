import {
  createCatalogIndex,
  hasCatalogItemDetail,
  parseCatalog,
  type Catalog,
  type Item,
  type ListedItem,
  type PurchaseOffer,
  type RecyclePrice,
  type Shop,
} from "@loomix/schema/catalog";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { createResourceReader } from "@/features/resources/reader";
import { catalogCategory, categoryNames } from "@/features/omnidex/category";
import { indexListedItems } from "@/features/omnidex/data/listed-items";

type ResolveImage = ReturnType<typeof createImageResolver>;

export type PriceCurrency = { name: string; image: string | null };

type PriceItem = {
  id: number;
  name: string;
  image: string | null;
  category: string;
  hasDetail: boolean;
};

type PurchaseQuote = Pick<PurchaseOffer, "id" | "price" | "note"> & {
  currency: PriceCurrency;
};

type PurchaseShop = { shop: Shop; quotes: PurchaseQuote[] };

export type PurchaseRow = PriceItem & {
  shops: PurchaseShop[];
  minimumByCurrency: ReadonlyMap<number, number>;
};

export type RecycleRow = PriceItem & { recycle: RecyclePrice };
export type PriceRow = PurchaseRow | RecycleRow;

function itemCurrency(item: Item, image: ResolveImage): PriceCurrency {
  return { name: item.name, image: image(item.image) };
}

export function recycleCurrencies(items: readonly Item[], image: ResolveImage) {
  function currency(id: number, name: string): PriceCurrency {
    const item = items.find((item) => item.id === id);
    return item ? itemCurrency(item, image) : { name, image: null };
  }

  return { gelian: currency(200002, "碎钱"), wardrobe: currency(200014, "友邻服饰币") };
}

export function buildPriceData(catalog: Catalog, image: ResolveImage) {
  const { items: catalogItems } = createCatalogIndex(catalog);
  const items = indexListedItems(catalog.items);
  const shops = new Map(catalog.shops.map((shop) => [shop.id, shop]));
  const fixedCurrencies = new Map<number, PriceCurrency>();
  const purchase = new Map<number, PurchaseRow & { minimumByCurrency: Map<number, number> }>();
  const recycle = new Map<number, RecycleRow>();
  const seen = new Set<string>();

  function itemSummary(item: ListedItem): PriceItem {
    return {
      id: item.id,
      name: item.name,
      image: image(item.image),
      category: categoryNames[catalogCategory(item)],
      hasDetail: hasCatalogItemDetail(item),
    };
  }

  for (const price of catalog.recyclePrices) {
    const item = items.get(price.itemId);
    if (item) {
      recycle.set(item.id, { ...itemSummary(item), recycle: price });
    }
  }

  for (const offer of catalog.purchaseOffers) {
    const item = items.get(offer.deliveredItemId);
    const shop = shops.get(offer.shopId);
    const currencyItem = catalogItems.get(offer.currencyItemId);
    if (!item || !shop || !currencyItem) continue;

    const key = JSON.stringify([item.id, shop.id, currencyItem.id, offer.price, offer.note]);
    if (seen.has(key)) continue;
    seen.add(key);

    const currency = itemCurrency(currencyItem, image);
    let row = purchase.get(item.id);
    if (!row) {
      row = { ...itemSummary(item), shops: [], minimumByCurrency: new Map() };
      purchase.set(item.id, row);
    }
    let group = row.shops.find((group) => group.shop.id === shop.id);
    if (!group) {
      group = { shop, quotes: [] };
      row.shops.push(group);
    }
    group.quotes.push({ id: offer.id, price: offer.price, note: offer.note, currency });

    if (offer.price.kind === "fixed") {
      fixedCurrencies.set(currencyItem.id, currency);
      const previous = row.minimumByCurrency.get(currencyItem.id);
      row.minimumByCurrency.set(
        currencyItem.id,
        Math.min(previous ?? Infinity, offer.price.amount),
      );
    }
  }

  return {
    items,
    purchase,
    recycle,
    fixedCurrencies,
    recycleCurrencies: recycleCurrencies(catalog.items, image),
  };
}

export type PriceData = ReturnType<typeof buildPriceData>;
export type RecycleCurrencies = ReturnType<typeof recycleCurrencies>;

export async function loadPriceData() {
  const read = createResourceReader();
  const [catalog, images] = await Promise.all([
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  return buildPriceData(catalog, createImageResolver(images));
}
