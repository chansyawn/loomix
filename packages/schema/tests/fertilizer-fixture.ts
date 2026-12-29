import { emptyFertilizerBlend } from "../src/fertilizer-blend/index.ts";

export function fertilizerFixture() {
  const data = emptyFertilizerBlend();
  data.ingredients = [
    {
      itemId: 30128,
      rarity: 0,
      score: 1,
      effects: { yield: 0, vigor: 0.5, maturity: 0 },
    },
    {
      itemId: 120121,
      rarity: 0,
      score: 3,
      effects: { yield: 5, vigor: 5, maturity: 5 },
    },
  ];
  data.levels = [
    {
      level: 3,
      displayLevel: 2,
      output: [
        { scorebar: 15, min: 15, max: 15 },
        { scorebar: 7, min: 10, max: 10 },
        { scorebar: 0, min: 2, max: 2 },
      ],
      time: [
        { max: 7, minutes: 160 },
        { max: 15, minutes: 240 },
      ],
    },
  ];
  return data;
}
