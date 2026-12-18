import { pageScrollSelector, tableScrollSelector } from "@/features/site-shell/page-scroll";
import type { LocalPreference } from "@/lib/local-preference";
import { usePreferenceValue } from "@/lib/use-preference";

export function useLayoutValue<Layout extends string>(
  store: LocalPreference<Layout>,
  explicit?: Layout,
) {
  const preference = usePreferenceValue(store);
  return explicit ?? preference;
}

export function useLayoutControls<Layout extends string>(
  store: LocalPreference<Layout>,
  explicit: Layout | undefined,
  update: (patch: { layout: Layout }, replace: boolean) => void,
) {
  const layout = useLayoutValue(store, explicit);
  return {
    layout,
    onLayoutChange: (next: Layout) => {
      document.querySelector(pageScrollSelector)?.scrollTo(0, 0);
      document.querySelector(tableScrollSelector)?.scrollTo(0, 0);
      store.set(next);
      update({ layout: next }, true);
    },
  };
}
