import { loadPageView } from "@/features/resources/page-view";
import type { NeighborsData } from "./view";

export type { NeighborDetail, NeighborsData } from "./view";

export function loadNeighbors(request: typeof fetch = fetch) {
  return loadPageView<NeighborsData>("neighbors/index", request);
}
