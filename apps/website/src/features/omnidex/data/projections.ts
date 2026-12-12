import type { OmnidexIndexes } from "./indexes";
import { projectCreatures } from "@/features/creatures/data";
import { projectDishes } from "@/features/dishes/data";
import { projectClothing } from "@/features/clothing/data";
import { indexFurnitureUses, projectFurniture } from "@/features/furniture/data";
import { projectMiscellaneous } from "@/features/miscellaneous/data";
import { projectPlants } from "@/features/plants/data";

export function createOmnidexProjections(indexes: OmnidexIndexes) {
  let furniture: ReturnType<typeof projectFurniture> | undefined;
  let creatures: ReturnType<typeof projectCreatures> | undefined;
  let dishes: ReturnType<typeof projectDishes> | undefined;
  let clothing: ReturnType<typeof projectClothing> | undefined;
  let plants: ReturnType<typeof projectPlants> | undefined;
  let miscellaneous: ReturnType<typeof projectMiscellaneous> | undefined;
  let furnitureUses: ReturnType<typeof indexFurnitureUses> | undefined;
  return {
    get purchaseQuotes() {
      return indexes.purchaseQuotes;
    },
    get ingredientItemsById() {
      return indexes.ingredientItemsById;
    },
    get ingredientTagSource() {
      return indexes.ingredientTagSource;
    },
    get furniture() {
      return (furniture ??= projectFurniture(indexes));
    },
    get furnitureUsesByMaterialId() {
      return (furnitureUses ??= indexFurnitureUses(this.furniture));
    },
    get creatures() {
      return (creatures ??= projectCreatures(indexes));
    },
    get dishes() {
      return (dishes ??= projectDishes(indexes));
    },
    get clothing() {
      return (clothing ??= projectClothing(indexes));
    },
    get plants() {
      return (plants ??= projectPlants(indexes));
    },
    get miscellaneous() {
      return (miscellaneous ??= projectMiscellaneous(indexes)).items;
    },
    get utilityItems() {
      return (miscellaneous ??= projectMiscellaneous(indexes)).utilities;
    },
  };
}

export type OmnidexProjections = ReturnType<typeof createOmnidexProjections>;
