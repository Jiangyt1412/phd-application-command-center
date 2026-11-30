// # CSV and XLSX import stay on-device. No spreadsheet service or network is used.
import {
  uid,
  APP_STATUSES,
  PRIORITIES,
  RECORD_FIELDS,
  validDate,
} from "./model.js";
export const APP_HEADERS = {
  university: "University",
  country: "Country",
  qsRank: "QS rank",
  department: "Department",
  programme: "Programme",
  researchArea: "Research area",
  supervisor: "Supervisor",
  funding: "Funding",
  fundingCertainty: "Funding certainty",
  stipend: "Stipend/salary",
  estimatedSavings: "Estimated savings",
  deadline: "Deadline",
  deadlineTime: "Deadline time",
  timezone: "Timezone",
  startDate: "Start date",
  status: "Application status",
  contactStatus: "Supervisor contact status",
  rpVersion: "RP version",
  cvVersion: "CV version",
  recommendationStatus: "Recommendation status",
  priority: "Priority",
  programmeUrl: "Official programme URL",
  fundingUrl: "Funding URL",
  supervisorUrl: "Supervisor URL",
  notes: "Notes",
};
export function parseCSV(text, delimiter) {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/)[0];
  delimiter ||= firstLine.includes("\t")
    ? "\t"
    : firstLine.split(";").length > firstLine.split(",").length
      ? ";"
      : ",";
  const rows = [];
  let row = [],
    field = "",
    quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (quoted || field === "") quoted = !quoted;
      else field += c;
    } else if (c === delimiter && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\r" || c === "\n") && !quoted) {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("Unclosed quote in CSV file.");
  row.push(field);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}
