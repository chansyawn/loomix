import { readWebsiteView } from "@/features/resources/views";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { flowerHybridizationSeries } from "@/features/omnidex/plants/flower-hybridization-series";

export function projectFlowerHybridization(catalog: Catalog, imageIndex: ImageIndex) {
  const resolveImage = createImageResolver(imageIndex);
  const plants = new Map(
    catalog.items
      .filter((item) => item.kind === "plant")
      .map(({ id, name, image, plantType }) => [
        id,
        { name, image: resolveImage(image), plantType },
      ]),
  );
  return catalog.collections
    .filter((collection) => collection.memberKind === "plant")
    .flatMap(({ id, name, memberIds, flowerHybridization }) =>
      flowerHybridizationSeries({ id, name, plantIds: memberIds, flowerHybridization }, plants),
    )
    .sort((left, right) => left.id - right.id);
}

export function loadFlowerHybridization() {
  return readWebsiteView<ReturnType<typeof projectFlowerHybridization>>("tools/flowers");
}
