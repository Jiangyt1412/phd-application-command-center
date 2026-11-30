// # Application controller: local persistence, accessible dialogs and real edit actions.
import {
  SCHEMA_VERSION,
  CATEGORIES,
  APP_STATUSES,
  CRM_STAGES,
  DOC_STATUSES,
  PRIORITIES,
  PRIORITY_HELP,
  EVENT_TYPES,
  RECORD_FIELDS,
  createWorkspace,
  validateWorkspace,
  readiness,
  collectDeadlines,
  filterApplications,
  sortRows,
  uid,
  todayKey,
  dayDiff,
  addDays,
  shortDate,
  escape as e,
} from "./model.js";
import {
  PREFIX,
  readWorkspace,
  saveWorkspace,
  getFile,
  putFile,
  deleteFile,
  getAllFiles,
  restoreFiles,
  referencedFileIds,
} from "./storage.js";
import {
  APP_HEADERS,
  parseCSV,
  exportCSV,
  inferMapping,
  mapApplicationRows,
  readXLSX,
  download,
  blobBase64,
  base64Blob,
} from "./io.js";
import {
  NAV,
  shell,
  renderPage,
  button,
  options,
  tag,
  statusTag,
  safeUrl,
} from "./views.js";
import { icon as i } from "./icons.js";

const app = document.querySelector("#app"),
  modalRoot = document.querySelector("#modal-root");
let mode = "demo";
try {
  mode =
    localStorage.getItem(PREFIX + "active") === "personal"
      ? "personal"
      : "demo";
} catch {
  /* # Surface storage errors in the workspace rather than crashing. */
}
const state = {
  mode,
  page: NAV.some((n) => n[0] === location.hash.slice(1))
    ? location.hash.slice(1)
    : "dashboard",
  today: "",
  now: Date.now(),
  sidebarOpen: false,
  focusTab: "today",
  filters: {
    q: "",
    country: "",
    funding: "",
    status: "",
    priority: "",
    deadline: "",
    researchArea: "",
  },
  sortKey: "priority",
  sortDir: "asc",
  crmView: "board",
  crmQ: "",
  taskCategory: "",
  docStatus: "",
  eventType: "",
  calendarMonth: "",
  calendarView: "month",
  selectedSprintDate: "",
  storageError: "",
};
let data;
try {
  data = readWorkspace(mode);
  saveWorkspace(mode, data);
} catch (error) {
  data = createWorkspace(mode === "demo");
  state.storageError = error.message;
}
let toastTimer,
  lastFocus,
  pendingFileData,
  importedSheets,
  importedRows,
  dragId;

