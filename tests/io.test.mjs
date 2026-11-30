// # Exercise spreadsheet round-trips and reject ambiguous source data.
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseCSV,
  exportCSV,
  inferMapping,
  mapApplicationRows,
  base64Blob,
  blobBase64,
} from "../dist/js/io.js";
test("CSV supports BOM, quoted commas, multiline cells and escaped quotes", () => {
  assert.deepEqual(
    parseCSV(
      '\uFEFFUniversity,Notes\r\n"Example, university","Line one\nHe said ""hello"""',
    ),
    [
      ["University", "Notes"],
      ["Example, university", 'Line one\nHe said "hello"'],
    ],
  );
});
test("CSV detects TSV and semicolon delimiters", () => {
  assert.deepEqual(parseCSV("University\tCountry\nA\tDenmark"), [
    ["University", "Country"],
    ["A", "Denmark"],
  ]);
  assert.deepEqual(parseCSV("University;Country\nA;Canada"), [
    ["University", "Country"],
    ["A", "Canada"],
  ]);
});
test("CSV rejects unclosed quotes", () =>
  assert.throws(() => parseCSV('University\n"Unclosed'), /Unclosed/));
test("exported CSV round-trips text, unicode and multiline notes", () => {
  const input = [
    { university: "示例大学, DEMO", notes: 'A\nB "C"', status: "Researching" },
  ];
  const fields = { university: "University", notes: "Notes", status: "Status" };
  assert.deepEqual(parseCSV(exportCSV(input, fields)), [
    ["University", "Notes", "Status"],
    ["示例大学, DEMO", 'A\nB "C"', "Researching"],
  ]);
});
test("CSV export guards formula-like user values", () => {
  const row = parseCSV(
    exportCSV([{ university: '=HYPERLINK("bad")', notes: "+SUM(1,2)" }], {
      university: "University",
      notes: "Notes",
    }),
  )[1];
  assert.ok(row.every((v) => v.startsWith("'")));
});
test("import maps common English and Chinese header aliases", () => {
  const m = inferMapping([
    "大学",
    "Region",
    "Research area",
    "Program",
    "Application status",
    "截止日期",
  ]);
  assert.equal(m.university, 0);
  assert.equal(m.country, 1);
  assert.equal(m.programme, 3);
  assert.equal(m.deadline, 5);
});
test("import defaults to unverified funding and creates fresh IDs", () => {
  const headers = ["University", "Deadline"],
    rows = mapApplicationRows(
      [
        ["Example DEMO", "2026/12/1"],
        ["Second DEMO", "2027-02-01"],
      ],
      inferMapping(headers),
    );
  assert.equal(rows[0].deadline, "2026-12-01");
  assert.equal(rows[0].fundingCertainty, "Unverified");
  assert.equal(rows[0].status, "Researching");
  assert.notEqual(rows[0].id, rows[1].id);
});
test("import recognises Excel date serials", () => {
  const serial = Math.round(
    (Date.parse("2026-12-01") - Date.UTC(1899, 11, 30)) / 86400000,
  );
  const result = mapApplicationRows([["DEMO", serial]], {
    university: 0,
    deadline: 1,
  });
  assert.equal(result[0].deadline, "2026-12-01");
});
test("import refuses ambiguous day/month dates and missing universities", () => {
  assert.throws(
    () =>
      mapApplicationRows([["DEMO", "01/12/2026"]], {
        university: 0,
        deadline: 1,
      }),
    /Ambiguous/,
  );
  assert.throws(
    () =>
      mapApplicationRows([["", "2026-12-01"]], { university: 0, deadline: 1 }),
    /required/,
  );
});
test("import rejects unknown statuses and priorities", () => {
  assert.throws(
    () =>
      mapApplicationRows([["DEMO", "Guaranteed offer"]], {
        university: 0,
        status: 1,
      }),
    /unknown application status/,
  );
  assert.throws(
    () => mapApplicationRows([["DEMO", "P9"]], { university: 0, priority: 1 }),
    /Priority/,
  );
});
test("file payloads survive a JSON-compatible base64 round trip", async () => {
  const b = new Blob(["A research file\n中文\u0000"], { type: "text/plain" });
  const rebuilt = base64Blob(await blobBase64(b), b.type);
  assert.equal(await rebuilt.text(), await b.text());
  assert.equal(rebuilt.type, b.type);
});
