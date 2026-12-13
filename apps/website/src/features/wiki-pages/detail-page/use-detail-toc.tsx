import { createLink, useRouterState } from "@tanstack/react-router";
import {
  createContext,
  use,
  useState,
  type ComponentProps,
  type MouseEvent,
  type RefObject,
} from "react";
import { useReadingSection } from "./use-reading-section";

export type DetailTocEntry = { id: string; title: string; current: boolean };

const SectionLink = createLink(function SectionAnchor({
  currentSection,
  ...props
}: ComponentProps<"a"> & { currentSection?: boolean }) {
  return (
    <a
      {...props}
      aria-current={currentSection ? "location" : undefined}
      data-current={currentSection ? "" : undefined}
    />
  );
});

export const DetailSectionRevisit = createContext<
  (event: MouseEvent<HTMLAnchorElement>, id: string) => void
>(() => {});

export function DetailSectionLink({
  section,
  currentSection,
  children,
  onClick,
  ...props
}: ComponentProps<"a"> & {
  section: string;
  currentSection?: boolean;
}) {
  const revisit = use(DetailSectionRevisit);
  return (
    <SectionLink
      {...props}
      to="."
      hash={section}
      search={true}
      state={true}
      resetScroll={false}
      preload={false}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) revisit(event, section);
      }}
      currentSection={currentSection}
    >
      {children}
    </SectionLink>
  );
}

export function useDetailToc({
  targets,
  contentRef,
}: {
  targets: readonly Pick<DetailTocEntry, "id" | "title">[];
  contentRef: RefObject<HTMLDivElement | null>;
}): {
  toc: DetailTocEntry[];
  revisitSection: (event: MouseEvent<HTMLAnchorElement>, id: string) => void;
} {
  const { hash, historyKey } = useRouterState({
    select: ({ location }) => ({ hash: location.hash, historyKey: location.state.__TSR_key }),
    structuralSharing: true,
  });
  const [revisit, setRevisit] = useState(0);
  const targetIds = targets.map(({ id }) => id);
  const sectionsKey = targetIds.join(" ");
  const readingSection = useReadingSection({
    contentRef,
    sectionsKey,
    hash,
    historyKey,
    revisit,
  });
  const current =
    (readingSection && targetIds.includes(readingSection) ? readingSection : undefined) ??
    (targetIds.includes(hash) ? hash : targetIds[0]);
  function revisitSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (
      id !== hash ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    contentRef.current?.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView();
    setRevisit((previous) => previous + 1);
  }
  return {
    revisitSection,
    toc: targets.map(({ id, title }) => ({ id, title, current: id === current })),
  };
}
