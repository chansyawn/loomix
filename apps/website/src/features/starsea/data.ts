import { readPage, readDetail } from "@/features/resources/reader";

export function loadStarseaList(request?: typeof fetch) {
  return readPage("lists/starsea", request);
}

export function loadStarseaDetail(id: string, request?: typeof fetch) {
  return readDetail("islets", id, request);
}
