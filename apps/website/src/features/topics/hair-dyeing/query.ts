import type { DyeRecipe } from "./model";

export type MatrixSelection = DyeRecipe | { kind: "cell"; familyId: number | null; tag: string };

export function sameSelection(current: MatrixSelection | null, next: MatrixSelection) {
  switch (next.kind) {
    case "cell":
      return (
        current?.kind === "cell" && current.familyId === next.familyId && current.tag === next.tag
      );
    case "single":
      return current?.kind === "single" && current.tag === next.tag;
    case "pair":
      return (
        current?.kind === "pair" && current.first === next.first && current.second === next.second
      );
  }
}

export function usesColor(recipe: DyeRecipe, tag: string) {
  return recipe.kind === "single"
    ? recipe.tag === tag
    : recipe.first === tag || recipe.second === tag;
}

export function isRelatedRecipe(recipe: DyeRecipe, selection: MatrixSelection | null) {
  return selection?.kind === "cell" && recipe.count > 0 && usesColor(recipe, selection.tag);
}
