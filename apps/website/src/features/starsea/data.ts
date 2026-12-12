import { readWebsiteView } from "@/features/resources/views";
import type { StarseaList } from "./view";

export function loadStarseaList(request: typeof fetch = fetch) {
  return readWebsiteView<StarseaList>("starsea/index", request);
}
