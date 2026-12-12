import { m } from "@/paraglide/messages.js";
import type { CreatureItem } from "./model";

export function creatureSizeLabel(size: CreatureItem["size"]) {
  return size ? m.creature_size_value({ value: `${size.min}–${size.max}` }) : null;
}
