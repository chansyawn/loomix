import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";
import { readWebsiteView } from "@/features/resources/views";
import { isletDetailImageAspect, type IsletDetail } from "@/features/starsea/view";

export function isletDetailRequest(id: string, request: typeof fetch = fetch) {
  const isletId = detailId(id);
  if (isletId === null) throw notFound();
  const detail = readWebsiteView<IsletDetail>(`islets/details/${isletId}`, request);
  return {
    imageAspect: detail.then(
      (islet) => isletDetailImageAspect(islet.illustrated),
      () => null,
    ),
    load: () => detail,
  };
}
