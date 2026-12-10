#!/usr/bin/env node
// SEO / indexability audit for every URL in the sitemap.
// Usage:
//   node scripts/seo-audit.mjs [baseUrl] [--json out.json] [--strict]
// When baseUrl differs from the production origin (e.g. a local static server),
// sitemap URLs are fetched from baseUrl but validated against the production origin.

const PROD_ORIGIN = "https://pageox.sortstoolstack.in";
const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith("--") && /^https?:/.test(a)) ?? PROD_ORIGIN).replace(/\/$/, "");
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const strict = args.includes("--strict");

const UAS = {
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  googlebotSmartphone:
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  bingbot: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  curl: "curl/8.9.1",
};

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const toLocal = (url) => (base === PROD_ORIGIN ? url : url.replace(PROD_ORIGIN, base));

async function get(url, ua = UAS.googlebot) {
  const res = await fetch(url, { redirect: "manual", headers: { "User-Agent": ua, Accept: "*/*" } });
  const body = await res.text();
  return { status: res.status, headers: res.headers, body };
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ");

function attr(tag, name) {
  const m = tag.match(new RegExp(`${name}=("([^"]*)"|'([^']*)')`, "i"));
  return m ? decode(m[2] ?? m[3]) : null;
}

function metaContent(html, key, value) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if ((attr(tag, key) ?? "").toLowerCase() === value) return attr(tag, "content");
  }
  return null;
}

