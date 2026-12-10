import { readWebsiteView, websiteViews } from "@/features/resources/views";
import type { VignetteDetail } from "./view";
import { notFound } from "@tanstack/react-router";
import { parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { parseGameplayTags } from "@loomix/schema/gameplay-tags";
import { parseNeighbors } from "@loomix/schema/neighbors";
import { parseVignettes, type Vignettes } from "@loomix/schema/vignettes";
import { detailId } from "@loomix/schema/website-resources";
import { createResourceReader } from "@/features/resources/reader";
import { toVignetteDetail, toVignetteList } from "./view";

const templateCache = new Map<string, Promise<Vignettes>>();

export function readVignetteTemplates(read: ReturnType<typeof createResourceReader>) {
  return read("vignettes", parseVignettes, templateCache);
}

export async function loadVignetteList(request: typeof fetch = fetch) {
  if (websiteViews)
    return readWebsiteView<ReturnType<typeof toVignetteList>>("lists/vignettes", request);
  const read = createResourceReader(request);
  const [vignettes, imageIndex] = await Promise.all([
    read("vignettes", parseVignettes),
    read("image-index", parseImageIndex),
  ]);
  return toVignetteList(vignettes, imageIndex);
}

export async function loadVignetteDetail(id: string, request: typeof fetch = fetch) {
  const templateId = detailId(id);
  if (templateId === null) throw notFound();

  if (websiteViews)
    return readWebsiteView<VignetteDetail>(`details/vignettes/${templateId}`, request);
  const read = createResourceReader(request);
  const [vignettes, imageIndex, catalog, gameplayTags, neighbors] = await Promise.all([
    read("vignettes", parseVignettes),
    read("image-index", parseImageIndex),
    read("catalog", parseCatalog),
    read("gameplay-tags", parseGameplayTags),
    read("neighbors", parseNeighbors),
  ]);
  const detail = toVignetteDetail(templateId, {
    vignettes,
    imageIndex,
    catalog,
    gameplayTags,
    neighbors,
  });
  if (!detail) throw notFound();
  return detail;
}
