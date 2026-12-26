import type { GuideInput } from "@loomix/schema/life-guide";
import { fieldSource } from "../../evidence/table.ts";
import { guideVideoUse, type GuideVideo } from "../../videos/model.ts";
import type { GuidePair } from "./rows.ts";

export function guideVideoInput(
  { keyboard, touch }: GuidePair,
  input: GuideInput,
  pageId: number,
): GuideVideo | null {
  const entry = input === "touch" && touch ? touch : keyboard;
  const videoEntry = entry.video ? entry : keyboard;
  if (!videoEntry.video) return null;
  return {
    use: guideVideoUse(pageId, input),
    pageId,
    input,
    reference: videoEntry.video,
    sources: [
      fieldSource(videoEntry.row, [1, 14, 15]),
      ...(videoEntry !== entry ? [fieldSource(entry.row, [1, 14, 15])] : []),
    ],
  };
}
