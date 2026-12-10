import { readWebsiteView, websiteViews } from "@/features/resources/views";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { hasCatalogItemDetail, parseCatalog } from "@loomix/schema/catalog";
import { parseFertilizerBlend, type FertilizerBlend } from "@loomix/schema/fertilizer-blend";
import {
  indexConceptImages,
  type ConceptImage,
  type ConceptImageIndex,
} from "@/features/omnidex/data/concept-images";
import { createResourceReader } from "@/features/resources/reader";
import { defaultShopId } from "@/features/shops/location";
import { indexItemRecycleQuotes } from "@/features/shops/quotes";
import { baseRecycleAmount } from "@/features/shops/recycle-price";
import { indexFertilizer } from "./model";

const documents = new Map<string, Promise<FertilizerBlend>>();

export function readFertilizerDocument(read: ReturnType<typeof createResourceReader>) {
  return read("fertilizer-blend", parseFertilizerBlend, documents);
}

export type FertilizerIcons = Record<
  "yield" | "vigor" | "maturity" | "output" | "time",
  ConceptImage | null
>;

// 图标编号与提取端 `fertilizerIcons` 一致。
function fertilizerIconIndex({ byId }: ConceptImageIndex["fertilizer"]): FertilizerIcons {
  return {
    yield: byId.get(1) ?? null,
    vigor: byId.get(2) ?? null,
    maturity: byId.get(3) ?? null,
    output: byId.get(4) ?? null,
    time: byId.get(5) ?? null,
  };
}

async function projectFertilizerTopic(read: ReturnType<typeof createResourceReader>) {
  const [blend, catalog, imageIndex] = await Promise.all([
    readFertilizerDocument(read),
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  const image = createImageResolver(imageIndex);
  const index = indexFertilizer(blend);
  const icons = fertilizerIconIndex(indexConceptImages(imageIndex.conceptIcons, image).fertilizer);
  const ids = new Set(index.ingredients.keys());
  const quotes = indexItemRecycleQuotes(
    catalog.recyclePrices,
    ids,
    catalog.shops,
    catalog.items,
    image,
  );
  const ingredients = catalog.items.flatMap((item) => {
    const ingredient = index.ingredients.get(item.id);
    if (!ingredient) return [];
    const quote = quotes.get(item.id)?.find(({ shop }) => shop.id === defaultShopId);
    const price = quote?.price;
    return [
      {
        id: item.id,
        name: item.name,
        image: image(item.image),
        listed: hasCatalogItemDetail(item),
        rank: ingredient.rank,
        effects: ingredient.effects,
        currency: quote?.currency,
        recycleAmount: price && price.kind !== "ingredients" ? baseRecycleAmount(price) : null,
      },
    ];
  });
  const items = new Map(ingredients.map((item) => [item.id, item]));
  return { blend, index, items, icons };
}

export async function readFertilizerItem(
  read: ReturnType<typeof createResourceReader>,
  id: number,
  getIcons: () => ConceptImageIndex["fertilizer"],
) {
  const data = await readFertilizerDocument(read);
  const ingredient = data.ingredients.find(({ itemId }) => itemId === id);
  return {
    ingredient,
    product: data.products.find(({ itemId }) => itemId === id),
    icons: ingredient ? fertilizerIconIndex(getIcons()) : undefined,
  };
}

export function loadFertilizerTopic(read?: ReturnType<typeof createResourceReader>) {
  if (websiteViews && !read)
    return readWebsiteView<Awaited<ReturnType<typeof projectFertilizerTopic>>>("topics/fertilizer");
  return projectFertilizerTopic(read ?? createResourceReader());
}
