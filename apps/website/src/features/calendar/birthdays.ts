import { createResourceReader } from "@/infrastructure/resources";
import { readNeighborDocument } from "../neighbors/data";

export interface Birthday {
  id: number;
  name: string;
  month: number;
  day: number;
}

export async function loadBirthdays(request: typeof fetch = fetch): Promise<Birthday[]> {
  const { neighbors } = await readNeighborDocument(createResourceReader(request));
  return neighbors.flatMap(({ id, name, profile }) =>
    profile.birthday ? [{ id, name, ...profile.birthday }] : [],
  );
}
