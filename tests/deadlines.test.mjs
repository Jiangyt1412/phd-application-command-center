// # Regression coverage for the period after the readiness milestone and exact-time expiry.
import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspace } from "../dist/js/model.js";
import { collectDeadlines } from "../dist/js/model.js";
import {
  deadlinePhase,
  deadlineBadge,
  dashboard,
  calendar,
} from "../dist/js/views.js";
test("HKPFS switches to overdue one minute after noon on its deadline date", () => {
  const d = createWorkspace(),
    event = { date: "2026-12-01", time: "12:00", timezone: "Asia/Hong_Kong" };
  const state = {
    today: "2026-12-01",
    now: Date.parse("2026-12-01T04:01:00Z"),
  };
  assert.equal(deadlinePhase(event, d, state), "overdue");
  assert.match(deadlineBadge(event, d, state), /Overdue/);
  assert.equal(
    deadlinePhase(event, d, {
      ...state,
      now: Date.parse("2026-12-01T03:59:00Z"),
    }),
    "urgent",
  );
});
test("dashboard continues after 1 Nov and shows a closed scholarship accurately", () => {
  const d = createWorkspace(),
    state = {
      today: "2026-12-01",
      now: Date.parse("2026-12-01T04:01:00Z"),
      focusTab: "today",
    };
  const html = dashboard(d, state);
  assert.match(html, /days since target/);
  assert.match(html, /Closed/);
  assert.match(html, /deadline has passed/);
});
test("calendar chips use the exact deadline time for overdue colours", () => {
  const d = createWorkspace(),
    state = {
      today: "2026-12-01",
      now: Date.parse("2026-12-01T04:01:00Z"),
      eventType: "",
      calendarMonth: "2026-12",
      calendarView: "month",
    };
  assert.match(calendar(d, state), /class="calendar-event overdue"/);
});
test("nearest deadlines compare actual instants across different timezones", () => {
  const data = createWorkspace();
  data.events = [
    {
      id: "london",
      title: "Later in real time",
      date: "2026-12-01",
      time: "09:00",
      timezone: "Europe/London",
      type: "Application",
    },
    {
      id: "hk",
      title: "Earlier in real time",
      date: "2026-12-01",
      time: "12:00",
      timezone: "Asia/Hong_Kong",
      type: "Application",
    },
  ];
  const ids = collectDeadlines(data)
    .filter((e) => e.source === "events")
    .map((e) => e.recordId);
  assert.deepEqual(ids, ["hk", "london"]);
});
