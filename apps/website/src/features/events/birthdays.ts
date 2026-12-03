import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { createResourceReader } from "@/features/resources/reader";
import { readNeighborDocument } from "../neighbors/data";
import { neighborAvatar } from "../neighbors/portrait";

export type Birthday = ReturnType<typeof neighborAvatar> & {
  month: number;
  day: number;
};

export async function loadBirthdays(request: typeof fetch = fetch): Promise<Birthday[]> {
  const read = createResourceReader(request);
  const [{ neighbors }, images] = await Promise.all([
    readNeighborDocument(read),
    read("image-index", parseImageIndex).catch(() => ({ images: [] })),
  ]);
  const image = createImageResolver(images);
  return neighbors.flatMap((neighbor) =>
    neighbor.profile.birthday
      ? [{ ...neighborAvatar(neighbor, image), ...neighbor.profile.birthday }]
      : [],
  );
}
