import { readWebsiteView } from "@/features/resources/views";
import type { buildDyeingTopic } from "./model";

export function loadDyeingTopic() {
  return readWebsiteView<ReturnType<typeof buildDyeingTopic>>("topics/hair-dyeing");
}
