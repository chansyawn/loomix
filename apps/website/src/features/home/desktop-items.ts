import { createElement, lazy, type ComponentType } from "react";
import {
  catalogItem,
  neighborsItem,
  omnidexNavigation,
  starseaItem,
  topicsNavigation,
  vignettesItem,
} from "../layout/navigation";
import { SearchWidget } from "./widgets/search-widget";

const artwork = import.meta.glob<string>("../../assets/home/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const HomeCalendar = lazy(async () => ({
  default: (await import("../calendar/home-calendar")).HomeCalendar,
}));

const entries = [
  { ...catalogItem, title: omnidexNavigation.title },
  neighborsItem,
  starseaItem,
  vignettesItem,
  ...topicsNavigation.items,
  ...omnidexNavigation.items.filter((item) => item.to !== catalogItem.to),
];

function widget<const Family extends string>(
  families: readonly Family[],
  component: ComponentType<{ family: NoInfer<Family> }>,
) {
  return {
    families,
    render(size: string) {
      const family = families.find((value) => value === size);
      if (!family) throw new Error(`不支持的桌面组件尺寸：${size}`);
      return createElement(component, { family });
    },
  };
}

export const widgets = {
  search: widget(["bar"], SearchWidget),
  calendar: widget(["small", "large"], HomeCalendar),
};

export const desktopApps = entries.map(({ to, title, icon }) => ({
  to,
  title,
  icon,
  artwork: artwork[`../../assets/home${to}.webp`],
}));
