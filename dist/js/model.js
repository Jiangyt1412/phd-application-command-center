// # Pure data rules shared by the interface, persistence validation and regression tests.
import { seedLabel, zh } from "./i18n.js";

export const SCHEMA_VERSION = 1;
export const CATEGORIES = [
  "CV",
  "Research Proposals",
  "Supervisor Search",
  "Supervisor Contact",
  "Scholarships",
  "Documents",
  "References",
  "Applications",
];
export const APP_STATUSES = [
  "Researching",
  "Shortlisted",
  "Supervisor identified",
  "Ready to contact",
  "Contacted",
  "Awaiting reply",
  "Positive reply",
  "No reply",
  "Follow-up sent",
  "Application preparing",
  "Submitted",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];
export const CRM_STAGES = [
  "To Research",
  "Ready to Contact",
  "Contacted",
  "Awaiting Reply",
  "Follow-up",
  "Positive",
  "Not Proceeding",
];
export const DOC_STATUSES = [
  "Ready",
  "Needs Update",
  "Missing",
  "Not Required",
];
export const PRIORITIES = ["P0", "P1", "P2", "P3"];
export const PRIORITY_HELP = {
  P0: "Blocks an imminent application",
  P1: "Required for application readiness",
  P2: "Important during November",
  P3: "Later",
};
export const EVENT_TYPES = [
  "Supervisor contact",
  "Application",
  "Scholarship",
  "Referee",
  "Interview",
  "Start date",
];
export const HKPFS_URL =
  "https://cerg1.ugc.edu.hk/hkpfs/Explanatory/Explanatory_Init_App.jsp";
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ??
  `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const validDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value || "") &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
export function todayKey(timezone = "Asia/Shanghai", now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return `${parts.find((p) => p.type === "year").value}-${parts.find((p) => p.type === "month").value}-${parts.find((p) => p.type === "day").value}`;
}
export function dayDiff(date, today) {
  return Math.round(
    (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) /
      86400000,
  );
}
export function addDays(date, days) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function shortDate(date, year = false) {
  return validDate(date)
    ? new Intl.DateTimeFormat("zh-CN", {
        day: "numeric",
        month: "long",
        ...(year ? { year: "numeric" } : {}),
        timeZone: "UTC",
      }).format(new Date(`${date}T12:00:00Z`))
    : "未设置日期";
}
export function urgency(date, today) {
  const d = dayDiff(date, today);
  return d < 0 ? "overdue" : d <= 7 ? "urgent" : d <= 30 ? "soon" : "later";
}
export function relativeDate(date, today) {
  const d = dayDiff(date, today);
  return d < 0
    ? `已逾期 ${Math.abs(d)} 天`
    : d === 0
      ? "今天"
      : d === 1
        ? "明天"
        : `${d} 天后`;
}
export function zonedTimestamp(
  date,
  time = "23:59",
  timezone = "Asia/Shanghai",
) {
  if (!validDate(date)) return NaN;
  const [y, m, d] = date.split("-").map(Number),
    [h, min] = time.split(":").map(Number);
  const desired = Date.UTC(y, m - 1, d, h, min);
  let guess = desired;
  for (let i = 0; i < 3; i++) {
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const v = (name) => Number(p.find((x) => x.type === name).value);
    guess +=
      desired -
      Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"));
  }
  return guess;
}

const sprintPlan = [
  [
    "2026-10-24",
    [
      ["Clean the application database", "Applications"],
      ["Identify Hong Kong priority programmes", "Supervisor Search"],
      ["Verify funding routes", "Scholarships"],
      ["Confirm the academic CV structure", "CV"],
    ],
  ],
  [
    "2026-10-25",
    [
      ["Finalise the academic CV", "CV"],
      ["Build the first supervisor shortlist", "Supervisor Search"],
    ],
  ],
  [
    "2026-10-26",
    [
      ["Research prospective supervisors", "Supervisor Search"],
      ["Identify 10–20 priority contacts", "Supervisor Search"],
    ],
  ],
  [
    "2026-10-27",
    [
      ["Customise the first supervisor emails", "Supervisor Contact"],
      ["Prepare the 1-page research concept", "Research Proposals"],
    ],
  ],
  [
    "2026-10-28",
    [
      ["Send the first outreach batch", "Supervisor Contact"],
      ["Verify programme requirements and English evidence", "Applications"],
    ],
  ],
  [
    "2026-10-29",
    [
      ["Organise four RP master versions", "Research Proposals"],
      ["Contact and confirm referees", "References"],
    ],
  ],
  [
    "2026-10-30",
    [
      ["Create useful application accounts", "Applications"],
      ["Complete the scholarship and deadline checklist", "Scholarships"],
    ],
  ],
  [
    "2026-10-31",
    [
      ["Audit missing documents and publication information", "Documents"],
      ["Follow up urgent supervisor contacts", "Supervisor Contact"],
      ["Prepare the November application plan", "Applications"],
    ],
  ],
  [
    "2026-11-01",
    [
      ["Complete the Application Ready review", "Applications"],
      ["Record every remaining blocker", "Applications"],
    ],
  ],
];
const docNames = [
  "Academic CV",
  "Hohai transcript",
  "Hohai degree certificate",
  "Hohai graduation certificate",
  "Imperial transcript",
  "Imperial degree certificate",
  "English-language evidence",
  "Fuel publication",
  "Personal statement",
  "Research proposals",
  "Passport",
  "Referee information",
  "Writing samples (if required)",
];
function originalWorkspace(isDemo) {
  const data = {
    schemaVersion: SCHEMA_VERSION,
    isDemo,
    settings: {
      targetDate: "2026-11-01",
      timezone: "Asia/Shanghai",
      name: "",
      theme: "light",
      calendarView: "month",
      lastBackup: "",
      demoDate: "",
    },
    tasks: sprintPlan.flatMap(([date, tasks]) =>
      tasks.map(([title, category], i) => ({
        id: uid(),
        title,
        category,
        dueDate: date,
        priority: "P1",
        status: "To do",
        notes: "",
        subtasks: [],
        sprint: true,
        mustDo: i < 3,
      })),
    ),
    applications: [],
    supervisors: [],
    referees: [],
    events: [],
    proposals: [
      "Trustworthy / Transferable Environmental AI",
      "Physics-informed Environmental ML",
      "Uncertainty-aware Environmental Modelling",
      "GeoAI / Multi-source Data Fusion",
    ].map((title, i) => ({
      id: `proposal-${i + 1}`,
      title,
      code: `RP 0${i + 1}`,
      notes: "",
      lastEdited: "",
      versions: ["Master version", "2-page version", "1-page concept note"].map(
        (kind) => ({
          id: uid(),
          kind,
          label: "v1.0",
          status: "Missing",
          fileId: "",
          fileName: "",
          url: "",
          university: "",
          supervisor: "",
          notes: "",
          updatedAt: "",
        }),
      ),
    })),
    documents: docNames.map((title, i) => ({
      id: `document-${i}`,
      title,
      status: "Missing",
      notes: "",
      fileId: "",
      fileName: "",
      url: "",
      updatedAt: "",
    })),
    scholarships: [
      {
        id: "hkpfs-2027",
        scholarship: "Hong Kong PhD Fellowship Scheme",
        university: "RGC · participating Hong Kong universities",
        fundingType: "Competitive fellowship",
        fullTuition: "To verify",
        stipend: "Check official award terms",
        deadline: "2026-12-01",
        deadlineTime: "12:00",
        timezone: "Asia/Hong_Kong",
        separateApplication: "Yes",
        nominationRequired: "Yes",
        status: "Researching",
        officialLink: HKPFS_URL,
        notes:
          "2027/28 INITIAL application: 12:00 noon Hong Kong time. University full applications have their own deadlines. Deadline verified against the RGC guidance on 24 Oct 2026. No award or tuition waiver is assumed.",
        verifiedDate: "2026-10-24",
      },
    ],
  };
  if (!isDemo) return data;
  data.tasks[0].status = "Done";
  data.tasks[3].status = "Done";
  data.tasks[5].status = "Done";
  data.tasks[14].status = "Done";
  data.tasks[2].priority = "P0";
  data.tasks[1].notes =
    "DEMO: compare research fit and the official funding route before shortlisting.";
  data.tasks[1].subtasks = [
    { id: uid(), title: "Check department research themes", done: true },
    { id: uid(), title: "Record the official funding source", done: false },
  ];
  const demoApps = [
    [
      "Northbridge University",
      "Hong Kong",
      "Environmental Data Science",
      "Environmental AI",
      "Dr Avery Chen",
      "Application preparing",
      "P0",
      "2026-12-01",
      "Competitive fellowship",
      "Competitive",
    ],
    [
      "Westhaven Institute",
      "Hong Kong",
      "Civil & Environmental Engineering",
      "Physics-informed ML",
      "Prof Morgan Lee",
      "Shortlisted",
      "P1",
      "2026-12-03",
      "Department studentship",
      "Unverified",
    ],
    [
      "Alderwick University",
      "United Kingdom",
      "Geography & Environment",
      "Uncertainty modelling",
      "Dr Rowan Clarke",
      "Awaiting reply",
      "P1",
      "2026-12-15",
      "Doctoral training award",
      "Competitive",
    ],
    [
      "Nordhaven Technical University",
      "Denmark",
      "Environmental Engineering",
      "GeoAI / data fusion",
      "Prof Alex Lund",
      "Supervisor identified",
      "P2",
      "2027-01-10",
      "Salaried position",
      "Unverified",
    ],
    [
      "Cedarfield University",
      "Canada",
      "Earth & Environmental Sciences",
      "Environmental AI",
      "Dr Taylor Rivers",
      "Researching",
      "P2",
      "2027-01-15",
      "Research assistantship",
      "Unverified",
    ],
    [
      "Southbank Research Institute",
      "Australia",
      "Environmental Systems",
      "Hydrological ML",
      "Prof Jamie Ellis",
      "Shortlisted",
      "P3",
      "2027-03-01",
      "Research scholarship",
      "Competitive",
    ],
  ];
  data.applications = demoApps.map(
    (
      [
        university,
        country,
        department,
        researchArea,
        supervisor,
        status,
        priority,
        deadline,
        funding,
        fundingCertainty,
      ],
      i,
    ) => ({
      id: `demo-app-${i}`,
      university,
      country,
      qsRank: "",
      department,
      programme: "PhD · DEMO programme",
      researchArea,
      supervisor,
      funding,
      fundingCertainty,
      stipend: "DEMO · amount to verify",
      estimatedSavings: "",
      deadline,
      deadlineTime: "",
      timezone: "Asia/Shanghai",
      startDate: i === 3 ? "2027-02-01" : "2027-09-01",
      status,
      contactStatus: i === 2 ? "Awaiting reply" : "Researching",
      rpVersion: `RP 0${(i % 4) + 1} · master v1.0`,
      cvVersion: "Academic CV v2.0",
      recommendationStatus: "Pending",
      priority,
      programmeUrl: "",
      fundingUrl: "",
      supervisorUrl: "",
      notes:
        "DEMO DATA. This institution, person, opportunity and deadline are fictional. Replace with verified research in My workspace.",
    }),
  );
  const names = [
    "Dr Avery Chen",
    "Prof Morgan Lee",
    "Dr Rowan Clarke",
    "Prof Alex Lund",
    "Dr Taylor Rivers",
    "Prof Jamie Ellis",
    "Dr Casey Stone",
    "Prof Sam Park",
  ];
  data.supervisors = names.map((supervisor, i) => ({
    id: `demo-supervisor-${i}`,
    supervisor,
    university: demoApps[i % 6][0],
    department: demoApps[i % 6][2],
    researchTopics: demoApps[i % 6][3],
    researchFit: i % 3 === 0 ? "Strong" : "To assess",
    email: "",
    officialPage: "",
    dateContacted: i === 2 || i === 3 ? "2026-10-23" : "",
    emailVersion: "Outreach v1",
    attachments: "CV, 1-page concept note",
    replyStatus: CRM_STAGES[[1, 0, 3, 4, 0, 1, 5, 2][i]],
    replyDate: i === 6 ? "2026-10-23" : "",
    followUpDate: i === 3 ? "2026-10-27" : "",
    contactDeadline: i < 2 ? "2026-10-28" : "",
    notes: "Fictional DEMO contact. No email has been sent.",
  }));
  data.documents.forEach((d, i) => {
    d.status =
      i < 6 || i === 10 ? "Ready" : i < 10 ? "Needs Update" : "Missing";
    d.notes = "DEMO status only. No file is attached.";
  });
  data.proposals.forEach((p, i) => {
    p.versions[0].status = i === 0 ? "Ready" : "In progress";
    p.versions[1].status = i === 0 ? "In progress" : "Missing";
    p.lastEdited = "2026-10-23";
  });
  data.referees = [
    {
      id: "demo-ref-1",
      name: "Prof Cameron Reed",
      university: "Example university · DEMO",
      email: "",
      relationship: "MSc research supervisor",
      status: "Confirmed",
      deadline: "2026-11-20",
      notes: "Fictional DEMO referee.",
    },
    {
      id: "demo-ref-2",
      name: "Dr Quinn James",
      university: "Example university · DEMO",
      email: "",
      relationship: "Undergraduate supervisor",
      status: "Requested",
      deadline: "2026-11-20",
      notes: "Fictional DEMO referee.",
    },
  ];
  return data;
}

// # Keep editable free text and backup contents intact when displaying an older workspace.
const seedFields = {
  documents: ["title", "notes"],
  proposals: ["title"],
  scholarships: [
    "scholarship",
    "university",
    "fundingType",
    "stipend",
    "notes",
  ],
  applications: [
    "country",
    "department",
    "programme",
    "researchArea",
    "funding",
    "stipend",
    "rpVersion",
    "cvVersion",
    "notes",
  ],
  supervisors: [
    "department",
    "researchTopics",
    "emailVersion",
    "attachments",
    "notes",
  ],
  referees: ["university", "relationship", "notes"],
};

const originalDemo = originalWorkspace(true);
const templates = Object.fromEntries(
  Object.keys(seedFields).map((key) => [
    key,
    new Map(originalDemo[key].map((row) => [row.id, row])),
  ]),
);
const taskTemplates = new Map(
  originalDemo.tasks.map((task) => [task.title, task]),
);

function localizeFields(row, original, fields) {
  if (!original) return row;
  let result = row;
  for (const field of fields) {
    if (row[field] !== original[field]) continue;
    const label = seedLabel(row[field]);
    if (label === row[field]) continue;
    if (result === row) result = { ...row };
    result[field] = label;
  }
  return result;
}

export function localizedWorkspace(data) {
  const display = { ...data };
  for (const [collection, fields] of Object.entries(seedFields)) {
    if (
      !data.isDemo &&
      ["applications", "supervisors", "referees"].includes(collection)
    )
      continue;
    display[collection] = data[collection].map((row) =>
      localizeFields(row, templates[collection].get(row.id), fields),
    );
  }
  display.tasks = data.tasks.map((task) => {
    const original = taskTemplates.get(task.title);
    if (!task.sprint || !original || original.category !== task.category)
      return task;
    const result = localizeFields(
      task,
      original,
      data.isDemo ? ["title", "notes"] : ["title"],
    );
    if (!data.isDemo || !original.subtasks.length) return result;
    return {
      ...result,
      subtasks: task.subtasks.map((subtask) =>
        localizeFields(
          subtask,
          original.subtasks.find((item) => item.title === subtask.title),
          ["title"],
        ),
      ),
    };
  });
  return display;
}

export function createWorkspace(isDemo = false) {
  return localizedWorkspace(originalWorkspace(isDemo));
}

export function readiness(data) {
  // # Readiness measures infrastructure, never the number of applications submitted.
  const groups = Object.fromEntries(CATEGORIES.map((c) => [c, []]));
  for (const t of data.tasks)
    if (t.sprint && groups[t.category])
      groups[t.category].push(t.status === "Done");
  groups.CV.push(
    data.documents.find(
      (d) =>
        d.id === "document-0" ||
        ["Academic CV", seedLabel("Academic CV")].includes(d.title),
    )?.status === "Ready",
  );
  for (const p of data.proposals)
    groups["Research Proposals"].push(
      p.versions.some(
        (v) => v.kind === "Master version" && v.status === "Ready",
      ),
    );
  for (const d of data.documents.filter(
    (d) =>
      !["document-0", "document-9", "document-11"].includes(d.id) &&
      !["Academic CV", "Research proposals", "Referee information"].some(
        (name) => d.title === name || d.title === seedLabel(name),
      ) &&
      d.status !== "Not Required",
  ))
    groups.Documents.push(d.status === "Ready");
  groups.References.push(
    data.referees.length > 0 &&
      data.referees.every((r) => ["Confirmed", "Submitted"].includes(r.status)),
  );
  const rows = CATEGORIES.map((category) => {
    const total = groups[category].length;
    const done = groups[category].filter(Boolean).length;
    return {
      category,
      total,
      done,
      percent: total ? Math.round((done / total) * 100) : 0,
    };
  });
  const total = rows.reduce((n, r) => n + r.total, 0),
    done = rows.reduce((n, r) => n + r.done, 0);
  return {
    rows,
    total,
    done,
    percent: total ? Math.round((done / total) * 100) : 0,
  };
}
export function collectDeadlines(data) {
  const result = data.events.map((e) => ({
    ...e,
    source: "events",
    recordId: e.id,
  }));
  for (const a of data.applications) {
    if (
      a.deadline &&
      !["Submitted", "Offer", "Rejected", "Withdrawn"].includes(a.status)
    )
      result.push({
        id: `app-${a.id}`,
        title: a.university,
        subtitle: a.programme,
        date: a.deadline,
        time: a.deadlineTime,
        timezone: a.timezone,
        type: "Application",
        source: "applications",
        recordId: a.id,
      });
    if (a.startDate && !["Rejected", "Withdrawn"].includes(a.status))
      result.push({
        id: `start-${a.id}`,
        title: `${a.university} · 入学`,
        date: a.startDate,
        type: "Start date",
        source: "applications",
        recordId: a.id,
      });
  }
  for (const s of data.scholarships)
    if (
      s.deadline &&
      !["Submitted", "Awarded", "Rejected", "Withdrawn"].includes(s.status)
    )
      result.push({
        id: `sch-${s.id}`,
        title: s.scholarship,
        subtitle: s.university,
        date: s.deadline,
        time: s.deadlineTime,
        timezone: s.timezone,
        type: "Scholarship",
        source: "scholarships",
        recordId: s.id,
        verifiedDate: s.verifiedDate,
      });
  for (const s of data.supervisors) {
    if (
      s.contactDeadline &&
      ["To Research", "Ready to Contact"].includes(s.replyStatus)
    )
      result.push({
        id: `contact-${s.id}`,
        title: `联系 ${s.supervisor}`,
        subtitle: s.university,
        date: s.contactDeadline,
        type: "Supervisor contact",
        source: "supervisors",
        recordId: s.id,
      });
    if (
      s.followUpDate &&
      ["Contacted", "Awaiting Reply", "Follow-up"].includes(s.replyStatus)
    )
      result.push({
        id: `follow-${s.id}`,
        title: `跟进 ${s.supervisor}`,
        subtitle: s.university,
        date: s.followUpDate,
        type: "Supervisor contact",
        source: "supervisors",
        recordId: s.id,
      });
  }
  for (const r of data.referees)
    if (r.deadline && r.status !== "Submitted")
      result.push({
        id: `ref-${r.id}`,
        title: `${r.name} · 推荐信`,
        date: r.deadline,
        type: "Referee",
        source: "referees",
        recordId: r.id,
      });
  // # Compare actual instants, since the same calendar date may use different timezones.
  const timestamps = new Map();
  const timestamp = (event) => {
    if (!timestamps.has(event))
      timestamps.set(
        event,
        zonedTimestamp(
          event.date,
          event.time || "23:59",
          event.timezone || data.settings.timezone,
        ),
      );
    return timestamps.get(event);
  };
  return result
    .filter((event) => validDate(event.date))
    .sort((a, b) => timestamp(a) - timestamp(b));
}
export function filterApplications(rows, filters = {}) {
  const q = (filters.q || "").toLowerCase();
  return rows.filter(
    (a) =>
      (!q ||
        [
          "university",
          "country",
          "department",
          "programme",
          "researchArea",
          "supervisor",
          "funding",
          "status",
        ].some((k) =>
          (k === "status"
            ? `${a[k] || ""} ${zh(a[k]) || ""}`
            : String(a[k] || "")
          )
            .toLowerCase()
            .includes(q),
        )) &&
      (!filters.country || a.country === filters.country) &&
      (!filters.funding || a.fundingCertainty === filters.funding) &&
      (!filters.status || a.status === filters.status) &&
      (!filters.priority || a.priority === filters.priority) &&
      (!filters.researchArea ||
        String(a.researchArea)
          .toLowerCase()
          .includes(filters.researchArea.toLowerCase())) &&
      (!filters.deadline || (a.deadline && a.deadline <= filters.deadline)),
  );
}
export function sortRows(rows, key, dir = "asc") {
  return [...rows].sort((a, b) => {
    const av = a[key] ?? "",
      bv = b[key] ?? "";
    const value =
      key === "qsRank"
        ? (Number(av) || Infinity) - (Number(bv) || Infinity)
        : String(av).localeCompare(String(bv), "zh-CN", { numeric: true });
    return dir === "asc" ? value : -value;
  });
}

export const RECORD_FIELDS = {
  applications: [
    "id",
    "university",
    "country",
    "qsRank",
    "department",
    "programme",
    "researchArea",
    "supervisor",
    "funding",
    "fundingCertainty",
    "stipend",
    "estimatedSavings",
    "deadline",
    "deadlineTime",
    "timezone",
    "startDate",
    "status",
    "contactStatus",
    "rpVersion",
    "cvVersion",
    "recommendationStatus",
    "priority",
    "programmeUrl",
    "fundingUrl",
    "supervisorUrl",
    "notes",
  ],
  supervisors: [
    "id",
    "supervisor",
    "university",
    "department",
    "researchTopics",
    "researchFit",
    "email",
    "officialPage",
    "dateContacted",
    "emailVersion",
    "attachments",
    "replyStatus",
    "replyDate",
    "followUpDate",
    "contactDeadline",
    "notes",
  ],
  scholarships: [
    "id",
    "scholarship",
    "university",
    "fundingType",
    "fullTuition",
    "stipend",
    "deadline",
    "deadlineTime",
    "timezone",
    "separateApplication",
    "nominationRequired",
    "status",
    "officialLink",
    "notes",
    "verifiedDate",
  ],
  documents: [
    "id",
    "title",
    "status",
    "notes",
    "fileId",
    "fileName",
    "url",
    "updatedAt",
  ],
  referees: [
    "id",
    "name",
    "university",
    "email",
    "relationship",
    "status",
    "deadline",
    "notes",
  ],
  events: ["id", "title", "date", "time", "timezone", "type", "notes"],
};
const collectionLabel = {
  applications: "申请项目",
  supervisors: "导师",
  scholarships: "奖学金",
  documents: "申请材料",
  referees: "推荐人",
  events: "日程",
  tasks: "任务",
  proposals: "研究计划",
};

export function validateWorkspace(input) {
  if (
    !input ||
    typeof input !== "object" ||
    input.schemaVersion !== SCHEMA_VERSION ||
    typeof input.isDemo !== "boolean"
  )
    throw new Error("不支持此备份格式。请选择博士申请工作台的第 1 版备份。");
  const clean = {
    schemaVersion: SCHEMA_VERSION,
    isDemo: input.isDemo,
    settings: {},
  };
  for (const key of [
    "targetDate",
    "timezone",
    "name",
    "theme",
    "calendarView",
    "lastBackup",
    "demoDate",
  ])
    clean.settings[key] = String(input.settings?.[key] ?? "");
  if (!validDate(clean.settings.targetDate))
    throw new Error("申请准备目标日期无效。");
  try {
    new Intl.DateTimeFormat("en", {
      timeZone: clean.settings.timezone,
    }).format();
  } catch {
    throw new Error("工作区时区无效。");
  }
  clean.settings.theme = clean.settings.theme === "dark" ? "dark" : "light";
  if (clean.settings.demoDate && !validDate(clean.settings.demoDate))
    throw new Error("演示工作区的参考日期无效。");
  for (const [collection, fields] of Object.entries(RECORD_FIELDS)) {
    if (!Array.isArray(input[collection]) || input[collection].length > 10000)
      throw new Error(`“${collectionLabel[collection]}”数据集无效。`);
    const ids = new Set();
    clean[collection] = input[collection].map((row) => {
      if (!row || typeof row !== "object" || !row.id || ids.has(String(row.id)))
        throw new Error(
          `“${collectionLabel[collection]}”中有缺失或重复的记录编号。`,
        );
      ids.add(String(row.id));
      return Object.fromEntries(
        fields.map((k) => {
          const v = row[k] ?? "";
          if (typeof v !== "string" || v.length > 100000)
            throw new Error(
              `“${collectionLabel[collection]}”中的字段 ${k} 无效。`,
            );
          return [k, v];
        }),
      );
    });
  }
  for (const key of ["tasks", "proposals"])
    if (!Array.isArray(input[key]) || input[key].length > 10000)
      throw new Error(`“${collectionLabel[key]}”数据集无效。`);
  clean.tasks = input.tasks.map((t) => {
    if (!t.id || typeof t.title !== "string" || !Array.isArray(t.subtasks))
      throw new Error("任务记录无效。");
    return {
      id: String(t.id),
      title: t.title,
      category: CATEGORIES.includes(t.category) ? t.category : "Applications",
      dueDate: String(t.dueDate || ""),
      priority: PRIORITIES.includes(t.priority) ? t.priority : "P2",
      status: ["To do", "In progress", "Waiting", "Blocked", "Done"].includes(
        t.status,
      )
        ? t.status
        : "To do",
      notes: String(t.notes || ""),
      sprint: !!t.sprint,
      mustDo: !!t.mustDo,
      subtasks: t.subtasks.map((s) => ({
        id: String(s.id || uid()),
        title: String(s.title || ""),
        done: !!s.done,
      })),
    };
  });
  clean.proposals = input.proposals.map((p) => {
    if (!p.id || typeof p.title !== "string" || !Array.isArray(p.versions))
      throw new Error("研究计划记录无效。");
    return {
      id: String(p.id),
      title: p.title,
      code: String(p.code || ""),
      notes: String(p.notes || ""),
      lastEdited: String(p.lastEdited || ""),
      versions: p.versions.map((v) =>
        Object.fromEntries(
          [
            "id",
            "kind",
            "label",
            "status",
            "fileId",
            "fileName",
            "url",
            "university",
            "supervisor",
            "notes",
            "updatedAt",
          ].map((k) => [k, String(v[k] || "")]),
        ),
      ),
    };
  });
  for (const key of ["tasks", "proposals"])
    if (new Set(clean[key].map((r) => r.id)).size !== clean[key].length)
      throw new Error(`“${collectionLabel[key]}”中有重复的记录编号。`);
  for (const collection of Object.values(clean).filter(Array.isArray))
    for (const row of collection)
      for (const [key, value] of Object.entries(row)) {
        if (
          [
            "deadline",
            "dueDate",
            "startDate",
            "date",
            "dateContacted",
            "replyDate",
            "followUpDate",
            "contactDeadline",
            "verifiedDate",
          ].includes(key) &&
          value &&
          !validDate(value)
        )
          throw new Error(`字段 ${key} 中的日期无效。`);
        if (
          ["deadlineTime", "time"].includes(key) &&
          value &&
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)
        )
          throw new Error(`字段 ${key} 中的时间无效。`);
        if (key === "timezone" && value) {
          try {
            new Intl.DateTimeFormat("en", { timeZone: value }).format();
          } catch {
            throw new Error("记录的时区无效。");
          }
        }
      }
  return clean;
}
