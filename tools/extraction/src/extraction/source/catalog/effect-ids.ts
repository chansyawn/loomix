export function recipeEffectIds(raw: string | null, productItemId: number): number[] {
  if (!raw) return [];
  if (!/^\d+(?:[,;]\d+)*$/.test(raw))
    throw new Error(`Unsupported recipe effect list ${productItemId}: ${raw}`);
  return raw.split(/[,;]/).map(Number);
}
