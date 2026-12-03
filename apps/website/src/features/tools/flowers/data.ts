import { readPage } from "@/features/resources/reader";

export function loadFlowersTool(request?: typeof fetch) {
  return readPage("tools/flowers", request);
}
