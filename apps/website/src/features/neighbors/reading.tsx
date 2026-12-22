import { m } from "@/paraglide/messages.js";
import { resourceUrl } from "@/features/resources/reader";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  AccordionTitle,
} from "@/ui/components/accordion";
import type { NeighborDetail } from "./data";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { StoryParagraph } from "./story-paragraph";

export function NeighborStories({ stories }: { stories: NeighborDetail["stories"] }) {
  const [open, setOpen] = useReadingState("stories", []);
  return (
    <Accordion multiple value={open} onValueChange={setOpen}>
      {stories.map((story) => (
        <AccordionItem key={story.chapter} value={story.chapter}>
          <AccordionTrigger
            id={`neighbor-story-${story.chapter}`}
            className="flex-wrap justify-between"
          >
            <AccordionTitle>
              {m.story_chapter({ chapter: story.chapter, title: story.title })}
            </AccordionTitle>
            <span className="flex flex-wrap items-center gap-x-2 type-caption text-muted-foreground tabular-nums">
              <span>
                {m.bond()} {m.number_level({ level: story.unlockLevel })}
              </span>
              {story.readingReward && (
                <span className="inline-flex items-center gap-1">
                  {m.reading_reward()}
                  {story.readingReward.image ? (
                    <img
                      src={resourceUrl(story.readingReward.image)}
                      alt={story.readingReward.name}
                      title={story.readingReward.name}
                      className="size-5 object-contain journal-sticker-sm"
                    />
                  ) : (
                    story.readingReward.name
                  )}
                  <span>×{story.readingReward.quantity}</span>
                </span>
              )}
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="@container mx-auto flex max-w-prose flex-col gap-5 py-2 type-reading">
              {story.paragraphs.map((paragraph, index) => (
                <StoryParagraph
                  key={index}
                  paragraph={paragraph}
                  sequence={index + 1}
                  title={story.title}
                />
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