function visibleText(html) {
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return decode(
    body
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<template\b[\s\S]*?<\/template>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function mainText(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  return main ? visibleText(`<body>${main}</body>`) : visibleText(html);
}

function shingles(text, n = 5) {
  const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  const set = new Set();
  for (let i = 0; i + n <= words.length; i++) set.add(words.slice(i, i + n).join(" "));
  return set;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function normPath(href) {
  try {
    const u = new URL(href, PROD_ORIGIN);
    if (u.origin !== PROD_ORIGIN && u.origin !== base) return null;
    return u.pathname.replace(/\/$/, "") || "/";
  } catch {
    return null;
  }
}

async function auditRobots() {
  const r = await get(`${base}/robots.txt`);
  const out = { status: r.status, contentType: r.headers.get("content-type"), body: r.body };
  if (r.status !== 200) fail(`robots.txt returned ${r.status}`);
  const lines = r.body.split(/\r?\n/).map((l) => l.trim());
  const has = (re) => lines.some((l) => re.test(l));
  if (!has(/^allow:\s*\/$/i)) fail("robots.txt missing 'Allow: /'");
  if (!has(/^disallow:\s*\/api\/$/i)) fail("robots.txt missing 'Disallow: /api/'");
  if (!has(/^disallow:\s*\/admin\/$/i)) fail("robots.txt missing 'Disallow: /admin/'");
  if (has(/^disallow:\s*\/_next/i)) fail("robots.txt blocks /_next/ (render resources)");
  if (!has(new RegExp(`^sitemap:\\s*${PROD_ORIGIN.replace(/\./g, "\\.")}/sitemap\\.xml$`, "i")))
    fail("robots.txt Sitemap directive does not point to production sitemap");
  out.sitemaps = lines.filter((l) => /^sitemap:/i.test(l)).map((l) => l.replace(/^sitemap:\s*/i, ""));
  for (const loc of out.sitemaps) {
    const s = await get(toLocal(loc));
    if (s.status !== 200) fail(`robots.txt references ${loc}, which returns ${s.status}`);
  }
  return out;
}

const SITEMAP_NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const INDEX_PATHS = ["/sitemap.xml", "/sitemap-index.xml"];

/** Fetch one sitemap file for every user agent and validate it as a urlset or sitemapindex. */
async function fetchSitemapFile(path) {
  const name = path.slice(1);
  const userAgents = {};
  const bodies = new Set();
  for (const [ua, header] of Object.entries(UAS)) {
    const r = await get(`${base}${path}`, header);
    userAgents[ua] = r.status;
    bodies.add(r.body);
    if (r.status !== 200) fail(`${name} returned ${r.status} for ${ua}`);
  }
  if (bodies.size > 1) fail(`${name} body differs between user agents`);

  const r = await get(`${base}${path}`);
  const ct = r.headers.get("content-type") ?? "";
  const xml = r.body;
  const file = { path, status: r.status, contentType: ct, bytes: xml.length, userAgents, kind: null, locs: [], entries: [] };
  if (r.status !== 200) return file;
  if (!/^(application|text)\/xml/i.test(ct)) fail(`${name} Content-Type is '${ct}'`);
  if (!xml.startsWith("<?xml")) fail(`${name} missing XML declaration`);
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/.test(xml)) fail(`${name} has unescaped '&'`);

  const isIndex = /<sitemapindex\b/.test(xml);
  const tag = isIndex ? "sitemap" : "url";
  file.kind = isIndex ? "sitemapindex" : /<urlset\b/.test(xml) ? "urlset" : null;
  if (!file.kind) {
    fail(`${name} is neither a <urlset> nor a <sitemapindex>`);
    return file;
  }
  if (!new RegExp(`<${file.kind}[^>]+${SITEMAP_NS.replace(/[./]/g, "\\$&")}`).test(xml))
    fail(`${name} missing sitemaps.org namespace`);
  const opens = (xml.match(new RegExp(`<${tag}>`, "g")) ?? []).length;
  const closes = (xml.match(new RegExp(`</${tag}>`, "g")) ?? []).length;
  if (opens !== closes) fail(`${name} has unbalanced <${tag}> tags`);

  file.entries = [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => ({
    loc: m[1].match(/<loc>([^<]*)<\/loc>/)?.[1]?.trim(),
    lastmod: m[1].match(/<lastmod>([^<]*)<\/lastmod>/)?.[1]?.trim(),
    source: name,
  }));
  for (const e of file.entries) {
    if (!e.loc) fail(`${name}: <${tag}> without <loc>`);
    else if (!e.loc.startsWith(`${PROD_ORIGIN}/`) && e.loc !== PROD_ORIGIN) fail(`${name}: off-domain URL ${e.loc}`);
    if (e.lastmod && Number.isNaN(Date.parse(e.lastmod))) fail(`${name}: invalid lastmod for ${e.loc}`);
  }
  file.locs = file.entries.map((e) => e.loc);
  const dupes = file.locs.filter((l, i) => file.locs.indexOf(l) !== i);
  if (dupes.length) fail(`${name}: duplicate entries ${dupes.join(", ")}`);
  if (file.entries.length === 0) fail(`${name} is empty`);
  if (file.entries.length > 50000) fail(`${name} exceeds 50,000 entries`);
  return file;
}

async function auditSitemap() {
  const files = [];
  const indexes = [];
  for (const path of INDEX_PATHS) {
    const file = await fetchSitemapFile(path);
    files.push(file);
    if (file.kind === "sitemapindex") indexes.push(file);
    else if (path === "/sitemap.xml" && file.kind === "urlset") indexes.push(null);
  }
  const main = files[0];
  let entries;
  if (main.kind === "urlset") {
    entries = main.entries;
  } else {
    const childLocs = main.locs;
    for (const idx of indexes.filter(Boolean).slice(1))
      if (idx.locs.join() !== childLocs.join()) fail(`${idx.path.slice(1)} lists different sitemaps than sitemap.xml`);
    entries = [];
    for (const loc of childLocs) {
      const child = await fetchSitemapFile(new URL(loc).pathname);
      files.push(child);
      if (child.kind !== "urlset") fail(`${child.path.slice(1)} referenced by the index is not a <urlset>`);
      entries.push(...child.entries);
      const idxEntry = main.entries.find((e) => e.loc === loc);
      const childMax = child.entries.map((e) => e.lastmod).filter(Boolean).sort().at(-1);
      if (idxEntry?.lastmod && childMax && idxEntry.lastmod !== childMax)
        warn(`sitemap index lastmod for ${child.path.slice(1)} (${idxEntry.lastmod}) != newest child lastmod (${childMax})`);
    }
  }
  const all = entries.map((e) => e.loc);
  for (const loc of new Set(all.filter((l, i) => all.indexOf(l) !== i)))
    fail(`URL listed in more than one sitemap: ${loc} (${entries.filter((e) => e.loc === loc).map((e) => e.source).join(", ")})`);
  return {
    files: files.map((f) => ({ ...f, entries: undefined, locs: undefined, count: f.locs.length })),
    contentType: main.contentType,
    count: entries.length,
    entries,
  };
}

async function auditPage(loc) {
  const url = toLocal(loc);
  const r = await get(url);
  const path = normPath(loc);
  const page = { loc, path, status: r.status, issues: [] };
  const issue = (msg, severe = true) => {
    page.issues.push(msg);
    (severe ? fail : warn)(`${path}: ${msg}`);
  };
  if (r.status >= 300 && r.status < 400) {
    issue(`redirects (${r.status}) to ${r.headers.get("location")}`);
    return page;
  }
  if (r.status !== 200) {
    issue(`HTTP ${r.status}`);
    return page;
  }
  const html = r.body;
  const xRobots = r.headers.get("x-robots-tag");
  if (xRobots && /noindex/i.test(xRobots)) issue(`X-Robots-Tag: ${xRobots}`);

  page.title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  page.description = metaContent(html, "name", "description");
  page.robots = metaContent(html, "name", "robots");
  const canonTag = (html.match(/<link\b[^>]*rel="canonical"[^>]*>/gi) ?? [])[0];
  page.canonical = canonTag ? attr(canonTag, "href") : null;
  page.h1 = (html.match(/<h1\b[\s\S]*?<\/h1>/gi) ?? []).map((h) => visibleText(`<body>${h}</body>`));
  page.text = mainText(html);
  page.words = page.text.split(/\s+/).filter(Boolean).length;
  page.jsonLd = [];
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const items = Array.isArray(data) ? data : data["@graph"] ?? [data];
      for (const it of items) page.jsonLd.push(it["@type"]);
    } catch {
      issue("invalid JSON-LD");
    }
  }
  page.links = [
    ...new Set(
      [...html.matchAll(/<a\b[^>]*href="([^"#]*)[^"]*"/gi)].map((m) => normPath(decode(m[1]))).filter(Boolean),
    ),
  ];

  if (!page.title) issue("missing <title>");
  else if (page.title.length > 65) issue(`title is ${page.title.length} chars (may be truncated)`, false);
  if (!page.description) issue("missing meta description");
  else if (page.description.length < 70 || page.description.length > 170)
    issue(`meta description is ${page.description.length} chars`, false);
  if (page.robots && /noindex/i.test(page.robots)) issue(`meta robots: ${page.robots}`);
  if (!page.canonical) issue("missing canonical");
  else if (page.canonical.replace(/\/$/, "") !== loc.replace(/\/$/, ""))
    issue(`canonical ${page.canonical} != sitemap URL`);
  if (page.h1.length !== 1) issue(`${page.h1.length} <h1> elements`, page.h1.length === 0);
  if (page.words < 250) issue(`thin server-rendered main content (${page.words} words)`, false);
  if (!page.jsonLd.length) issue("no structured data", false);
  return page;
}

async function main() {
  console.log(`Auditing ${base} (validated against ${PROD_ORIGIN})\n`);
  const robots = await auditRobots();
  const sitemap = await auditSitemap();
  const pages = [];
  for (const e of sitemap.entries) if (e.loc) pages.push({ sitemap: e.source, ...(await auditPage(e.loc)) });

  // Cross-page checks.
  const ok = pages.filter((p) => p.status === 200);
  const by = (key) => {
    const map = new Map();
    for (const p of ok) if (p[key]) map.set(p[key], [...(map.get(p[key]) ?? []), p.path]);
    return [...map.values()].filter((v) => v.length > 1);
  };
  for (const group of by("title")) fail(`duplicate title: ${group.join(", ")}`);
  for (const group of by("description")) fail(`duplicate meta description: ${group.join(", ")}`);

  const sitemapPaths = new Set(ok.map((p) => p.path));
  const inlinks = new Map([...sitemapPaths].map((p) => [p, 0]));
  const discovered = new Set();
  for (const p of ok)
    for (const l of p.links) {
      if (l === p.path) continue;
      if (inlinks.has(l)) inlinks.set(l, inlinks.get(l) + 1);
      else if (!l.startsWith("/_next") && !/\.\w{2,4}$/.test(l)) discovered.add(l);
    }
  for (const p of ok) {
    p.inlinks = inlinks.get(p.path);
    if (p.path !== "/" && p.inlinks < 2) {
      p.issues.push(`only ${p.inlinks} internal links point here`);
      warn(`${p.path}: only ${p.inlinks} internal links point here`);
    }
  }
  const notInSitemap = [];
  for (const l of discovered) {
    const r = await get(toLocal(`${PROD_ORIGIN}${l}`));
    notInSitemap.push({ path: l, status: r.status, location: r.headers.get("location") });
  }

  const shingleMap = new Map(ok.map((p) => [p.path, shingles(p.text)]));
  const similar = [];
  for (let i = 0; i < ok.length; i++)
    for (let j = i + 1; j < ok.length; j++) {
      const s = jaccard(shingleMap.get(ok[i].path), shingleMap.get(ok[j].path));
      if (s >= 0.5) {
        similar.push({ a: ok[i].path, b: ok[j].path, similarity: Number(s.toFixed(2)) });
        warn(`near-duplicate main content (${(s * 100).toFixed(0)}%): ${ok[i].path} vs ${ok[j].path}`);
      }
    }

  console.log("robots.txt:", robots.status, robots.contentType);
  console.log("robots.txt sitemaps:", robots.sitemaps.join(", "));
  console.log(`sitemaps: ${sitemap.count} URLs total`);
  console.table(
    sitemap.files.map((f) => ({
      file: f.path,
      status: f.status,
      contentType: f.contentType,
      kind: f.kind,
      entries: f.count,
      ...f.userAgents,
    })),
  );
  console.table(
    pages.map((p) => ({
      sitemap: p.sitemap,
      path: p.path,
      status: p.status,
      words: p.words,
      h1: p.h1?.length,
      jsonLd: p.jsonLd?.join("+"),
      inlinks: p.inlinks,
      titleLen: p.title?.length,
      descLen: p.description?.length,
    })),
  );
  if (notInSitemap.length) {
    console.log("Internal URLs linked from pages but not in sitemap:");
    console.table(notInSitemap);
  }
  console.log(`\nErrors (${errors.length}):`);
  for (const e of errors) console.log("  ✗", e);
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log("  !", w);

  if (jsonOut) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(
      jsonOut,
      JSON.stringify(
        {
          base,
          robots,
          sitemap: { ...sitemap, entries: undefined },
          pages: pages.map((p) => ({ ...p, text: undefined })),
          notInSitemap,
          similar,
          errors,
          warnings,
        },
        null,
        2,
      ),
    );
  }
  process.exitCode = errors.length || (strict && warnings.length) ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
