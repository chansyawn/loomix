import { Link } from "@tanstack/react-router";
import { ChevronRightIcon, SproutIcon } from "lucide-react";
import { QuoteTooltip } from "@/features/shops/quote-tooltip";
import { appArtwork } from "@/features/site-shell/app-artwork";
import { AppIcon } from "@/features/site-shell/app-icon";
import { SiteMark } from "@/features/site-info/site-mark";
import mapStyles from "@/features/starsea/map.module.css";
import { m } from "@/paraglide/messages.js";
import { Colors, ControlColors, useColors } from "./colors";
import { DesignSections } from "./section";

function Journal() {
  const plants = appArtwork("/plants");
  const dishes = appArtwork("/dishes");
  const flowers = appArtwork("/flowers");
  const effects = [
    {
      name: "journal-cover",
      sample: <span className="h-16 w-24 rounded-xl journal-cover" />,
    },
    {
      name: "journal-paper",
      sample: (
        <span className="h-16 w-24 rounded-xl bg-background journal-paper ring-1 ring-border" />
      ),
    },
    {
      name: "journal-shape",
      sample: (
        <div className="flex flex-wrap items-center justify-center gap-1 type-name *:[--fill:var(--control-selected)]">
          <span className="journal-shape grid size-8 place-items-center [--shape-radius:50%]">
            <SproutIcon className="size-4" aria-hidden="true" />
          </span>
          <span className="journal-shape px-3 py-1.5 [--shape-radius:1rem]">{m.filter()}</span>
          <span className="journal-shape px-3 py-1 [--shape-radius:var(--radius-sm)]">
            {m.nav_plants()}
          </span>
        </div>
      ),
    },
    {
      name: "journal-stitch",
      sample: <span className="journal-stitch relative h-16 w-24 card-surface" />,
    },
    {
      name: "journal-ink",
      sample: <SproutIcon aria-hidden="true" className="size-8 journal-ink" />,
    },
    { name: "journal-sticker-sm", sample: <SiteMark className="size-16" /> },
    {
      name: "journal-sticker",
      sample: plants && (
        <img src={plants.src} alt="" className="size-16 object-contain journal-sticker" />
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
    {
      name: "drop-shadow-photo",
      sample: (
        <span className="h-14 w-24 drop-shadow-photo">
          <span className="block size-full bg-(--sticker-edge) p-[3px] photo-mask">
            <span className={`block size-full ${mapStyles.sky} photo-mask`} />
          </span>
        </span>
      ),
    },
    {
      name: "tooltip-surface",
      sample: <span className="tooltip-surface px-3 py-1.5 type-caption">{m.filter()}</span>,
    },
    { name: "popup-surface", sample: <span className="h-16 w-24 popup-surface" /> },
    { name: "modal-surface", sample: <span className="h-16 w-24 modal-surface" /> },
    {
      name: "modal-backdrop",
      sample: (
        <span className="grid h-16 w-24 place-items-center rounded-xl bg-card contain-[paint]">
          <SiteMark className="size-10" />
          <span className="modal-backdrop" />
        </span>
      ),
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 @lg/page:grid-cols-3 @2xl/page:grid-cols-5">
      <figure className="col-span-full grid gap-2 text-center wrap-anywhere">
        <div
          aria-hidden="true"
          className="flex flex-wrap items-center justify-evenly gap-4 type-section"
        >
          <div>
            <span className="journal-marker">{m.nav_home()}</span>
          </div>
          <div>
            <span className="journal-marker">{m.home_tagline()}</span>
          </div>
          <div className="max-w-[10em] text-balance">
            <span className="journal-marker">{m.home_tagline()}</span>
          </div>
        </div>
        <figcaption className="font-mono text-xs text-muted-foreground">journal-marker</figcaption>
      </figure>
      {effects.map(({ name, sample }) => (
        <figure
          key={name}
          className="flex min-w-0 flex-col items-center gap-2 text-center wrap-anywhere"
        >
          <div aria-hidden="true" className="grid min-h-18 min-w-0 place-items-center">
            {sample}
          </div>
          <figcaption className="font-mono text-xs text-muted-foreground">{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Typography() {
  const samples = [
    ["type-page", m.site_name()],
    ["type-section", m.nav_plants()],
    ["type-title", m.plant_series()],
    ["type-name", m.seeds()],
    ["type-body", m.home_tagline()],
    ["type-reading", m.notice_data()],
    ["type-caption", m.notice_published_at()],
    ["type-body tabular-nums", "0123456789"],
  ];
  return (
    <dl className="grid items-baseline gap-x-10 gap-y-3 @3xl/page:grid-cols-2">
      {samples.map(([style, example]) => (
        <div
          key={style}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 wrap-anywhere @sm/page:flex-nowrap"
        >
          <dt className="order-last shrink-0 font-mono text-xs text-muted-foreground">{style}</dt>
          <dd className={style}>{example}</dd>
        </div>
      ))}
      <div className="flex flex-wrap items-baseline justify-between gap-2 type-body">
        <dt className="order-last font-mono text-xs text-muted-foreground">inline-link</dt>
        <dd>
          <Link to="/plants" className="inline-link">
            {m.nav_plants()}
          </Link>
        </dd>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 type-body">
        <dt className="order-last font-mono text-xs text-muted-foreground">arrow-link</dt>
        <dd>
          <Link to="/plants" className="arrow-link">
            {m.nav_plants()}
            <ChevronRightIcon aria-hidden />
          </Link>
        </dd>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 type-body">
        <dt className="order-last font-mono text-xs text-muted-foreground">inline-hint</dt>
        <dd>
          <QuoteTooltip
            label={m.price_varies_hint()}
            lines={[m.price_basis(), m.price_dish_formula(), m.price_rounding()]}
          >
            {m.price_varies()}
          </QuoteTooltip>
        </dd>
      </div>
    </dl>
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
  ];
  return (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
      <div className="flex flex-wrap gap-4">
        {gaps.map((gap) => (
          <div key={gap} className="flex flex-col items-center gap-2">
            <div className={`flex ${gap}`}>
              <span className="h-8 w-4 rounded-sm bg-muted" />
              <span className="h-8 w-4 rounded-sm bg-muted" />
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
    </div>
  );
}

export function Theme() {
  const colors = useColors();
  return (
    <DesignSections
      sections={[
        { id: "colors", title: m.design_colors(), content: <Colors colors={colors} /> },
        {
          id: "states",
          title: m.design_control_states(),
          content: <ControlColors colors={colors} />,
        },
        { id: "typography", title: m.design_typography(), content: <Typography /> },
        { id: "geometry", title: m.design_geometry(), content: <Geometry /> },
        { id: "journal", title: m.design_journal(), content: <Journal /> },
      ]}
    />
  );
}
