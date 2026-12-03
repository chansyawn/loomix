import { notFound } from "@tanstack/react-router";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { parseCatalog } from "@loomix/schema/catalog";
import { parseNeighbors } from "@loomix/schema/neighbors";
import { parseStarsea, type Starsea } from "@loomix/schema/starsea";
import { createResourceReader } from "@/features/resources/reader";
import { starseaDetailImageAspect, toStarseaDetail, toStarseaList } from "./view";

const starseaDocuments = new Map<string, Promise<Starsea>>();

export function readStarseaDocument(read: ReturnType<typeof createResourceReader>) {
  return read("starsea", parseStarsea, starseaDocuments);
}

export async function loadStarseaList(request: typeof fetch = fetch) {
  const read = createResourceReader(request);
  const [starsea, imageIndex] = await Promise.all([
    read("starsea", parseStarsea),
    read("image-index", parseImageIndex),
  ]);
  return toStarseaList(starsea, imageIndex);
}

export function starseaDetailRequest(id: string, request: typeof fetch = fetch) {
  const isletId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(isletId)) throw notFound();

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
