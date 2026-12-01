// # CSV and XLSX import stay on-device. No spreadsheet service or network is used.
import { zh } from "./i18n.js";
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
  if (quoted) throw new Error("CSV 文件中有未闭合的引号。");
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
    country: ["region", "countryregion", "国家", "地区", "国家/地区"],
    university: ["institution", "school", "大学", "学校", "大学名称"],
    programme: ["program", "项目", "专业"],
    supervisor: ["professor", "pi", "导师", "导师姓名"],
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
        [key, label, zh(label), ...(aliases[key] || [])].some(
          (a) => normalise(a) === normalise(h),
        ),
      ),
    ]),
  );
}
// # Both Chinese labels and legacy English option values import into the same schema.
function matchOption(value, options) {
  const label = value.toLowerCase();
  return options.find(
    (option) => option.toLowerCase() === label || zh(option) === value,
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
  throw new Error(`日期“${s}”无效或含义不明确。请使用 YYYY-MM-DD 格式。`);
}
export function mapApplicationRows(rows, mapping) {
  if (mapping.university < 0) throw new Error("请至少指定对应“院校”的列。");
  if (rows.length > 10000) throw new Error("每次最多导入 10,000 行。");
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
        throw new Error(`第 ${i + 2} 行缺少必填的院校名称。`);
      record.id = uid();
      record.deadline = importDate(record.deadline);
      record.startDate = importDate(record.startDate);
      const status = matchOption(record.status, APP_STATUSES);
      if (record.status && !status)
        throw new Error(`第 ${i + 2} 行的申请状态“${record.status}”无法识别。`);
      record.status = status || "Researching";
      record.priority = record.priority || "P2";
      if (!PRIORITIES.includes(record.priority))
        throw new Error(`第 ${i + 2} 行的优先级只能是 P0、P1、P2 或 P3。`);
      record.fundingCertainty =
        matchOption(record.fundingCertainty, [
          "Unverified",
          "Competitive",
          "Confirmed",
          "Not funded",
        ]) ||
        record.fundingCertainty ||
        "Unverified";
      record.contactStatus =
        matchOption(record.contactStatus, [
          ...APP_STATUSES,
          "Not proceeding",
        ]) || record.contactStatus;
      record.recommendationStatus =
        matchOption(record.recommendationStatus, [
          "Not checked",
          "Pending",
          "Requested",
          "Confirmed",
          "Submitted",
          "Not required",
        ]) || record.recommendationStatus;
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
    throw new Error("不支持此 XLSX 文件。");
  let pos = view.getUint32(end + 16, true),
    count = view.getUint16(end + 10, true),
    total = 0;
  if (count > 5000) throw new Error("此工作簿包含过多压缩条目。");
  const entries = new Map(),
    decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50)
      throw new Error("XLSX 压缩文件已损坏。");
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
      throw new Error("工作簿过大，请改用较小的 CSV 文件。");
    if (offset + 30 > bytes.length)
      throw new Error("工作簿的 ZIP 条目已损坏。");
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
        throw new Error("当前浏览器不支持读取 XLSX，请改用 CSV 文件。");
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
          throw new Error("解压后的工作表过大。");
        }
        chunks.push(value);
      }
      content = new Uint8Array(await new Blob(chunks).arrayBuffer());
    } else throw new Error("不支持工作簿使用的压缩格式，请导出为 CSV 后重试。");
    entries.set(name, decoder.decode(content));
  }
  return entries;
}
export async function readXLSX(buffer) {
  const entries = await unzipEntries(buffer);
  const xml = (text) => {
    const doc = new DOMParser().parseFromString(text || "", "application/xml");
    if (doc.querySelector("parsererror"))
      throw new Error("工作簿的 XML 格式无效。");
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
      "此工作簿使用 1904 日期系统，请导出为 CSV，并将日期写为 YYYY-MM-DD。",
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
            throw new Error("工作表列数过多，请选择列数较少的工作表。");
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
    if (rows.length > 10001) throw new Error("工作表超过 10,000 条记录。");
    return { name: sheet.getAttribute("name"), rows };
  });
}
