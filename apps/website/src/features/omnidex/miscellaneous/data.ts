import { readPage } from "@/features/resources/reader";
export type { MiscellaneousData } from "@loomix/schema/website-views/omnidex/miscellaneous/data";

export function loadMiscellaneous() {
  return readPage("lists/miscellaneous");
}
