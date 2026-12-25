import type { ListedItem } from "@loomix/schema/catalog";
import { m } from "@/paraglide/messages.js";

export const itemKindLabels = {
  furniture: m.nav_furniture,
  inspoCard: m.inspo_card,
  clothing: m.nav_clothing,
  appearance: m.appearance,
  appearanceUnlockCard: m.appearance_card,
  neighborOutfit: m.neighbor_outfit,
  neighborHouseBlueprint: m.neighbor_house_blueprint,
  creature: m.nav_creatures,
  plant: m.nav_plants,
  seed: m.seeds,
  growthStage: m.growth_stage,
  cropPlant: m.plant_stock_crop,
  flowerPlant: m.plant_stock_flower,
  dish: m.nav_dishes,
  cookingRecipeItem: m.recipe_card,
  material: m.materials,
  lucaFruit: m.luca_fruits,
  roadUnlock: m.construction_roads,
  decalGroupUnlock: m.decal_groups,
  utilityItem: m.utility_item,
} satisfies Record<ListedItem["kind"], () => string>;
