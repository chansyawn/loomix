import { isPreviewHostname } from "./features/preview/domain";
import { dataGuideHeader } from "./features/site-info/site";

export function withSiteHeaders(request: Request, response: Response): Response {
  const preview = isPreviewHostname(new URL(request.url).hostname);
  const page =
    response.ok && /^text\/html(?:;|$)/i.test(response.headers.get("Content-Type") ?? "");
  if (!preview && !page) return response;
  const result = new Response(response.body, response);
  if (preview) result.headers.set("X-Robots-Tag", "noindex");
  if (page) result.headers.append("Link", dataGuideHeader);
  return result;
}
