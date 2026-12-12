import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import type { NeighborDetail } from "./data";
import { ResourceImage } from "@/features/resources/resource-image";
import { StoryText } from "./rich-text";

type Paragraph = NeighborDetail["stories"][number]["paragraphs"][number];

export function StoryParagraph({
  paragraph,
  sequence,
  title,
}: {
  paragraph: Paragraph;
  sequence: number;
  title: string;
}) {
  const { layout, text } = paragraph;
  const inline = layout === "image-left" || layout === "image-right";
  const illustration = layout !== "text" && (
    <ResourceImage
      variant="illustration"
      image={paragraph.image}
      alt={m.story_illustration({ title, sequence })}
      className={cn(
        "mx-auto w-full rounded-lg bg-story-illustration p-2 **:[[role=img]]:text-story-illustration-foreground",
        layout === "portrait-image" ? "aspect-2/3" : "aspect-square",
        inline ? "max-w-40 @min-[32.5rem]:max-w-48" : "max-w-50 @min-[32.5rem]:max-w-60",
      )}
    />
  );
  const content = text && <StoryText text={text} />;
  return (
    <div
      className={cn(
        "grid items-start gap-4",
        layout === "image-left" &&
          "@min-[32.5rem]:grid-cols-[clamp(11rem,32cqw,12rem)_minmax(0,1fr)]",
        layout === "image-right" &&
          "@min-[32.5rem]:grid-cols-[minmax(0,1fr)_clamp(11rem,32cqw,12rem)]",
      )}
    >
      {layout === "image-left" ? illustration : content}
      {layout === "image-left" ? content : illustration}
    </div>
  );
}
