// # Test user-visible invariants, timezone boundaries and data isolation without third-party libraries.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorkspace,
  validateWorkspace,
  localizedWorkspace,
  shortDate,
  relativeDate,
  readiness,
  todayKey,
  validDate,
  dayDiff,
  addDays,
  urgency,
  zonedTimestamp,
  collectDeadlines,
  filterApplications,
  sortRows,
  escape,
} from "../dist/js/model.js";
import { readWorkspace, saveWorkspace, PREFIX } from "../dist/js/storage.js";

test("personal workspace starts without fabricated opportunities or contacts", () => {
  const d = createWorkspace();
  assert.equal(d.applications.length, 0);
  assert.equal(d.supervisors.length, 0);
  assert.equal(d.referees.length, 0);
  assert.equal(d.proposals.length, 4);
  assert.equal(d.documents.length, 13);
  assert.equal(d.tasks.length, 21);
  assert.equal(d.scholarships[0].deadline, "2026-12-01");
  assert.equal(d.scholarships[0].deadlineTime, "12:00");
  assert.equal(readiness(d).percent, 0);
});
test("seed workspaces and all required collections survive validation", () => {
  for (const demo of [true, false])
    assert.deepEqual(validateWorkspace(createWorkspace(demo)).schemaVersion, 1);
});
test("demo records are explicitly distinguished from personal research", () => {
  const d = createWorkspace(true);
  assert.ok(d.isDemo);
  assert.ok(d.applications.every((a) => a.notes.includes("演示数据")));
  assert.ok(d.applications.every((a) => !a.programmeUrl));
});
test("readiness measures infrastructure rather than submission status", () => {
  const d = createWorkspace(true),
    before = readiness(d).percent;
  d.applications.forEach((a) => (a.status = "Submitted"));
  assert.equal(readiness(d).percent, before);
  d.tasks.find((t) => t.category === "Scholarships").status = "Done";
  assert.ok(readiness(d).percent > before);
});
test("not-required supporting documents are excluded from denominator", () => {
  const d = createWorkspace();
  const before = readiness(d).total;
  d.documents.find((x) => x.title === "写作样本（如需）").status =
    "Not Required";
  assert.equal(readiness(d).total, before - 1);
});
test("all infrastructure checks can reach 100% without submitting applications", () => {
  const d = createWorkspace();
  d.tasks.forEach((t) => (t.status = "Done"));
  d.documents.forEach((x) => (x.status = "Ready"));
  d.proposals.forEach((p) => (p.versions[0].status = "Ready"));
  d.referees.push({ status: "Confirmed" });
  assert.equal(readiness(d).percent, 100);
  assert.equal(d.applications.length, 0);
});
test("each RP master contributes an independent readiness check", () => {
  const d = createWorkspace();
  d.proposals[0].versions[0].status = "Ready";
  const r = readiness(d).rows.find((r) => r.category === "Research Proposals");
  assert.equal(r.done, 1);
  assert.equal(r.total, 6);
});
test("dates reject impossible days and support leap years", () => {
  assert.ok(validDate("2028-02-29"));
  assert.ok(!validDate("2027-02-29"));
  assert.ok(!validDate("2026-13-01"));
  assert.ok(!validDate("24/10/2026"));
});
test("calendar days remain correct across month and year boundaries", () => {
  assert.equal(dayDiff("2026-11-01", "2026-10-24"), 8);
  assert.equal(dayDiff("2026-12-01", "2026-10-24"), 38);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});