function updateClock() {
  state.today =
    data.isDemo && data.settings.demoDate
      ? data.settings.demoDate
      : todayKey(data.settings.timezone);
  state.now =
    data.isDemo && data.settings.demoDate
      ? new Date(`${state.today}T00:00:00+08:00`).getTime()
      : Date.now();
  state.calendarMonth ||= state.today.slice(0, 7);
}
function render() {
  updateClock();
  document.documentElement.dataset.theme = data.settings.theme;
  document.title = `${NAV.find((n) => n[0] === state.page)?.[1] || "Overview"} · PhD Workspace`;
  app.innerHTML = shell(data, state, renderPage(data, state));
  bindSettings();
}
function renderMain() {
  const main = document.querySelector("#main");
  if (!main) return render();
  const active = document.activeElement;
  const identity = active?.dataset?.appFilter
    ? `[data-app-filter="${active.dataset.appFilter}"]`
    : active?.dataset?.filter
      ? `[data-filter="${active.dataset.filter}"]`
      : "";
  const start = active?.selectionStart,
    end = active?.selectionEnd,
    scroll = window.scrollY;
  main.innerHTML =
    renderPage(data, state) +
    '<footer class="footer"><span class="flex">' +
    i("lock", 10) +
    'Private by design. Your records stay in this browser.</span><span class="footer-note">A little progress, every day.</span><span>2026 — 27</span></footer>';
  if (identity) {
    const next = main.querySelector(identity);
    next?.focus({ preventScroll: true });
    if (
      typeof next?.setSelectionRange === "function" &&
      typeof start === "number"
    )
      try {
        next.setSelectionRange(start, end);
      } catch {}
  }
  window.scrollTo({ top: scroll });
  bindSettings();
}
function notify(message, error = false) {
  clearTimeout(toastTimer);
  document.querySelector("#toast-root").innerHTML =
    `<div class="toast ${error ? "error" : ""}">${i(error ? "info" : "circleCheck", 16)}<span>${e(message)}</span></div>`;
  toastTimer = setTimeout(
    () => {
      document.querySelector("#toast-root").innerHTML = "";
    },
    error ? 10000 : 4000,
  );
}
function commit(change, message = "Saved to this device") {
  if (state.storageError)
    throw new Error(
      "Resolve the storage error in Data & settings before changing records. Download recovery JSON first if needed.",
    );
  const previous = structuredClone(data);
  try {
    change(data);
    data = validateWorkspace(data);
    saveWorkspace(mode, data);
    render();
    if (message) notify(message);
    return true;
  } catch (error) {
    data = previous;
    throw error;
  }
}
function navigate(page) {
  closeModal();
  state.sidebarOpen = false;
  if (location.hash !== `#${page}`) location.hash = page;
  else {
    state.page = page;
    render();
    window.scrollTo(0, 0);
  }
}
window.addEventListener("hashchange", () => {
  const p = location.hash.slice(1);
  if (NAV.some((n) => n[0] === p)) {
    state.page = p;
    state.sidebarOpen = false;
    render();
    window.scrollTo(0, 0);
  }
});
function switchWorkspace(next) {
  if (!["demo", "personal"].includes(next)) return;
  closeModal();
  mode = next;
  state.mode = next;
  state.storageError = "";
  state.selectedSprintDate = "";
  state.filters = {
    q: "",
    country: "",
    funding: "",
    status: "",
    priority: "",
    deadline: "",
    researchArea: "",
  };
  try {
    data = readWorkspace(mode);
    saveWorkspace(mode, data);
  } catch (error) {
    data = createWorkspace(mode === "demo");
    state.storageError = error.message;
  }
  state.calendarMonth = "";
  render();
  notify(
    next === "personal"
      ? "My workspace · your real research starts here"
      : "Demo workspace · fictional records only",
  );
}
function closeModal() {
  const d = modalRoot.querySelector("dialog");
  d?.close();
  modalRoot.innerHTML = "";
  lastFocus?.focus?.({ preventScroll: true });
}
function modal(
  title,
  body,
  onSubmit,
  {
    wide = false,
    submit = "Save changes",
    destructive = "",
    collection = "",
    recordId = "",
    noActions = false,
  } = {},
) {
  lastFocus = document.activeElement;
  modalRoot.innerHTML = `<dialog class="${wide ? "wide" : ""}" aria-labelledby="modal-title"><div class="modal-header"><h2 id="modal-title">${e(title)}</h2>${button("", "close-modal", 'aria-label="Close dialog"', "icon-btn", "close")}</div><div class="modal-body">${onSubmit ? '<form id="modal-form">' : ""}${body}<div class="error-text hidden" id="modal-error" role="alert"></div>${onSubmit && !noActions ? `<div class="form-actions">${destructive ? button(destructive, "delete-record", `data-collection="${e(collection)}" data-id="${e(recordId)}"`, "btn btn-danger danger-action", "trash") : ""}${button("Cancel", "close-modal", "", "btn")}<button type="submit" class="btn btn-primary">${e(submit)}</button></div>` : ""}${onSubmit ? "</form>" : ""}</div></dialog>`;
  const dialog = modalRoot.querySelector("dialog");
  dialog.showModal();
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeModal();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        closeModal();
    }
  });
  if (onSubmit)
    modalRoot
      .querySelector("#modal-form")
      .addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget,
          submitter = form.querySelector("button[type=submit]");
        if (submitter) {
          submitter.disabled = true;
          submitter.textContent = "Saving…";
        }
        try {
          const result = await onSubmit(new FormData(form), form);
          if (result !== "keep-open") closeModal();
        } catch (error) {
          const el = modalRoot.querySelector("#modal-error");
          if (el) {
            el.textContent = error.message;
            el.classList.remove("hidden");
            el.scrollIntoView({ block: "nearest" });
          } else notify(error.message, true);
          if (submitter) {
            submitter.disabled = false;
            submitter.textContent = submit;
          }
        }
      });
  return dialog;
}
function confirmAction(title, text, action, label = "Confirm", extra = "") {
  modal(
    title,
    `<p class="modal-intro">${e(text)}</p>${extra}`,
    async () => {
      await action();
    },
    { submit: label },
  );
}
function field(
  name,
  label,
  value = "",
  type = "text",
  choices = null,
  required = false,
  full = false,
  help = "",
) {
  let control =
    type === "textarea"
      ? `<textarea name="${name}" aria-label="${e(label)}" ${required ? "required" : ""}>${e(value)}</textarea>`
      : choices
        ? `<select name="${name}" aria-label="${e(label)}" ${required ? "required" : ""}>${options(choices, value)}</select>`
        : `<input type="${type}" name="${name}" aria-label="${e(label)}" value="${e(value)}" ${required ? "required" : ""} ${type === "number" ? 'min="1" step="1"' : ""}>`;
  return `<label class="field ${full ? "full" : ""}"><span>${e(label)}${required ? " *" : ""}</span>${control}${help ? `<small>${e(help)}</small>` : ""}</label>`;
}
const schemas = {
  applications: [
    ["university", "University", "text", null, true],
    ["country", "Country / region"],
    ["qsRank", "QS rank (verified year in notes)", "number"],
    ["department", "Department"],
    ["programme", "Programme"],
    ["researchArea", "Research area"],
    ["supervisor", "Supervisor"],
    ["funding", "Funding route"],
    [
      "fundingCertainty",
      "Funding certainty",
      "select",
      ["Unverified", "Competitive", "Confirmed", "Not funded"],
    ],
    ["stipend", "Stipend / salary (currency & period)"],
    ["estimatedSavings", "Estimated savings (your calculation)"],
    ["deadline", "Application deadline", "date"],
    ["deadlineTime", "Deadline time (optional)", "time"],
    ["timezone", "Deadline timezone (IANA name)"],
    ["startDate", "Start date", "date"],
    ["status", "Application status", "select", APP_STATUSES],
    [
      "contactStatus",
      "Supervisor contact status",
      "select",
      [
        "Researching",
        "Ready to contact",
        "Contacted",
        "Awaiting reply",
        "Positive reply",
        "No reply",
        "Follow-up sent",
        "Not proceeding",
      ],
    ],
    ["rpVersion", "RP version"],
    ["cvVersion", "CV version"],
    [
      "recommendationStatus",
      "Recommendation status",
      "select",
      [
        "Not checked",
        "Pending",
        "Requested",
        "Confirmed",
        "Submitted",
        "Not required",
      ],
    ],
    ["priority", "Priority", "select", PRIORITIES],
    ["programmeUrl", "Official programme URL", "url"],
    ["fundingUrl", "Official funding URL", "url"],
    ["supervisorUrl", "Official supervisor URL", "url"],
    ["notes", "Notes / source checks", "textarea", null, false, true],
  ],
  supervisors: [
    ["supervisor", "Supervisor name", "text", null, true],
    ["university", "University"],
    ["department", "Department"],
    ["researchTopics", "Research topics"],
    [
      "researchFit",
      "Research fit",
      "select",
      ["To assess", "Strong", "Moderate", "Weak"],
    ],
    ["email", "Email", "email"],
    ["officialPage", "Official page", "url"],
    ["contactDeadline", "Initial contact deadline", "date"],
    ["dateContacted", "Date contacted", "date"],
    ["emailVersion", "Email version"],
    ["attachments", "Attachments sent (names / versions)"],
    ["replyStatus", "Contact stage", "select", CRM_STAGES],
    ["replyDate", "Reply date", "date"],
    ["followUpDate", "Follow-up date", "date"],
    ["notes", "Notes", "textarea", null, false, true],
  ],
  scholarships: [
    ["scholarship", "Scholarship name", "text", null, true],
    ["university", "University / awarding body"],
    ["fundingType", "Funding type"],
    [
      "fullTuition",
      "Full tuition?",
      "select",
      ["To verify", "Yes", "No", "Partial"],
    ],
    ["stipend", "Stipend (currency & period)"],
    ["deadline", "Scholarship deadline", "date"],
    ["deadlineTime", "Exact deadline time", "time"],
    ["timezone", "Deadline timezone (IANA name)"],
    [
      "separateApplication",
      "Separate application?",
      "select",
      ["To verify", "Yes", "No"],
    ],
    [
      "nominationRequired",
      "Nomination required?",
      "select",
      ["To verify", "Yes", "No"],
    ],
    [
      "status",
      "Application status",
      "select",
      [
        "Researching",
        "Eligible",
        "Preparing",
        "Nomination requested",
        "Nominated",
        "Submitted",
        "Awarded",
        "Rejected",
        "Withdrawn",
      ],
    ],
    ["officialLink", "Official scholarship URL", "url"],
    ["verifiedDate", "Source last verified", "date"],
    ["notes", "Award terms / notes", "textarea", null, false, true],
  ],
  documents: [
    ["title", "Document name", "text", null, true],
    ["status", "Readiness", "select", DOC_STATUSES],
    ["url", "External file / source URL (optional)", "url", null, false, true],
    ["notes", "Requirements / notes", "textarea", null, false, true],
  ],
  referees: [
    ["name", "Referee name", "text", null, true],
    ["university", "University / institution"],
    ["email", "Institutional email", "email"],
    ["relationship", "Relationship"],
    [
      "status",
      "Request status",
      "select",
      ["Not contacted", "Requested", "Confirmed", "Submitted", "Declined"],
    ],
    ["deadline", "Reference deadline", "date"],
    ["notes", "Programme requirements / notes", "textarea", null, false, true],
  ],
  events: [
    ["title", "Deadline / event title", "text", null, true],
    ["type", "Event type", "select", EVENT_TYPES],
    ["date", "Date", "date", null, true],
    ["time", "Exact time (optional)", "time"],
    ["timezone", "Timezone (IANA name)"],
    ["notes", "Notes", "textarea", null, false, true],
  ],
};
const collectionNames = {
  applications: "opportunity",
  supervisors: "supervisor",
  scholarships: "scholarship",
  documents: "document",
  referees: "referee",
  events: "deadline",
};
function attachmentField(row) {
  return `<div class="field full"><span>Attach a local file (optional, max 15 MB)</span><input type="file" name="attachment" aria-label="Attach a local file"><small>${row.fileName ? `Current attachment: ${e(row.fileName)}` : "The file is stored in this browser and included in JSON backups."}</small>${row.fileId ? `<label class="checkbox-field"><input type="checkbox" name="removeAttachment">Remove the current attachment</label>` : ""}</div>`;
}
async function prepareAttachment(form, row) {
  const file = form.elements.attachment?.files?.[0];
  if (!file && !form.elements.removeAttachment?.checked)
    return { fileId: row.fileId || "", fileName: row.fileName || "" };
  if (!file) return { fileId: "", fileName: "" };
  if (file.size > 15 * 1024 * 1024)
    throw new Error(
      "Please attach a file smaller than 15 MB, or use an external file URL.",
    );
  const id = `${mode}:${uid()}`;
  await putFile({
    id,
    workspace: mode,
    name: file.name,
    type: file.type || "application/octet-stream",
    blob: file,
    createdAt: new Date().toISOString(),
  });
  return { fileId: id, fileName: file.name };
}
async function removeUnreferencedFile(id) {
  if (id && !referencedFileIds(data).has(id))
    await deleteFile(id).catch(() => {});
}
function recordDialog(collection, id, extra = {}) {
  if (!schemas[collection]) return;
  const existing = data[collection].find((r) => r.id === id);
  const row = existing || {
    timezone: data.settings.timezone,
    status:
      collection === "documents"
        ? "Missing"
        : collection === "referees"
          ? "Not contacted"
          : "Researching",
    priority: "P1",
    fundingCertainty: "Unverified",
    researchFit: "To assess",
    replyStatus: extra.stage || "To Research",
    fullTuition: "To verify",
    separateApplication: "To verify",
    nominationRequired: "To verify",
    recommendationStatus: "Not checked",
    contactStatus: "Researching",
    type: "Application",
    date: extra.date || state.today,
  };
  const body = `${collection === "applications" && data.isDemo ? '<div class="hint-box warning">DEMO workspace. This record will stay separate from My workspace.</div>' : ""}<div class="form-grid">${schemas[collection].map(([key, label, type, choices, required, full]) => field(key, label, row[key] || "", type || "text", choices, required, full)).join("")}${collection === "documents" ? attachmentField(row) : ""}</div>`;
  modal(
    `${existing ? "Edit" : "Add"} ${collectionNames[collection]}`,
    body,
    async (formData, form) => {
      const record = { ...row, id: existing?.id || uid() };
      for (const [key] of schemas[collection])
        record[key] = String(formData.get(key) || "").trim();
      let newAttachment;
      if (collection === "documents") {
        newAttachment = await prepareAttachment(form, row);
        Object.assign(record, newAttachment);
        record.updatedAt = new Date().toISOString();
      }
      try {
        commit((d) => {
          if (existing)
            d[collection] = d[collection].map((r) =>
              r.id === existing.id ? record : r,
            );
          else d[collection].push(record);
        });
      } catch (error) {
        if (newAttachment?.fileId && newAttachment.fileId !== row.fileId)
          await deleteFile(newAttachment.fileId);
        throw error;
      }
      if (collection === "documents") await removeUnreferencedFile(row.fileId);
    },
    {
      wide:
        collection === "applications" ||
        collection === "supervisors" ||
        collection === "scholarships",
      destructive: existing ? "Delete" : "",
      collection,
      recordId: existing?.id || "",
    },
  );
}

