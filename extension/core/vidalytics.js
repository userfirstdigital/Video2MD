import { readBounded } from "./fetch.js";
import { httpsUrl, sourceFrom } from "./source.js";

export async function vidalyticsMedia(embed, signal) {
  const source = sourceFrom(embed);
  if (source?.provider !== "Vidalytics") throw new Error("Invalid Vidalytics player.");
  const raw = await readBounded(source.url, signal);
  const settings = JSON.parse(raw);
  const url = httpsUrl(settings?.player?.media?.mp4?.source);
  if (url?.hostname !== "fast.vidalytics.com" || !url.pathname.startsWith("/video/") || !url.pathname.endsWith(".mp4")) {
    throw new Error("This player has no downloadable MP4.");
  }
  return { url: url.href, duration: settings.player.duration, title: settings.video?.title };
}
