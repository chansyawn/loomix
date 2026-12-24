import { Link } from "@tanstack/react-router";
import { ScanIcon } from "lucide-react";
import { useState } from "react";
import { TagLink } from "@/features/entry-relations/links";
import { omnidexNavigation } from "@/features/omnidex/list-navigation";
import { appArtwork } from "@/features/site-shell/app-artwork";
import mapStyles from "@/features/starsea/map.module.css";
import { m } from "@/paraglide/messages.js";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import { ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
import { useZoomViewport } from "@/features/wiki-pages/use-zoom-viewport";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { ZoomControls } from "@/ui/components/zoom-controls";

function ZoomExample() {
  const { viewportProps, stageRef, zoom, controls, reset } = useZoomViewport({
    id: "design-zoom",
    min: 1,
    max: 2,
    step: 0.5,
  });
  const artwork = appArtwork("/starsea");
  return (
    <div className={`flex h-44 flex-col rounded-xl p-3 ${mapStyles.sky}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate type-name">{m.starsea_map()}</span>
        <ZoomControls
          label={m.starsea_map()}
          {...controls}
          fit={{
            label: m.map_fit(),
            icon: <ScanIcon aria-hidden />,
            onClick: zoom > 1 ? reset : undefined,
          }}
        />
      </div>
      <div
        {...viewportProps}
        role="region"
        aria-label={m.starsea_map()}
        className="grid min-h-0 flex-1 overflow-auto"
      >
        <div className="grid min-h-full w-max min-w-full place-items-center">
          <div ref={stageRef} className="aspect-square" style={{ width: `${6 * zoom}rem` }}>
            {artwork && <img src={artwork.src} alt="" className="size-full object-contain" />}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ScrollExamples() {
  const { title, items } = omnidexNavigation;
  const [category, setCategory] = useState("");
  return (
    <>
      <div className="flex max-w-64 flex-col gap-3">
        <ScrollStrip label={title} tabIndex={0} className="-mx-1">
          <div className="items-center gap-2">
            {items.map(({ to, title }) => (
              <TagLink key={to} name={title} destination={{ to }} />
            ))}
          </div>
        </ScrollStrip>
        <ListChoiceToggle
          label={title}
          allLabel={items[0].title}
          options={items.slice(1).map(({ to, title }) => ({ value: to, label: title }))}
          value={category}
          onChange={setCategory}
        />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 @xl/page:grid-cols-2 @4xl/page:grid-cols-3">
        <ScrollableMenu label={title} className="max-h-44">
          <div className="flex flex-col">
            {items.map(({ to, title }) => (
              <Link
                key={to}
                to={to}
                className="control-row rounded-lg p-2 type-body focus-visible:control-focus-inset"
              >
                {title}
              </Link>
            ))}
          </div>
        </ScrollableMenu>
        <div data-sidebar="sidebar" className="flex h-44 flex-col rounded-xl px-2 pt-2">
          <ScrollableMenu arrows data-sidebar="content" className="flex-1" label={title}>
            <div data-sidebar="group">
              {items.map(({ to, title, icon: Icon }) => (
                <Link key={to} to={to} data-sidebar="menu-button">
                  <Icon aria-hidden="true" className="shrink-0" strokeWidth={2.3} />
                  <span className="truncate">{title}</span>
                </Link>
              ))}
            </div>
          </ScrollableMenu>
        </div>
        <ZoomExample />
      </div>
    </>
  );
}
