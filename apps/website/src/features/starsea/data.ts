import { readWebsiteView } from "@/features/resources/views";
import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";
import { starseaDetailImageAspect, type StarseaDetail, type StarseaList } from "./view";

export function loadStarseaList(request: typeof fetch = fetch) {
  return readWebsiteView<StarseaList>("lists/starsea", request);
}

export function starseaDetailRequest(id: string, request: typeof fetch = fetch) {
  const isletId = detailId(id);
  if (isletId === null) throw notFound();
  const detail = readWebsiteView<StarseaDetail>(`details/starsea-islets/${isletId}`, request);
  return {
    imageAspect: detail.then(
      (islet) => starseaDetailImageAspect(islet.illustrated),
      () => null,
    ),
    load: () => detail,
  };
}