export function exportCSV(records, fields = APP_HEADERS) {
  // # Prefix formula-like cells to prevent execution when a CSV is opened in a spreadsheet.
  const cell = (value) => {
    let s = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return (
    "\uFEFF" +
    [
      Object.values(fields),
      ...records.map((row) => Object.keys(fields).map((k) => row[k])),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
const normalise = (s) =>
  String(s ?? "")
    .replace(/[\s_\-/()]/g, "")
    .toLowerCase();
export function inferMapping(headers) {
  const aliases = {
    country: ["region", "countryregion", "国家", "地区"],
    university: ["institution", "school", "大学", "学校"],
    programme: ["program", "项目", "专业"],
    supervisor: ["professor", "pi", "导师"],
    deadline: ["applicationdeadline", "截止日期"],
    qsRank: ["qsranking", "ranking", "qs"],
    programmeUrl: ["programurl", "url", "officialurl"],
    stipend: ["stipend", "salary"],
    status: ["status"],
    researchArea: ["research", "研究方向"],
  };
  return Object.fromEntries(
    Object.entries(APP_HEADERS).map(([key, label]) => [
      key,
      headers.findIndex((h) =>
        [key, label, ...(aliases[key] || [])].some(
          (a) => normalise(a) === normalise(h),
        ),
      ),
    ]),
  );
}
function importDate(value) {
  if (!value) return "";
  const s = String(value).trim();
  if (validDate(s)) return s;
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(
      Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000,
    );
    return d.toISOString().slice(0, 10);
  }
  const m = s.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/);
  if (m) {
    const result = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    if (validDate(result)) return result;
  }
  throw new Error(`Ambiguous or invalid date “${s}”. Use YYYY-MM-DD.`);
}
export function mapApplicationRows(rows, mapping) {
  if (mapping.university < 0)
    throw new Error("Map at least the University column.");
  if (rows.length > 10000)
    throw new Error("Please import at most 10,000 rows at a time.");
  return rows
    .filter((row) => row.some((v) => String(v).trim()))
    .map((row, i) => {
      const record = Object.fromEntries(
        RECORD_FIELDS.applications.map((k) => [k, ""]),
      );
      for (const key of Object.keys(APP_HEADERS))
        if (mapping[key] >= 0)
          record[key] = String(row[mapping[key]] ?? "").trim();
      if (!record.university)
        throw new Error(`Row ${i + 2}: University is required.`);
      record.id = uid();
      record.deadline = importDate(record.deadline);
      record.startDate = importDate(record.startDate);
      const status = APP_STATUSES.find(
        (s) => s.toLowerCase() === record.status.toLowerCase(),
      );
      if (record.status && !status)
        throw new Error(
          `Row ${i + 2}: unknown application status “${record.status}”.`,
        );
      record.status = status || "Researching";
      record.priority = record.priority || "P2";
      if (!PRIORITIES.includes(record.priority))
        throw new Error(`Row ${i + 2}: Priority must be P0, P1, P2 or P3.`);
      record.fundingCertainty ||= "Unverified";
      record.timezone ||= "Asia/Shanghai";
      return record;
    });
}
export function download(name, content, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export async function blobBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let str = "";
  for (let i = 0; i < bytes.length; i += 8192)
    str += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(str);
}
export function base64Blob(base64, type) {
  const raw = atob(base64);
  return new Blob([Uint8Array.from(raw, (c) => c.charCodeAt(0))], { type });
}

export async function unzipEntries(buffer) {
  // # Read only the OOXML parts needed for sheet values; limit expansion before decompression.
  const bytes = new Uint8Array(buffer),
    view = new DataView(buffer);
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65558) &&
    view.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < Math.max(0, bytes.length - 65558))
    throw new Error("Not a supported XLSX file.");
  let pos = view.getUint32(end + 16, true),
    count = view.getUint16(end + 10, true),
    total = 0;
  if (count > 5000)
    throw new Error("This workbook has too many archive entries.");
  const entries = new Map(),
    decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50)
      throw new Error("Damaged XLSX archive.");
    const method = view.getUint16(pos + 10, true),
      compressed = view.getUint32(pos + 20, true),
      size = view.getUint32(pos + 24, true),
      nameLen = view.getUint16(pos + 28, true),
      extraLen = view.getUint16(pos + 30, true),
      commentLen = view.getUint16(pos + 32, true),
      offset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;
    if (
      !/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(
        name,
      )
    )
      continue;
    total += size;
    if (size > 25000000 || total > 60000000)
      throw new Error("Workbook is too large. Export a smaller CSV instead.");
    if (offset + 30 > bytes.length) throw new Error("Damaged ZIP entry.");
    const start =
      offset +
      30 +
      view.getUint16(offset + 26, true) +
      view.getUint16(offset + 28, true);
    const packed = bytes.slice(start, start + compressed);
    let content;
    if (method === 0) content = packed;
    else if (method === 8) {
      if (typeof DecompressionStream === "undefined")
        throw new Error(
          "XLSX import needs a recent browser. Please use CSV instead.",
        );
      const reader = new Blob([packed])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"))
        .getReader();
      const chunks = [];
      let actual = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        actual += value.length;
        if (actual > 25000000) {
          await reader.cancel();
          throw new Error("Expanded worksheet is too large.");
        }
        chunks.push(value);
      }
      content = new Uint8Array(await new Blob(chunks).arrayBuffer());
    } else
      throw new Error(
        "Unsupported workbook compression. Please export as CSV.",
      );
    entries.set(name, decoder.decode(content));
  }
  return entries;
}
export async function readXLSX(buffer) {
  const entries = await unzipEntries(buffer);
  const xml = (text) => {
    const doc = new DOMParser().parseFromString(text || "", "application/xml");
    if (doc.querySelector("parsererror"))
      throw new Error("Invalid workbook XML.");
    return doc;
  };
  const strings = entries.has("xl/sharedStrings.xml")
    ? [
        ...xml(entries.get("xl/sharedStrings.xml")).getElementsByTagName("si"),
      ].map((si) =>
        [...si.getElementsByTagName("t")].map((t) => t.textContent).join(""),
      )
    : [];
  const workbook = xml(entries.get("xl/workbook.xml")),
    relationships = xml(entries.get("xl/_rels/workbook.xml.rels"));
  if (
    ["1", "true"].includes(
      workbook.querySelector("workbookPr")?.getAttribute("date1904"),
    )
  )
    throw new Error(
      "This workbook uses 1904 dates. Please export as CSV using YYYY-MM-DD.",
    );
  return [...workbook.getElementsByTagName("sheet")].map((sheet) => {
    const rid = sheet.getAttribute("r:id"),
      rel = [...relationships.getElementsByTagName("Relationship")].find(
        (r) => r.getAttribute("Id") === rid,
      );
    const target = rel?.getAttribute("Target") || "";
    const filename = target.startsWith("/")
      ? target.slice(1)
      : `xl/${target.replace(/^\.\//, "")}`;
    if (!entries.has(filename))
      return { name: sheet.getAttribute("name"), rows: [] };
    const rows = [...xml(entries.get(filename)).getElementsByTagName("row")]
      .map((row) => {
        const result = [];
        for (const c of row.getElementsByTagName("c")) {
          const letters = (c.getAttribute("r") || "").match(/^[A-Z]+/)?.[0];
          if (!letters) continue;
          let col = 0;
          for (const letter of letters)
            col = col * 26 + letter.charCodeAt(0) - 64;
          if (col > 500)
            throw new Error(
              "The worksheet is too wide. Select a simpler database sheet.",
            );
          const value = c.getElementsByTagName("v")[0]?.textContent || "";
          result[col - 1] =
            c.getAttribute("t") === "s"
              ? strings[Number(value)] || ""
              : c.getAttribute("t") === "inlineStr"
                ? [...c.getElementsByTagName("t")]
                    .map((t) => t.textContent)
                    .join("")
                : value;
        }
        return Array.from({ length: result.length }, (_, i) => result[i] ?? "");
      })
      .filter((row) => row.some((v) => v !== ""));
    if (rows.length > 10001)
      throw new Error("Worksheet has more than 10,000 records.");
    return { name: sheet.getAttribute("name"), rows };
  });
}
