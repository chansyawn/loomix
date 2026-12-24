import { useHydrated, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect } from "react";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { pageScrollSelector } from "@/features/site-shell/page-scroll";
import { gameplayAnchor } from "../entry-location";

export function useGameplayAccordion(
  kind: "slot" | "requirement",
  ids: readonly number[],
  keyword: string,
  matches: ReadonlyMap<number, readonly unknown[]>,
) {
  const hydrated = useHydrated();
  const locationHash = useRouterState({ select: (state) => state.location.hash });
  const hash = hydrated ? locationHash : "";
  const target = ids.some((id) => gameplayAnchor(kind, id) === hash) ? hash : undefined;
  const invalidAnchor = hash.startsWith(`${kind}-`) && !target;
  const [expansion, setExpansion] = useReadingState("accordion", {
    hash,
    value: target ? [target] : [],
  });
  if (hash !== expansion.hash) {
    let value = expansion.value;
    if (invalidAnchor) value = [];
    else if (target && !value.includes(target)) value = [...value, target];
    setExpansion({ hash, value });
  }
  useLayoutEffect(() => {
    if (invalidAnchor) document.querySelector(pageScrollSelector)?.scrollTo(0, 0);
  }, [hash, invalidAnchor]);
  const search = keyword.trim();
  const [manual, setManual] = useReadingState("searchExpansion", {
    search,
    hash,
  });
  if (manual.search !== search || manual.hash !== hash) setManual({ search, hash });
  if (!search)
    return {
      value: expansion.value,
      onValueChange: (value: string[]) => setExpansion({ hash, value }),
    };
  return {
    value:
      manual.value ??
      Array.from(matches).flatMap(([position, items]) => {
        const anchor = gameplayAnchor(kind, position);
        return items.length || anchor === target ? [anchor] : [];
      }),
    onValueChange: (value: string[]) => setManual({ search, hash, value }),
  };
}
