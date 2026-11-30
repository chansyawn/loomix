const partNames: Readonly<Record<string, string>> = {
  头戴物: "头部饰品",
  面饰: "面部饰品",
  背饰: "背部饰品",
  耳饰: "耳部饰品",
  眉毛: "眉形",
};

export function clothingPartIconKey(name: string) {
  return `clothingParts:${partNames[name] ?? name}`;
}
