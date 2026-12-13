import { neighborsItem } from "@/features/neighbors/navigation";
import { starseaItem } from "@/features/starsea/navigation";
import { vignettesItem } from "@/features/vignettes/navigation";
import { omnidexItem, omnidexNavigation } from "@/features/omnidex/list-navigation";
import { shopsItem, toolsNavigation } from "@/features/site-shell/tools-navigation";

const artwork = import.meta.glob<string>("../../assets/home/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const entries = [
  omnidexItem,
  neighborsItem,
  starseaItem,
  vignettesItem,
  ...toolsNavigation.items.filter((item) => item.to !== shopsItem.to),
  shopsItem,
  ...omnidexNavigation.items.filter((item) => item.to !== omnidexItem.to),
];

export const desktopApps = () =>
  entries.map((item) => ({
    to: item.to,
    title: "compactTitle" in item ? item.compactTitle : item.title,
    icon: item.icon,
    artwork: artwork[`../../assets/home${item.to}.webp`],
  }));
