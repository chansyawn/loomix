import { readPage } from "@/features/resources/reader";
import { openDyeingTool } from "@loomix/schema/website-views/tools/hair-dyeing/model";

export async function loadDyeingTool(request?: typeof fetch) {
  return openDyeingTool(await readPage("tools/hair-dyeing", request));
}
