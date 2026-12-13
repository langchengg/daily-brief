import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function reportFiles(root, date) {
  const parsed = new Date(date + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed)
      || parsed.toISOString().slice(0, 10) !== date) throw new Error("Invalid report date");
  const dir = path.join(root, date);
  return {
    html: path.join(dir, date + ".html"),
    json: path.join(dir, date + ".json"),
    state: path.join(dir, "email-status.txt"),
  };
}

function validate(files, date) {
  const html = fs.readFileSync(files.html, "utf8");
  if (!/^\s*<!doctype html>/i.test(html) || !/<\/html>\s*$/i.test(html) || !html.includes(date)) {
    throw new Error("Report HTML is incomplete or belongs to another date");
  }
  const json = JSON.parse(fs.readFileSync(files.json, "utf8"));
  if (!json || typeof json.hero_headline !== "string" || !json.hero_headline.trim()) {
    throw new Error("Report JSON is incomplete");
  }
}

export function plan(root, date, today) {
  const files = reportFiles(root, date);
  reportFiles(root, today);
  if (date > today) throw new Error("Cannot use a future report date");
  if (![files.html, files.json, files.state].some((file) => fs.existsSync(file))) {
    if (date !== today) throw new Error("Past date has no cached report; cannot regenerate old news");
    return "generate";
  }
  validate(files, date);
  if (!fs.existsSync(files.state)) return "legacy";
  const state = fs.readFileSync(files.state, "utf8").trim();
  if (state === "ready") return "cached";
  if (state === "sent") return "sent";
  if (state === "sending") return "unknown";
  throw new Error("Unrecognized email state");
}

export function transition(root, date, from, to) {
  const files = reportFiles(root, date);
  validate(files, date);
  const current = fs.existsSync(files.state) ? fs.readFileSync(files.state, "utf8").trim() : "new";
  if (current !== from || !["new:ready", "ready:sending", "sending:ready", "sending:sent"].includes(from + ":" + to)) {
    throw new Error("Unexpected notification state transition");
  }
  fs.writeFileSync(files.state, to + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, root, date, first, second] = process.argv.slice(2);
  if (command === "plan") console.log(plan(root, date, first));
  else if (command === "transition") transition(root, date, first, second);
  else throw new Error("Unknown report state command");
}
