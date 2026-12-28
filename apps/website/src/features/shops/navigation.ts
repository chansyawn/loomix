import { StoreIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { shopsPath } from "./location";

export const shopsItem = {
  get title() {
    return m.nav_shops();
  },
  to: shopsPath,
  icon: StoreIcon,
} as const;
