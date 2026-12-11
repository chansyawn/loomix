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
            className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center"
          >
            <span className="me-3 grid min-w-0 items-center gap-x-3 gap-y-1 @min-[30rem]/detail-content:grid-cols-[minmax(0,1fr)_auto]">
              <span className="wrap-anywhere">
                {m.story_chapter({ chapter: story.chapter, title: story.title })}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 text-xs font-normal text-muted-foreground tabular-nums">
                <span>
                  {m.friendship()} {m.number_level({ level: story.unlockLevel })}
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
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="@container mx-auto max-w-240 px-3 md:px-6">
              <div className="flex flex-col gap-6 text-base [&_p]:mb-0!">
                {story.paragraphs.map((paragraph, index) => (
                  <StoryParagraph
                    key={index}
                    paragraph={paragraph}
                    sequence={index + 1}
                    title={story.title}
                  />
                ))}
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
