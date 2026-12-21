import { m } from "@/paraglide/messages.js";
import { resourceUrl } from "@/features/resources/reader";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import type { NeighborDetail } from "./data";
import { StoryParagraph } from "./story-paragraph";

export function NeighborStories({ stories }: { stories: NeighborDetail["stories"] }) {
  return (
    <Accordion multiple>
      {stories.map((story) => (
        <AccordionItem key={story.chapter} value={story.chapter}>
          <AccordionTrigger
            id={`neighbor-story-${story.chapter}`}
            className="flex-wrap justify-between"
          >
            <span className="wrap-anywhere">
              {m.story_chapter({ chapter: story.chapter, title: story.title })}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 text-xs font-normal text-muted-foreground tabular-nums">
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
                      className="size-5 object-contain"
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
            <div className="@container flex max-w-240 flex-col gap-6 text-base">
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
