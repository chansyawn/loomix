import type { z } from "zod";
import { createImageResolver, ImageFileSchema, type ImageIndex } from "../assets/index.ts";
import { LifeGuideSchema, type GuideContent, type LifeGuide } from "../life-guide/index.ts";

const page = LifeGuideSchema.shape.pages.element;
const content = page.shape.keyboard.extend({ image: ImageFileSchema.nullable() });
export const GuideViewSchema = LifeGuideSchema.extend({
  categories: LifeGuideSchema.shape.categories.element.extend({ icon: ImageFileSchema }).array(),
  pages: page.extend({ keyboard: content, touch: content.nullable() }).array(),
});
export type GuideView = z.infer<typeof GuideViewSchema>;

export function projectLifeGuide(guide: LifeGuide, index: ImageIndex): GuideView {
  const image = createImageResolver(index);
  const resolve = (value: GuideContent) => ({ ...value, image: image(value.image) });
  return {
    categories: guide.categories.map((entry) => ({ ...entry, icon: image(entry.icon)! })),
    pages: guide.pages.map((entry) => ({
      ...entry,
      keyboard: resolve(entry.keyboard),
      touch: entry.touch && resolve(entry.touch),
    })),
  };
}
