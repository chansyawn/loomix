import { neighborsItem } from "../neighbors/navigation";
import { starseaItem } from "../starsea/navigation";
import { vignettesItem } from "../vignettes/navigation";
import { catalogItem, omnidexNavigation } from "../omnidex/list-navigation";
import { shopsItem, toolsNavigation } from "../tools/navigation";

const artwork = import.meta.glob<string>("../../assets/home/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const entries = [
  catalogItem,
  neighborsItem,
  starseaItem,
  vignettesItem,
  ...toolsNavigation.items.filter((item) => item.to !== shopsItem.to),
  shopsItem,
  ...omnidexNavigation.items.filter((item) => item.to !== catalogItem.to),
];

export const desktopApps = () =>
  entries.map(({ to, title, icon }) => ({
    to,
    title: to === catalogItem.to ? omnidexNavigation.title : title,
    icon,
    artwork: artwork[`../../assets/home${to}.webp`],
  }));
