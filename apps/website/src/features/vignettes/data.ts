import { readWebsiteView } from "@/features/resources/views";
import { loadPageView } from "@/features/resources/page-view";
import type { VignetteDetail, toVignetteList } from "./view";
import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";

export function loadVignetteList(request: typeof fetch = fetch) {
  return loadPageView<ReturnType<typeof toVignetteList>>("vignettes/index", request);
}

export async function loadVignetteDetail(id: string, request: typeof fetch = fetch) {
  const templateId = detailId(id);
  if (templateId === null) throw notFound();
  return readWebsiteView<VignetteDetail>(`vignettes/details/${templateId}`, request);
}
