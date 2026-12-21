import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";

export const ingredientListPresentation = {
  toolbar: {
    get title() {
      return m.ingredients();
    },
    get searchLabel() {
      return m.ingredient_search();
    },
  },
  ...itemDisplayPresentation(),
};
