import { locales } from "@/features/localization/locales";
import { expect, test } from "vite-plus/test";
import { sitemapPaths, sitemapResponse } from "./sitemap";

test("lists each public route once using its absolute production URL", async () => {
  const response = sitemapResponse("GET");
  const xml = await response.text();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
  expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  expect(locations).toEqual(
    sitemapPaths.flatMap((path) =>
      locales.map(
        (locale) => `https://loomix.fun/${locale.toLowerCase()}${path === "/" ? "" : path}`,
      ),
    ),
  );
  expect(new Set(locations).size).toBe(sitemapPaths.length * locales.length);
});

test("returns only headers for HEAD", async () => {
  const response = sitemapResponse("HEAD");

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
  expect(await response.text()).toBe("");
});

test("rejects unsupported methods", () => {
  const response = sitemapResponse("POST");

  expect(response.status).toBe(405);
  expect(response.headers.get("allow")).toBe("GET, HEAD");
});
