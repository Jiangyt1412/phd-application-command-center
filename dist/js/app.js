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
  localizedWorkspace,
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
import { zh } from "./i18n.js";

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
  document.title = `${NAV.find((n) => n[0] === state.page)?.[1] || "申请总览"} · 博士申请工作台`;
  const displayData = localizedWorkspace(data);
  app.innerHTML = shell(displayData, state, renderPage(displayData, state));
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
    renderPage(localizedWorkspace(data), state) +
    '<footer class="footer"><span class="flex">' +
    i("lock", 10) +
    "记录保存在当前浏览器。</span><span>2026 — 27</span></footer>";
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
function commit(change, message = "已保存到此设备") {
  if (state.storageError)
    throw new Error(
      "保存功能暂时不可用。请前往「数据与设置」处理存储问题。你可以先下载用于恢复文本记录的 JSON 文件。",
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
  notify(next === "personal" ? "已切换到个人工作区" : "已切换到演示工作区");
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
    submit = "保存修改",
    destructive = "",
    collection = "",
    recordId = "",
    noActions = false,
  } = {},
) {
  lastFocus = document.activeElement;
  modalRoot.innerHTML = `<dialog class="${wide ? "wide" : ""}" aria-labelledby="modal-title"><div class="modal-header"><h2 id="modal-title">${e(title)}</h2>${button("", "close-modal", 'aria-label="关闭对话框"', "icon-btn", "close")}</div><div class="modal-body">${onSubmit ? '<form id="modal-form">' : ""}${body}<div class="error-text hidden" id="modal-error" role="alert"></div>${onSubmit && !noActions ? `<div class="form-actions">${destructive ? button(destructive, "delete-record", `data-collection="${e(collection)}" data-id="${e(recordId)}"`, "btn btn-danger danger-action", "trash") : ""}${button("取消", "close-modal", "", "btn")}<button type="submit" class="btn btn-primary">${e(submit)}</button></div>` : ""}${onSubmit ? "</form>" : ""}</div></dialog>`;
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
          submitter.textContent = "正在保存…";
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
function confirmAction(title, text, action, label = "确认", extra = "") {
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
    ["university", "院校", "text", null, true],
    ["country", "国家或地区"],
    ["qsRank", "QS 排名（请在备注中注明核验年份）", "number"],
    ["department", "院系"],
    ["programme", "项目名称"],
    ["researchArea", "研究领域"],
    ["supervisor", "导师"],
    ["funding", "资助途径"],
    [
      "fundingCertainty",
      "资助落实情况",
      "select",
      ["Unverified", "Competitive", "Confirmed", "Not funded"],
    ],
    ["stipend", "津贴或薪资（注明币种和发放周期）"],
    ["estimatedSavings", "预计可结余金额（自行估算）"],
    ["deadline", "申请截止日期", "date"],
    ["deadlineTime", "截止时间（选填）", "time"],
    ["timezone", "截止时区（IANA 时区名称）"],
    ["startDate", "入学日期", "date"],
    ["status", "申请状态", "select", APP_STATUSES],
    [
      "contactStatus",
      "导师联系状态",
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
    ["rpVersion", "研究计划（RP）版本"],
    ["cvVersion", "简历（CV）版本"],
    [
      "recommendationStatus",
      "推荐信状态",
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
    ["priority", "优先级", "select", PRIORITIES],
    ["programmeUrl", "项目官网链接", "url"],
    ["fundingUrl", "资助官网链接", "url"],
    ["supervisorUrl", "导师官方主页", "url"],
    ["notes", "备注与来源核验情况", "textarea", null, false, true],
  ],
  supervisors: [
    ["supervisor", "导师姓名", "text", null, true],
    ["university", "院校"],
    ["department", "院系"],
    ["researchTopics", "研究课题"],
    [
      "researchFit",
      "研究方向匹配度",
      "select",
      ["To assess", "Strong", "Moderate", "Weak"],
    ],
    ["email", "电子邮箱", "email"],
    ["officialPage", "官方主页", "url"],
    ["contactDeadline", "首次联系截止日期", "date"],
    ["dateContacted", "已联系日期", "date"],
    ["emailVersion", "邮件版本"],
    ["attachments", "已发送附件（名称及版本）"],
    ["replyStatus", "联系阶段", "select", CRM_STAGES],
    ["replyDate", "收到回复日期", "date"],
    ["followUpDate", "下次跟进日期", "date"],
    ["notes", "备注", "textarea", null, false, true],
  ],
  scholarships: [
    ["scholarship", "奖学金名称", "text", null, true],
    ["university", "院校或资助机构"],
    ["fundingType", "资助类型"],
    [
      "fullTuition",
      "是否覆盖全部学费",
      "select",
      ["To verify", "Yes", "No", "Partial"],
    ],
    ["stipend", "津贴（注明币种和发放周期）"],
    ["deadline", "奖学金截止日期", "date"],
    ["deadlineTime", "具体截止时间", "time"],
    ["timezone", "截止时区（IANA 时区名称）"],
    [
      "separateApplication",
      "是否需要单独申请",
      "select",
      ["To verify", "Yes", "No"],
    ],
    [
      "nominationRequired",
      "是否需要提名",
      "select",
      ["To verify", "Yes", "No"],
    ],
    [
      "status",
      "申请状态",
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
    ["officialLink", "奖学金官网链接", "url"],
    ["verifiedDate", "最近核验来源日期", "date"],
    ["notes", "资助条件及备注", "textarea", null, false, true],
  ],
  documents: [
    ["title", "材料名称", "text", null, true],
    ["status", "准备状态", "select", DOC_STATUSES],
    ["url", "外部文件或来源链接（选填）", "url", null, false, true],
    ["notes", "材料要求及备注", "textarea", null, false, true],
  ],
  referees: [
    ["name", "推荐人姓名", "text", null, true],
    ["university", "院校或机构"],
    ["email", "机构邮箱", "email"],
    ["relationship", "与推荐人的关系"],
    [
      "status",
      "推荐信请求状态",
      "select",
      ["Not contacted", "Requested", "Confirmed", "Submitted", "Declined"],
    ],
    ["deadline", "推荐信截止日期", "date"],
    ["notes", "项目要求及备注", "textarea", null, false, true],
  ],
  events: [
    ["title", "截止事项或日程名称", "text", null, true],
    ["type", "日程类别", "select", EVENT_TYPES],
    ["date", "日期", "date", null, true],
    ["time", "具体时间（选填）", "time"],
    ["timezone", "时区（IANA 时区名称）"],
    ["notes", "备注", "textarea", null, false, true],
  ],
};
const collectionNames = {
  applications: "申请项目",
  supervisors: "导师",
  scholarships: "奖学金",
  documents: "材料",
  referees: "推荐人",
  events: "日程",
  proposals: "研究方向",
  tasks: "任务",
};
// # Preserve legacy or custom text if the localized form value was left untouched.
function fieldValue(submitted, displayed, stored) {
  return submitted === displayed ? (stored ?? submitted) : submitted.trim();
}
function displayRecord(collection, id) {
  return localizedWorkspace(data)[collection].find((row) => row.id === id);
}
function attachmentField(row) {
  return `<div class="field full"><span>添加本地附件（选填，最大 15 MB）</span><input type="file" name="attachment" aria-label="添加本地附件"><small>${row.fileName ? `当前附件：${e(row.fileName)}` : "附件保存在当前浏览器中，导出完整 JSON 备份时会一并保存。"}</small>${row.fileId ? `<label class="checkbox-field"><input type="checkbox" name="removeAttachment">移除当前附件</label>` : ""}</div>`;
}
async function prepareAttachment(form, row) {
  const file = form.elements.attachment?.files?.[0];
  if (!file && !form.elements.removeAttachment?.checked)
    return { fileId: row.fileId || "", fileName: row.fileName || "" };
  if (!file) return { fileId: "", fileName: "" };
  if (file.size > 15 * 1024 * 1024)
    throw new Error("附件最大为 15 MB。较大的文件请填写外部链接。");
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
  const displayed = existing ? displayRecord(collection, id) : row;
  const body = `${collection === "applications" && data.isDemo ? '<div class="hint-box warning">你正在使用演示工作区。此记录将保存在演示数据中。</div>' : ""}<div class="form-grid">${schemas[collection].map(([key, label, type, choices, required, full]) => field(key, label, displayed[key] || "", type || "text", choices, required, full)).join("")}${collection === "documents" ? attachmentField(row) : ""}</div>`;
  modal(
    `${existing ? "编辑" : "新增"}${collectionNames[collection]}`,
    body,
    async (formData, form) => {
      const record = { ...row, id: existing?.id || uid() };
      for (const [key] of schemas[collection])
        record[key] = fieldValue(
          String(formData.get(key) || ""),
          displayed[key],
          row[key],
        );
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
      destructive: existing ? "删除" : "",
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
  const displayed = current ? displayRecord("tasks", id) : task;
  const subRows = displayed.subtasks
    .map(
      (sub) =>
        `<div class="subtask-edit-row" data-sub-row="${e(sub.id)}"><input type="checkbox" aria-label="子任务已完成" ${sub.done ? "checked" : ""}><input type="text" aria-label="子任务名称" value="${e(sub.title)}" required>${button("", "remove-subtask-row", 'aria-label="移除子任务"', "icon-btn", "close")}</div>`,
    )
    .join("");
  modal(
    current ? "编辑任务" : "新建任务",
    `<div class="form-grid">${field("title", "任务名称", displayed.title, "text", null, true, true)}${field("category", "准备类别", task.category, "select", CATEGORIES)}${field("dueDate", "截止日期", task.dueDate, "date")}${field("priority", "优先级", task.priority, "select", PRIORITIES)}${field("status", "状态", task.status, "select", ["To do", "In progress", "Waiting", "Blocked", "Done"])}${field("notes", "备注或遇到的困难", displayed.notes, "textarea", null, false, true)}<label class="checkbox-field"><input type="checkbox" name="mustDo" ${task.mustDo ? "checked" : ""}>列入今日三件要事的候选任务</label><label class="checkbox-field"><input type="checkbox" name="sprint" ${task.sprint ? "checked" : ""}>加入申请准备冲刺计划</label><div class="field full"><span>子任务</span><div id="subtask-editor" class="subtask-editor">${subRows}</div>${button("添加子任务", "add-subtask-row", "", "text-link", "plus")}</div></div>`,
    (fd, form) => {
      const next = {
        id: current?.id || uid(),
        title: fieldValue(String(fd.get("title")), displayed.title, task.title),
        category: fd.get("category"),
        dueDate: fd.get("dueDate"),
        priority: fd.get("priority"),
        status: fd.get("status"),
        notes: fieldValue(String(fd.get("notes")), displayed.notes, task.notes),
        mustDo: fd.has("mustDo"),
        sprint: fd.has("sprint"),
        subtasks: [...form.querySelectorAll("[data-sub-row]")].map((r) => ({
          id: r.dataset.subRow,
          title: fieldValue(
            r.querySelector("input[type=text]").value,
            displayed.subtasks.find((sub) => sub.id === r.dataset.subRow)
              ?.title,
            task.subtasks.find((sub) => sub.id === r.dataset.subRow)?.title,
          ),
          done: r.querySelector("input[type=checkbox]").checked,
        })),
      };
      if (!next.title) throw new Error("请填写任务名称。");
      commit((d) => {
        if (current)
          d.tasks = d.tasks.map((t) => (t.id === current.id ? next : t));
        else d.tasks.push(next);
      });
    },
    {
      destructive: current ? "删除" : "",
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
      `<div class="subtask-edit-row" data-sub-row="${uid()}"><input type="checkbox" aria-label="子任务已完成"><input type="text" aria-label="子任务名称" placeholder="填写下一步要做的事" required>${button("", "remove-subtask-row", 'aria-label="移除子任务"', "icon-btn", "close")}</div>`,
    );
}
function taskMenu(id) {
  const task = displayRecord("tasks", id);
  if (!task) return;
  modal(
    task.title,
    `<div class="stack">${button("编辑任务", "edit-task", `data-id="${e(id)}"`, "btn", "edit")}${button(task.status === "Done" ? "重新打开任务" : "标记为已完成", "complete-task", `data-id="${e(id)}"`, "btn", "check")}${button("延期…", "postpone-task", `data-id="${e(id)}"`, "btn", "calendar")}${button("添加子任务", "add-subtask", `data-id="${e(id)}"`, "btn", "plus")}${button("删除任务", "delete-record", `data-collection="tasks" data-id="${e(id)}"`, "btn btn-danger", "trash")}</div>`,
  );
}
function postpone(id) {
  const t = data.tasks.find((t) => t.id === id);
  if (!t) return;
  modal(
    "更改任务截止日期",
    field(
      "dueDate",
      "新的截止日期",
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
      }, "任务已延期"),
    { submit: "确认延期" },
  );
}
function proposalDialog(id) {
  const p = data.proposals.find((x) => x.id === id);
  const displayed = p && displayRecord("proposals", id);
  modal(
    p ? "编辑研究方向" : "新增研究方向",
    `<div class="form-grid">${field("title", "研究方向", displayed?.title || "", "text", null, true, true)}${field("code", "方向编号", p?.code || `RP 0${data.proposals.length + 1}`)}${field("notes", "管理备注", p?.notes || "", "textarea", null, false, true)}</div>`,
    (fd) => {
      const next = {
        id: p?.id || uid(),
        title: fieldValue(fd.get("title"), displayed?.title, p?.title),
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
      destructive: p ? "删除研究方向" : "",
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
    v ? "管理研究计划版本" : "新增定制版本",
    `<p class="modal-intro">${e(displayRecord("proposals", proposalId).title)}</p><div class="form-grid">${field("kind", "版本类型", row.kind, "select", ["Master version", "2-page version", "1-page concept note", "University-specific version", "Supervisor-specific version"])}${field("label", "版本号", row.label, "text", null, true)}${field("status", "完成状态", row.status, "select", ["Missing", "In progress", "Ready", "Archived"])}${field("university", "目标院校", row.university)}${field("supervisor", "目标导师", row.supervisor)}${field("url", "外部文件链接", row.url, "url")}${attachmentField(row)}${field("notes", "版本备注（可记录改动与用途）", row.notes, "textarea", null, false, true)}</div>`,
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
          "删除版本",
          "delete-version",
          `data-id="${e(p.id)}" data-version="${e(v.id)}"`,
          "btn btn-danger danger-action",
          "trash",
        ),
      );
}

function deleteRecord(collection, id) {
  const row = displayRecord(collection, id);
  if (!row) return;
  const label =
    collection === "applications"
      ? row.university
      : row.title || row.supervisor || row.scholarship || row.name;
  confirmAction(
    `删除${collectionNames[collection] || "记录"}？`,
    `将从${zh(mode)}删除「${label}」。如需保留这条记录，请在删除前导出备份。`,
    async () => {
      const fileIds =
        collection === "proposals"
          ? row.versions.map((v) => v.fileId)
          : [row.fileId];
      commit((d) => {
        d[collection] = d[collection].filter((r) => r.id !== id);
      }, "记录已删除");
      for (const fileId of fileIds) await removeUnreferencedFile(fileId);
    },
    "删除记录",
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
        }, "设置已保存");
      } catch (error) {
        notify(error.message, true);
      }
    });
}

function openSearch() {
  modal(
    "搜索工作区",
    `<div class="search-modal-input">${i("search", 18)}<input id="global-search-input" type="search" placeholder="搜索任务、院校、联系人、材料…" aria-label="搜索所有记录" autofocus></div><div id="global-search-results"><p class="small muted">在${zh(mode)}中搜索。按 Esc 关闭。</p></div>`,
  );
  const input = modalRoot.querySelector("#global-search-input");
  const displayData = localizedWorkspace(data);
  input.focus();
  input.addEventListener("input", () => {
    const q = input.value.toLowerCase().trim();
    if (!q) {
      modalRoot.querySelector("#global-search-results").innerHTML =
        '<p class="small muted">输入关键词搜索。</p>';
      return;
    }
    const rows = [
      ...displayData.tasks.map((r) => ({
        label: r.title,
        detail: `任务 · ${zh(r.category)} · ${zh(r.status)}`,
        action: "edit-task",
        id: r.id,
      })),
      ...Object.keys(schemas).flatMap((collection) =>
        displayData[collection].map((r) => ({
          label:
            collection === "applications"
              ? r.university
              : r.title || r.supervisor || r.scholarship || r.name,
          detail: [
            collectionNames[collection],
            r.programme,
            collection === "applications" ? r.supervisor : r.university,
            r.country,
            zh(r.type),
            zh(r.status || r.replyStatus),
          ]
            .filter(Boolean)
            .join(" · "),
          action: "edit-record",
          collection,
          id: r.id,
        })),
      ),
      ...displayData.proposals.map((r) => ({
        label: r.title,
        detail: "研究计划",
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
      : '<p class="small muted">没有找到匹配的记录。可以试试更短的关键词。</p>';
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
      "部分附件已丢失。请重新添加附件或移除失效引用后再导出完整备份。你可以先下载用于恢复文本记录的 JSON 文件。",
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
  }, "完整 JSON 备份已导出");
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
    throw new Error("请选择不超过 200 MB 的备份文件。");
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    throw new Error("所选文件的 JSON 格式有误。");
  }
  if (
    backup.format !== "phd-command-center-backup" ||
    backup.schemaVersion !== SCHEMA_VERSION ||
    !Array.isArray(backup.attachments)
  )
    throw new Error("请选择由博士申请工作台导出的完整 JSON 备份。");
  const restored = validateWorkspace(backup.data),
    targetMode = restored.isDemo ? "demo" : "personal";
  if (targetMode !== mode)
    throw new Error(`此备份属于${zh(targetMode)}。请切换到该工作区再恢复。`);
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
      throw new Error("备份中包含无效附件或属于其他工作区的附件。");
    seen.add(f.id);
    const blob = base64Blob(f.base64, f.type || "application/octet-stream");
    if (blob.size > 15 * 1024 * 1024)
      throw new Error("备份中有附件超过 15 MB。");
    files.push({
      id: f.id,
      workspace: mode,
      name: String(f.name || "附件"),
      type: String(f.type || ""),
      createdAt: String(f.createdAt || ""),
      blob,
    });
  }
  if (files.length !== ids.size)
    throw new Error("备份缺少附件，无法恢复。当前记录已保留。");
  confirmAction(
    "恢复此工作区？",
    `这份备份含 ${restored.applications.length} 条申请、${restored.tasks.length} 项任务、${restored.supervisors.length} 位导师和 ${files.length} 个附件。恢复后将覆盖${zh(mode)}的现有数据。`,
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
      notify("工作区记录与附件已恢复");
    },
    "替换并恢复",
    `<div class="hint-box warning">${i("info", 14)}<span>请先导出当前工作区中需要保留的记录和附件。</span></div>`,
  );
}

function openImport() {
  importedSheets = null;
  importedRows = null;
  modal(
    "导入申请记录",
    `<p class="modal-intro">将表格中的申请记录添加到<strong>${zh(mode)}</strong>。请选择文件，核对表头与字段的对应关系，再预览并确认添加。</p><div class="file-drop">${i("upload", 25)}<p>CSV、TSV 或 XLSX，最大 10 MB</p><input type="file" id="database-file" accept=".csv,.tsv,.xlsx" aria-label="选择申请记录文件"></div><div id="import-content"></div>`,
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
          throw new Error("请选择不超过 10 MB 的文件。");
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
        if (!importedSheets.length) throw new Error("没有找到工作表。");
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
      '<p class="error-text">工作表应包含表头和至少一条记录。请检查文件或选择其他工作表。</p>' +
      sheetSelector(sheetIndex);
    bindSheetSelector();
    return;
  }
  const headers = importedRows[0],
    mapping = inferMapping(headers);
  modalRoot.querySelector("#import-content").innerHTML =
    `${sheetSelector(sheetIndex)}<p class="modal-intro" style="margin-top:17px">已读取 ${importedRows.length - 1} 行记录。请为要导入的字段选择对应的表格列，日期请使用 YYYY-MM-DD 或 Excel 日期值。</p><div class="import-mapping">${Object.entries(
      APP_HEADERS,
    )
      .map(
        ([key, label]) =>
          `<label class="field"><span>${e(zh(label))}${key === "university" ? " *" : ""}</span><select data-map="${key}"><option value="-1">跳过此列</option>${headers.map((h, idx) => `<option value="${idx}" ${mapping[key] === idx ? "selected" : ""}>${e(h || `第 ${idx + 1} 列`)}</option>`).join("")}</select></label>`,
      )
      .join(
        "",
      )}</div><div class="form-actions">${button("预览导入", "preview-import", "", "btn btn-primary", "arrow")}</div><div id="import-preview"></div>`;
  bindSheetSelector();
}
function sheetSelector(index) {
  return importedSheets.length > 1
    ? `<label class="field" style="margin-top:18px"><span>工作表</span><select id="import-sheet">${importedSheets.map((sheet, idx) => `<option value="${idx}" ${idx === index ? "selected" : ""}>${e(sheet.name)}（${Math.max(0, sheet.rows.length - 1)} 条记录）</option>`).join("")}</select></label>`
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
    target.innerHTML = `<div class="hint-box ${duplicates ? "warning" : ""}" style="margin-top:18px">${i("info", 14)}<span>即将向${zh(mode)}添加 ${pendingFileData.length} 条记录。${duplicates ? `其中 ${duplicates} 条可能与已有记录重复。确认后会将它们分别添加为新记录。` : "请核对预览后再确认。"}</span></div><div class="import-preview"><table><thead><tr><th>院校</th><th>项目名称</th><th>截止日期</th><th>优先级</th></tr></thead><tbody>${pendingFileData
      .slice(0, 8)
      .map(
        (r) =>
          `<tr><td>${e(r.university)}</td><td>${e(r.programme)}</td><td>${e(r.deadline || "—")}</td><td>${e(r.priority)}</td></tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><div class="form-actions">${button(`添加 ${pendingFileData.length} 条记录`, "confirm-import", "", "btn btn-primary", "plus")}</div>`;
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
    "检查申请准备进度",
    `<p class="modal-intro">共 ${p.total} 项准备检查，已完成 ${p.done} 项（${p.percent}%）。</p><div class="stack">${p.rows.map((r) => `<div class="flex between"><span>${e(zh(r.category))}</span>${tag(`${r.done}/${r.total} · ${r.percent}%`, r.percent === 100 ? "green" : "gray")}</div>`).join("")}</div><div class="hint-box ${incomplete.length ? "warning" : ""}" style="margin-top:22px">${i("flag", 16)}<span>${incomplete.length ? "部分准备工作尚未完成。你可以为每个未完成的类别创建一项待办，在「今天」中逐项处理。" : "各项准备工作均已完成。请继续按目标项目的要求和截止时间提交申请。"}</span></div>${incomplete.length ? button("为未完成的类别创建待办", "create-blockers", "", "btn btn-primary", "plus") : ""}`,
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
      }, "显示设置已更新");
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
      }, "任务已更新");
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
      }, "导师联系阶段已更新");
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
          "删除此研究计划版本？",
          `将删除「${zh(v.kind)} ${v.label}」及其附件。如需保留，请先导出备份。`,
          async () => {
            commit((d) => {
              const proposal = d.proposals.find((x) => x.id === id);
              proposal.versions = proposal.versions.filter(
                (x) => x.id !== v.id,
              );
              proposal.lastEdited = state.today;
            }, "版本已删除");
            await removeUnreferencedFile(v.fileId);
          },
          "删除版本",
        );
      break;
    }
    case "download-file": {
      const f = await getFile(el.dataset.file);
      if (!f)
        throw new Error(
          "在浏览器中找不到此附件。请从备份恢复，或重新添加文件。",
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
        "调整冲刺日期",
        `<p class="modal-intro">将安排在 ${shortDate(el.dataset.date, true)} 的所有冲刺任务移至选定日期。</p>${field("date", "新的冲刺日期", el.dataset.date, "date", null, true)}`,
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
        "准备进度如何计算",
        `<p class="modal-intro">每项冲刺任务计入所属类别的一项检查。此外，「学术简历」检查简历的完成状态，「研究计划」逐项检查各方向的主版本，「申请材料」检查每份必需材料。「推荐信」要求至少有一位推荐人，且所有列出的推荐人均已确认或已提交。</p><p class="modal-intro">总准备进度等于已完成检查数除以检查总数。请按实际申请项目调整日期、任务和材料要求。已提交的申请数和收到的录取通知数均不计入准备进度。</p>${button("查看各项进度", "review-readiness", "", "btn btn-primary", "flag")}`,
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
          const title = `完成「${zh(r.category)}」的剩余准备工作`;
          const oldTitle = `Resolve readiness blockers: ${r.category}`;
          if (
            !d.tasks.some(
              (t) => [title, oldTitle].includes(t.title) && t.status !== "Done",
            )
          ) {
            d.tasks.push({
              id: uid(),
              title,
              category: r.category,
              dueDate: state.today,
              priority: "P0",
              status: "Blocked",
              notes: `还有 ${r.total - r.done} 项准备工作尚未完成。请列出待解决的问题并逐项处理。`,
              subtasks: [],
              sprint: false,
              mustDo: true,
            });
            added++;
          }
        }
      }, "");
      notify(
        added
          ? `已创建 ${added} 项待办任务`
          : "各未完成类别已有关联的待办任务。",
      );
      closeModal();
      navigate("today");
      break;
    }
    case "export-csv": {
      let rows = data.applications;
      if (state.page === "applications") {
        const originals = new Map(rows.map((row) => [row.id, row]));
        const matching = filterApplications(
          localizedWorkspace(data).applications,
          state.filters,
        );
        rows = sortRows(matching, state.sortKey, state.sortDir).map((row) =>
          originals.get(row.id),
        );
      }
      download(
        `phd-applications-${mode}-${state.today}.csv`,
        exportCSV(rows),
        "text/csv;charset=utf-8",
      );
      notify(`已从${zh(mode)}导出 ${rows.length} 条申请记录`);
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
      notify("已导出恢复用 JSON 文件（仅含文本记录）");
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
          `已向${zh(mode)}导入 ${rows.length} 条申请记录`,
        );
        pendingFileData = null;
        closeModal();
        navigate("applications");
      }
      break;
    case "reset-workspace":
      modal(
        "重置此工作区？",
        `<p class="modal-intro">将删除${zh(mode)}中的所有记录和附件，恢复初始清单。如需保留现有数据，请先导出完整 JSON 备份。</p>${field("confirm", `请输入「重置${zh(mode)}」以确认`, "", "text", null, true)}`,
        async (fd) => {
          if (fd.get("confirm") !== `重置${zh(mode)}`)
            throw new Error("确认文字不匹配。");
          const fresh = createWorkspace(mode === "demo");
          saveWorkspace(mode, fresh);
          const files = await getAllFiles();
          for (const f of files)
            if (f.workspace === mode) await deleteFile(f.id);
          data = fresh;
          state.storageError = "";
          state.calendarMonth = "";
          render();
          notify("已重置当前工作区");
        },
        { submit: "重置工作区" },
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
  el.setCustomValidity?.("");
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
// # Native form prompts follow the browser language unless the page supplies its own message.
document.addEventListener(
  "invalid",
  (event) => {
    const field = event.target;
    const issue = field.validity;
    if (issue.valueMissing) field.setCustomValidity("请填写此项。");
    else if (issue.typeMismatch && field.type === "url")
      field.setCustomValidity("请输入完整链接，例如 https://example.com。");
    else if (issue.typeMismatch && field.type === "email")
      field.setCustomValidity("请输入完整的电子邮箱地址。");
    else if (issue.badInput || issue.rangeUnderflow || issue.stepMismatch)
      field.setCustomValidity(
        field.type === "number"
          ? "请输入大于或等于 1 的整数。"
          : "请检查输入格式。",
      );
  },
  true,
);
document.addEventListener("input", (event) => {
  const el = event.target;
  el.setCustomValidity?.("");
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
      commit(
        (d) => {
          const row = d.supervisors.find((x) => x.id === moved.id);
          if (row) row.replyStatus = moved.stage;
        },
        `已移至「${zh(moved.stage)}」`,
      );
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
    commit(
      (d) => {
        const row = d.supervisors.find((r) => r.id === id);
        if (row && CRM_STAGES.includes(col.dataset.stage))
          row.replyStatus = col.dataset.stage;
      },
      `已移至「${zh(col.dataset.stage)}」`,
    );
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
      notify("已载入其他标签页保存的修改");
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
    "请运行 npm start 启动本地服务，然后在浏览器中打开 http://127.0.0.1:4173。",
    true,
  );
