import { loadPageView } from "@/features/resources/page-view";
import type { buildHairDyeingData } from "./model";

export function loadHairDyeingData() {
  return loadPageView<ReturnType<typeof buildHairDyeingData>>("hair-dyeing/index");
}
