import { readBounded } from "../extension/core/fetch.js";
import { joinCues } from "../extension/core/transcript.js";
import { httpsUrl, sourceFrom } from "../extension/core/source.js";

// The course shell points to a versioned Webflow catalog. Read only the
// current lesson's data and the provider prefix, without running remote JS.
export async function acquisitionLesson(value, signal) {
  const offers = sourceFrom(value);
  if (offers?.provider === "Acquisition.com") {
    const html = await readBounded(offers.url, signal);
    const id = html.match(/<div\b[^>]*\bid="lesson-video"[^>]*>\s*<mux-player\b[^>]*\bplaceholder="https:\/\/image\.mux\.com\/([\w-]{6,200})\/thumbnail\./i)?.[1];
    if (!id) return null;
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1].split(" - $100M Offers Course")[0];
    return { ...offers, url: "https://stream.mux.com/" + id + ".m3u8", title: joinCues([title]) };
  }
  const page = httpsUrl(value);
  if (!page || !["www.acquisition.com", "acquisition.com"].includes(page.hostname)
      || !/^\/(?:salesstart|sales-[a-z0-9-]+)\/?$/.test(page.pathname)) return null;
  const html = await readBounded("https://www.acquisition.com" + page.pathname, signal);
  // Several modules share the intro's data-lesson attribute. The live player
  // selects the catalog entry by pathname before consulting that attribute.
  const slug = page.pathname.split("/").filter(Boolean)[0];
  const catalog = html.match(/<script\b[^>]*\bsrc=["'](https:\/\/cdn\.prod\.website-files\.com\/[^"'<>\s]*rscoursedata-[\d.]+\.js)["']/i)?.[1];
  if (!catalog) return null;
  const data = await readBounded(catalog, signal);
  const entries = data.matchAll(/\{s:'([a-z0-9-]+)',g:'[^']*',t:'([^']*)',v:'([\w-]+)'\}/g);
  const base = data.match(/'(https:\/\/fast\.vidalytics\.com\/embeds\/[\w-]+\/)'/);
  if (!base) return null;
  for (const [, lesson, title, id] of entries) {
    if (lesson !== slug) continue;
    const source = sourceFrom(base[1] + id + "/player.settings.json");
    if (source) return { ...source, title };
  }
  return null;
}
