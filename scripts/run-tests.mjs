/**
 * Runs every scripts/test-*.mjs file against the real src/ modules.
 *   npm test                 -> all tests
 *   npm test -- merge split  -> only tests whose file name contains one of the words
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const filters = process.argv.slice(2);
const files = readdirSync(dir)
  .filter((f) => /^test-.*\.mjs$/.test(f) && f !== "test-helpers.mjs")
  .filter((f) => filters.length === 0 || filters.some((word) => f.includes(word)))
  .sort();

let failed = 0;
for (const file of files) {
  console.log(`\n== ${file}`);
  const result = spawnSync(
    process.execPath,
    ["--disable-warning=ExperimentalWarning", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--import", "./scripts/register-ts.mjs", join("scripts", file)],
    { cwd: join(dir, ".."), stdio: "inherit" },
  );
  if (result.status !== 0) failed += 1;
}
console.log(`\n${files.length - failed}/${files.length} test files passed.`);
process.exit(failed === 0 ? 0 : 1);
