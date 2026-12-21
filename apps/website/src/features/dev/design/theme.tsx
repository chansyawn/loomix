import { SproutIcon } from "lucide-react";
import { appArtwork } from "@/features/site-shell/app-artwork";
import { AppIcon } from "@/features/site-shell/app-icon";
import { SiteMark } from "@/features/site-info/site-mark";
import { m } from "@/paraglide/messages.js";
import { Colors } from "./colors";
import { Section } from "./section";

function Journal() {
  const plants = appArtwork("/plants");
  const dishes = appArtwork("/dishes");
  const flowers = appArtwork("/flowers");
  const effects = [
    {
      name: "journal-paper",
      sample: <span className="h-16 w-24 rounded-xl bg-card journal-paper" />,
    },
    {
      name: "journal-marker",
      sample: <span className="journal-marker font-heading text-lg font-bold">{m.nav_home()}</span>,
    },
    {
      name: "journal-stroke",
      sample: (
        <span className="relative isolate px-4 py-2 font-medium">
          <span className="absolute inset-0 -z-10 bg-(--marker) journal-stroke" />
          {m.nav_plants()}
        </span>
      ),
    },
    {
      name: "journal-spot",
      sample: (
        <span className="relative isolate p-3">
          <span className="absolute inset-0 -z-10 bg-(--marker) journal-spot" />
          <SproutIcon aria-hidden="true" />
        </span>
      ),
    },
    {
      name: "journal-pill",
      sample: (
        <span className="relative isolate inline-flex h-8 items-center px-3">
          <span className="absolute inset-0 -z-10 bg-(--control-selected) journal-pill" />
          {m.filter()}
        </span>
      ),
    },
    { name: "journal-sticker", sample: <SiteMark className="size-16" /> },
    {
      name: "journal-sticker-lg",
      sample: plants && (
        <img src={plants.src} alt="" className="size-16 object-contain journal-sticker-lg" />
      ),
    },
    {
      name: "AppIcon",
      sample: dishes && <AppIcon artwork={dishes} className="size-16 border-2" />,
    },
    {
      name: "shadow-paper",
      sample: flowers && <AppIcon artwork={flowers} className="size-16 border-2 shadow-paper" />,
    },
  ];
  return (
    <Section title={m.design_journal()}>
      <div className="grid grid-cols-2 gap-3 @sm/page:grid-cols-3 @5xl/page:grid-cols-9">
        {effects.map(({ name, sample }) => (
          <figure
            key={name}
            className="flex min-w-0 flex-col items-center gap-2 text-center wrap-anywhere"
          >
            <div className="grid min-h-18 place-items-center">{sample}</div>
            <figcaption className="font-mono text-xs text-muted-foreground">{name}</figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

function Typography() {
  const samples = [
    ["font-heading text-3xl font-bold", m.site_name()],
    ["font-heading text-lg font-semibold", m.nav_plants()],
    ["text-sm", m.home_tagline()],
    ["text-xs text-muted-foreground", m.notice_published_at()],
    ["text-sm tabular-nums", "0123456789"],
  ];
  return (
    <Section title={m.design_typography()}>
      <dl className="grid gap-3">
        {samples.map(([style, example]) => (
          <div
            key={style}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 wrap-anywhere"
          >
            <dt className="order-last font-mono text-xs text-muted-foreground">{style}</dt>
            <dd className={style}>{example}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Geometry() {
  const gaps = ["gap-1", "gap-2", "gap-4", "gap-6"];
  const corners = [
    "rounded-sm",
    "rounded-md",
    "rounded-lg",
    "rounded-xl",
    "rounded-2xl",
    "rounded-3xl",
    "rounded-4xl",
  ];
  return (
    <Section title={m.design_geometry()}>
      <div className="flex flex-wrap gap-4">
        {gaps.map((gap) => (
          <div key={gap} className="flex flex-col items-center gap-2">
            <div className={`flex ${gap}`}>
              <span className="h-8 w-4 rounded-sm bg-secondary" />
              <span className="h-8 w-4 rounded-sm bg-secondary" />
            </div>
            <code className="text-xs text-muted-foreground">{gap}</code>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {corners.map((corner) => (
          <div key={corner} className="flex flex-col items-center gap-2">
            <span className={`size-14 bg-muted ring-1 ring-border ring-inset ${corner}`} />
            <code className="text-xs text-muted-foreground">{corner.slice("rounded-".length)}</code>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function Theme() {
  return (
    <>
      <Journal />
      <Colors />
      <div className="grid gap-6 @4xl/page:grid-cols-2">
        <Typography />
        <Geometry />
      </div>
    </>
  );
}
