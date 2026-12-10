import { readWebsiteView, websiteViews } from "@/features/resources/views";
import type { NeighborDetail } from "./view";
import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";
import { createResourceReader } from "@/features/resources/reader";
import { readStarseaDocument } from "../starsea/data";
import { neighborEncounterIslets } from "../starsea/view";
import { readVignetteTemplates } from "../vignettes/data";
import { neighborVignettes } from "../vignettes/view";
import { readNeighborsData } from "./data";

export type NeighborDetailDocument = {
  id: number;
  neighbor: NeighborDetail;
  islets: ReturnType<typeof neighborEncounterIslets>;
  vignettes: ReturnType<typeof neighborVignettes>;
};

export async function loadNeighborDetail(id: string, request: typeof fetch = fetch) {
  const neighborId = detailId(id);
  if (neighborId === null) throw notFound();
  if (websiteViews) {
    const { neighbor, islets, vignettes } = await readWebsiteView<NeighborDetailDocument>(
      `details/neighbors/${neighborId}`,
      request,
    );
    return {
      neighbor,
      readIslets: () => Promise.resolve(islets),
      readVignettes: () => Promise.resolve(vignettes),
    };
  }
  const read = createResourceReader(request);
  const { view, image } = await readNeighborsData(read);
  const neighbor = view.neighbors.find((entry) => entry.id === neighborId);
  if (!neighbor) throw notFound();
  return {
    neighbor,
    readIslets: async () =>
      neighborEncounterIslets(await readStarseaDocument(read), neighbor.id, image),
    readVignettes: async () =>
      neighborVignettes(await readVignetteTemplates(read), neighbor.id, image),
  };
}
