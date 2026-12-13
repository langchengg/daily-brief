import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function reportFiles(root, date) {
  const parsed = new Date(date + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed)
      || parsed.toISOString().slice(0, 10) !== date) throw new Error("Invalid report date");
  const dir = path.join(root, date);
  return {
    html: path.join(dir, date + ".html"),
    json: path.join(dir, date + ".json"),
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
  if (fs.existsSync(files.html) || fs.existsSync(files.json)) {
    validate(files, date);
    return "existing";
  }
  if (date !== today) throw new Error("Cannot regenerate past news without a cached report");
  return "generate";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, root, date, today] = process.argv.slice(2);
  if (command === "plan") console.log(plan(root, date, today));
  else if (command === "check") validate(reportFiles(root, date), date);
  else throw new Error("Unknown report state command");
}
