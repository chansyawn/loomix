import type { IndexedAsset, IconMatch } from "../types.ts";
import { profile } from "../../profile.ts";
import { normalizeAssetPath } from "../../client/asset-map.ts";

// 星屿与奇季图标会合入其他目录的公共图集。仅在原路径和同目录均未命中时按完整精灵名查找。
export function crossAtlasSpriteName(reference: string) {
  if (
    !reference.startsWith("UISprite/Load/MaterialStar/Icon_MaterialStar_") &&
    !reference.startsWith("UISprite/Load/MainPageIcon/HUD_Bp_") &&
    !reference.startsWith("UISprite/Load/Season/Icon_")
  )
    return null;
  return reference
    .split("/")
    .at(-1)!
    .replace(/\.png$/i, "");
}

export function createIconResolver(textures: IndexedAsset[], sprites: IndexedAsset[]) {
  const assets = new Map<string, IndexedAsset[]>(),
    spriteAssets = new Map<string, IndexedAsset[]>(),
    spritesByFolderName = new Map<string, IndexedAsset[]>();
  for (const a of textures) {
    if (!a.Container || !a.Name) continue;
    const key = normalizeAssetPath(a.Container);
    if (!assets.has(key)) assets.set(key, []);
    assets.get(key)!.push(a);
  }
  for (const a of sprites) {
    if (!a.Container || !a.Name) continue;
    const key = normalizeAssetPath(a.Container) + "|" + normalizeAssetPath(a.Name);
    if (!spriteAssets.has(key)) spriteAssets.set(key, []);
    spriteAssets.get(key)!.push(a);
    const folderName = normalizeAssetPath(
      a.Container.slice(0, a.Container.lastIndexOf("/") + 1) + a.Name,
    );
    const siblings = spritesByFolderName.get(folderName) ?? [];
    siblings.push(a);
    spritesByFolderName.set(folderName, siblings);
  }
  const preferOverlay = (variants: IndexedAsset[]): IndexedAsset | undefined => {
    const overlay = variants.filter((asset) => /[\\/]Persistent[\\/]/i.test(asset.Source));
    const active = overlay.length ? overlay : variants;
    if (new Set(active.map((asset) => `${asset.Source}:${asset.PathID}`)).size > 1)
      throw new Error(
        `Ambiguous authoritative image reference: ${active.map((asset) => `${asset.Source}:${asset.PathID}`).join(", ")}`,
      );
    return active[0];
  };
  return (
    reference: string,
    allowAtlasName = false,
    preferredType: "Texture2D" | "Sprite" = "Texture2D",
  ): IconMatch | null => {
    if (!reference?.startsWith("UISprite/")) return null;
    const key = normalizeAssetPath(profile.assetPrefix + reference);
    const exactSprite = () =>
      spriteAssets.get(key + "|" + normalizeAssetPath(reference.split("/").at(-1)!)) ?? [];
    let assetType: "Texture2D" | "Sprite" = preferredType;
    let variants = assetType === "Sprite" ? exactSprite() : (assets.get(key) ?? []);
    let preferred = preferOverlay(variants);
    if (!preferred || (assetType === "Texture2D" && preferred.Name?.startsWith("sactx-"))) {
      assetType = assetType === "Sprite" ? "Texture2D" : "Sprite";
      variants = assetType === "Sprite" ? exactSprite() : (assets.get(key) ?? []);
      preferred = preferOverlay(variants);
      if (assetType === "Texture2D" && preferred?.Name?.startsWith("sactx-")) preferred = undefined;
    }
    let matchMethod = preferred ? "exact_config_path" : null;
    if (!preferred && allowAtlasName) {
      assetType = "Sprite";
      variants = spritesByFolderName.get(key) ?? [];
      if (!variants.length) {
        const name = crossAtlasSpriteName(reference);
        if (name) variants = sprites.filter((sprite) => sprite.Container && sprite.Name === name);
      }
      preferred = preferOverlay(variants);
      if (preferred) matchMethod = "unique_sprite_name";
    }
    return {
      reference,
      matched: !!preferred,
      assetType,
      resourceName: preferred?.Name ?? null,
      container: preferred?.Container ?? null,
      source: preferred?.Source ?? null,
      pathId: preferred?.PathID ?? null,
      sourceVariants: variants.map((a) => ({ source: a.Source, pathId: a.PathID })),
      matchMethod,
    };
  };
}
