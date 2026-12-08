/** Ad placements: src/lib/ads/slots.ts, resolveAdSlotContent and /ads.txt */
import {
  AD_CLIENT_ID_RE,
  AD_SLOTS,
  buildAdsTxt,
  AD_UNIT_ID_RE,
  getAdSenseClientId,
  getAdSlotsByPage,
  getEnvAdUnit,
  getEnvAdUnitId,
  IN_FEED_SLOT_IDS,
} from "../src/lib/ads/slots.ts";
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

    "build-time environment IDs configure only supported placements": () => {
      const names = [
        "NEXT_PUBLIC_ADSENSE_CLIENT_ID",
        "NEXT_PUBLIC_ADSENSE_CLIENT",
        "NEXT_PUBLIC_ADSENSE_SLOT_TOP",
        "NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR",
        "NEXT_PUBLIC_ADSENSE_SLOT_BELOW",
        "NEXT_PUBLIC_ADSENSE_SLOT_INFEED",
        "NEXT_PUBLIC_ADSENSE_INFEED_LAYOUT_KEY",
      ];
      const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
      try {
        names.forEach((name) => delete process.env[name]);
        assert.equal(getAdSenseClientId(), "");
        assert.equal(getEnvAdUnitId(AD_SLOTS.find((slot) => slot.id === "tools-top")), "");

        process.env.NEXT_PUBLIC_ADSENSE_CLIENT = "ca-pub-1234567890123456";
        process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP = "1234567890";
        process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR = "2345678901";
        process.env.NEXT_PUBLIC_ADSENSE_SLOT_BELOW = "3456789012";
        assert.equal(getAdSenseClientId(), "ca-pub-1234567890123456");
        assert.equal(getEnvAdUnitId(AD_SLOTS.find((slot) => slot.id === "tools-top")), "1234567890");
        assert.equal(getEnvAdUnitId(AD_SLOTS.find((slot) => slot.id === "merge-pdf-sidebar")), "2345678901");
        assert.equal(getEnvAdUnitId(AD_SLOTS.find((slot) => slot.id === "merge-pdf-below-tool")), "3456789012");
        assert.equal(getEnvAdUnitId(AD_SLOTS.find((slot) => slot.id === "site-footer-top")), "");

        process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID = "invalid";
        assert.equal(getAdSenseClientId(), "");
      } finally {
        names.forEach((name) => {
          if (previous[name] === undefined) delete process.env[name];
          else process.env[name] = previous[name];
        });
      }
    },

    "in-feed unit fills feed placements and every non-sidebar placement": () => {
      const names = [
        "NEXT_PUBLIC_ADSENSE_SLOT_TOP",
        "NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR",
        "NEXT_PUBLIC_ADSENSE_SLOT_BELOW",
        "NEXT_PUBLIC_ADSENSE_SLOT_INFEED",
        "NEXT_PUBLIC_ADSENSE_INFEED_LAYOUT_KEY",
        "NEXT_PUBLIC_ADSENSE_SLOT_MULTIPLEX",
      ];
      const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
      const slot = (id) => AD_SLOTS.find((s) => s.id === id);
      try {
        names.forEach((name) => delete process.env[name]);
        process.env.NEXT_PUBLIC_ADSENSE_SLOT_INFEED = "8062847791";
        assert.equal(getEnvAdUnit(slot("tools-middle")), null, "layout key is required");
        process.env.NEXT_PUBLIC_ADSENSE_INFEED_LAYOUT_KEY = "-ha-f+1v-4r+6l";
        const inFeed = { adUnitId: "8062847791", format: "fluid", layoutKey: "-ha-f+1v-4r+6l" };

        for (const id of IN_FEED_SLOT_IDS) assert.ok(slot(id), `${id} exists`);
        assert.deepEqual(getEnvAdUnit(slot("tools-middle")), inFeed);
        assert.deepEqual(getEnvAdUnit(slot("merge-pdf-below-tool")), inFeed, "fallback when no display unit");
        assert.equal(getEnvAdUnit(slot("merge-pdf-sidebar")), null, "no In-feed ads in the sidebar");
        assert.equal(getEnvAdUnit(slot("site-footer-top")), null, "disabled placements stay empty");
        const filled = AD_SLOTS.filter((s) => getEnvAdUnit(s));
        assert.equal(filled.length, AD_SLOTS.filter((s) => s.enabled && !s.id.endsWith("-sidebar")).length);

        process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP = "1234567890";
        process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR = "2345678901";
        assert.deepEqual(getEnvAdUnit(slot("tools-top")), { adUnitId: "1234567890", format: "auto" });
        assert.deepEqual(getEnvAdUnit(slot("merge-pdf-sidebar")), { adUnitId: "2345678901", format: "auto" });
        assert.deepEqual(getEnvAdUnit(slot("tools-middle")), inFeed, "feed placements keep the In-feed unit");

        process.env.NEXT_PUBLIC_ADSENSE_SLOT_MULTIPLEX = "5548365097";
        const multiplex = { adUnitId: "5548365097", format: "autorelaxed" };
        assert.deepEqual(getEnvAdUnit(slot("merge-pdf-bottom")), multiplex);
        assert.deepEqual(getEnvAdUnit(slot("blog-article-bottom")), multiplex);
        assert.deepEqual(getEnvAdUnit(slot("home-footer-above")), multiplex);
        assert.deepEqual(getEnvAdUnit(slot("tools-middle")), inFeed, "feed placements keep the In-feed unit");
        assert.deepEqual(getEnvAdUnit(slot("merge-pdf-below-tool")), inFeed);
        assert.equal(getEnvAdUnit(slot("site-footer-bottom")), null, "disabled placements stay empty");

        process.env.NEXT_PUBLIC_ADSENSE_INFEED_LAYOUT_KEY = "bad key<script>";
        assert.equal(getEnvAdUnit(slot("tools-middle")), null);
      } finally {
        names.forEach((name) => {
          if (previous[name] === undefined) delete process.env[name];
          else process.env[name] = previous[name];
        });
      }
    },

    "ads.txt line": () => {
      assert.equal(buildAdsTxt(""), null);
      assert.equal(buildAdsTxt("pub-123"), null);
      assert.equal(buildAdsTxt(" ca-pub-1234567890123456 "), "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
    },
});
