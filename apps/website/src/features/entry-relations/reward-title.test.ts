import { expect, test } from "vite-plus/test";
import { rewardTitleForms } from "./reward-title";

test("同一称号按整句组合词形，兼容前后顺序不同的词尾", () => {
  expect(rewardTitleForms("Mejor amig{M#o}{F#a} mullid{F#a}{M#o} de Medowlyn")).toBe(
    "Mejor amigo mullido de Medowlyn / Mejor amiga mullida de Medowlyn",
  );
  expect(rewardTitleForms("{F#Ami}{M#Ami}")).toBe("Ami");
  expect(rewardTitleForms("绵朵莉的蓬松松挚友")).toBe("绵朵莉的蓬松松挚友");
});

test("称号保留省略的阳性词尾，展示给出的中性和复数词形", () => {
  expect(rewardTitleForms("Erkunder{F#in}")).toBe("Erkunder / Erkunderin");
  expect(rewardTitleForms("{M#Sturmtrotzender}{F#Sturmtrotzende}{N#Sturmtrotzendes}")).toBe(
    "Sturmtrotzender / Sturmtrotzende / Sturmtrotzendes",
  );
  expect(rewardTitleForms("Снегостойк{M#ий}{F#ая}{N#ое}{PL#ие}")).toBe(
    "Снегостойкий / Снегостойкая / Снегостойкое / Снегостойкие",
  );
});
