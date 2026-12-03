import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { readHairDyeingData } from "@/features/omnidex/dress-up/hair-dyeing";
import { createResourceReader } from "@/features/resources/reader";
import { buildDyeingTopic } from "./model";

export async function loadDyeingTopic(read = createResourceReader()) {
  const [rules, catalog, imageIndex] = await Promise.all([
    readHairDyeingData(read),
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  return buildDyeingTopic(rules, catalog, createImageResolver(imageIndex));
}
