import { m } from "@/paraglide/messages.js";
import type { GameServer } from "@/features/game-server/servers";
import { omnidexNavigation } from "@/features/omnidex/list-navigation";
import { homeItem, menuItems, primaryNavigation } from "@/features/site-shell/navigation";
import { toolsNavigation } from "@/features/site-shell/tools-navigation";
import { appArtwork } from "@/features/site-shell/app-artwork";

const exploreItems = primaryNavigation.filter((item) => item.to !== homeItem.to);

export function desktopSections(server: GameServer) {
  const sections = [
    { id: "explore", title: m.home_explore(), items: exploreItems },
    { id: "omnidex", ...omnidexNavigation },
    { id: "tools", ...toolsNavigation },
  ] as const;
  return sections.map((section) => ({
    id: section.id,
    title: section.title,
    apps: menuItems(section, server).map((item) => ({
      ...item,
      label: item.compactTitle ?? item.title,
      artwork: appArtwork("to" in item ? item.to : `/${item.id}`),
    })),
  }));
}
