import { guidePages } from "@/features/handbook/guide-pages";
import type { VignetteDetail } from "./view";

const locations = {
  land: guidePages.site,
  "water-edge": guidePages.waterside,
  beach: guidePages.beach,
};

export function vignetteGuides({ site, requiresAdjacency, requirements }: VignetteDetail) {
  return [
    locations[site],
    guidePages.placingItems,
    ...(requirements.some((row) => row.sizeLabel !== null) ? [guidePages.area] : []),
    ...(requiresAdjacency ? [guidePages.adjacency] : []),
  ];
}
