import { pageScrollSelector, tableScrollSelector } from "@/features/site-shell/page-scroll";
import { useLocalPreference } from "@/lib/local-preference";
import { layouts, type LayoutGroup, type ListLayout } from "./layout";

export function useLayoutValue(group: LayoutGroup, explicit?: ListLayout) {
  const preference = useLocalPreference(layouts[group]);
  return explicit ?? preference;
}

export function useListLayout(
  group: LayoutGroup,
  explicit: ListLayout | undefined,
  update: (patch: { layout: ListLayout }, replace: boolean) => void,
) {
  const layout = useLayoutValue(group, explicit);
  return {
    layout,
    onLayoutChange: (next: ListLayout) => {
      document.querySelector(pageScrollSelector)?.scrollTo(0, 0);
      document.querySelector(tableScrollSelector)?.scrollTo(0, 0);
      layouts[group].set(next);
      update({ layout: next }, true);
    },
  };
}
