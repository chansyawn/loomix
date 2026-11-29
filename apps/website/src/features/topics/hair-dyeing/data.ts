import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { readHairDyeingData } from "@/features/clothing/hair-dyeing";
import { createResourceReader } from "@/infrastructure/resources";
import { buildDyeingTopic } from "./model";

export async function loadDyeingTopic(read = createResourceReader()) {
  const [rules, catalog, imageIndex] = await Promise.all([
    readHairDyeingData(read),
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  return buildDyeingTopic(rules, catalog, createImageResolver(imageIndex));
}
