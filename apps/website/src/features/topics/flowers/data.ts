import { readWebsiteView } from "@/features/resources/views";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { flowerHybridizationSeries } from "@/features/omnidex/plants/flower-hybridization-series";

export function projectFlowersTopic(catalog: Catalog, imageIndex: ImageIndex) {
  const resolveImage = createImageResolver(imageIndex);
  const plants = new Map(
    catalog.items
      .filter((item) => item.kind === "plant")
      .map(({ id, name, image, category }) => [id, { name, image: resolveImage(image), category }]),
  );
  return catalog.collections
    .filter((collection) => collection.memberKind === "plant")
    .flatMap(({ id, name, memberIds, flowerHybridization }) =>
      flowerHybridizationSeries({ id, name, plantIds: memberIds, flowerHybridization }, plants),
    )
    .sort((left, right) => left.id - right.id);
}

export function loadFlowersTopic() {
  return readWebsiteView<ReturnType<typeof projectFlowersTopic>>("topics/flowers");
}
