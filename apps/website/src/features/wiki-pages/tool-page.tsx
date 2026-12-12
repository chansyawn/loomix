import type { ReactNode } from "react";

export function ToolPage({
  title,
  loading = false,
  children,
}: {
  title: string;
  loading?: boolean;
  children: ReactNode;
}) {
  return (
    <article aria-label={title} aria-busy={loading} className="min-w-0 pt-2 pb-8">
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">{title}</h1>
      {children}
    </article>
  );
}
