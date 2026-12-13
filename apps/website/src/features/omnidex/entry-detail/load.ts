import { notFound } from "@tanstack/react-router";
import { detailId } from "@loomix/schema/website-resources";
import { omnidexDetailImageAspect } from "../category";
import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexDetailDocument } from "./document";

export function prepareOmnidexEntry(entryId: string, request: typeof fetch = fetch) {
  const id = detailId(entryId);
  if (id === null) throw notFound();
  const document = readWebsiteView<OmnidexDetailDocument>(`omnidex/details/${id}`, request);
  return {
    request: document,
    imageAspect: document.then(
      ({ entry }) => omnidexDetailImageAspect(entry),
      () => null,
    ),
  };
}
