import { useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import { wikiScrollSelector } from "@/features/wiki-pages/wiki-scroll";

export type GameplayAnchorKind = "recipe" | "slot" | "requirement" | "vignette-support";

export function gameplayAnchor(kind: GameplayAnchorKind, id: number) {
  return `${kind}-${id}`;
}

export function useGameplayAccordion(kind: GameplayAnchorKind, ids: readonly number[]) {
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
  return {
    hash,
    target,
    value: expansion.value,
    onValueChange: (value: string[]) => setExpansion({ hash, value }),
  };
}
