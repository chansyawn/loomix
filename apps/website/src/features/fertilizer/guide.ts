import { guidePages } from "@/features/handbook/guide-pages";
import { m } from "@/paraglide/messages.js";

export function fertilizerGuide() {
  return {
    local: {
      title: m.calculation_instructions(),
      sections: [{ body: m.fertilizer_calculation() }],
    },
    pages: [
      guidePages.mixingFertilizer,
      guidePages.fertilizerIngredients,
      guidePages.fertilizer,
      guidePages.fertilizerEffects,
      guidePages.applyingFertilizer,
    ],
  };
}
