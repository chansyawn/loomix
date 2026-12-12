import { m } from "@/paraglide/messages.js";
import { createLink, useRouterState } from "@tanstack/react-router";
import {
  createContext,
  use,
  useState,
  type ComponentProps,
  type MouseEvent,
  type RefObject,
} from "react";
import type { DetailNavigation } from "./detail-nav-group";
import { useReadingSection } from "./use-reading-section";

type DetailTocEntry = { id: string; title: string };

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
  className,
}: Pick<ComponentProps<"a">, "children" | "className"> & {
  section: string;
  currentSection?: boolean;
}) {
  const revisit = use(DetailSectionRevisit);
  return (
    <SectionLink
      to="."
      hash={section}
      search={true}
      state={true}
      resetScroll={false}
      preload={false}
      onClick={(event) => revisit(event, section)}
      currentSection={currentSection}
      className={className}
    >
      {children}
    </SectionLink>
  );
}

export function useDetailToc({
  targets,
  contentRef,
}: {
  targets: readonly DetailTocEntry[];
  contentRef: RefObject<HTMLDivElement | null>;
}): {
  toc?: DetailNavigation;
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
  function sectionLink({ id, title }: DetailTocEntry) {
    return {
      key: id,
      label: title,
      link: (
        <DetailSectionLink section={id} currentSection={id === current}>
          {title}
        </DetailSectionLink>
      ),
    };
  }
  return {
    revisitSection,
    toc: targets.length
      ? {
          title: m.table_of_contents(),
          label: m.page_contents(),
          lists: [{ key: "sections", items: targets.map(sectionLink) }],
        }
      : undefined,
  };
}
