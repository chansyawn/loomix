export const displayValues = (
  values: readonly (string | { label: string })[] | null,
): string | null =>
  values?.map((value) => (typeof value === "string" ? value : value.label)).join("，") || null;
