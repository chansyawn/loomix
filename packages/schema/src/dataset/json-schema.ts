import { z } from "zod";
import { DatasetSchema } from "./index.ts";

export const datasetSections = Object.fromEntries(
  Object.entries(DatasetSchema.shape).map(([key, section]) => [key, section.description]),
);

export function datasetJsonSchema() {
  return z.toJSONSchema(DatasetSchema, { target: "draft-2020-12", io: "input" });
}