test("urgency uses inclusive 7-day and 30-day boundaries", () => {
  const d = "2026-10-24";
  assert.equal(urgency("2026-10-23", d), "overdue");
  assert.equal(urgency(addDays(d, 7), d), "urgent");
  assert.equal(urgency(addDays(d, 8), d), "soon");
  assert.equal(urgency(addDays(d, 30), d), "soon");
  assert.equal(urgency(addDays(d, 31), d), "later");
});
test("HKPFS deadline is noon Hong Kong time, not midnight", () => {
  assert.equal(
    new Date(
      zonedTimestamp("2026-12-01", "12:00", "Asia/Hong_Kong"),
    ).toISOString(),
    "2026-12-01T04:00:00.000Z",
  );
  assert.ok(
    zonedTimestamp("2026-12-01", "12:00", "Asia/Hong_Kong") <
      Date.parse("2026-12-01T04:01:00Z"),
  );
});
test("record timezones account for daylight saving in London", () => {
  assert.equal(
    new Date(
      zonedTimestamp("2027-06-01", "12:00", "Europe/London"),
    ).toISOString(),
    "2027-06-01T11:00:00.000Z",
  );
  assert.equal(
    new Date(
      zonedTimestamp("2027-01-01", "12:00", "Europe/London"),
    ).toISOString(),
    "2027-01-01T12:00:00.000Z",
  );
});
test("today uses the chosen timezone rather than the execution host", () => {
  assert.equal(
    todayKey("Asia/Shanghai", new Date("2026-10-23T18:00:00Z")),
    "2026-10-24",
  );
  assert.equal(
    todayKey("America/New_York", new Date("2026-10-24T02:00:00Z")),
    "2026-10-23",
  );
});
test("calendar derives deadlines and supports February starts", () => {
  const d = createWorkspace(true),
    events = collectDeadlines(d);
  assert.ok(
    events.some((x) => x.type === "Start date" && x.date === "2027-02-01"),
  );
  assert.ok(events.some((x) => x.type === "Scholarship" && x.time === "12:00"));
  assert.ok(events.some((x) => x.type === "Supervisor contact"));
  assert.ok(events.some((x) => x.type === "Referee"));
});
test("submitted applications leave actionable deadline list while preserving start dates", () => {
  const d = createWorkspace(true);
  d.applications[0].status = "Submitted";
  const events = collectDeadlines(d);
  assert.ok(!events.some((x) => x.id === `app-${d.applications[0].id}`));
  assert.ok(events.some((x) => x.id === `start-${d.applications[0].id}`));
});
test("filters combine university, region, supervisor, funding, research and priority", () => {
  const d = createWorkspace(true);
  assert.equal(
    filterApplications(d.applications, {
      q: "Avery",
      country: "中国香港",
      priority: "P0",
      funding: "Competitive",
      researchArea: "人工智能",
      deadline: "2026-12-02",
    }).length,
    1,
  );
  assert.equal(
    filterApplications(d.applications, { q: "Avery", country: "加拿大" })
      .length,
    0,
  );
});
test("sortable table compares numeric ranks as numbers and does not mutate data", () => {
  const rows = [{ qsRank: "100" }, { qsRank: "9" }, { qsRank: "" }];
  assert.deepEqual(
    sortRows(rows, "qsRank").map((r) => r.qsRank),
    ["9", "100", ""],
  );
  assert.equal(rows[0].qsRank, "100");
});
test("backup validation rejects malformed schemas, duplicate IDs and invalid timezones", () => {
  assert.throws(() => validateWorkspace({ schemaVersion: 99 }));
  const d = createWorkspace();
  d.tasks.push(d.tasks[0]);
  assert.throws(() => validateWorkspace(d), /重复/);
  const z = createWorkspace();
  z.settings.timezone = "Moon/Crater";
  assert.throws(() => validateWorkspace(z), /时区/);
});
test("backup validation rejects invalid source dates instead of silently normalising", () => {
  const d = createWorkspace();
  d.scholarships[0].deadline = "2027-02-30";
  assert.throws(() => validateWorkspace(d), /日期/);
});
test("HTML text is escaped, including user notes and imported content", () => {
  assert.equal(escape("<script>\"&'"), "&lt;script&gt;&quot;&amp;&#39;");
});
test("local persistence isolates demo and personal records across reloads", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const demo = createWorkspace(true),
    personal = createWorkspace();
  demo.tasks[0].title = "persisted demo";
  personal.tasks[0].title = "persisted personal";
  saveWorkspace("demo", demo);
  saveWorkspace("personal", personal);
  assert.equal(readWorkspace("demo").tasks[0].title, "persisted demo");
  assert.equal(readWorkspace("personal").tasks[0].title, "persisted personal");
  store.set(PREFIX + "personal", "{broken");
  assert.throws(() => readWorkspace("personal"), /原始数据已保留/);
  assert.equal(store.get(PREFIX + "personal"), "{broken");
});
test("storage quota errors are visible and do not claim successful saves", () => {
  globalThis.localStorage = {
    setItem: () => {
      throw new Error("QuotaExceeded");
    },
  };
  assert.throws(
    () => saveWorkspace("personal", createWorkspace()),
    /更改未能保存/,
  );
});

// # Reading an English v1 workspace leaves editable content, raw enums and backups intact.
test("legacy starter text displays in Chinese and preserves user edits and readiness", () => {
  const original = createWorkspace(true);
  original.tasks[0].title = "Clean the application database";
  original.documents[0].title = "Academic CV";
  original.documents[0].fileName = "Academic CV";
  original.documents[1].title = "My transcript from Hohai";
  original.proposals[0].title = "My own research direction";
  original.scholarships[0].scholarship = "Hong Kong PhD Fellowship Scheme";
  original.applications[0].country = "Hong Kong";
  original.applications[0].notes = "Keep my note in English";
  original.tasks.push({
    ...original.tasks[0],
    id: "custom-task",
    sprint: false,
  });
  original.applications.push({ ...original.applications[0], id: "custom-app" });
  const backup = JSON.stringify(original);
  const display = localizedWorkspace(validateWorkspace(original));
  assert.equal(display.tasks[0].title, "整理申请项目清单");
  assert.equal(display.tasks.at(-1).title, "Clean the application database");
  assert.equal(display.documents[0].title, "学术简历");
  assert.equal(display.documents[0].fileName, "Academic CV");
  assert.equal(display.documents[1].title, "My transcript from Hohai");
  assert.equal(display.proposals[0].title, "My own research direction");
  assert.match(display.scholarships[0].scholarship, /香港博士研究生奖学金计划/);
  assert.equal(display.applications[0].status, "Application preparing");
  assert.equal(display.applications[0].country, "中国香港");
  assert.equal(display.applications[0].notes, "Keep my note in English");
  assert.equal(display.applications.at(-1).country, "Hong Kong");
  assert.deepEqual(readiness(display), readiness(original));
  assert.equal(JSON.stringify(original), backup);
  assert.equal(
    JSON.stringify(validateWorkspace(original)),
    JSON.stringify(validateWorkspace(JSON.parse(backup))),
  );
});

test("Chinese dates and calendar titles preserve stable event types", () => {
  assert.equal(shortDate("2026-12-01"), "12月1日");
  assert.equal(shortDate("2026-12-01", true), "2026年12月1日");
  assert.equal(relativeDate("2026-12-01", "2026-11-30"), "明天");
  assert.equal(relativeDate("2026-12-01", "2026-12-01"), "今天");
  assert.equal(relativeDate("2026-12-01", "2026-12-02"), "已逾期 1 天");
  const events = collectDeadlines(createWorkspace(true));
  assert.ok(
    events.some(
      (event) => event.type === "Start date" && event.title.endsWith("入学"),
    ),
  );
  assert.ok(
    events.some(
      (event) =>
        event.type === "Supervisor contact" && event.title.startsWith("联系 "),
    ),
  );
});
