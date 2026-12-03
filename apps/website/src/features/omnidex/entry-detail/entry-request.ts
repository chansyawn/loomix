import { readDetail } from "@/features/resources/reader";

export async function loadCatalogEntry(id: string, request?: typeof fetch) {
  const entry = await readDetail("catalog", id, request);
  return {
    ...entry,
    defaultReturnLocation: entry.toolSkin
      ? ({ to: "/dress-up", search: { view: "toolSkins" } } as const)
      : undefined,
  };
}
