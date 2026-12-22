import type { ComponentProps, ReactNode } from "react";
import { EntryLink, linkPressProps } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import { CardCaption, CardCaptionSkeleton, type CardSubtitle } from "./card-caption";
import { captionedCard, cardLift } from "./card-styles";
import { wideCardSize, wideGrid } from "./grid-layout";

const stageClass = "relative isolate block aspect-2/1 w-full shrink-0";

type WideCardProps = {
  name: ReactNode;
  subtitle?: CardSubtitle;
  children: ReactNode;
} & ({ destination: ComponentProps<typeof EntryLink> } | { onClick: () => void });

export function WideCard(props: WideCardProps) {
  const content = (
    <>
      <span className={stageClass}>{props.children}</span>
      <CardCaption
        name={props.name}
        subtitle={props.subtitle}
        as={"onClick" in props ? "span" : "h2"}
      />
    </>
  );
  if ("onClick" in props)
    return (
      <button
        type="button"
        onClick={props.onClick}
        className={`w-full cursor-pointer ${captionedCard}`}
      >
        {content}
      </button>
    );
  return (
    <EntryLink {...props.destination} {...linkPressProps} className={captionedCard}>
      {content}
    </EntryLink>
  );
}

export function CardPhoto({
  image,
  className,
  children,
}: {
  image: string | null;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span
      className={`relative block size-full drop-shadow-[0_1.5px_0_var(--sticker-shadow)] ${cardLift}`}
    >
      <span className="block size-full bg-(--sticker-edge) p-[3px] card-photo-mask">
        <ResourceImage
          image={image}
          alt=""
          variant="cover"
          className={cn("aspect-auto size-full bg-muted card-photo-mask", className)}
        />
      </span>
      {children}
    </span>
  );
}

export const wideCardPresentation = {
  grid: wideGrid,
  virtualCardSize: wideCardSize,
  card: (
    <div aria-hidden="true" className="flex flex-col items-center">
      <Skeleton className={stageClass} />
      <CardCaptionSkeleton />
    </div>
  ),
};
