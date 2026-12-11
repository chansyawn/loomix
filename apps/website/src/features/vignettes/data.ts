import { readWebsiteView } from "@/features/resources/views";
import type { VignetteDetail, toVignetteList } from "./view";
import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";

export function loadVignetteList(request: typeof fetch = fetch) {
  return readWebsiteView<ReturnType<typeof toVignetteList>>("lists/vignettes", request);
}

export async function loadVignetteDetail(id: string, request: typeof fetch = fetch) {
  const templateId = detailId(id);
  if (templateId === null) throw notFound();
  return readWebsiteView<VignetteDetail>(`details/vignettes/${templateId}`, request);
}
