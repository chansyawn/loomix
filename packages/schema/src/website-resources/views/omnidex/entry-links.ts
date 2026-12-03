export const catalogEntryPath = "/catalog/$id";
export const dishRecipeAnchor = "dish-recipe";
export const furnitureRecipesAnchor = "furniture-recipes";
export const appearanceUnlockCardsAnchor = "appearance-unlock-cards";

export function catalogEntryLocation(entry: { id: number }) {
  return { to: catalogEntryPath, params: { id: String(entry.id) }, search: {} } as const;
}

export function dishRecipeLocation(dishId: number) {
  return { ...catalogEntryLocation({ id: dishId }), hash: dishRecipeAnchor };
}
