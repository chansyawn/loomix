import { pageScrollSelector, tableScrollSelector } from "@/features/site-shell/page-scroll";
import { useLocalPreference, type createLocalPreference } from "@/lib/local-preference";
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
  return useLayoutControls(layouts[group], explicit, update);
}

export function useLayoutControls<Layout extends string>(
  store: ReturnType<typeof createLocalPreference<Layout>>,
  explicit: Layout | undefined,
  update: (patch: { layout: Layout }, replace: boolean) => void,
) {
  const preference = useLocalPreference(store);
  return {
    layout: explicit ?? preference,
    onLayoutChange: (next: Layout) => {
      document.querySelector(pageScrollSelector)?.scrollTo(0, 0);
      document.querySelector(tableScrollSelector)?.scrollTo(0, 0);
      store.set(next);
      update({ layout: next }, true);
    },
  };
}
