import { readWebsiteView } from "@/features/resources/views";
import type { buildHairDyeingData } from "./model";

export function loadHairDyeingData() {
  return readWebsiteView<ReturnType<typeof buildHairDyeingData>>("hair-dyeing/index");
}
