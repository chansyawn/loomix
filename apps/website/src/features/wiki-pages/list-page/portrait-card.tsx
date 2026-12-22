import type { ComponentProps, ReactNode } from "react";
import { EntryLink, linkPressProps } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { CardCaption, CardCaptionSkeleton, type CardSubtitle } from "./card-caption";
import { captionedCard, cardLift } from "./card-styles";
import { compactGrid } from "./grid-layout";

const stageClass = "relative isolate flex h-32 w-full shrink-0 justify-center";
const backdropClass = "absolute bottom-0 grid h-[90%] w-full place-items-center";

export function PortraitCard({
  destination,
  image,
  backdrop,
  name,
  subtitle,
}: {
  destination: ComponentProps<typeof EntryLink>;
  image: string | null;
  backdrop: ReactNode;
  name: string;
  subtitle?: CardSubtitle;
}) {
  return (
    <EntryLink {...destination} {...linkPressProps} className={captionedCard}>
      <span aria-hidden="true" className={stageClass}>
        <span className={backdropClass}>{backdrop}</span>
        <ResourceImage
          image={image}
          alt=""
          variant="card"
          className={`aspect-auto size-full max-w-40 [&_img]:object-bottom ${cardLift}`}
        />
      </span>
      <CardCaption name={name} subtitle={subtitle} />
    </EntryLink>
  );
}

export const portraitCardPresentation = {
  grid: compactGrid,
  virtualCardSize: undefined,
  card: (
    <div aria-hidden="true" className="flex flex-col items-center">
      <div className={stageClass}>
        <div className={backdropClass}>
          <span className="card-swatch" />
        </div>
      </div>
      <CardCaptionSkeleton />
    </div>
  ),
};
