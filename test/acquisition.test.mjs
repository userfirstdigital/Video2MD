import test from "node:test";
import assert from "node:assert/strict";
import { acquisitionLesson } from "../native/acquisition.mjs";
import { vidalyticsMedia } from "../extension/core/vidalytics.js";

test("resolves the selected course lesson and the MP4 published by its player", async t => {
  const origin = "https://www.acquisition.com";
  const catalog = "https://cdn.prod.website-files.com/site%2Frscoursedata-1.2.5.js";
  const embedBase = "https://fast.vidalytics.com/embeds/account/";
  const settings = embedBase + "current/player.settings.json";
  const mp4 = "https://fast.vidalytics.com/video/account/current/video.mp4";
  const pages = new Map([
    [origin + "/sales-training", '<div id="rs-course" data-lesson="salesstart"></div><script src="' + catalog + '"></script>'],
    [catalog, "window.RSC={L:[{s:'salesstart',g:'Modules',t:'Welcome',v:'first'},"
      + "{s:'sales-training',g:'Modules',t:'Training',v:'current'}],vl:function(id){var url='" + embedBase + "'+id+'/';}}"],
    [settings, JSON.stringify({ player: { duration: 900, media: { mp4: { source: mp4 } } } })],
  ]);
  t.mock.method(globalThis, "fetch", async url => {
    assert.ok(pages.has(url), "unexpected request " + url);
    return new Response(pages.get(url));
  });
  const result = await acquisitionLesson(origin + "/sales-training?tracking=1");
  assert.equal(result.url, settings);
  assert.equal(result.title, "Training");
  assert.equal((await vidalyticsMedia(result.url)).url, mp4);
  pages.set(settings, JSON.stringify({ player: { media: { mp4: { source: "https://example.org/video/video.mp4" } } } }));
  await assert.rejects(() => vidalyticsMedia(settings), /no downloadable MP4/);
  pages.set(catalog, "window.RSC={L:[{s:'sales-training',g:'Bonus',t:'Bonus',v:''}]}");
  assert.equal(await acquisitionLesson(origin + "/sales-training"), null);
});

test("reads the Offers lesson’s Mux video and title from its published page", async t => {
  const link = "https://www.acquisition.com/training/offers2";
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, link);
    return new Response('<title>Markets &amp; Pricing - $100M Offers Course - Alex Hormozi</title>'
      + '<div id="lesson-video"><mux-player placeholder="https://image.mux.com/CurrentId123/thumbnail.webp"></mux-player></div>');
  });
  const lesson = await acquisitionLesson(link + "?tracking=1");
  assert.equal(lesson.title, "Markets & Pricing");
  assert.equal(lesson.url, "https://stream.mux.com/CurrentId123.m3u8");
});
