import { isPreviewHostname } from "./features/preview/domain";
import { dataGuideHeader } from "./features/site-info/site";

export function withSiteHeaders(request: Request, response: Response): Response {
  const preview = isPreviewHostname(new URL(request.url).hostname);
  const page =
    response.ok && /^text\/html(?:;|$)/i.test(response.headers.get("Content-Type") ?? "");
  if (!preview && !page) return response;
  const result = new Response(response.body, response);
  if (preview) result.headers.set("X-Robots-Tag", "noindex");
  if (page) {
    result.headers.append("Link", dataGuideHeader);
    const ray = request.headers.get("CF-Ray");
    if (ray && /^[\da-f]{16}(?:-[a-z]{3})?$/i.test(ray))
      result.headers.append("Server-Timing", `cf-ray;desc="${ray}"`);
  }
  return result;
}
