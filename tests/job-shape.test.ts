// Every CLI skill prints the same job: src/lib/job.ts is copied into each skill (each is its own package), so the copies
// must not differ. Change one, then copy it to the others.
import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

test("every skill's src/lib/job.ts is the same file", () => {
  const files = readdirSync("skills")
    .map((s) => join("skills", s, "cli", "src", "lib", "job.ts"))
    .filter((f) => existsSync(f));
  expect(files.length).toBeGreaterThan(1);
  const first = readFileSync(files[0]!, "utf8");
  for (const f of files) expect({ f, same: readFileSync(f, "utf8") === first }).toEqual({ f, same: true });
});
