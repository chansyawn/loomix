import type { Neighbors } from "@loomix/schema/neighbors";
import { readWebsiteView } from "@/features/resources/views";
import type { createImageResolver } from "@loomix/schema/assets";
import { neighborAvatar } from "@/features/neighbors/portrait";

export type Birthday = ReturnType<typeof neighborAvatar> & {
  month: number;
  day: number;
};

export async function loadBirthdays(request: typeof fetch = fetch): Promise<Birthday[]> {
  return readWebsiteView<Birthday[]>("home/birthdays", request);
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
