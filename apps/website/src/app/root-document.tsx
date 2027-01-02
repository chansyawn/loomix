import { HeadContent, Scripts } from "@tanstack/react-router";
import type { PointerEvent, ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { themeModeScript, useThemeSync } from "@/features/theme/theme-mode";
import { appBackgroundColor, appManifestPath } from "@/features/install-app/manifest";
import { dataGuide, site } from "@/features/site-info/site";
import { belowMd, fromMd } from "@/ui/hooks/use-media-query";
import { ImageFilters } from "./image-filters";
import stylesheet from "./styles.css?url";

const initialDisplayScript = `
${themeModeScript}
if (/Mac|iPhone|iPad|iPod/.test(navigator.platform)) document.documentElement.dataset.apple = "";
if (navigator.standalone) document.documentElement.dataset.standalone = "";
`;

export function documentHead(notFound: boolean) {
  return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      {
        title: notFound
          ? m.seo_not_found_title({ message: m.not_found(), site: m.site_name() })
          : m.site_name(),
      },
    ],
    links: [
      ...(!notFound ? [dataGuide] : []),
      { rel: "icon", type: "image/png", href: "/logo.png" },
      { rel: "icon", type: "image/svg+xml", sizes: "any", href: site.logo },
      { rel: "manifest", href: appManifestPath(getLocale()) },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/apple-touch-icon.png" },
      { rel: "stylesheet", href: stylesheet },
    ],
  };
}

function updateTouchPress(event: PointerEvent<HTMLBodyElement>) {
  if (event.pointerType !== "touch" || !(event.target instanceof Element)) return;
  event.target
    .closest("a[href], button[data-touch-feedback]")
    ?.toggleAttribute("data-touch-pressed", event.type === "pointerdown");
}

export function RootDocument({ children }: { children: ReactNode }) {
  useThemeSync();

  return (
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        <HeadContent />
        <meta
          name="theme-color"
          media={belowMd}
          content={appBackgroundColor}
          data-theme-color="--background"
          suppressHydrationWarning
        />
        <meta
          name="theme-color"
          media={fromMd}
          content="#443f39"
          data-theme-color="--cover"
          suppressHydrationWarning
        />
        <script dangerouslySetInnerHTML={{ __html: initialDisplayScript }} />
      </head>
      <body
        className="antialiased"
        onPointerDownCapture={updateTouchPress}
        onPointerUpCapture={updateTouchPress}
        onPointerCancelCapture={updateTouchPress}
      >
        <ImageFilters />
        {children}
        <Scripts />
      </body>
    </html>
  );
}
