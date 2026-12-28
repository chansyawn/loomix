import type { GuideInput } from "@loomix/schema/life-guide";

export function guideLocation(page: number, input?: GuideInput) {
  return { to: "/handbook", search: { view: "guide", page, input } } as const;
}
