import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import test from "node:test";
import { plan, reportFiles, transition } from "../scripts/ci-report-state.mjs";

const date = "2026-12-14";
function fixture(t) {
  const root = fs.mkdtempSync(os.tmpdir() + "/daily-brief-state-");
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function report(root, date) {
  const files = reportFiles(root, date);
  fs.mkdirSync(root + "/" + date);
  fs.writeFileSync(files.html, "<!DOCTYPE html><html><body>" + date + "</body></html>");
  fs.writeFileSync(files.json, JSON.stringify({ hero_headline: "Fixture report" }));
  return files;
}

test("generate once; known pre-acceptance failure reuses the report; acceptance suppresses delivery", (t) => {
  const root = fixture(t);
  assert.equal(plan(root, date, date), "generate");
  report(root, date);
  transition(root, date, "new", "ready");
  assert.equal(plan(root, date, "2026-12-15"), "cached");
  transition(root, date, "ready", "sending");
  assert.equal(plan(root, date, date), "unknown");
  transition(root, date, "sending", "ready");
  assert.equal(plan(root, date, date), "cached");
  transition(root, date, "ready", "sending");
  transition(root, date, "sending", "sent");
  assert.equal(plan(root, date, date), "sent");
  assert.throws(() => transition(root, date, "ready", "sending"), /Unexpected/);
});

test("legacy archives cannot be auto-resubmitted; corrupt or fabricated dates are rejected", (t) => {
  const root = fixture(t);
  const files = report(root, date);
  assert.equal(plan(root, date, date), "legacy");
  assert.throws(() => plan(root, "2026-12-13", date), /no cached/);
  assert.throws(() => plan(root, "2026-12-15", date), /future/);
  for (const d of ["../../outside", "2026-02-30"]) assert.throws(() => reportFiles(root, d), /Invalid/);
  fs.writeFileSync(files.html, "<!doctype html><html>");
  assert.throws(() => plan(root, date, date), /incomplete/);
});
