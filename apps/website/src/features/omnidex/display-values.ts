export const displayValues = (values: readonly string[] | null): string | null =>
  values?.join("，") || null;
