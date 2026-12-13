import { useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import { wikiScrollSelector } from "@/features/wiki-pages/wiki-scroll";

export type GameplayAnchorKind = "slot" | "requirement" | "vignette-support";

export function gameplayAnchor(kind: GameplayAnchorKind, id: number) {
  return `${kind}-${id}`;
}

export function useGameplayAccordion(
  kind: GameplayAnchorKind,
  ids: readonly number[],
  keyword: string,
  matches: ReadonlyMap<number, readonly unknown[]>,
) {
  const hash = useRouterState({ select: (state) => state.location.hash });
  const target = ids.map((id) => gameplayAnchor(kind, id)).find((anchor) => anchor === hash);
  const invalidAnchor = hash.startsWith(`${kind}-`) && !target;
  const [expansion, setExpansion] = useState({ hash, value: target ? [target] : [] });
  if (hash !== expansion.hash) {
    let value = expansion.value;
    if (invalidAnchor) value = [];
    else if (target && !value.includes(target)) value = [...value, target];
    setExpansion({ hash, value });
  }
  useLayoutEffect(() => {
    if (invalidAnchor) document.querySelector(wikiScrollSelector)?.scrollTo(0, 0);
  }, [hash, invalidAnchor]);
  const search = keyword.trim();
  const [manual, setManual] = useState<{ search: string; hash: string; value?: string[] }>({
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
