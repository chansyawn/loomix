import { Trees } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { createListReturnLink } from "@/features/entry-relations/navigation";
export const vignettesItem = {
  get title() {
    return m.nav_vignettes();
  },
  to: "/vignettes",
  icon: Trees,
} as const;
export const VignetteReturnLink = createListReturnLink(vignettesItem.to);
