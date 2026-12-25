import { omnidexItem, omnidexNavigation } from "@/features/omnidex/list-navigation";
import { homeItem, primaryNavigation } from "@/features/site-shell/navigation";
import { shopsItem, toolsNavigation } from "@/features/site-shell/tools-navigation";
import { appArtwork } from "@/features/site-shell/app-artwork";

const entries = [
  omnidexItem,
  ...primaryNavigation.filter((item) => item.to !== homeItem.to),
  ...toolsNavigation.items.filter((item) => item.to !== shopsItem.to),
  shopsItem,
  ...omnidexNavigation.items.filter((item) => item.to !== omnidexItem.to),
];

export const desktopApps = () =>
  entries.map((item) => ({
    to: item.to,
    title: "compactTitle" in item ? item.compactTitle : item.title,
    icon: item.icon,
    artwork: appArtwork(item.to),
  }));
