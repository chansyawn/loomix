import type { ReactNode } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="type-section wrap-anywhere">{title}</h2>
      {children}
    </section>
  );
}
