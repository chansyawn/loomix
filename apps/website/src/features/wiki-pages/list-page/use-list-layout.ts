import { pageScrollSelector, tableScrollSelector } from "@/features/site-shell/page-scroll";
import { useSyncExternalStore } from "react";
import { createLayoutStore, layoutStorageKey, resolveLayout } from "./layout";
import type { ListLayout } from "./layout";

const layoutStore = createLayoutStore({
  read: () => window.localStorage.getItem(layoutStorageKey),
  write: (value) => window.localStorage.setItem(layoutStorageKey, value),
  subscribe: (listener) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === layoutStorageKey || event.key === null) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
});

export function shouldResetListScroll() {
  return resolveLayout(layoutStore.getSnapshot()) === "grid";
}

export function useListLayout() {
  const preference = useSyncExternalStore(
    layoutStore.subscribe,
    layoutStore.getSnapshot,
    () => undefined,
  );
  return {
    layout: resolveLayout(preference),
    onLayoutChange: (layout: ListLayout) => {
      document.querySelector(pageScrollSelector)?.scrollTo(0, 0);
      document.querySelector(tableScrollSelector)?.scrollTo(0, 0);
      layoutStore.setLayout(layout);
    },
  };
}
