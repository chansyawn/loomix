import { BlocksIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";

export const designPath = "/dev/design";

export const developmentNavigation = {
  get title() {
    return m.nav_development();
  },
  items: [
    {
      get title() {
        return m.design_system();
      },
      to: designPath,
      icon: BlocksIcon,
    },
  ],
} as const;
