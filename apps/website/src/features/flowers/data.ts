import { readWebsiteView } from "@/features/resources/views";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { flowerBreedingSeries } from "@/features/plants/flower-breeding-series";

export function projectFlowerBreeding(catalog: Catalog, imageIndex: ImageIndex) {
  const resolveImage = createImageResolver(imageIndex);
  const plants = new Map(
    catalog.items
      .filter((item) => item.kind === "plant")
      .map(({ id, name, image, rarity, plantType }) => [
        id,
        { name, image: resolveImage(image), rarity, plantType },
      ]),
  );
  return catalog.collections
    .filter((collection) => collection.memberKind === "plant")
    .flatMap(({ id, name, memberIds, flowerBreeding }) =>
      flowerBreedingSeries({ id, name, plantIds: memberIds, flowerBreeding }, plants),
    )
    .sort((left, right) => left.id - right.id);
}

export function loadFlowerBreeding() {
  return readWebsiteView<ReturnType<typeof projectFlowerBreeding>>("flowers/index");
}
