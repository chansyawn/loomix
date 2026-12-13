import { UsersRoundIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { createListReturnLink } from "@/features/entry-relations/navigation";
export const neighborsItem = {
  get title() {
    return m.nav_neighbors();
  },
  to: "/neighbors",
  icon: UsersRoundIcon,
} as const;
export const NeighborsReturnLink = createListReturnLink(neighborsItem.to);
