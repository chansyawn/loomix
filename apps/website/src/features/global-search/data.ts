import { searchIndexFile, SearchIndexSchema } from "@loomix/schema/website-resources";
import { readResourceJson } from "@/features/resources/read-json";
import { currentResourceLocale, readWebsiteView } from "@/features/resources/views";
import type { SeasonsData } from "@/features/seasons/data";
import { prepareSearch, prepareTargets, type SearchTarget } from "./search";
import { seasonTargets } from "./season-targets";

type SearchImages = Record<string, string>;
let images: SearchImages | undefined;

export async function loadSearchImages() {
  if (images) return images;
  const response = await fetch(__SEARCH_IMAGES_URL__);
  if (!response.ok) throw new Error(`无法加载搜索图片索引：${response.status}`);
  images = (await response.json()) as SearchImages;
  return images;
}

export function searchImage(images: SearchImages | undefined, target: SearchTarget) {
  if (target.kind === "seasonSection") return target.image;
  const kind =
    target.kind === "blueprint" || target.kind === "card"
      ? "item"
      : target.kind === "flowerSeries"
        ? "collection"
        : target.kind;
  return (
    images?.[`${kind}/${target.id}`] ??
    (target.kind === "card" ? images?.[`item/${target.targetId}`] : null) ??
    null
  );
}

export async function loadSeasonRows() {
  const { seasons } = await readWebsiteView<SeasonsData>("seasons/index");
  return prepareTargets(seasons.flatMap(seasonTargets));
}

export function loadSearchRows(request: typeof fetch = fetch) {
  return readResourceJson(
    {
      path: searchIndexFile(currentResourceLocale()),
      kind: "search-index",
      decode: (input) => prepareSearch(SearchIndexSchema.parse(input)),
      httpError: (status) => new Error(`无法加载搜索索引：${status}`),
    },
    request,
  );
}