function taskDialog(id, extra = {}) {
  const current = data.tasks.find((t) => t.id === id),
    task = current || {
      title: "",
      category: state.taskCategory || "Applications",
      dueDate: extra.date || state.today,
      priority: "P1",
      status: "To do",
      notes: "",
      mustDo: true,
      sprint: !!extra.sprint,
      subtasks: [],
    };
  const subRows = task.subtasks
    .map(
      (sub) =>
        `<div class="subtask-edit-row" data-sub-row="${e(sub.id)}"><input type="checkbox" aria-label="Subtask completed" ${sub.done ? "checked" : ""}><input type="text" aria-label="Subtask title" value="${e(sub.title)}" required>${button("", "remove-subtask-row", 'aria-label="Remove subtask"', "icon-btn", "close")}</div>`,
    )
    .join("");
  modal(
    current ? "Edit task" : "A small step forward",
    `<div class="form-grid">${field("title", "What needs to happen?", task.title, "text", null, true, true)}${field("category", "Readiness area", task.category, "select", CATEGORIES)}${field("dueDate", "Due date", task.dueDate, "date")}${field("priority", "Priority", task.priority, "select", PRIORITIES)}${field("status", "Status", task.status, "select", ["To do", "In progress", "Waiting", "Blocked", "Done"])}${field("notes", "Notes / blocker details", task.notes, "textarea", null, false, true)}<label class="checkbox-field"><input type="checkbox" name="mustDo" ${task.mustDo ? "checked" : ""}>Consider for Top 3 Must Do</label><label class="checkbox-field"><input type="checkbox" name="sprint" ${task.sprint ? "checked" : ""}>Include in readiness sprint</label><div class="field full"><span>Subtasks</span><div id="subtask-editor" class="subtask-editor">${subRows}</div>${button("Add a subtask", "add-subtask-row", "", "text-link", "plus")}</div></div>`,
    (fd, form) => {
      const next = {
        id: current?.id || uid(),
        title: String(fd.get("title")).trim(),
        category: fd.get("category"),
        dueDate: fd.get("dueDate"),
        priority: fd.get("priority"),
        status: fd.get("status"),
        notes: String(fd.get("notes")).trim(),
        mustDo: fd.has("mustDo"),
        sprint: fd.has("sprint"),
        subtasks: [...form.querySelectorAll("[data-sub-row]")].map((r) => ({
          id: r.dataset.subRow,
          title: r.querySelector("input[type=text]").value.trim(),
          done: r.querySelector("input[type=checkbox]").checked,
        })),
      };
      if (!next.title) throw new Error("Please give this task a title.");
      commit((d) => {
        if (current)
          d.tasks = d.tasks.map((t) => (t.id === current.id ? next : t));
        else d.tasks.push(next);
      });
    },
    {
      destructive: current ? "Delete" : "",
      collection: "tasks",
      recordId: current?.id || "",
    },
  );
  if (extra.addSubtask) {
    addSubtaskRow();
    modalRoot
      .querySelector("[data-sub-row]:last-child input[type=text]")
      ?.focus();
  }
}
function addSubtaskRow() {
  modalRoot
    .querySelector("#subtask-editor")
    ?.insertAdjacentHTML(
      "beforeend",
      `<div class="subtask-edit-row" data-sub-row="${uid()}"><input type="checkbox" aria-label="Subtask completed"><input type="text" aria-label="Subtask title" placeholder="A concrete next step…" required>${button("", "remove-subtask-row", 'aria-label="Remove subtask"', "icon-btn", "close")}</div>`,
    );
}
function taskMenu(id) {
  const task = data.tasks.find((t) => t.id === id);
  if (!task) return;
  modal(
    task.title,
    `<div class="stack">${button("Edit task", "edit-task", `data-id="${e(id)}"`, "btn", "edit")}${button(task.status === "Done" ? "Reopen task" : "Mark complete", "complete-task", `data-id="${e(id)}"`, "btn", "check")}${button("Postpone…", "postpone-task", `data-id="${e(id)}"`, "btn", "calendar")}${button("Add subtask", "add-subtask", `data-id="${e(id)}"`, "btn", "plus")}${button("Delete task", "delete-record", `data-collection="tasks" data-id="${e(id)}"`, "btn btn-danger", "trash")}</div>`,
  );
}
function postpone(id) {
  const t = data.tasks.find((t) => t.id === id);
  if (!t) return;
  modal(
    "Give this task a new date",
    field(
      "dueDate",
      "New due date",
      addDays(
        t.dueDate && t.dueDate >= state.today ? t.dueDate : state.today,
        1,
      ),
      "date",
      null,
      true,
    ),
    (fd) =>
      commit((d) => {
        d.tasks.find((x) => x.id === id).dueDate = fd.get("dueDate");
      }, "Task postponed"),
    { submit: "Postpone task" },
  );
}
function proposalDialog(id) {
  const p = data.proposals.find((x) => x.id === id);
  modal(
    p ? "Edit research direction" : "New research direction",
    `<div class="form-grid">${field("title", "Research direction", p?.title || "", "text", null, true, true)}${field("code", "Short code", p?.code || `RP 0${data.proposals.length + 1}`)}${field("notes", "Management notes", p?.notes || "", "textarea", null, false, true)}</div>`,
    (fd) => {
      const next = {
        id: p?.id || uid(),
        title: fd.get("title").trim(),
        code: fd.get("code").trim(),
        notes: fd.get("notes").trim(),
        lastEdited: state.today,
        versions:
          p?.versions ||
          ["Master version", "2-page version", "1-page concept note"].map(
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
      };
      commit((d) => {
        if (p) d.proposals = d.proposals.map((x) => (x.id === p.id ? next : x));
        else d.proposals.push(next);
      });
    },
    {
      destructive: p ? "Delete direction" : "",
      collection: "proposals",
      recordId: p?.id || "",
    },
  );
}
function versionDialog(proposalId, versionId) {
  const p = data.proposals.find((x) => x.id === proposalId);
  if (!p) return;
  const v = p.versions.find((x) => x.id === versionId),
    row = v || {
      kind: "University-specific version",
      label: "v1.0",
      status: "Missing",
      fileId: "",
      fileName: "",
      url: "",
      university: "",
      supervisor: "",
      notes: "",
    };
  modal(
    v ? "Manage proposal version" : "Add a tailored version",
    `<p class="modal-intro">${e(p.title)}</p><div class="form-grid">${field("kind", "Version type", row.kind, "select", ["Master version", "2-page version", "1-page concept note", "University-specific version", "Supervisor-specific version"])}${field("label", "Version label", row.label, "text", null, true)}${field("status", "Completion status", row.status, "select", ["Missing", "In progress", "Ready", "Archived"])}${field("university", "Tailored for university", row.university)}${field("supervisor", "Tailored for supervisor", row.supervisor)}${field("url", "External file URL", row.url, "url")}${attachmentField(row)}${field("notes", "Version notes (not RP content)", row.notes, "textarea", null, false, true)}</div>`,
    async (fd, form) => {
      const next = {
        id: v?.id || uid(),
        ...Object.fromEntries(
          [
            "kind",
            "label",
            "status",
            "university",
            "supervisor",
            "url",
            "notes",
          ].map((k) => [k, String(fd.get(k) || "").trim()]),
        ),
        ...(await prepareAttachment(form, row)),
        updatedAt: new Date().toISOString(),
      };
      try {
        commit((d) => {
          const target = d.proposals.find((x) => x.id === p.id);
          if (v)
            target.versions = target.versions.map((x) =>
              x.id === v.id ? next : x,
            );
          else target.versions.push(next);
          target.lastEdited = state.today;
        });
      } catch (error) {
        if (next.fileId && next.fileId !== row.fileId)
          await deleteFile(next.fileId);
        throw error;
      }
      await removeUnreferencedFile(row.fileId);
    },
  );
  if (v)
    modalRoot
      .querySelector(".form-actions")
      .insertAdjacentHTML(
        "afterbegin",
        button(
          "Delete version",
          "delete-version",
          `data-id="${e(p.id)}" data-version="${e(v.id)}"`,
          "btn btn-danger danger-action",
          "trash",
        ),
      );
}

function deleteRecord(collection, id) {
  const row = data[collection]?.find((r) => r.id === id);
  if (!row) return;
  const label =
    row.title ||
    row.university ||
    row.supervisor ||
    row.scholarship ||
    row.name;
  confirmAction(
    `Delete ${collectionNames[collection] || "record"}?`,
    `“${label}” will be removed from this ${mode === "demo" ? "demo" : "personal"} workspace. This action cannot be undone. Export a backup first if you may need it.`,
    async () => {
      const fileIds =
        collection === "proposals"
          ? row.versions.map((v) => v.fileId)
          : [row.fileId];
      commit((d) => {
        d[collection] = d[collection].filter((r) => r.id !== id);
      }, "Record deleted");
      for (const fileId of fileIds) await removeUnreferencedFile(fileId);
    },
    "Delete record",
  );
}
function bindSettings() {
  document
    .querySelector("#settings-form")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();
      const fd = new FormData(event.currentTarget);
      try {
        commit((d) => {
          for (const key of ["name", "targetDate", "timezone", "theme"])
            d.settings[key] = String(fd.get(key) || "").trim();
          if (d.isDemo) d.settings.demoDate = fd.get("demoDate") || "";
        }, "Preferences saved");
      } catch (error) {
        notify(error.message, true);
      }
    });
}

