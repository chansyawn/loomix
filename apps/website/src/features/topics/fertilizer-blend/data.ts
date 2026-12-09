import { createImageResolver, parseImageIndex, type ImageIndex } from "@loomix/schema/assets";
import { isListedItem, parseCatalog } from "@loomix/schema/catalog";
import { parseFertilizerBlend, type FertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { indexConceptImages, type ConceptImage } from "@/features/omnidex/data/concept-images";
import { createResourceReader } from "@/features/resources/reader";
import { indexItemRecycleQuotes } from "@/features/shops/quotes";
import { recycleSortAmount } from "@/features/shops/recycle-price";
import { indexFertilizerBlend } from "./model";

const documents = new Map<string, Promise<FertilizerBlend>>();

export function readFertilizerBlend(read: ReturnType<typeof createResourceReader>) {
  return read("fertilizer-blend", parseFertilizerBlend, documents);
}

export type FertilizerIcons = Record<
  "yield" | "vigor" | "maturity" | "output" | "time",
  ConceptImage | null
>;

// 图标编号与提取端 `fertilizerIcons` 一致。
function fertilizerIconIndex(imageIndex: ImageIndex): FertilizerIcons {
  const { byId } = indexConceptImages(
    imageIndex.conceptIcons,
    createImageResolver(imageIndex),
  ).fertilizer;
  return {
    yield: byId.get(1) ?? null,
    vigor: byId.get(2) ?? null,
    maturity: byId.get(3) ?? null,
    output: byId.get(4) ?? null,
    time: byId.get(5) ?? null,
  };
}

export async function loadFertilizerBlendTopic(read = createResourceReader()) {
  const [blend, catalog, imageIndex] = await Promise.all([
    readFertilizerBlend(read),
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  const image = createImageResolver(imageIndex);
  const index = indexFertilizerBlend(blend);
  const icons = fertilizerIconIndex(imageIndex);
  const ids = new Set(index.ingredients.keys());
  const quotes = indexItemRecycleQuotes(
    catalog.recyclePrices,
    ids,
    catalog.shops,
    catalog.items,
    image,
  );
  const items = new Map(
    catalog.items
      .filter(({ id }) => ids.has(id))
      .map((item) => {
        const recycle = quotes.get(item.id)?.find(({ shop }) => shop.id === "glennsGoods");
        return [
          item.id,
          {
            id: item.id,
            name: item.name,
            image: image(item.image),
            listed: isListedItem(item),
            rank: index.ingredients.get(item.id)!.rank,
            recycle,
            recycleAmount: recycle ? (recycleSortAmount(recycle.price, "min") ?? null) : null,
          },
        ];
      }),
  );
  return { blend, index, items, icons };
}

export async function readFertilizerItem(
  read: ReturnType<typeof createResourceReader>,
  id: number,
) {
  const data = await readFertilizerBlend(read);
  const ingredient = data.ingredients.find(({ itemId }) => itemId === id);
  return {
    ingredient,
    product: data.products.find(({ itemId }) => itemId === id),
    icons: ingredient ? fertilizerIconIndex(await read("image-index", parseImageIndex)) : undefined,
  };
}
