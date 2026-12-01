// # Exercise the Chinese interface with the same route keys and stored values as the original release.
import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspace } from "../dist/js/model.js";
import { NAV, options, renderPage, shell } from "../dist/js/views.js";

test("every workspace route renders a Chinese heading with its original navigation link", () => {
  for (const demo of [false, true]) {
    const data = createWorkspace(demo);
    for (const [page, label] of NAV) {
      const state = {
        mode: demo ? "demo" : "personal",
        page,
        today: "2026-12-01",
        now: Date.parse("2026-12-01T04:01:00Z"),
        calendarMonth: "2026-12",
        calendarView: "month",
        filters: {},
        crmQ: "",
        crmView: "board",
        focusTab: "today",
        sortKey: "priority",
        sortDir: "asc",
      };
      const body = renderPage(data, state);
      assert.match(label, /\p{Script=Han}/u, page);
      assert.match(body, /<h1[^>]*>[^<]*\p{Script=Han}/u, page);
      assert.doesNotMatch(body, /\b(?:undefined|Invalid Date|NaN)\b/, page);
      assert.ok(shell(data, state, body).includes(`href="#${page}"`), page);
    }
  }
});

test("translated status controls submit the canonical value of an English backup", () => {
  const html = options(["Researching", "Submitted"], "Submitted");
  assert.match(html, /<option value="Submitted" selected>[^<]*\p{Script=Han}/u);
  assert.doesNotMatch(html, />Submitted</);
});
