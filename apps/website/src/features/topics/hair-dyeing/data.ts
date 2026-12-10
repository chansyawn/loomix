import { readWebsiteView, websiteViews } from "@/features/resources/views";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { readHairDyeingData } from "@/features/omnidex/dress-up/hair-dyeing";
import { createResourceReader } from "@/features/resources/reader";
import { buildDyeingTopic } from "./model";

async function projectDyeingTopic(read: ReturnType<typeof createResourceReader>) {
  const [rules, catalog, imageIndex] = await Promise.all([
    readHairDyeingData(read),
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
  ]);
  return buildDyeingTopic(rules, catalog, createImageResolver(imageIndex));
}

export function loadDyeingTopic(read?: ReturnType<typeof createResourceReader>) {
  if (websiteViews && !read)
    return readWebsiteView<Awaited<ReturnType<typeof projectDyeingTopic>>>("topics/hair-dyeing");
  return projectDyeingTopic(read ?? createResourceReader());
}
