import { readPage, readDetail } from "@/features/resources/reader";
export type { NeighborDetail } from "@loomix/schema/website-views/neighbors/view";
export type { NeighborList as NeighborsData } from "@loomix/schema/website-views/documents";

export function loadNeighbors(request?: typeof fetch) {
  return readPage("lists/neighbors", request);
}

export function loadNeighborDetail(id: string, request?: typeof fetch) {
  return readDetail("neighbors", id, request);
}
