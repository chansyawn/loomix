import { loadPageView } from "@/features/resources/page-view";
import type { StarseaList } from "./view";

export function loadStarseaList(request: typeof fetch = fetch) {
  return loadPageView<StarseaList>("starsea/index", request);
}
