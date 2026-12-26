import { createLink, useRouterState } from "@tanstack/react-router";
import {
  createContext,
  use,
  useLayoutEffect,
  useState,
  type ComponentProps,
  type MouseEvent,
  type RefObject,
} from "react";
import { useReadingSection } from "./use-reading-section";

export type DetailTocEntry = { id: string; title: string; count?: number; current: boolean };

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
  fallbackHash = "",
  contentKey,
}: {
  targets: readonly Omit<DetailTocEntry, "current">[];
  contentRef: RefObject<HTMLDivElement | null>;
  fallbackHash?: string;
  contentKey?: string | number | null;
}): {
  toc: DetailTocEntry[];
  revisitSection: (event: MouseEvent<HTMLAnchorElement>, id: string) => void;
} {
  const { hash, state } = useRouterState({
    select: ({ location }) => ({ hash: location.hash, state: location.state }),
    structuralSharing: true,
  });
  useLayoutEffect(() => {
    if (hash && window.history.state === null && state.__TSR_key)
      window.history.replaceState(state, "");
  }, [hash, state]);

  const [revisit, setRevisit] = useState(0);
  const targetIds = targets.map(({ id }) => id);
  const sectionsKey = targetIds.join(" ");
  const readingSection = useReadingSection({
    contentRef,
    sectionsKey,
    hash: hash || fallbackHash,
    // 路由片段可能先于筛选结果更新，切换内容后需重新定位新挂载的目标。
    historyKey: contentKey == null ? state.__TSR_key : `${state.__TSR_key}:${contentKey}`,
    revisit,
  });
  const current =
    (readingSection && targetIds.includes(readingSection) ? readingSection : undefined) ??
    targetIds[0];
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
    toc: targets.map((target) => ({ ...target, current: target.id === current })),
  };
}
