export const site = {
  domain: "loomix.fun",
  logo: "/logo.svg",
} as const;

export const dataGuide = {
  href: "/README.md",
  rel: "describedby",
  type: "text/markdown",
  hrefLang: "en",
  title:
    "Loomix data guide for AI agents and developers: multilingual datasets, JSON Schema and download links",
} as const;

export const dataGuideHeader = `<${dataGuide.href}>; rel="${dataGuide.rel}"; type="${dataGuide.type}"; hreflang="${dataGuide.hrefLang}"; title="${dataGuide.title}"`;
