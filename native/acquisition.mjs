import { readBounded } from "../extension/core/fetch.js";
import { joinCues } from "../extension/core/transcript.js";
import { sourceFrom } from "../extension/core/source.js";
import { salesLesson } from "../extension/core/acquisition.js";

export async function acquisitionLesson(value, signal) {
  const offers = sourceFrom(value);
  if (offers?.provider === "Acquisition.com") {
    const html = await readBounded(offers.url, signal);
    const id = html.match(/<div\b[^>]*\bid="lesson-video"[^>]*>\s*<mux-player\b[^>]*\bplaceholder="https:\/\/image\.mux\.com\/([\w-]{6,200})\/thumbnail\./i)?.[1];
    if (!id) return null;
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1].split(" - $100M Offers Course")[0];
    return { ...offers, url: "https://stream.mux.com/" + id + ".m3u8", title: joinCues([title]) };
  }
  return salesLesson(value, signal);
}
