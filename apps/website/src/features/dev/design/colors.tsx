import { useEffect, useState } from "react";
import { m } from "@/paraglide/messages.js";
import { contrastRatio } from "./contrast";
import { Section } from "./section";

const pairs = [
  ["background", "foreground"],
  ["card", "card-foreground"],
  ["popover", "popover-foreground"],
  ["muted", "muted-foreground"],
  ["primary", "primary-foreground"],
  ["secondary", "secondary-foreground"],
  ["pressed", "foreground"],
  ["accent", "accent-foreground"],
];
const tokens = [
  "link",
  "destructive",
  "border",
  "input",
  "ring",
  "sidebar",
  "marker",
  "control-hover",
  "control-pressed",
  "control-selected",
  "popover-shadow",
  "popover-backing",
  "backdrop",
  "paper-dot",
  "sticker-edge",
  "sticker-shadow",
];

function useColors() {
  const [colors, setColors] = useState<Record<string, string>>({});
  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const styles = getComputedStyle(root);
      const names = [...pairs.flat(), ...tokens];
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

export function Colors() {
  const colors = useColors();
  return (
    <Section title={m.design_colors()}>
      <div className="grid gap-3 @lg/page:grid-cols-2 @5xl/page:grid-cols-4">
        {pairs.map(([surface, ink]) => {
          const ratio = contrastRatio(colors[surface], colors[ink]);
          return (
            <div
              key={surface}
              style={{ backgroundColor: `var(--${surface})`, color: `var(--${ink})` }}
              className="flex min-w-0 flex-col gap-2 rounded-2xl p-3 ring-1 ring-border ring-inset @xs/page:@max-lg/page:flex-row"
            >
              <div className="flex items-center justify-between gap-1 @xs/page:@max-lg/page:flex-col">
                <span className="font-heading text-2xl font-bold" aria-hidden="true">
                  Aa
                </span>
                <span className="text-xs tabular-nums" title={m.design_contrast()}>
                  <span className="sr-only">{m.design_contrast()} </span>
                  {ratio === undefined ? "—" : `${ratio.toFixed(2)}∶1`}
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 font-mono text-xs">
                {[surface, ink].map((name) => (
                  <div key={name} className="flex flex-wrap justify-between gap-x-1 wrap-anywhere">
                    <code>--{name}</code>
                    <span>{colors[name] || "—"}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3 @3xl/page:grid-cols-4">
        {tokens.map((name) => (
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
    </Section>
  );
}
