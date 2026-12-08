/** Admin settings: src/lib/admin/config.ts and the server store in src/lib/server/siteConfig.ts */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  applyBlogUpsert,
  getConfiguredTools,
  getPublishedPosts,
  isAdSlotActive,
  normalizeAdminConfig,
  slugifyTitle,
  toPublicSiteConfig,
} from "../src/lib/admin/config.ts";
import { createDefaultAdminConfig } from "../src/lib/admin/defaults.ts";
import { assert, runTests } from "./test-helpers.mjs";

const dir = mkdtempSync(join(tmpdir(), "pagexo-admin-test-"));
process.env.ADMIN_CONFIG_PATH = join(dir, "nested", "admin-config.json");
// siteConfig.ts imports next/cache; only the uncached read/write functions are exercised here.
const store = await import("../src/lib/server/siteConfig.ts");

const post = (overrides = {}) => ({
  title: "Hello World",
  excerpt: "x",
  content: "y",
  author: "me",
  tags: [],
  published: true,
  ...overrides,
});

try {
  await runTests("admin-config", {
    "normalize fills defaults and drops unknown / malformed entries": () => {
      const config = normalizeAdminConfig({
        tools: { "merge-pdf": { enabled: false }, "not-a-tool": { enabled: true } },
        ads: { enabled: "yes", slots: { bogus: { enabled: true, code: "x" } } },
        homepage: { featuredTools: ["merge-pdf", "nope", 42] },
        blog: { posts: [{ id: 1 }, { ...post(), id: "a", slug: "a", createdAt: "2026-01-01", updatedAt: "2026-01-01" }] },
      });
      assert.equal(config.tools["merge-pdf"].enabled, false);
      assert.equal(config.tools["split-pdf"].enabled, true);
      assert.ok(!("not-a-tool" in config.tools));
      assert.equal(config.ads.enabled, false, "wrong type falls back to default");
      assert.ok(!("bogus" in config.ads.slots));
      assert.deepEqual(config.homepage.featuredTools, ["merge-pdf"]);
      assert.equal(config.blog.posts.length, 1);
      assert.deepEqual(normalizeAdminConfig("garbage"), createDefaultAdminConfig());
    },
    "selectors: enabled tools, ad slots, published posts, public subset": () => {
      const config = createDefaultAdminConfig();
      config.tools["merge-pdf"].enabled = false;
      assert.ok(!getConfiguredTools(config).some((t) => t.id === "merge-pdf"));
      const slotId = Object.keys(config.ads.slots)[0];
      config.ads.slots[slotId].enabled = true;
      assert.equal(isAdSlotActive(config, slotId), false, "master switch off");
      config.ads.enabled = true;
      assert.equal(isAdSlotActive(config, slotId), true);
      const pub = toPublicSiteConfig(config);
      assert.deepEqual(Object.keys(pub).sort(), ["ads", "tools"], "no blog drafts or SEO internals for visitors");
      config.blog.posts.push({ ...post({ published: false }), id: "d", slug: "d", createdAt: "1", updatedAt: "1" });
      assert.equal(getPublishedPosts(config).length, 0);
    },
    "blog upsert: unique slugs, reserved built-in slugs, updates in place": () => {
      const config = createDefaultAdminConfig();
      const opts = (id) => ({ now: "2026-12-08T00:00:00.000Z", newId: id, reservedSlugs: ["taken"] });
      assert.equal(slugifyTitle("  Héllo, Wörld!  "), "hello-world");
      const a = applyBlogUpsert(config, post(), opts("a"));
      const b = applyBlogUpsert(config, post(), opts("b"));
      const c = applyBlogUpsert(config, post({ title: "Taken" }), opts("c"));
      assert.deepEqual([a.slug, b.slug, c.slug], ["hello-world", "hello-world-2", "taken-2"]);
      applyBlogUpsert(config, post({ id: "a", title: "Renamed", published: false }), opts("ignored"));
      assert.equal(config.blog.posts.length, 3);
      assert.equal(config.blog.posts.find((p) => p.id === "a").title, "Renamed");
    },
    "server store: defaults when missing, atomic round trip, survives corruption": async () => {
      assert.deepEqual(await store.readStoredAdminConfig(), createDefaultAdminConfig());
      const config = createDefaultAdminConfig();
      config.ads.enabled = true;
      config.homepage.heroTitle = "Saved on the server";
      const saved = await store.writeAdminConfig(config);
      assert.equal(saved.homepage.heroTitle, "Saved on the server");
      assert.equal((await store.readStoredAdminConfig()).ads.enabled, true);
      assert.match(readFileSync(process.env.ADMIN_CONFIG_PATH, "utf8"), /Saved on the server/);

      // Concurrent writes are serialized; the last one wins and the file stays valid JSON.
      await Promise.all(["one", "two", "three"].map((t) => store.writeAdminConfig({ ...config, homepage: { ...config.homepage, heroTitle: t } })));
      assert.equal((await store.readStoredAdminConfig()).homepage.heroTitle, "three");

      writeFileSync(process.env.ADMIN_CONFIG_PATH, "{ not json");
      const original = console.error;
      console.error = () => {};
      try {
        assert.deepEqual(await store.readStoredAdminConfig(), createDefaultAdminConfig());
      } finally {
        console.error = original;
      }
    },
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
