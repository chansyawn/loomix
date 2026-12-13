import { OrbitIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { createListReturnLink } from "@/features/entry-relations/navigation";
export const starseaItem = {
  get title() {
    return m.nav_starsea();
  },
  to: "/starsea",
  icon: OrbitIcon,
} as const;
export const StarseaReturnLink = createListReturnLink(starseaItem.to);
