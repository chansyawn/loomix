import { expect, test } from "vite-plus/test";
import { rewardTitleForms } from "./reward-title";

test("同一称号按整句组合词形，兼容前后顺序不同的词尾", () => {
  expect(rewardTitleForms("Mejor amig{M#o}{F#a} mullid{F#a}{M#o} de Medowlyn")).toBe(
    "Mejor amigo mullido de Medowlyn / Mejor amiga mullida de Medowlyn",
  );
  expect(rewardTitleForms("{F#Ami}{M#Ami}")).toBe("Ami");
  expect(rewardTitleForms("绵朵莉的蓬松松挚友")).toBe("绵朵莉的蓬松松挚友");
});
