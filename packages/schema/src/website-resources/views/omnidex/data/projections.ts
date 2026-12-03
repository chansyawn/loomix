import type { OmnidexIndexes } from "./indexes.ts";
import { projectCreatures } from "../creatures/data.ts";
import { projectDishes } from "../dishes/data.ts";
import { projectDressUp } from "../dress-up/data.ts";
import { indexFurnitureUses, projectFurniture } from "../furniture/data.ts";
import { projectMiscellaneous } from "../miscellaneous/data.ts";
import { projectPlants } from "../plants/data.ts";

export function createOmnidexProjections(indexes: OmnidexIndexes) {
  let furniture: ReturnType<typeof projectFurniture> | undefined;
  let creatures: ReturnType<typeof projectCreatures> | undefined;
  let dishes: ReturnType<typeof projectDishes> | undefined;
  let dressUp: ReturnType<typeof projectDressUp> | undefined;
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
    get dressUp() {
      return (dressUp ??= projectDressUp(indexes));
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
