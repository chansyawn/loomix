import { readWebsiteView } from "@/features/resources/views";
import type { NeighborsData } from "./view";

export type { NeighborDetail, NeighborsData } from "./view";

export function loadNeighbors(request: typeof fetch = fetch): Promise<NeighborsData> {
  return readWebsiteView<NeighborsData>("lists/neighbors", request);
}
