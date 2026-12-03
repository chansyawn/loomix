import { readPage, readDetail } from "@/features/resources/reader";

export function loadVignetteList(request?: typeof fetch) {
  return readPage("lists/vignettes", request);
}

export function loadVignetteDetail(id: string, request?: typeof fetch) {
  return readDetail("vignettes", id, request);
}
