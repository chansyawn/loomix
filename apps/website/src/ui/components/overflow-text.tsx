import {
  createContext,
  use,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

const InTrigger = createContext(false);
const tooltipClass = "max-w-[min(20rem,var(--available-width))] wrap-anywhere whitespace-normal";

function isClipped(element: Element) {
  return (
    element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight + 1
  );
}

export function OverflowTooltip({ children }: { children: ReactElement }) {
  const [text, setText] = useState("");
  return (
    <Tooltip
      onOpenChange={(open, details) => {
        if (!open) return;
        const labels = details.trigger?.querySelectorAll<HTMLElement>("[data-overflow-text]");
        const values = Array.from(labels ?? [])
          .filter(isClipped)
          .map((label) => label.dataset.overflowText || label.textContent);
        const clipped = [...new Set(values)].join(" · ");
        if (!clipped) details.cancel();
        else setText(clipped);
      }}
    >
      <InTrigger value>
        <TooltipTrigger render={children} />
      </InTrigger>
      <TooltipContent className={tooltipClass}>{text}</TooltipContent>
    </Tooltip>
  );
}

type OverflowTextProps = {
  lines?: 1 | 2;
} & ({ children: string; fullText?: never } | { children: ReactNode; fullText: string });

export function OverflowText({ children, lines = 2, fullText }: OverflowTextProps) {
  const style =
    lines === 1
      ? "block min-w-0 truncate"
      : "line-clamp-2 min-w-0 wrap-anywhere hyphens-auto whitespace-normal";
  if (use(InTrigger)) {
    return (
      <span data-overflow-text={fullText ?? ""} className={style}>
        {children}
      </span>
    );
  }
  return (
    <StandaloneText className={style} fullText={fullText ?? children}>
      {children}
    </StandaloneText>
  );
}

const listeners = new WeakMap<Element, (clipped: boolean) => void>();
let observer: ResizeObserver | undefined;

function StandaloneText({
  children,
  className,
  fullText,
}: {
  children: ReactNode;
  className: string;
  fullText: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [clipped, setClipped] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const label = ref.current;
    if (!label) return;
    observer ??= new ResizeObserver((entries) => {
      for (const { target } of entries) listeners.get(target)?.(isClipped(target));
    });
    listeners.set(label, (next) => {
      setClipped(next);
      if (!next) setOpen(false);
    });
    observer.observe(label);
    return () => {
      observer?.unobserve(label);
      listeners.delete(label);
    };
  }, [children, className, clipped]);

  const label = (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
  if (!clipped) return label;
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        closeOnClick={false}
        onClick={() => setOpen(true)}
        className="block w-full min-w-0 cursor-help rounded-sm [text-align:inherit] focus-visible:control-focus"
      >
        {label}
      </TooltipTrigger>
      <TooltipContent className={tooltipClass}>{fullText}</TooltipContent>
    </Tooltip>
  );
}
