import assert from "node:assert/strict";
import test from "node:test";

test("a sales video without a detectable embed still gets a transcript and download candidate", async t => {
  const url = "https://www.acquisition.com/salesstart";
  const catalog = "https://cdn.prod.website-files.com/site%2Frscoursedata-1.2.5.js";
  const responses = new Map([
    [url, '<script src="' + catalog + '"></script>'],
    [catalog, "{s:'salesstart',g:'Modules',t:'Sales Strategy',v:'lesson123'};var base='https://fast.vidalytics.com/embeds/account/'"],
  ]);
  t.mock.method(globalThis, "fetch", async target => new Response(responses.get(target), { status: responses.has(target) ? 200 : 404 }));
  let listener, saved;
  const popup = "chrome-extension://test/job.html";
  const tab = { id: 1, title: "Sales Strategy", url };
  globalThis.chrome = {
    runtime: { getURL: () => popup, onMessage: { addListener: fn => { listener = fn; } } },
    tabs: { get: async () => tab, onRemoved: { addListener() {} } },
    scripting: { executeScript: async () => [{ frameId: 0, result: { url, items: [], playable: true } }] },
    storage: { session: { get: async () => ({}), getBytesInUse: async () => 0, set: async value => { saved = value; } } },
  };
  t.after(() => { delete globalThis.chrome; });
  await import("../extension/background.js");
  const reply = await new Promise(resolve => listener({ type: "scan", tabId: 1 }, { url: popup }, resolve));
  assert.deepEqual(reply, { ok: true });
  const [candidate] = saved["tab:1"].candidates;
  assert.equal(candidate.provider, "Vidalytics");
  assert.equal(candidate.url, "https://fast.vidalytics.com/embeds/account/lesson123/player.settings.json");
  assert.equal(candidate.source, url);
});
