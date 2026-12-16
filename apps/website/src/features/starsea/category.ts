import { m } from "@/paraglide/messages.js";
import type { StarseaIslet } from "./view";

export function isletCategory(islet: Pick<StarseaIslet, "category" | "categoryNames">) {
  if (islet.category === 9) return m.islet_specialties();
  if (islet.category === 10) return m.islet_encounter_only();
  return islet.categoryNames.join(m.list_separator());
}
