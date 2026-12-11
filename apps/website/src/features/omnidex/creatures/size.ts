import { m } from "@/paraglide/messages.js";
import type { CreatureItem } from "./model";

export function creatureSizeLabel(size: CreatureItem["size"]) {
  return size ? `${size.min}–${size.max}${m.creature_size_li()}` : null;
}
