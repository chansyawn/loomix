import { OrbitIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";

export const seasonsItem = {
  get title() {
    return m.nav_seasons();
  },
  to: "/seasons",
  icon: OrbitIcon,
} as const;
