export function guideLocation(page: number) {
  return { to: "/handbook", search: { view: "guide", page } } as const;
}
