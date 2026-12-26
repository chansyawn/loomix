import { CalendarHeartIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";

export const seasonsItem = {
  get title() {
    return m.nav_seasons();
  },
  to: "/seasons",
  icon: CalendarHeartIcon,
} as const;
