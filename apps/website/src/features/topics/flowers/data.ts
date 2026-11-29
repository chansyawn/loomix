import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { flowerHybridizationSeries } from "@/features/plants/flower-hybridization-series";
import { createResourceReader } from "@/infrastructure/resources";

export async function loadFlowersTopic(read = createResourceReader()) {
  const [catalog, imageIndex] = await Promise.all([
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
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
