import { readPage } from "@/features/resources/reader";
import { openIngredients, type DishBrowserView } from "@loomix/schema/website-views/documents";

export type DishesBrowserData = DishBrowserView;

export async function loadDishes(): Promise<DishesBrowserData> {
  const { difficultyIcons, cookwareIcons, effectIcons, ingredients, ...data } =
    await readPage("lists/dishes");
  return {
    ...data,
    difficultyIcons: new Map(difficultyIcons),
    cookwareIcons: new Map(cookwareIcons),
    effectIcons: new Map(effectIcons),
    ingredients: openIngredients(ingredients),
  };
}
