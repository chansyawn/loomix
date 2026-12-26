import type { GuideView } from "@loomix/schema/website-resources";
import { readWebsiteView } from "@/features/resources/views";

export function loadGuide() {
  return readWebsiteView<GuideView>("handbook/guide");
}
