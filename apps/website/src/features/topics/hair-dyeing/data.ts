import { parseCatalog } from "@loomix/schema/catalog";
import { readHairDyeingData } from "@/features/clothing/hair-dyeing";
import { createResourceReader } from "@/infrastructure/resources";
import { buildDyeingTopic } from "./model";

export async function loadDyeingTopic(read = createResourceReader()) {
  const [rules, catalog] = await Promise.all([
    readHairDyeingData(read),
    read("catalog", parseCatalog),
  ]);
  return buildDyeingTopic(rules, catalog);
}
