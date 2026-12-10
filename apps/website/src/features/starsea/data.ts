import { readWebsiteView, websiteViews } from "@/features/resources/views";
import type { StarseaDetail, StarseaList } from "./view";
import { notFound } from "@tanstack/react-router";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { parseNeighbors } from "@loomix/schema/neighbors";
import { parseStarsea, type Starsea } from "@loomix/schema/starsea";
import { detailId } from "@loomix/schema/website-resources";
import { createResourceReader } from "@/features/resources/reader";
import { starseaDetailImageAspect, toStarseaDetail, toStarseaList } from "./view";

const starseaDocuments = new Map<string, Promise<Starsea>>();

export function readStarseaDocument(read: ReturnType<typeof createResourceReader>) {
  return read("starsea", parseStarsea, starseaDocuments);
}

export async function loadStarseaList(request: typeof fetch = fetch) {
  if (websiteViews) return readWebsiteView<StarseaList>("lists/starsea", request);
  const read = createResourceReader(request);
  const [starsea, imageIndex] = await Promise.all([
    read("starsea", parseStarsea),
    read("image-index", parseImageIndex),
  ]);
  return toStarseaList(starsea, imageIndex);
}

export function starseaDetailRequest(id: string, request: typeof fetch = fetch) {
  const isletId = detailId(id);
  if (isletId === null) throw notFound();

  if (websiteViews) {
    const detail = readWebsiteView<StarseaDetail>(`details/starsea-islets/${isletId}`, request);
    return {
      imageAspect: detail.then(
        (islet) => starseaDetailImageAspect(islet.illustrated),
        () => null,
      ),
      load: () => detail,
    };
  }
  const read = createResourceReader(request);
  const imageSources = Promise.all([
    read("starsea", parseStarsea),
    read("image-index", parseImageIndex),
  ]);
  const imageAspect = imageSources.then(
    ([starsea, imageIndex]) => {
      const islet = starsea.islets.find(({ id }) => id === isletId);
      if (!islet) return null;
      return starseaDetailImageAspect(createImageResolver(imageIndex)(islet.illustration) !== null);
    },
    () => null,
  );

  return {
    imageAspect,
    async load() {
      const [[starsea, imageIndex], catalog, neighbors] = await Promise.all([
        imageSources,
        read("catalog", parseCatalog),
        read("neighbors", parseNeighbors),
      ]);
      const detail = toStarseaDetail(isletId, starsea, imageIndex, catalog, neighbors);
      if (!detail) throw notFound();
      return detail;
    },
  };
}
