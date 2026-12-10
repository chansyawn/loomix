import type { Neighbors } from "@loomix/schema/neighbors";
import { readWebsiteView, websiteViews } from "@/features/resources/views";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { createResourceReader } from "@/features/resources/reader";
import { readNeighborDocument } from "../neighbors/data";
import { neighborAvatar } from "../neighbors/portrait";

export type Birthday = ReturnType<typeof neighborAvatar> & {
  month: number;
  day: number;
};

export async function loadBirthdays(request: typeof fetch = fetch): Promise<Birthday[]> {
  if (websiteViews) return readWebsiteView<Birthday[]>("home/birthdays", request);
  const read = createResourceReader(request);
  const [{ neighbors }, images] = await Promise.all([
    readNeighborDocument(read),
    read("image-index", parseImageIndex).catch(() => ({ images: [] })),
  ]);
  return projectBirthdays(neighbors, createImageResolver(images));
}

export function projectBirthdays(
  neighbors: Neighbors["neighbors"],
  image: ReturnType<typeof createImageResolver>,
): Birthday[] {
  return neighbors.flatMap((neighbor) =>
    neighbor.profile.birthday
      ? [{ ...neighborAvatar(neighbor, image), ...neighbor.profile.birthday }]
      : [],
  );
}
