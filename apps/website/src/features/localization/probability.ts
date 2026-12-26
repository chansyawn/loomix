import { getLocale } from "@/paraglide/runtime.js";

export function formatProbability(probability: number) {
  return probability.toLocaleString(getLocale(), { style: "percent", maximumFractionDigits: 2 });
}
