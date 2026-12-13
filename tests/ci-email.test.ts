import assert from "node:assert/strict";
import test from "node:test";
import nodemailer from "nodemailer";
import { EmailNotAcceptedError, sendEmail } from "../lib/notify/email";
import { reportDate } from "../lib/utils";
import type { DailyReport } from "../lib/ai/pipeline";

test("CI email requires SMTP and only succeeds with a confirmed accepted recipient", async (t) => {
  const values = { SMTP_HOST: "test.invalid", SMTP_PORT: "465", SMTP_USER: "sender@example.invalid", SMTP_PASS: "fixture-only", NOTIFY_EMAIL_TO: "recipient@example.invalid" };
  const original = Object.fromEntries(Object.keys(values).map((k) => [k, process.env[k]]));
  t.after(() => {
    for (const [k, v] of Object.entries(original)) v === undefined ? delete process.env[k] : process.env[k] = v;
  });
  Object.assign(process.env, values);
  let outcome: { accepted: string[]; rejected: string[] } | Error = { accepted: ["recipient@example.invalid"], rejected: [] };
  let html = "";
  let closes = 0;
  t.mock.method(nodemailer, "createTransport", () => ({
    sendMail: async (message: { attachments: { content: string }[] }) => {
      html = message.attachments[0].content;
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
    close: () => { closes++; },
  }));
  const report = { hero_headline: "Fixture" } as DailyReport;
  const send = () => sendEmail(report, "2026-12-14", "<html>fixture</html>", true);
  await send();
  assert.equal(html, "<html>fixture</html>");
  outcome = { accepted: [], rejected: ["recipient@example.invalid"] };
  await assert.rejects(send, EmailNotAcceptedError);
  outcome = Object.assign(new Error("dummy auth failure"), { code: "EAUTH" });
  await assert.rejects(send, EmailNotAcceptedError);
  outcome = Object.assign(new Error("dummy timeout"), { code: "ETIMEDOUT" });
  await assert.rejects(send, /uncertain/);
  assert.equal(closes, 4);
  delete process.env.SMTP_PASS;
  await assert.rejects(send, EmailNotAcceptedError);
  assert.equal(closes, 4);
});

test("explicit valid report dates survive midnight without re-keying", () => {
  assert.equal(reportDate("2026-12-14"), "2026-12-14");
  assert.throws(() => reportDate("2026-02-30"), /Invalid/);
});
