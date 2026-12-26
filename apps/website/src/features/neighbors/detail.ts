import type { NeighborRewards } from "./reward-data";
import { readWebsiteView } from "@/features/resources/views";
import type { NeighborDetail } from "./view";
import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";
import type { neighborEncounterIslets } from "@/features/starsea/view";
import type { neighborVignettes } from "@/features/vignettes/view";

export type NeighborDetailDocument = {
  id: number;
  neighbor: NeighborDetail;
  rewards: NeighborRewards;
  islets: ReturnType<typeof neighborEncounterIslets>;
  vignettes: ReturnType<typeof neighborVignettes>;
};

export async function loadNeighborDetail(id: string, request: typeof fetch = fetch) {
  const neighborId = detailId(id);
  if (neighborId === null) throw notFound();
  return readWebsiteView<NeighborDetailDocument>(`neighbors/details/${neighborId}`, request);
}
