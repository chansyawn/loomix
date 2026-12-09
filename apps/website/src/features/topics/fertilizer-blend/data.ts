import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { isListedItem, parseCatalog } from "@loomix/schema/catalog";
import { parseFertilizerBlend, type FertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { createResourceReader } from "@/features/resources/reader";
import { indexFertilizerBlend } from "./model";

const documents = new Map<string, Promise<FertilizerBlend>>();

export function readFertilizerBlend(read: ReturnType<typeof createResourceReader>) {
  return read("fertilizer-blend", parseFertilizerBlend, documents);
}

export async function loadFertilizerBlendTopic(read = createResourceReader()) {
  const [blend, catalog, imageIndex] = await Promise.all([
    readFertilizerBlend(read),
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  const image = createImageResolver(imageIndex);
  const index = indexFertilizerBlend(blend);
  const items = new Map(
    catalog.items
      .filter(({ id }) => index.ingredients.has(id))
      .map((item) => [
        item.id,
        {
          id: item.id,
          name: item.name,
          image: image(item.image),
          listed: isListedItem(item),
        },
      ]),
  );
  return { blend, index, items };
}

export async function readFertilizerItem(
  read: ReturnType<typeof createResourceReader>,
  id: number,
) {
  const data = await readFertilizerBlend(read);
  return {
    ingredient: data.ingredients.find(({ itemId }) => itemId === id),
    product: data.products.find(({ itemId }) => itemId === id),
  };
}
