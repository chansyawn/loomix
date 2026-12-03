import { readPage } from "@/features/resources/reader";
export type { Birthday } from "@loomix/schema/website-views/documents";

export function loadBirthdays(request?: typeof fetch) {
  return readPage("home/birthdays", request);
}
