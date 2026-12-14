import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const match = html.match(/<script type="module">([\\s\\S]*?)<\\/script>/);
if (!match) throw new Error("index.html must contain one module entry script");

const result = spawnSync(process.execPath, ["--check", "--input-type=module"], {
  input: match[1],
  encoding: "utf8",
});
if (result.status !== 0) {
  process.stderr.write(result.stderr || result.stdout);
  process.exit(result.status ?? 1);
}
process.stdout.write("Browser module syntax check passed.\n");
