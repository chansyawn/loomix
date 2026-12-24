import { useContext, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { DetailChapter, type DetailHeading } from "@/features/wiki-pages/detail-page/chapter";
import { DetailNavMenu } from "@/features/wiki-pages/detail-page/detail-nav-group";
import {
  DetailSectionRevisit,
  useDetailToc,
} from "@/features/wiki-pages/detail-page/use-detail-toc";

export function DesignSections({
  sections,
}: {
  sections: (DetailHeading & { content: ReactNode })[];
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const header = useContext(HeaderActionsContext);
  const { toc, revisitSection } = useDetailToc({ targets: sections, contentRef });
  return (
    <DetailSectionRevisit value={revisitSection}>
      {header && createPortal(<DetailNavMenu toc={toc} />, header)}
      <div ref={contentRef} className="flex min-w-0 flex-col gap-6">
        {sections.map(({ id, title, content }) => (
          <DetailChapter id={id} key={id} title={title}>
            <div className="flex min-w-0 flex-col gap-3">{content}</div>
          </DetailChapter>
        ))}
      </div>
    </DetailSectionRevisit>
  );
}
