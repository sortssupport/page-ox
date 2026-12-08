/** Ad placements: src/lib/ads/slots.ts, resolveAdSlotContent and /ads.txt */
import { AD_CLIENT_ID_RE, AD_SLOTS, buildAdsTxt, AD_UNIT_ID_RE, getAdSlotsByPage } from "../src/lib/ads/slots.ts";
import { normalizeAdminConfig, resolveAdSlotContent } from "../src/lib/admin/config.ts";
import { createDefaultAdminConfig } from "../src/lib/admin/defaults.ts";
import { ALL_TOOLS } from "../src/lib/tools.ts";
import { assert, runTests } from "./test-helpers.mjs";

const connected = () => {
  const config = createDefaultAdminConfig();
  config.ads.enabled = true;
  config.ads.adsenseClientId = "ca-pub-1234567890123456";
  config.ads.defaultAdUnitId = "9876543210";
  return config;
};

await runTests("ads", {
    "slot catalogue: unique ids, 3-4 placements on every page, every tool covered": () => {
      const ids = AD_SLOTS.map((s) => s.id);
      assert.equal(new Set(ids).size, ids.length, "slot ids are unique");
      assert.ok(AD_SLOTS.length >= 120, `expected ~130 placements, got ${AD_SLOTS.length}`);
      for (const page of getAdSlotsByPage()) {
        if (page.group === "site") continue;
        assert.ok(page.slots.length >= 3 && page.slots.length <= 4, `${page.page} has ${page.slots.length} slots`);
      }
      for (const tool of ALL_TOOLS) {
        assert.ok(ids.includes(`${tool.id}-below-tool`), `${tool.id} has placements`);
      }
    },

    "resolver: off by default, then AdSense, slot override, custom code": () => {
      const defaults = createDefaultAdminConfig();
      const id = "home-hero-below";
      assert.deepEqual(resolveAdSlotContent(defaults.ads, id), { kind: "none", reason: "ads-off" });

      const config = connected();
      assert.deepEqual(resolveAdSlotContent(config.ads, id), {
        kind: "adsense",
        clientId: "ca-pub-1234567890123456",
        adUnitId: "9876543210",
      });
      const served = AD_SLOTS.filter((s) => resolveAdSlotContent(config.ads, s.id).kind === "adsense");
      assert.equal(served.length, AD_SLOTS.filter((s) => s.enabled).length, "every enabled placement serves once connected");

      config.ads.slots[id].adUnitId = "1111111111";
      assert.equal(resolveAdSlotContent(config.ads, id).adUnitId, "1111111111");
      config.ads.slots[id].code = "<div>custom</div>";
      assert.deepEqual(resolveAdSlotContent(config.ads, id), { kind: "code", code: "<div>custom</div>" });
      config.ads.slots[id].enabled = false;
      assert.deepEqual(resolveAdSlotContent(config.ads, id), { kind: "none", reason: "slot-off" });

      const noUnit = connected();
      noUnit.ads.defaultAdUnitId = "";
      assert.deepEqual(resolveAdSlotContent(noUnit.ads, id), { kind: "none", reason: "not-connected" });
      const envClient = connected();
      envClient.ads.adsenseClientId = "";
      assert.equal(resolveAdSlotContent(envClient.ads, id, "ca-pub-5555555555").clientId, "ca-pub-5555555555");
    },

    "normalize keeps ad unit ids and drops unknown slots": () => {
      const raw = connected();
      raw.ads.slots["home-hero-below"].adUnitId = "123456789";
      raw.ads.slots.bogus = { enabled: true, adUnitId: "1", code: "" };
      const config = normalizeAdminConfig(JSON.parse(JSON.stringify(raw)));
      assert.equal(config.ads.defaultAdUnitId, "9876543210");
      assert.equal(config.ads.slots["home-hero-below"].adUnitId, "123456789");
      assert.ok(!("bogus" in config.ads.slots));
      assert.equal(Object.keys(config.ads.slots).length, AD_SLOTS.length);
    },

    "id formats": () => {
      assert.ok(AD_CLIENT_ID_RE.test("ca-pub-1234567890123456"));
      assert.ok(!AD_CLIENT_ID_RE.test("pub-1234567890123456"));
      assert.ok(AD_UNIT_ID_RE.test("1234567890"));
      assert.ok(!AD_UNIT_ID_RE.test("12ab"));
    },

    "ads.txt line": () => {
      assert.equal(buildAdsTxt(""), null);
      assert.equal(buildAdsTxt("pub-123"), null);
      assert.equal(buildAdsTxt(" ca-pub-1234567890123456 "), "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
    },
});