function openSearch() {
  modal(
    "Find your next step",
    `<div class="search-modal-input">${i("search", 18)}<input id="global-search-input" type="search" placeholder="Tasks, universities, people, documents…" aria-label="Search all records" autofocus></div><div id="global-search-results"><p class="small muted">Search your ${data.isDemo ? "demo" : "personal"} workspace. Press Escape to close.</p></div>`,
  );
  const input = modalRoot.querySelector("#global-search-input");
  input.focus();
  input.addEventListener("input", () => {
    const q = input.value.toLowerCase().trim();
    if (!q) {
      modalRoot.querySelector("#global-search-results").innerHTML =
        '<p class="small muted">Type to find something.</p>';
      return;
    }
    const rows = [
      ...data.tasks.map((r) => ({
        label: r.title,
        detail: `Task · ${r.category}`,
        action: "edit-task",
        id: r.id,
      })),
      ...Object.keys(schemas).flatMap((collection) =>
        data[collection].map((r) => ({
          label:
            r.title || r.supervisor || r.scholarship || r.name || r.university,
          detail: `${collectionNames[collection]} · ${r.university || r.country || r.type || ""}`,
          action: "edit-record",
          collection,
          id: r.id,
        })),
      ),
      ...data.proposals.map((r) => ({
        label: r.title,
        detail: "Research proposal",
        action: "edit-proposal",
        id: r.id,
      })),
    ]
      .filter((r) => `${r.label} ${r.detail}`.toLowerCase().includes(q))
      .slice(0, 20);
    modalRoot.querySelector("#global-search-results").innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<button class="search-result" data-action="${r.action}" data-collection="${r.collection || ""}" data-id="${e(r.id)}">${i(r.action === "edit-task" ? "circleCheck" : "file", 16)}<div>${e(r.label)}<div class="result-type">${e(r.detail)}</div></div>${i("chevron", 12)}</button>`,
          )
          .join("")
      : '<p class="small muted">No matches. Try a shorter term.</p>';
  });
}

async function exportBackup() {
  const snapshot = structuredClone(data),
    ids = referencedFileIds(snapshot),
    records = ids.size
      ? (await getAllFiles()).filter(
          (f) => f.workspace === mode && ids.has(f.id),
        )
      : [];
  const attachments = [];
  for (const f of records)
    attachments.push({
      id: f.id,
      workspace: mode,
      name: f.name,
      type: f.type,
      createdAt: f.createdAt,
      base64: await blobBase64(f.blob),
    });
  if (records.length !== ids.size)
    throw new Error(
      "Some referenced attachments are missing. Restore them or remove the stale references before exporting a complete backup. Use recovery JSON to preserve the records meanwhile.",
    );
  const exportedAt = new Date().toISOString();
  snapshot.settings.lastBackup = exportedAt;
  download(
    `phd-workspace-${mode}-${state.today}.json`,
    JSON.stringify(
      {
        format: "phd-command-center-backup",
        schemaVersion: SCHEMA_VERSION,
        workspace: mode,
        exportedAt,
        data: snapshot,
        attachments,
      },
      null,
      2,
    ),
  );
  commit((d) => {
    d.settings.lastBackup = exportedAt;
  }, "Complete JSON backup downloaded");
}
function filePicker(accept, onPick) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.hidden = true;
  document.body.append(input);
  input.addEventListener("change", async () => {
    try {
      if (input.files[0]) await onPick(input.files[0]);
    } catch (error) {
      notify(error.message, true);
    } finally {
      input.remove();
    }
  });
  input.addEventListener("cancel", () => input.remove());
  input.click();
}
async function restoreBackup(file) {
  if (file.size > 200 * 1024 * 1024)
    throw new Error("Please restore a backup smaller than 200 MB.");
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }
  if (
    backup.format !== "phd-command-center-backup" ||
    backup.schemaVersion !== SCHEMA_VERSION ||
    !Array.isArray(backup.attachments)
  )
    throw new Error("This is not a supported full Command Center backup.");
  const restored = validateWorkspace(backup.data),
    targetMode = restored.isDemo ? "demo" : "personal";
  if (targetMode !== mode)
    throw new Error(
      `This is a ${targetMode} backup. Switch to ${targetMode === "demo" ? "DEMO DATA" : "My workspace"} before restoring. Demo and personal data must stay separate.`,
    );
  const ids = referencedFileIds(restored),
    seen = new Set(),
    files = [];
  for (const f of backup.attachments) {
    if (
      typeof f.id !== "string" ||
      seen.has(f.id) ||
      !ids.has(f.id) ||
      !f.id.startsWith(`${mode}:`) ||
      typeof f.base64 !== "string"
    )
      throw new Error("Invalid or mixed-workspace attachment in backup.");
    seen.add(f.id);
    const blob = base64Blob(f.base64, f.type || "application/octet-stream");
    if (blob.size > 15 * 1024 * 1024)
      throw new Error("Backup contains an oversized attachment.");
    files.push({
      id: f.id,
      workspace: mode,
      name: String(f.name || "attachment"),
      type: String(f.type || ""),
      createdAt: String(f.createdAt || ""),
      blob,
    });
  }
  if (files.length !== ids.size)
    throw new Error(
      "Backup is missing one or more referenced attachments. No data has been changed.",
    );
  confirmAction(
    "Restore this workspace?",
    `This ${targetMode} backup contains ${restored.applications.length} opportunities, ${restored.tasks.length} tasks, ${restored.supervisors.length} contacts and ${files.length} attached files. It will replace the current ${mode} records. Export your current backup first if needed.`,
    async () => {
      const oldFiles = (await getAllFiles()).filter(
          (f) => f.workspace === mode,
        ),
        old = structuredClone(data);
      try {
        await restoreFiles(files);
        saveWorkspace(mode, restored);
        data = restored;
        state.storageError = "";
        render();
        for (const f of oldFiles) if (!seen.has(f.id)) await deleteFile(f.id);
      } catch (error) {
        await restoreFiles(oldFiles);
        for (const f of files)
          if (!oldFiles.some((o) => o.id === f.id)) await deleteFile(f.id);
        data = old;
        throw error;
      }
      notify("Workspace and attachments restored");
    },
    "Replace & restore",
    `<div class="hint-box warning">${i("info", 14)}<span>The other workspace will remain intact. This action replaces records rather than merging them.</span></div>`,
  );
}

function openImport() {
  importedSheets = null;
  importedRows = null;
  modal(
    "Bring your research with you",
    `<p class="modal-intro">Import an application database into the <strong>${mode === "demo" ? "DEMO" : "personal"}</strong> workspace. Choose a file, map its headers, then review the records before adding them. Existing records are preserved.</p><div class="file-drop">${i("upload", 25)}<p>CSV, TSV or XLSX · maximum 10 MB</p><input type="file" id="database-file" accept=".csv,.tsv,.xlsx" aria-label="Choose application database"></div><div id="import-content"></div>`,
    null,
    { wide: true },
  );
  modalRoot
    .querySelector("#database-file")
    .addEventListener("change", async (event) => {
      try {
        const file = event.target.files[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024)
          throw new Error("Please import a database smaller than 10 MB.");
        importedSheets = file.name.toLowerCase().endsWith(".xlsx")
          ? await readXLSX(await file.arrayBuffer())
          : [
              {
                name: file.name,
                rows: parseCSV(
                  await file.text(),
                  file.name.toLowerCase().endsWith(".tsv") ? "\t" : undefined,
                ),
              },
            ];
        if (!importedSheets.length)
          throw new Error("No worksheets were found.");
        showImportMapping(0);
      } catch (error) {
        modalRoot.querySelector("#import-content").innerHTML =
          `<p class="error-text">${e(error.message)}</p>`;
      }
    });
}
function showImportMapping(sheetIndex) {
  importedRows = importedSheets[sheetIndex]?.rows;
  if (!importedRows || importedRows.length < 2) {
    modalRoot.querySelector("#import-content").innerHTML =
      '<p class="error-text">This sheet needs a header row and at least one record. Choose another sheet.</p>' +
      sheetSelector(sheetIndex);
    bindSheetSelector();
    return;
  }
  const headers = importedRows[0],
    mapping = inferMapping(headers);
  modalRoot.querySelector("#import-content").innerHTML =
    `${sheetSelector(sheetIndex)}<p class="modal-intro" style="margin-top:17px">Found ${importedRows.length - 1} rows. Map the fields below. Unmapped columns are ignored. Dates must use YYYY-MM-DD or Excel date values.</p><div class="import-mapping">${Object.entries(
      APP_HEADERS,
    )
      .map(
        ([key, label]) =>
          `<label class="field"><span>${label}${key === "university" ? " *" : ""}</span><select data-map="${key}"><option value="-1">Do not import</option>${headers.map((h, idx) => `<option value="${idx}" ${mapping[key] === idx ? "selected" : ""}>${e(h || `Column ${idx + 1}`)}</option>`).join("")}</select></label>`,
      )
      .join(
        "",
      )}</div><div class="form-actions">${button("Preview import", "preview-import", "", "btn btn-primary", "arrow")}</div><div id="import-preview"></div>`;
  bindSheetSelector();
}
function sheetSelector(index) {
  return importedSheets.length > 1
    ? `<label class="field" style="margin-top:18px"><span>Worksheet</span><select id="import-sheet">${importedSheets.map((sheet, idx) => `<option value="${idx}" ${idx === index ? "selected" : ""}>${e(sheet.name)} (${Math.max(0, sheet.rows.length - 1)} records)</option>`).join("")}</select></label>`
    : "";
}
function bindSheetSelector() {
  modalRoot
    .querySelector("#import-sheet")
    ?.addEventListener("change", (event) =>
      showImportMapping(Number(event.target.value)),
    );
}
function previewImport() {
  const target = modalRoot.querySelector("#import-preview");
  try {
    const mapping = Object.fromEntries(
      [...modalRoot.querySelectorAll("[data-map]")].map((el) => [
        el.dataset.map,
        Number(el.value),
      ]),
    );
    pendingFileData = mapApplicationRows(importedRows.slice(1), mapping);
    const check = structuredClone(data);
    check.applications.push(...pendingFileData);
    validateWorkspace(check);
    const duplicates = pendingFileData.filter((r) =>
      data.applications.some(
        (a) =>
          a.university.toLowerCase() === r.university.toLowerCase() &&
          a.programme.toLowerCase() === r.programme.toLowerCase(),
      ),
    ).length;
    target.innerHTML = `<div class="hint-box ${duplicates ? "warning" : ""}" style="margin-top:18px">${i("info", 14)}<span>${pendingFileData.length} records ready to add to the ${mode} workspace.${duplicates ? ` ${duplicates} possible duplicates found. They will be added as separate records.` : ""} No data has been changed yet.</span></div><div class="import-preview"><table><thead><tr><th>University</th><th>Programme</th><th>Deadline</th><th>Priority</th></tr></thead><tbody>${pendingFileData
      .slice(0, 8)
      .map(
        (r) =>
          `<tr><td>${e(r.university)}</td><td>${e(r.programme)}</td><td>${e(r.deadline || "—")}</td><td>${e(r.priority)}</td></tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><div class="form-actions">${button(`Add ${pendingFileData.length} records`, "confirm-import", "", "btn btn-primary", "plus")}</div>`;
    target.scrollIntoView({ block: "nearest", behavior: "smooth" });
  } catch (error) {
    pendingFileData = null;
    target.innerHTML = `<p class="error-text">${e(error.message)}</p>`;
  }
}

function reviewReadiness() {
  const p = readiness(data),
    incomplete = p.rows.filter((r) => r.percent < 100);
  modal(
    "Application Ready review",
    `<p class="modal-intro">${p.done} of ${p.total} infrastructure checks complete (${p.percent}%). This review does not submit applications or change their deadlines.</p><div class="stack">${p.rows.map((r) => `<div class="flex between"><span>${r.category}</span>${tag(`${r.done}/${r.total} · ${r.percent}%`, r.percent === 100 ? "green" : "gray")}</div>`).join("")}</div><div class="hint-box ${incomplete.length ? "warning" : ""}" style="margin-top:22px">${i("flag", 16)}<span>${incomplete.length ? "There are unfinished checks. You can create one blocker task for each incomplete area, then work through them in Today." : "Every readiness check is complete. Keep verifying programme requirements and following actual submission deadlines."}</span></div>${incomplete.length ? button("Create tasks for remaining blockers", "create-blockers", "", "btn btn-primary", "plus") : ""}`,
  );
}

async function action(name, el) {
  const id = el.dataset.id,
    collection = el.dataset.collection;
  switch (name) {
    case "menu":
      state.sidebarOpen = !state.sidebarOpen;
      render();
      break;
    case "workspace":
      switchWorkspace(el.value);
      break;
    case "personal":
      switchWorkspace("personal");
      break;
    case "demo":
      switchWorkspace("demo");
      break;
    case "close-modal":
      closeModal();
      break;
    case "search":
      openSearch();
      break;
    case "theme":
      commit((d) => {
        d.settings.theme = d.settings.theme === "dark" ? "light" : "dark";
      }, "Appearance updated");
      break;
    case "calendar-nav":
      navigate("calendar");
      break;
    case "target-settings":
      navigate("settings");
      break;
    case "new-task":
      taskDialog();
      break;
    case "new-sprint-task":
      taskDialog(null, { sprint: true, date: el.dataset.date });
      break;
    case "edit-task":
      taskDialog(id);
      break;
    case "task-menu":
      taskMenu(id);
      break;
    case "complete-task":
      commit((d) => {
        const t = d.tasks.find((x) => x.id === id);
        t.status = t.status === "Done" ? "To do" : "Done";
      }, "Task updated");
      closeModal();
      break;
    case "complete-subtask":
      commit((d) => {
        const sub = d.tasks
          .find((x) => x.id === id)
          .subtasks.find((x) => x.id === el.dataset.sub);
        sub.done = el.checked;
      });
      break;
    case "postpone-task":
      postpone(id);
      break;
    case "add-subtask":
      taskDialog(id, { addSubtask: true });
      break;
    case "add-subtask-row":
      addSubtaskRow();
      break;
    case "remove-subtask-row":
      el.closest("[data-sub-row]")?.remove();
      break;
    case "delete-record":
      deleteRecord(collection, id);
      break;
    case "new-record":
      recordDialog(collection, null, { stage: el.dataset.stage });
      break;
    case "edit-record":
      recordDialog(collection, id);
      break;
    case "new-application":
      recordDialog("applications");
      break;
    case "new-referee":
      recordDialog("referees");
      break;
    case "new-scholarship":
      recordDialog("scholarships");
      break;
    case "new-event":
      recordDialog("events", null, { date: el.dataset.date });
      break;
    case "open-event": {
      const event = collectDeadlines(data).find((ev) => ev.id === id);
      if (event) recordDialog(event.source, event.recordId);
      break;
    }
    case "focus-tab":
      state.focusTab = el.dataset.tab;
      renderMain();
      break;
    case "category":
      state.taskCategory = el.dataset.category;
      navigate("today");
      break;
    case "clear-task-filter":
      state.taskCategory = "";
      renderMain();
      break;
    case "sort":
      state.sortDir =
        state.sortKey === el.dataset.key && state.sortDir === "asc"
          ? "desc"
          : "asc";
      state.sortKey = el.dataset.key;
      renderMain();
      break;
    case "reset-filters":
      state.filters = {
        q: "",
        country: "",
        funding: "",
        status: "",
        priority: "",
        deadline: "",
        researchArea: "",
      };
      renderMain();
      break;
    case "crm-view":
      state.crmView = el.dataset.view;
      renderMain();
      break;
    case "crm-stage":
      commit((d) => {
        d.supervisors.find((r) => r.id === id).replyStatus = el.value;
      }, "Contact moved");
      break;
    case "doc-status":
      commit((d) => {
        const row = d.documents.find((x) => x.id === id);
        row.status = el.value;
        row.updatedAt = new Date().toISOString();
      });
      break;
    case "new-proposal":
      proposalDialog();
      break;
    case "edit-proposal":
      proposalDialog(id);
      break;
    case "new-version":
      versionDialog(id);
      break;
    case "edit-version":
      versionDialog(id, el.dataset.version);
      break;
    case "delete-version": {
      const p = data.proposals.find((x) => x.id === id),
        v = p?.versions.find((x) => x.id === el.dataset.version);
      if (v)
        confirmAction(
          "Delete proposal version?",
          `${v.kind} ${v.label} and its attachment will be removed. Export a backup first if needed.`,
          async () => {
            commit((d) => {
              const proposal = d.proposals.find((x) => x.id === id);
              proposal.versions = proposal.versions.filter(
                (x) => x.id !== v.id,
              );
              proposal.lastEdited = state.today;
            }, "Version deleted");
            await removeUnreferencedFile(v.fileId);
          },
          "Delete version",
        );
      break;
    }
    case "download-file": {
      const f = await getFile(el.dataset.file);
      if (!f)
        throw new Error(
          "This attachment is missing from browser storage. Restore a backup or reattach it.",
        );
      download(f.name, f.blob, f.type);
      break;
    }
    case "calendar-prev":
    case "calendar-next": {
      const first = new Date(`${state.calendarMonth}-01T12:00:00Z`);
      first.setUTCMonth(
        first.getUTCMonth() + (name === "calendar-next" ? 1 : -1),
      );
      state.calendarMonth = first.toISOString().slice(0, 7);
      renderMain();
      break;
    }
    case "calendar-today":
      state.calendarMonth = state.today.slice(0, 7);
      renderMain();
      break;
    case "calendar-view":
      state.calendarView = el.dataset.view;
      renderMain();
      break;
    case "sprint-date":
      state.selectedSprintDate = el.dataset.date;
      navigate("sprint");
      break;
    case "clear-sprint-date":
      state.selectedSprintDate = "";
      renderMain();
      break;
    case "move-sprint-day":
      modal(
        "Move a sprint day",
        `<p class="modal-intro">Move every sprint task currently dated ${shortDate(el.dataset.date, true)}. Other tasks and programme deadlines remain independent.</p>${field("date", "New sprint date", el.dataset.date, "date", null, true)}`,
        (fd) => {
          const old = el.dataset.date;
          commit((d) => {
            for (const t of d.tasks)
              if (t.sprint && t.dueDate === old) t.dueDate = fd.get("date");
          });
          if (state.selectedSprintDate === old)
            state.selectedSprintDate = fd.get("date");
          renderMain();
        },
      );
      break;
    case "readiness-info":
      modal(
        "A readiness score you can inspect",
        `<p class="modal-intro">Each sprint task contributes one check to its readiness area. CV also checks the academic CV status. Research proposals check every master version. Documents check each required supporting document. References also require at least one referee and every listed referee to be Confirmed or Submitted.</p><p class="modal-intro">Overall progress is completed checks divided by total checks. Application submission and offer counts do not affect infrastructure readiness. Edit dates, tasks and requirements to match your actual programmes.</p>${button("Review the checks", "review-readiness", "", "btn btn-primary", "flag")}`,
      );
      break;
    case "review-readiness":
      reviewReadiness();
      break;
    case "create-blockers": {
      const rows = readiness(data).rows.filter((r) => r.percent < 100);
      let added = 0;
      commit((d) => {
        for (const r of rows) {
          const title = `Resolve readiness blockers: ${r.category}`;
          if (!d.tasks.some((t) => t.title === title && t.status !== "Done")) {
            d.tasks.push({
              id: uid(),
              title,
              category: r.category,
              dueDate: state.today,
              priority: "P0",
              status: "Blocked",
              notes: `${r.total - r.done} readiness checks remaining. Identify and resolve the concrete blockers.`,
              subtasks: [],
              sprint: false,
              mustDo: true,
            });
            added++;
          }
        }
      }, `${added} blocker tasks created`);
      closeModal();
      navigate("today");
      break;
    }
    case "export-csv": {
      const rows =
        state.page === "applications"
          ? sortRows(
              filterApplications(data.applications, state.filters),
              state.sortKey,
              state.sortDir,
            )
          : data.applications;
      download(
        `phd-applications-${mode}-${state.today}.csv`,
        exportCSV(rows),
        "text/csv;charset=utf-8",
      );
      notify(`${rows.length} application records exported · ${mode}`);
      break;
    }
    case "template-csv":
      download(
        "phd-application-import-template.csv",
        exportCSV([]),
        "text/csv;charset=utf-8",
      );
      break;
    case "backup":
      await exportBackup();
      break;
    case "restore":
      filePicker(".json", restoreBackup);
      break;
    case "raw-backup": {
      const raw = localStorage.getItem(PREFIX + mode) || JSON.stringify(data);
      download(`phd-recovery-${mode}-${state.today}.json`, raw);
      notify("Recovery JSON downloaded (records only)");
      break;
    }
    case "recovery":
      navigate("settings");
      break;
    case "import":
      openImport();
      break;
    case "preview-import":
      previewImport();
      break;
    case "confirm-import":
      if (pendingFileData?.length) {
        const rows = pendingFileData;
        commit(
          (d) => d.applications.push(...rows),
          `${rows.length} opportunities imported into ${mode}`,
        );
        pendingFileData = null;
        closeModal();
        navigate("applications");
      }
      break;
    case "reset-workspace":
      modal(
        "Reset this workspace?",
        `<p class="modal-intro">This removes all ${mode} records and attached files and restores the starter checklist. The other workspace stays intact. Export a full JSON backup first if needed.</p>${field("confirm", `Type RESET ${mode.toUpperCase()} to continue`, "", "text", null, true)}`,
        async (fd) => {
          if (fd.get("confirm") !== `RESET ${mode.toUpperCase()}`)
            throw new Error("The confirmation text does not match.");
          const fresh = createWorkspace(mode === "demo");
          saveWorkspace(mode, fresh);
          const files = await getAllFiles();
          for (const f of files)
            if (f.workspace === mode) await deleteFile(f.id);
          data = fresh;
          state.storageError = "";
          state.calendarMonth = "";
          render();
          notify("Workspace reset");
        },
        { submit: "Reset workspace" },
      );
      break;
  }
}

document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-nav]");
  if (nav) {
    navigate(nav.dataset.nav);
    return;
  }
  const el = event.target.closest("[data-action]");
  if (!el || ["SELECT", "INPUT"].includes(el.tagName)) return;
  if (el.closest("form") && !el.hasAttribute("type")) event.preventDefault();
  action(el.dataset.action, el).catch((error) => notify(error.message, true));
});
document.addEventListener("change", (event) => {
  const el = event.target;
  if (el.dataset.action)
    action(el.dataset.action, el).catch((error) => notify(error.message, true));
  if (el.dataset.filter) {
    state[el.dataset.filter] = el.value;
    renderMain();
  }
  if (
    (el.dataset.appFilter && el.tagName === "SELECT") ||
    (el.dataset.appFilter && el.type === "date")
  ) {
    state.filters[el.dataset.appFilter] = el.value;
    renderMain();
  }
});
document.addEventListener("input", (event) => {
  const el = event.target;
  if (el.dataset.appFilter && el.tagName === "INPUT" && el.type !== "date") {
    state.filters[el.dataset.appFilter] = el.value;
    renderMain();
  }
  if (el.dataset.filter && el.tagName === "INPUT") {
    state[el.dataset.filter] = el.value;
    renderMain();
  }
  if (el.dataset.map) {
    pendingFileData = null;
    const p = modalRoot.querySelector("#import-preview");
    if (p) p.innerHTML = "";
  }
});
// # Pointer dragging provides a fallback for browsers that do not dispatch native HTML5 drag events.
let pointerDrag;
document.addEventListener("pointerdown", (event) => {
  const card = event.target.closest("[data-drag-id]");
  if (
    !card ||
    event.button !== 0 ||
    event.pointerType === "touch" ||
    event.target.closest("button,a,input,select,textarea")
  )
    return;
  pointerDrag = {
    id: card.dataset.dragId,
    x: event.clientX,
    y: event.clientY,
    active: false,
    card,
    stage: "",
  };
});
document.addEventListener("pointermove", (event) => {
  if (!pointerDrag || !(event.buttons & 1)) return;
  if (
    !pointerDrag.active &&
    Math.hypot(event.clientX - pointerDrag.x, event.clientY - pointerDrag.y) < 7
  )
    return;
  pointerDrag.active = true;
  pointerDrag.card.classList.add("pointer-dragging");
  const col = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest(".kanban-col");
  document
    .querySelectorAll(".kanban-col.drag-over")
    .forEach((x) => x.classList.remove("drag-over"));
  pointerDrag.stage = col?.dataset.stage || "";
  col?.classList.add("drag-over");
});
document.addEventListener("pointerup", () => {
  const moved = pointerDrag;
  pointerDrag = null;
  document
    .querySelectorAll(".pointer-dragging,.drag-over")
    .forEach((x) => x.classList.remove("pointer-dragging", "drag-over"));
  if (moved?.active && CRM_STAGES.includes(moved.stage)) {
    try {
      commit((d) => {
        const row = d.supervisors.find((x) => x.id === moved.id);
        if (row) row.replyStatus = moved.stage;
      }, `Moved to ${moved.stage}`);
    } catch (error) {
      notify(error.message, true);
    }
  }
});
document.addEventListener("pointercancel", () => {
  pointerDrag = null;
  document
    .querySelectorAll(".pointer-dragging,.drag-over")
    .forEach((x) => x.classList.remove("pointer-dragging", "drag-over"));
});
document.addEventListener("dragstart", (event) => {
  const card = event.target.closest("[data-drag-id]");
  if (!card) return;
  if (pointerDrag?.active) {
    event.preventDefault();
    return;
  }
  pointerDrag = null;
  dragId = card.dataset.dragId;
  event.dataTransfer.setData("text/plain", dragId);
  event.dataTransfer.effectAllowed = "move";
  card.classList.add("dragging");
});
document.addEventListener("dragover", (event) => {
  const col = event.target.closest("[data-stage]");
  if (col && dragId) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    col.classList.add("drag-over");
  }
});
document.addEventListener("dragleave", (event) => {
  const col = event.target.closest("[data-stage]");
  if (col && !col.contains(event.relatedTarget))
    col.classList.remove("drag-over");
});
document.addEventListener("drop", (event) => {
  const col = event.target.closest("[data-stage]");
  if (!col || !dragId) return;
  event.preventDefault();
  const id = dragId;
  dragId = null;
  try {
    commit((d) => {
      const row = d.supervisors.find((r) => r.id === id);
      if (row && CRM_STAGES.includes(col.dataset.stage))
        row.replyStatus = col.dataset.stage;
    }, `Moved to ${col.dataset.stage}`);
  } catch (error) {
    notify(error.message, true);
  }
});
document.addEventListener("dragend", () => {
  dragId = null;
  document
    .querySelectorAll(".dragging,.drag-over")
    .forEach((el) => el.classList.remove("dragging", "drag-over"));
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
});
window.addEventListener("storage", (event) => {
  if (event.key === PREFIX + mode && !modalRoot.querySelector("dialog")) {
    try {
      data = readWorkspace(mode);
      render();
      notify("Workspace updated from another tab");
    } catch (error) {
      notify(error.message, true);
    }
  }
});
setInterval(() => {
  const oldDay = state.today;
  updateClock();
  if (
    !modalRoot.querySelector("dialog") &&
    (oldDay !== state.today ||
      [
        "calendar",
        "dashboard",
        "today",
        "applications",
        "scholarships",
      ].includes(state.page))
  )
    renderMain();
}, 60000);
render();
if ("serviceWorker" in navigator && location.protocol !== "file:")
  navigator.serviceWorker.register("./sw.js").catch(() => {});
if (location.protocol === "file:")
  notify(
    "Start the local server with npm start, then open http://127.0.0.1:4173. File URLs cannot load this application reliably.",
    true,
  );
