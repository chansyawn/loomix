import { useRef, type ReactNode } from "react";
import { useDetailToc } from "./detail-page/use-detail-toc";

// 分页内的档位和章节也使用详情的滚动恢复和高亮逻辑。
export function AnchorContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  useDetailToc({ contentRef, targets: [] });
  return (
    <div ref={contentRef} className={className}>
      {children}
    </div>
  );
}
