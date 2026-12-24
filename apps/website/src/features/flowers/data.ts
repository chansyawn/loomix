import { loadPageView } from "@/features/resources/page-view";
import type { FlowerBreedingSeries } from "@/features/plants/model";

export function loadFlowerBreeding() {
  return loadPageView<FlowerBreedingSeries[]>("flowers/index");
}
