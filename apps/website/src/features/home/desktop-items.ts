import {
  catalogItem,
  neighborsItem,
  omnidexNavigation,
  starseaItem,
  topicsNavigation,
  vignettesItem,
} from "../layout/navigation";

const artwork = import.meta.glob<string>("../../assets/home/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const entries = [
  { ...catalogItem, title: omnidexNavigation.title },
  neighborsItem,
  starseaItem,
  vignettesItem,
  ...topicsNavigation.items,
  ...omnidexNavigation.items.filter((item) => item.to !== catalogItem.to),
];

export const desktopApps = entries.map(({ to, title, icon }) => ({
  to,
  title,
  icon,
  artwork: artwork[`../../assets/home${to}.webp`],
}));
