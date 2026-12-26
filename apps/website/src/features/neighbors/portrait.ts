import { m } from "@/paraglide/messages.js";
import type { createImageResolver } from "@loomix/schema/assets";
import type { Neighbor } from "@loomix/schema/neighbors";
import { searchAliases } from "@loomix/schema/website-resources";

export function neighborAliases({ name, profile }: Neighbor) {
  return searchAliases(name, profile.nickname, profile.englishName);
}

export function neighborAvatar(neighbor: Neighbor, image: ReturnType<typeof createImageResolver>) {
  return { id: neighbor.id, name: neighbor.name, avatar: image(neighbor.images.role) };
}

export function resolveNeighborPortrait(
  images: Neighbor["images"],
  resolveImage: ReturnType<typeof createImageResolver>,
) {
  const favour = resolveImage(images.favour);
  if (favour) return { image: favour, label: m.bond_picture() };

  const role = resolveImage(images.role);
  return role ? { image: role, label: m.avatar() } : null;
}
