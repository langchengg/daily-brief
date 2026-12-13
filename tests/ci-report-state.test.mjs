import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { plan } from "../scripts/ci-report-state.mjs";

test("London date is generated once; valid archived reports are not regenerated", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "daily-brief-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const d = "2026-12-14";
  assert.equal(plan(root, d, d), "generate");
  assert.throws(() => plan(root, d, "2026-12-13"), /future/);
  assert.throws(() => plan(root, d, "2026-12-15"), /past/);
  assert.throws(() => plan(root, "2026-02-30", d), /Invalid/);
  assert.throws(() => plan(root, "../outside", d), /Invalid/);
  fs.mkdirSync(path.join(root, d));
  fs.writeFileSync(path.join(root, d, d + ".html"), "<!doctype html><html>" + d + "</html>");
  assert.throws(() => plan(root, d, d), /ENOENT/);
  fs.writeFileSync(path.join(root, d, d + ".json"), '{"hero_headline":"Test fixture"}');
  assert.equal(plan(root, d, d), "existing");
  assert.equal(plan(root, d, "2026-12-15"), "existing");
  fs.writeFileSync(path.join(root, d, d + ".html"), "<!doctype html><html>");
  assert.throws(() => plan(root, d, d), /incomplete/);
});
