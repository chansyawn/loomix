import { TriangleAlertIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { m } from "@/paraglide/messages.js";
import { contrastRatio } from "./contrast";

const papers = ["background", "card", "muted"];
const inks = ["foreground", "muted-foreground", "link", "warning", "destructive"];
const controls = [
  { name: "primary", ink: "primary-foreground", "data-variant": "primary" },
  { name: "control-hover", ink: "foreground", className: "[--fill:var(--hover)]" },
  { name: "control-pressed", ink: "foreground", "data-touch-pressed": "" },
  { name: "control-selected", ink: "foreground", "data-filtered": "" },
  { name: "ring", ink: "background", className: "control-focus" },
];
const accents = [...inks, "border"];
const names = [...papers, ...accents, ...controls.map(({ name }) => name), "primary-foreground"];

type ColorsProps = { colors: Record<string, string> };

export function useColors() {
  const [colors, setColors] = useState<Record<string, string>>({});
  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const styles = getComputedStyle(root);
      setColors(
        Object.fromEntries(
          names.map((name) => [name, styles.getPropertyValue(`--${name}`).trim()]),
        ),
      );
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["class", "style"] });
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    document.head.addEventListener("load", read, true);
    return () => {
      observer.disconnect();
      document.head.removeEventListener("load", read, true);
    };
  }, []);
  return colors;
}

function Contrast({
  surface,
  ink,
  minimum = 4.5,
}: {
  surface: string;
  ink: string;
  minimum?: number;
}) {
  const ratio = contrastRatio(surface, ink);
  const low = ratio !== undefined && ratio < minimum;
  const label = `${m.design_contrast()} ≥ ${minimum}∶1`;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 type-caption tabular-nums"
      title={label}
    >
      <span className="sr-only">{m.design_contrast()} </span>
      {low && <TriangleAlertIcon className="size-3.5" aria-hidden="true" />}
      {ratio === undefined ? "—" : `${ratio.toFixed(2)}∶1`}
      {low && <span className="sr-only"> &lt; {minimum}∶1</span>}
    </span>
  );
}

export function Colors({ colors }: ColorsProps) {
  return (
    <>
      <p className="type-caption text-muted-foreground">{m.design_contrast()} ≥ 4.5∶1</p>
      <div className="grid gap-3 @3xl/page:grid-cols-3">
        {papers.map((paper) => (
          <div
            key={paper}
            style={{ backgroundColor: `var(--${paper})` }}
            className="flex min-w-0 flex-col gap-2 rounded-2xl p-3 ring-1 ring-border ring-inset"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 wrap-anywhere">
              <code className="text-sm font-semibold">--{paper}</code>
              <code className="text-xs">{colors[paper] || "—"}</code>
            </div>
            {inks.map((ink) => (
              <div
                key={ink}
                className="flex items-baseline gap-2"
                style={{ color: `var(--${ink})` }}
              >
                <span className="type-name" aria-hidden="true">
                  Aa
                </span>
                <code className="min-w-0 flex-1 text-xs wrap-anywhere">--{ink}</code>
                <Contrast surface={colors[paper]} ink={colors[ink]} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 @3xl/page:grid-cols-5">
        {accents.map((name) => (
          <div key={name} className="flex min-w-0 items-center gap-2 font-mono text-xs">
            <span
              className="size-8 shrink-0 rounded-full ring-1 ring-border ring-inset"
              style={{ backgroundColor: `var(--${name})` }}
            />
            <div className="flex min-w-0 flex-col wrap-anywhere">
              <code>--{name}</code>
              <span className="text-muted-foreground">{colors[name] || "—"}</span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function ControlColors({ colors }: ColorsProps) {
  return (
    <div className="grid grid-cols-2 gap-4 py-1 @lg/page:grid-cols-3 @3xl/page:grid-cols-5">
      {controls.map(({ name, ink, className = "", ...state }) => (
        <figure key={name} className="flex min-w-0 flex-col items-center gap-2 text-center">
          <span
            {...state}
            aria-hidden="true"
            className={`control-action pointer-events-none ${className}`}
          >
            {m.filter()}
          </span>
          <figcaption className="flex flex-1 flex-col items-center gap-0.5 text-xs wrap-anywhere">
            <code>--{name}</code>
            <code className="text-muted-foreground">{colors[name] || "—"}</code>
            <code>--{ink}</code>
            <span className="mt-auto">
              <Contrast
                surface={colors[name]}
                ink={colors[ink]}
                minimum={name === "ring" ? 3 : 4.5}
              />
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
