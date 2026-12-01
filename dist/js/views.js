// # Page renderers produce escaped HTML. Event handling lives in app.js.
import {
  CATEGORIES,
  CRM_STAGES,
  APP_STATUSES,
  DOC_STATUSES,
  PRIORITIES,
  PRIORITY_HELP,
  escape as e,
  readiness,
  shortDate,
  dayDiff,
  addDays,
  relativeDate,
  urgency,
  collectDeadlines,
  filterApplications,
  sortRows,
  todayKey,
  zonedTimestamp,
} from "./model.js";
import { icon as i } from "./icons.js";
import { zh } from "./i18n.js";
export const NAV = [
  ["dashboard", "申请总览", "grid"],
  ["today", "今天", "sun"],
  ["applications", "申请项目", "university"],
  ["supervisors", "导师联系", "people"],
  ["proposals", "研究计划", "book"],
  ["documents", "申请材料", "folder"],
  ["references", "推荐人", "mail"],
  ["scholarships", "奖学金", "award"],
  ["calendar", "截止日历", "calendar"],
  ["sprint", "准备任务", "sprint"],
  ["settings", "数据与设置", "settings"],
];
export const button = (label, action, attrs = "", cls = "btn", ico = "") =>
  `<button class="${cls}" data-action="${action}" ${attrs}>${ico ? i(ico, 14) : ""}${label}</button>`;
export const linkButton = (label, page, cls = "text-link") =>
  `<button class="${cls}" data-nav="${page}">${label}${i("arrow", 12)}</button>`;
export const tag = (text, cls = "") =>
  `<span class="tag ${cls}">${e(zh(text))}</span>`;
export const options = (values, current = "", all = "", labelFor = zh) =>
  `${all ? `<option value="">${e(all)}</option>` : ""}${values.map((v) => `<option value="${e(v)}" ${v === current ? "selected" : ""}>${e(labelFor(v))}</option>`).join("")}`;
export function statusTag(status) {
  return tag(
    status,
    [
      "Ready",
      "Submitted",
      "Confirmed",
      "Offer",
      "Positive",
      "Awarded",
      "Positive reply",
    ].includes(status)
      ? "green"
      : /Awaiting|preparing|progress|Requested|Contacted/.test(status)
        ? "purple"
        : /Missing|Rejected|Blocked|No reply/.test(status)
          ? "overdue"
          : "gray",
  );
}
export function empty(title, text, action = "", label = "", ico = "folder") {
  return `<div class="empty-state"><span class="empty-icon">${i(ico, 24)}</span><h3>${e(title)}</h3><p>${e(text)}</p>${action ? button(label, action, "", "btn btn-primary", "plus") : ""}</div>`;
}
export const heading = (title, subtitle, tools = "", eyebrow = "", cls = "") =>
  `<div class="page-heading ${cls}"><div>${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}<h1>${e(title)}</h1><p>${e(subtitle)}</p></div>${tools ? `<div class="heading-tools">${tools}</div>` : ""}</div>`;
export const safeUrl = (value) => {
  try {
    const u = new URL(value);
    return ["http:", "https:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
};
export function externalLink(url, label = "官方来源") {
  const safe = safeUrl(url);
  return safe
    ? `<a class="text-link" href="${e(safe)}" target="_blank" rel="noopener noreferrer">${e(label)}${i("external", 11)}</a>`
    : '<span class="muted tiny">暂无已核实的链接</span>';
}
const categoryPage = {
  CV: "documents",
  "Research Proposals": "proposals",
  "Supervisor Search": "supervisors",
  "Supervisor Contact": "supervisors",
  Scholarships: "scholarships",
  Documents: "documents",
  References: "references",
  Applications: "applications",
};
export function shell(data, s, content) {
  const navItem = ([page, label, ico]) =>
    `<a class="nav-item ${s.page === page ? "active" : ""}" href="#${page}" ${s.page === page ? 'aria-current="page"' : ""}>${i(ico, 16)}<span>${label}</span>${page === "today" ? `<span class="count">${data.tasks.filter((t) => t.dueDate <= s.today && t.status !== "Done").length}</span>` : ""}</a>`;
  const targetDays = dayDiff(data.settings.targetDate, s.today);
  return `<aside class="sidebar ${s.sidebarOpen ? "open" : ""}" aria-label="主导航"><div class="brand"><span class="brand-mark">P</span><div><div class="brand-name">博士申请工作台</div><div class="brand-subtitle">申请进度管理</div></div></div><div class="cycle"><span><span class="cycle-dot"></span>2026–27 申请季</span>${i("down", 12)}</div><div class="nav-label">工作区</div><nav>${NAV.slice(0, 9).map(navItem).join("")}<div class="nav-divider"></div><div class="nav-label">准备进度</div>${navItem(NAV[9])}</nav><div class="sidebar-bottom"><div class="sprint-note"><div class="eyebrow">${i("flag", 10)} 准备目标</div><h3>完成申请准备</h3><p>${shortDate(data.settings.targetDate, true)} · ${targetDays >= 0 ? `还有 ${targetDays} 天` : "目标日期已过"}</p><div class="progress-track" style="margin-top:12px"><div class="progress-fill" style="width:${readiness(data).percent}%"></div></div></div>${navItem(NAV[10])}<div class="profile"><span class="avatar">${e(data.settings.name ? data.settings.name.slice(0, 2).toUpperCase() : "YT")}</span><div><h3 style="font-size:10px">${e(data.settings.name || "我的申请")}</h3><p class="tiny muted">${data.isDemo ? "演示工作区" : "个人工作区"}</p></div>${button("", "theme", 'aria-label="切换深浅色模式" title="切换深浅色模式"', "icon-btn", data.settings.theme === "dark" ? "sun" : "moon")}</div></div></aside><button class="screen-overlay" data-action="menu" aria-label="关闭导航"></button><div class="shell"><header class="topbar"><div class="breadcrumb">${button("", "menu", 'aria-label="展开导航"', "icon-btn mobile-menu", "menu")}<span class="workspace-crumb">${data.isDemo ? "演示工作区" : "我的工作区"}</span><span class="workspace-crumb">/</span><span class="current">${NAV.find((n) => n[0] === s.page)?.[1] || "申请总览"}</span></div><div class="top-actions">${button(`${i("search", 14)}<span>搜索工作区</span><kbd>⌘ K</kbd>`, "search", 'aria-label="搜索工作区"', "search-trigger")}<span class="local-label"><span class="dot"></span>已保存在此设备</span><select class="workspace-select" data-action="workspace" aria-label="选择工作区">${options(["demo", "personal"], s.mode, "", (mode) => mode === "demo" ? "演示数据" : "我的工作区")}</select></div></header>${data.isDemo ? `<div class="demo-banner"><span class="demo-pill">演示数据</span><span class="banner-text">申请项目和联系人均为虚构示例。香港博士研究生奖学金计划的截止日期来自官方资料。</span>${button("进入我的工作区", "personal", "", "", "arrow")}</div>` : ""}${s.storageError ? `<div class="demo-banner" style="color:var(--red)">${i("info", 15)}${e(s.storageError)}${button("数据恢复", "recovery", "", "text-link")}</div>` : ""}<main id="main" class="content" tabindex="-1">${content}<footer class="footer"><span class="flex">${i("lock", 10)}记录保存在当前浏览器。</span><span>2026 — 27</span></footer></main></div>`;
}

export function taskRow(task, s, number = "") {
  return `<div class="task-row ${task.status === "Done" ? "done" : ""}" data-task="${e(task.id)}">${number ? `<span class="today-number">${number}</span>` : ""}<button class="task-check" role="checkbox" aria-checked="${task.status === "Done"}" aria-label="切换任务完成状态：${e(task.title)}" data-action="complete-task" data-id="${e(task.id)}">${task.status === "Done" ? i("check", 12) : ""}</button><div class="task-main"><button class="task-title" data-action="edit-task" data-id="${e(task.id)}">${e(task.title)}</button><div class="task-meta">${tag(task.priority, task.priority)}<span>${e(zh(task.category))}</span>${task.dueDate ? `<span class="separator">·</span><span class="${task.dueDate < s.today && task.status !== "Done" ? "overdue-text" : ""}">${e(relativeDate(task.dueDate, s.today))}</span>` : ""}${["Waiting", "Blocked"].includes(task.status) ? statusTag(task.status) : ""}${task.subtasks.length ? `<span class="separator">·</span><span>${task.subtasks.filter((x) => x.done).length}/${task.subtasks.length} 项子任务</span>` : ""}</div>${task.subtasks.map((sub) => `<label class="subtask"><input type="checkbox" data-action="complete-subtask" data-id="${e(task.id)}" data-sub="${e(sub.id)}" ${sub.done ? "checked" : ""}>${e(sub.title)}</label>`).join("")}</div>${button("", "task-menu", `data-id="${e(task.id)}" aria-label="任务操作：${e(task.title)}"`, "icon-btn", "more")}</div>`;
}
function readinessPanel(data) {
  const p = readiness(data);
  return `<section class="panel readiness-panel"><div class="panel-head"><h2>申请准备进度</h2>${button("", "readiness-info", 'aria-label="查看准备进度的计算方式"', "icon-btn", "info")}</div><div class="panel-body"><div class="progress-overall"><div class="progress-ring" style="--progress:${p.percent}"><strong>${p.percent}<span style="font-size:11px">%</span></strong></div><div><h3>整体准备情况</h3><p>已完成 ${p.done} / ${p.total} 项准备检查</p></div></div>${p.rows.map((r) => `<button class="readiness-row" data-action="category" data-category="${e(r.category)}" title="${e(zh(r.category))}，已完成 ${r.done} / ${r.total} 项"><div class="readiness-label"><span>${e(zh(r.category))}</span><span class="percentage">${r.percent}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${r.percent}%"></div></div></button>`).join("")}</div></section>`;
}
export function deadlinePhase(event, data, s) {
  return zonedTimestamp(
    event.date,
    event.time || "23:59",
    event.timezone || data.settings.timezone,
  ) < s.now
    ? "overdue"
    : urgency(event.date, s.today);
}
export function deadlineBadge(event, data, s) {
  const hasPassed = deadlinePhase(event, data, s) === "overdue";
  return tag(
    hasPassed ? "已逾期" : relativeDate(event.date, s.today),
    hasPassed ? "overdue" : urgency(event.date, s.today),
  );
}
export function deadlineTable(events, data, s, limit = 5) {
  if (!events.length)
    return empty(
      "暂无待办日期",
      "申请、奖学金和导师联系记录中的日期会汇总到这里。",
      "new-event",
      "添加日期",
      "calendar",
    );
  return `<div class="table-wrap"><table class="deadline-table"><thead><tr><th>截止日期</th><th>类型</th><th>日期</th><th>剩余时间</th><th><span class="hidden">打开</span></th></tr></thead><tbody>${events
    .slice(0, limit)
    .map(
      (ev) =>
        `<tr><td><div class="table-mark"><span class="deadline-mark"><b>${ev.date.slice(8)}</b><small>${Number(ev.date.slice(5, 7))}月</small></span><button class="table-name" data-action="open-event" data-id="${e(ev.id)}"><div class="title">${e(ev.title)}</div><div class="subtitle">${e(ev.subtitle || zh(ev.type))}</div></button></div></td><td>${tag(ev.type, ev.type === "Scholarship" ? "purple" : ev.type === "Supervisor contact" ? "green" : "gray")}</td><td><span class="nowrap">${shortDate(ev.date)}</span>${ev.time ? `<div class="subtitle">${e(ev.time)} · ${e(zh(ev.timezone || data.settings.timezone))}</div>` : ""}</td><td>${deadlineBadge(ev, data, s)}</td><td>${button("", "open-event", `data-id="${e(ev.id)}" aria-label="编辑：${e(ev.title)}"`, "icon-btn", "chevron")}</td></tr>`,
    )
    .join("")}</tbody></table></div>`;
}
const byPriority = (a, b) =>
  a.priority.localeCompare(b.priority) ||
  String(a.dueDate).localeCompare(String(b.dueDate));
export function dashboard(data, s) {
  const p = readiness(data),
    days = dayDiff(data.settings.targetDate, s.today);
  const allEvents = collectDeadlines(data),
    upcoming = allEvents.filter(
      (ev) => deadlinePhase(ev, data, s) !== "overdue",
    );
  const overdue = allEvents.filter(
    (ev) =>
      ev.type !== "Start date" && deadlinePhase(ev, data, s) === "overdue",
  );
  const hk =
    data.scholarships.find((x) => x.id === "hkpfs-2027") ||
    data.scholarships.find((x) => x.scholarship.includes("Hong Kong PhD"));
  const hkDays = hk?.deadline ? dayDiff(hk.deadline, s.today) : null;
  const hkClosed =
    hkDays !== null &&
    deadlinePhase(
      { date: hk.deadline, time: hk.deadlineTime, timezone: hk.timezone },
      data,
      s,
    ) === "overdue";
  const nearestContact = upcoming.find(
    (ev) => ev.type === "Supervisor contact",
  );
  const nearestApp = upcoming.find((ev) => ev.type === "Application");
  const selectedTasks = data.tasks
    .filter((t) =>
      s.focusTab === "completed"
        ? t.status === "Done" && t.dueDate === s.today
        : s.focusTab === "upcoming"
          ? t.status !== "Done" && t.dueDate > s.today
          : t.status !== "Done" && t.dueDate && t.dueDate <= s.today,
    )
    .sort(byPriority);
  const readyDocs = data.documents.filter((d) => d.status === "Ready").length,
    contactCount = data.supervisors.filter((s) =>
      ["Contacted", "Awaiting Reply", "Follow-up", "Positive"].includes(
        s.replyStatus,
      ),
    ).length;
  const stat = (label, num, foot, ico, page, suffix = "") =>
    `<button class="stat" data-nav="${page}" style="text-align:left"><div><div class="label">${label}</div><div class="number">${num}${suffix ? `<small>${suffix}</small>` : ""}</div><div class="foot">${foot}</div></div><span class="stat-icon">${i(ico, 17)}</span></button>`;
  const dateLabel = new Intl.DateTimeFormat("zh-CN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${s.today}T12:00:00Z`));
  return `${heading("博士申请总览", "查看当前申请进度、今天的任务和临近的截止日期。", button("查看日历", "calendar-nav", "", "btn secondary-tool", "calendar") + button("新建任务", "new-task", "", "btn btn-primary", "plus"), e(dateLabel), "dashboard-heading").replace("<h1>", '<h1 class="serif">')}<div class="milestones"><section class="milestone-main"><div><div class="eyebrow">当前目标</div><h2>完成申请准备</h2><p>备齐申请材料，确定导师联系与推荐信安排。</p><span class="target-date">${i("calendar", 12)}${shortDate(data.settings.targetDate, true)}${button("", "target-settings", 'aria-label="修改准备目标日期"', "icon-btn", "edit")}</span></div><div class="countdown-circle" aria-label="${days < 0 ? '距离目标日期已过' + Math.abs(days) + '天' : '距离目标日期还有' + days + '天'}"><strong>${days < 0 ? Math.abs(days) : days}</strong><span>${days < 0 ? "天前已到期" : days === 0 ? "今天复核" : "天后到期"}</span></div></section><section class="milestone-small"><div class="eyebrow">${i("award", 12)} HKPFS 初步申请截止</div>${hk ? `<div class="count-number">${hkClosed ? '<span style="font-size:22px">已截止</span>' : hkDays === null ? "—" : `${hkDays}<small>天</small>`}</div><h3>香港博士研究生奖学金计划</h3><p>初步申请 · ${shortDate(hk.deadline)}<br>${e(hk.deadlineTime || "时间待核实")} · ${e(zh(hk.timezone || data.settings.timezone))}</p><div class="bottom"><span>2027/28 年度</span>${button("", "edit-record", `data-collection="scholarships" data-id="${e(hk.id)}" aria-label="查看 HKPFS 记录"`, "icon-btn", "arrow")}</div>` : `<h3 style="margin-top:25px">暂无 HKPFS 记录</h3><p>可在奖学金页添加记录。</p>`}</section><section class="milestone-small last-milestone"><div class="eyebrow">${i("mail", 12)} 下次联系导师</div>${nearestContact ? `<div class="count-number">${dayDiff(nearestContact.date, s.today)}<small>天</small></div><h3>${e(nearestContact.title)}</h3><p>${e(nearestContact.subtitle || "导师联系")}</p><div class="bottom"><span>${shortDate(nearestContact.date, true)}</span>${button("", "open-event", `data-id="${e(nearestContact.id)}" aria-label="查看联系日期"`, "icon-btn", "arrow")}</div>` : `<div class="count-number">—</div><h3>尚未安排导师联系</h3><p>请在导师记录中设置联系或跟进日期。</p><div class="bottom">${linkButton("查看导师", "supervisors")}</div>`}</section></div>${overdue.length ? `<div class="hint-box danger">${i("clock", 14)}<span>已有 ${overdue.length} 项超过截止日期，请核对日历并更新状态。</span>${linkButton("查看日历", "calendar")}</div>` : ""}<div class="stats-grid">${stat("申请项目", data.applications.length, `${data.applications.filter((a) => ["Shortlisted", "Application preparing", "Positive reply"].includes(a.status)).length} 个重点项目`, "university", "applications")}${stat("意向导师", data.supervisors.length, `${contactCount} 位已取得联系`, "people", "supervisors")}${stat("研究计划", data.proposals.length, `${data.proposals.filter((p) => p.versions.some((v) => v.kind === "Master version" && v.status === "Ready")).length} 份主版本已就绪`, "book", "proposals")}${stat("已备齐的材料", readyDocs, `${data.documents.filter((d) => d.status === "Needs Update").length} 项需要更新`, "folder", "documents", ` / ${data.documents.length}`)}</div><div class="dashboard-grid"><section class="panel"><div class="panel-head"><div class="flex"><h2>今日重点</h2><span class="tag green" style="font-size:8px">${shortDate(s.today)}</span></div>${linkButton("查看今日任务", "today")}</div><div class="focus-tabs">${[
    ["today", "待办"],
    ["upcoming", "即将开始"],
    ["completed", "已完成"],
  ]
    .map(([key, label]) =>
      button(
        `${label}<span class="mini-count">${data.tasks.filter((t) => (key === "completed" ? t.status === "Done" && t.dueDate === s.today : key === "upcoming" ? t.status !== "Done" && t.dueDate > s.today : t.status !== "Done" && t.dueDate && t.dueDate <= s.today)).length}</span>`,
        "focus-tab",
        `data-tab="${key}"`,
        s.focusTab === key ? "active" : "",
      ),
    )
    .join("")}</div><div class="task-list">${
    selectedTasks.length
      ? selectedTasks
          .slice(0, 4)
          .map((t) => taskRow(t, s))
          .join("")
      : `<div class="focus-empty">${i("circleCheck", 28)}<p>${s.focusTab === "completed" ? "今天完成的任务会显示在这里。" : "当前没有待处理的任务。"}</p></div>`
  }</div><div class="panel-footer"><span>今天已完成 ${data.tasks.filter((t) => t.status === "Done" && t.dueDate === s.today).length} 项</span>${button("添加任务", "new-task", "", "text-link", "plus")}</div></section>${readinessPanel(data)}</div><section class="panel table-panel"><div class="panel-head"><div><h2>申请准备计划</h2><div class="sub">按日期查看准备任务的进度。</div></div>${linkButton("查看准备任务", "sprint")}</div>${sprintStrip(data, s)}<div class="sprint-caption">${i("flag", 12)}<span><strong>准备目标是 ${shortDate(data.settings.targetDate)}。</strong> 各项目和奖学金有各自的截止日期。</span></div></section><section class="panel table-panel"><div class="panel-head"><div><h2>近期截止</h2><div class="sub">${nearestApp ? `最近的申请截止：${e(nearestApp.title)} · ${shortDate(nearestApp.date, true)} · 还剩 ${dayDiff(nearestApp.date, s.today)} 天` : "即将截止的申请、奖学金及导师联系事项。"}</div></div>${linkButton("全部日期", "calendar")}</div>${deadlineTable(
    upcoming.filter((ev) => ev.type !== "Start date"),
    data,
    s,
    4,
  )}</section>${data.applications.length ? `<section class="panel"><div class="panel-head"><div><h2>重点申请项目</h2><div class="sub">优先级为 P0 或 P1 的项目。</div></div>${linkButton("查看全部项目", "applications")}</div>${applicationTable(data.applications.filter((a) => a.priority === "P0" || a.priority === "P1").slice(0, 3), data, s, true)}</section>` : ""}`;
}

export function sprintStrip(data, s) {
  const dates = [
    ...new Set(data.tasks.filter((t) => t.sprint).map((t) => t.dueDate)),
  ].sort();
  return `<div class="sprint-strip">${dates
    .map((date) => {
      const tasks = data.tasks.filter((t) => t.sprint && t.dueDate === date),
        done = tasks.filter((t) => t.status === "Done").length;
      return `<button class="sprint-day ${date === s.today ? "active" : ""}" data-action="sprint-date" data-date="${date}"><div class="weekday">${new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}</div><div class="day-num"><span style="font-size:9px;letter-spacing:0;margin-right:2px">${Number(date.slice(5, 7))}月</span>${Number(date.slice(8))}<span style="font-size:9px">日</span></div><div class="day-count">${done}/${tasks.length} 项</div><div class="day-dot"><span style="width:${(done / tasks.length) * 100}%"></span></div></button>`;
    })
    .join("")}</div>`;
}
export function today(data, s) {
  let open = data.tasks
    .filter(
      (t) =>
        t.status !== "Done" &&
        !["Waiting", "Blocked"].includes(t.status) &&
        (!s.taskCategory || t.category === s.taskCategory),
    )
    .sort(byPriority);
  let due = open.filter((t) => t.dueDate && t.dueDate <= s.today);
  const top = due
      .filter((t) => t.mustDo)
      .concat(due.filter((t) => !t.mustDo))
      .slice(0, 3),
    topIds = new Set(top.map((t) => t.id));
  const secondary = due.filter((t) => !topIds.has(t.id));
  const waiting = data.tasks.filter((t) => t.status === "Waiting"),
    blocked = data.tasks.filter((t) => t.status === "Blocked");
  const upcoming = collectDeadlines(data).filter(
    (ev) =>
      ev.date >= s.today &&
      dayDiff(ev.date, s.today) <= 30 &&
      ev.type !== "Start date",
  );
  const group = (label, rows, emptyText, numbered = false) =>
    `<section class="panel"><div class="panel-head"><h2>${label}</h2><span class="mini-count">${rows.length}</span></div><div class="task-list ${numbered ? "daily-three" : ""}">${rows.length ? rows.map((t, idx) => taskRow(t, s, numbered ? idx + 1 : "")).join("") : `<div class="focus-empty" style="min-height:110px"><p>${emptyText}</p></div>`}</div></section>`;
  return `${heading("今日任务", "先处理今天最重要的三件事，再查看待跟进事项。", button("新建任务", "new-task", "", "btn btn-primary", "plus"), `${shortDate(s.today, true)} · ${e(zh(data.settings.timezone))}`).replace("<h1>", '<h1 class="serif">')}<div class="toolbar"><label class="filter-label">任务类别 <select class="filter-select" data-filter="taskCategory" aria-label="任务类别">${options(CATEGORIES, s.taskCategory, "全部类别")}</select></label>${s.taskCategory ? button("清除筛选", "clear-task-filter", "", "text-link") : ""}<span class="filter-count">今日已完成 ${data.tasks.filter((t) => t.status === "Done" && t.dueDate === s.today).length} 项</span></div><div class="secondary-grid"><div class="stack">${group("今日三件要事", top, "目前没有到期任务。可以添加任务或查看准备计划。", true)}${group("其他待办", secondary, "暂无其他待办任务。")}${group("即将开始", open.filter((t) => t.dueDate > s.today).slice(0, 5), "暂无即将开始的任务。")}</div><div class="stack">${group("等待他人回复", waiting, "暂无需要等待他人回复的任务。")}<section class="panel"><div class="panel-head"><h2>待回复的导师和推荐人</h2>${linkButton("导师联系", "supervisors")}</div><div class="panel-body">${[...data.supervisors.filter((x) => ["Awaiting Reply", "Follow-up"].includes(x.replyStatus)).map((x) => ({ label: x.supervisor, detail: x.replyStatus, collection: "supervisors", id: x.id })), ...data.referees.filter((x) => x.status === "Requested").map((x) => ({ label: x.name, detail: "已请求推荐信", collection: "referees", id: x.id }))].map((x) => `<button class="search-result" data-action="edit-record" data-collection="${x.collection}" data-id="${e(x.id)}">${i("clock", 15)}<div>${e(x.label)}<div class="result-type">${e(zh(x.detail))}</div></div>${i("chevron", 12)}</button>`).join("") || '<p class="small muted">暂无待回复记录。</p>'}</div></section>${group("受阻任务", blocked, "暂无受阻任务。")}<section class="panel"><div class="panel-head"><h2>近期截止</h2>${linkButton("日历", "calendar")}</div>${deadlineTable(upcoming, data, s, 3)}</section></div></div><section class="panel section-gap"><div class="panel-head"><h2>已完成</h2><span class="mini-count">${data.tasks.filter((t) => t.status === "Done").length}</span></div><div class="task-list">${
    data.tasks
      .filter(
        (t) =>
          t.status === "Done" &&
          (!s.taskCategory || t.category === s.taskCategory),
      )
      .slice(-10)
      .map((t) => taskRow(t, s))
      .join("") ||
    '<div class="focus-empty" style="min-height:90px"><p>已完成的任务会显示在这里。</p></div>'
  }</div></section>`;
}

export function applicationTable(rows, data, s, compact = false) {
  const th = (label, key) =>
    `<th>${compact ? label : `<button data-action="sort" data-key="${key}">${label}${i(s.sortKey === key ? (s.sortDir === "asc" ? "down" : "chevron") : "down", 10)}</button>`}</th>`;
  return `<div class="table-wrap"><table class="${compact ? "" : "application-table"}"><thead><tr>${th("院校 / 项目", "university")}${!compact ? th("地区", "country") : ""}${th("研究方向", "researchArea")}${!compact ? th("资助", "fundingCertainty") : ""}${th("状态", "status")}${th("截止日期", "deadline")}${th("优先级", "priority")}<th></th></tr></thead><tbody>${rows
    .map(
      (a) =>
        `<tr><td><div class="table-mark"><span class="university-mark">${e(
          a.university
            .split(" ")
            .map((x) => x[0])
            .slice(0, 2)
            .join(""),
        )}</span><button class="table-name" data-action="edit-record" data-collection="applications" data-id="${e(a.id)}"><div class="title">${e(a.university)}</div><div class="subtitle">${e(a.programme || a.department || "补充项目信息")}</div></button></div></td>${!compact ? `<td><span class="nowrap">${e(a.country || "—")}</span><div class="subtitle">${a.qsRank ? `QS ${e(a.qsRank)}` : "暂无排名记录"}</div></td>` : ""}<td><span>${e(a.researchArea || "—")}</span><div class="subtitle">${e(a.supervisor)}</div></td>${!compact ? `<td>${tag(a.fundingCertainty || "Unverified", a.fundingCertainty === "Confirmed" ? "green" : "gray")}<div class="subtitle">${e(a.funding || "待核实资助途径")}</div></td>` : ""}<td>${statusTag(a.status)}</td><td class="nowrap">${a.deadline ? shortDate(a.deadline) : "—"}${a.deadline ? `<div class="subtitle">${e(relativeDate(a.deadline, s.today))}</div>` : ""}</td><td>${tag(a.priority, a.priority)}</td><td>${button("", "edit-record", `data-collection="applications" data-id="${e(a.id)}" aria-label="编辑：${e(a.university)}"`, "icon-btn", "more")}</td></tr>`,
    )
    .join("")}</tbody></table></div>`;
}
export function applications(data, s) {
  const f = s.filters,
    rows = sortRows(
      filterApplications(data.applications, f),
      s.sortKey,
      s.sortDir,
    );
  return `${heading("申请项目", "整理候选项目，比较研究方向、资助条件和截止日期。", button("导入", "import", "", "btn secondary-tool", "upload") + button("导出 CSV", "export-csv", "", "btn secondary-tool", "download") + button("添加申请项目", "new-record", 'data-collection="applications"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="toolbar"><label class="search-field">${i("search", 14)}<input type="search" placeholder="搜索院校、导师或研究方向…" data-app-filter="q" value="${e(f.q)}" aria-label="搜索申请项目"></label><select class="filter-select" data-app-filter="country" aria-label="按地区筛选">${options([...new Set(data.applications.map((a) => a.country).filter(Boolean))].sort(), f.country, "全部地区", (country) => country)}</select><select class="filter-select" data-app-filter="funding" aria-label="按资助确定性筛选">${options(["Unverified", "Competitive", "Confirmed", "Not funded"], f.funding, "全部资助情况")}</select><select class="filter-select" data-app-filter="status" aria-label="按状态筛选">${options(APP_STATUSES, f.status, "全部状态")}</select><select class="filter-select" data-app-filter="priority" aria-label="按优先级筛选">${options(PRIORITIES, f.priority, "全部优先级")}</select><span class="filter-count">${rows.length} / ${data.applications.length} 个项目</span><div class="more-filters"><label class="filter-label">截止日期不晚于 <input type="date" data-app-filter="deadline" value="${e(f.deadline)}" aria-label="最晚截止日期"></label><label class="filter-label">研究方向 <input type="text" data-app-filter="researchArea" placeholder="研究方向" value="${e(f.researchArea)}" aria-label="按研究方向筛选"></label>${button("重置筛选", "reset-filters", "", "text-link")}${button("导入 CSV / XLSX", "import", "", "text-link", "upload")}${button("导出筛选结果", "export-csv", "", "text-link", "download")}</div></div><section class="panel">${rows.length ? applicationTable(rows, data, s) : empty(data.applications.length ? "没有符合筛选条件的项目" : "还没有申请项目", data.applications.length ? "可调整地区、研究方向或状态，也可以清除筛选条件。" : "添加已核实的项目，或导入已有的申请表。核实资助信息后，可在记录中保存官方来源。", data.applications.length ? "reset-filters" : "new-application", data.applications.length ? "清除筛选" : "添加第一个申请项目", "university")}</section><div class="hint-box section-gap">${i("info", 15)}<div>请以官方资助条款为准，记录来源链接，并核实是否需要单独申请奖学金、获得提名或申请学费减免。点击项目可编辑完整记录。</div></div>`;
}

export function supervisors(data, s) {
  const q = s.crmQ.toLowerCase(),
    rows = data.supervisors.filter((r) =>
      ["supervisor", "university", "researchTopics", "department"].some((k) =>
        (r[k] || "").toLowerCase().includes(q),
      ),
    );
  const list = `<section class="panel"><div class="table-wrap"><table><thead><tr><th>导师</th><th>研究匹配度</th><th>状态</th><th>联系日期</th><th>跟进日期</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td><button class="table-name" data-action="edit-record" data-collection="supervisors" data-id="${e(r.id)}"><div class="title">${e(r.supervisor)}</div><div class="subtitle">${e(r.university)}</div></button></td><td>${tag(r.researchFit || "To assess", r.researchFit === "Strong" ? "green" : "gray")}<div class="subtitle">${e(r.researchTopics)}</div></td><td><select class="doc-status-select" data-action="crm-stage" data-id="${e(r.id)}" aria-label="${e(r.supervisor)}的联系阶段">${options(CRM_STAGES, r.replyStatus)}</select></td><td>${r.dateContacted ? shortDate(r.dateContacted) : "—"}</td><td>${r.followUpDate ? shortDate(r.followUpDate) : "—"}</td><td>${button("", "edit-record", `data-collection="supervisors" data-id="${e(r.id)}" aria-label="编辑：${e(r.supervisor)}"`, "icon-btn", "edit")}</td></tr>`).join("")}</tbody></table></div></section>`;
  return `${heading("导师联系", "按研究匹配度整理意向导师，记录联系进展和下一次跟进日期。", button("添加导师", "new-record", 'data-collection="supervisors"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="board-controls"><label class="search-field">${i("search", 14)}<input type="search" data-filter="crmQ" value="${e(s.crmQ)}" placeholder="搜索导师或研究主题…" aria-label="搜索导师"></label><div class="segmented">${button(`${i("grid", 12)} 看板`, "crm-view", 'data-view="board"', s.crmView === "board" ? "active" : "")}${button(`${i("filter", 12)} 列表`, "crm-view", 'data-view="list"', s.crmView === "list" ? "active" : "")}</div></div>${
    s.crmView === "list" && rows.length
      ? list
      : `<div class="kanban" aria-label="导师联系看板">${CRM_STAGES.map(
          (stage) => {
            const cards = rows.filter((r) => r.replyStatus === stage);
            return `<section class="kanban-col" data-stage="${e(stage)}" aria-label="${e(zh(stage))}"><div class="kanban-head"><span><span class="stage-dot"></span>${e(zh(stage))}</span><span class="mini-count">${cards.length}</span></div>${cards.map((r) => `<article class="supervisor-card" draggable="true" data-drag-id="${e(r.id)}"><div class="flex between"><button class="table-name" data-action="edit-record" data-collection="supervisors" data-id="${e(r.id)}"><h3>${e(r.supervisor)}</h3></button>${button("", "edit-record", `data-collection="supervisors" data-id="${e(r.id)}" aria-label="编辑：${e(r.supervisor)}"`, "icon-btn", "more")}</div><p>${e(r.university)}</p><div class="topics">${e(r.researchTopics || "补充研究主题")}</div>${tag(r.researchFit || "To assess", r.researchFit === "Strong" ? "green" : "gray")}${r.followUpDate ? `<p style="margin-top:10px">${i("clock", 10)} 跟进日期：${shortDate(r.followUpDate)}</p>` : ""}<div class="card-bottom"><select data-action="crm-stage" data-id="${e(r.id)}" aria-label="移动${e(r.supervisor)}的联系卡片">${options(CRM_STAGES, stage)}</select>${r.officialPage ? externalLink(r.officialPage, "导师主页") : i("people", 12)}</div></article>`).join("")}${!cards.length ? '<div class="kanban-empty">暂无联系人。可将卡片拖到这里。</div>' : ""}${button("添加联系人", "new-record", `data-collection="supervisors" data-stage="${e(stage)}"`, "kanban-add", "plus")}</section>`;
          },
        ).join("")}</div>`
  }<div class="hint-box">${i("info", 15)}<span>可拖动卡片调整联系阶段，也可使用卡片上的阶段菜单。联系日期与邮件记录需自行填写。工作台不会发送邮件。</span></div>`;
}

export function proposals(data, s) {
  return `${heading("研究计划", "按研究方向整理主版本、精简版和针对不同院校或导师的版本。", button("新建研究计划", "new-proposal", "", "btn secondary-tool", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="hint-box">${i("book", 15)}<span>在常用编辑器中撰写研究计划，再到这里保存文件、链接、版本号及准备状态。</span></div><div class="proposal-grid">${data.proposals.map((p, idx) => `<article class="panel proposal-card"><div class="proposal-topline"><span class="proposal-code">${e(p.code || `RP ${idx + 1}`)}</span><span class="proposal-emblem">${i(["leaf", "sprint", "grid", "university"][idx % 4], 19)}</span></div><h2>${e(p.title)}</h2><div class="last-edited">${p.lastEdited ? `上次编辑：${shortDate(p.lastEdited.slice(0, 10), true)}` : "尚无编辑记录"}</div>${p.versions.map((v) => `<div class="version-row"><div class="version-name">${i("file", 13)}<button class="table-name" data-action="edit-version" data-id="${e(p.id)}" data-version="${e(v.id)}">${e(zh(v.kind))}${v.university || v.supervisor ? `<div class="subtitle tiny">${e(v.university || v.supervisor)}</div>` : ""}</button><span class="version-label">${e(v.label)}</span></div><div class="version-controls">${statusTag(v.status)}${v.fileId ? button("", "download-file", `data-file="${e(v.fileId)}" aria-label="下载${e(zh(v.kind))}"`, "icon-btn", "download") : v.url ? externalLink(v.url, "打开") : ""}${button("", "edit-version", `data-id="${e(p.id)}" data-version="${e(v.id)}" aria-label="编辑《${e(p.title)}》的${e(zh(v.kind))}"`, "icon-btn", "edit")}</div></div>`).join("")}<div class="proposal-bottom">${button("添加定制版本", "new-version", `data-id="${e(p.id)}"`, "text-link", "plus")}${button("编辑研究方向", "edit-proposal", `data-id="${e(p.id)}"`, "text-link", "more")}</div></article>`).join("")}</div>`;
}
export function documents(data, s) {
  const rows = data.documents.filter(
    (d) => !s.docStatus || d.status === s.docStatus,
  );
  return `${heading("申请材料", "核对每份材料的准备状态，保存文件或参考链接。", button("添加材料", "new-record", 'data-collection="documents"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="doc-summary">${DOC_STATUSES.map((status) => `<div class="summary-item"><strong>${data.documents.filter((d) => d.status === status).length}</strong>${statusTag(status)}</div>`).join("")}</div><div class="toolbar"><select class="filter-select" data-filter="docStatus" aria-label="按材料状态筛选">${options(DOC_STATUSES, s.docStatus, "全部材料")}</select><span class="filter-count">附件保存在当前浏览器，每个文件最大 15 MB</span></div><section class="panel"><div class="table-wrap"><table style="min-width:650px"><thead><tr><th>材料</th><th>状态</th><th>附件 / 链接</th><th>最近更新</th><th>操作</th></tr></thead><tbody>${rows.map((d) => `<tr><td><div class="table-mark">${i("file", 16)}<button class="table-name" data-action="edit-record" data-collection="documents" data-id="${e(d.id)}"><div class="title">${e(d.title)}</div><div class="subtitle">${e(d.notes.slice(0, 65))}</div></button></div></td><td><select class="doc-status-select" data-action="doc-status" data-id="${e(d.id)}" aria-label="${e(d.title)}的状态">${options(DOC_STATUSES, d.status)}</select></td><td>${d.fileName ? `<div class="doc-filename">${e(d.fileName)}</div>` : d.url ? externalLink(d.url, "打开参考链接") : '<span class="tiny muted">尚无附件</span>'}</td><td><span class="tiny muted">${d.updatedAt ? shortDate(d.updatedAt.slice(0, 10)) : "—"}</span></td><td><div class="doc-actions">${d.fileId ? button("", "download-file", `data-file="${e(d.fileId)}" aria-label="下载${e(d.title)}"`, "icon-btn", "download") : ""}${button("", "edit-record", `data-collection="documents" data-id="${e(d.id)}" aria-label="编辑：${e(d.title)}"`, "icon-btn", "edit")}</div></td></tr>`).join("")}</tbody></table></div>${!rows.length ? empty("当前没有符合条件的材料", "请选择其他状态查看材料。") : ""}</section><div class="hint-box section-gap">${i("lock", 15)}<span>可以先把材料标为已就绪，再添加文件。完整 JSON 备份包含材料和研究计划的附件。清除浏览器数据会移除本地记录，请定期导出备份。</span></div>`;
}
export function references(data, s) {
  return `${heading("推荐人", "记录推荐人是否同意、推荐信要求和提交截止日期。", button("添加推荐人", "new-record", 'data-collection="referees"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}${
    data.referees.length
      ? `<div class="reference-grid">${data.referees
          .map(
            (r) =>
              `<article class="panel reference-card"><div class="flex between"><span class="avatar">${e(
                r.name
                  .split(" ")
                  .slice(-2)
                  .map((v) => v[0])
                  .join(""),
              )}</span>${button("", "edit-record", `data-collection="referees" data-id="${e(r.id)}" aria-label="编辑：${e(r.name)}"`, "icon-btn", "more")}</div><h3>${e(r.name)}</h3><p>${e(r.university)}<br>${e(r.relationship)}</p>${statusTag(r.status)}<div class="card-bottom"><span class="tiny muted">${r.deadline ? `截止于 ${shortDate(r.deadline, true)}` : "未设截止日期"}</span>${r.email ? `<a class="text-link" href="mailto:${e(r.email)}">${i("mail", 12)}发送邮件</a>` : button("补充信息", "edit-record", `data-collection="referees" data-id="${e(r.id)}"`, "text-link")}</div></article>`,
          )
          .join("")}</div>`
      : `<section class="panel">${empty("还没有推荐人", "添加能说明你研究潜力的推荐人。可分别记录推荐人是否同意，以及各项目推荐信的提交状态。", "new-referee", "添加第一位推荐人", "people")}</section>`
  }<div class="hint-box section-gap">${i("info", 15)}<span>各项目的推荐要求可能不同。请先征得推荐人同意，核对其机构邮箱、提交方式及推荐信是否已送达。</span></div>`;
}
export function scholarships(data, s) {
  return `${heading("奖学金", "单独跟踪奖学金的资助范围、提名要求和申请进展。", button("添加奖学金", "new-record", 'data-collection="scholarships"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="hint-box">${i("award", 16)}<span><strong>香港博士研究生奖学金计划（HKPFS）分两步申请。</strong>先向香港研究资助局递交初步申请，截止时间为香港时间 2026 年 12 月 1 日中午 12:00。之后须按所选院校各自的期限递交完整申请。 ${externalLink("https://cerg1.ugc.edu.hk/hkpfs/Explanatory/Explanatory_Init_App.jsp", "研资局申请指引（2026 年 10 月 24 日核实）")}</span></div><section class="panel"><div class="table-wrap"><table style="min-width:1000px"><thead><tr><th>奖学金</th><th>资助 / 学费</th><th>津贴</th><th>截止日期</th><th>申请要求</th><th>状态</th><th>来源</th><th></th></tr></thead><tbody>${data.scholarships.map((r) => `<tr><td><button class="table-name" data-action="edit-record" data-collection="scholarships" data-id="${e(r.id)}"><div class="title">${e(r.scholarship)}</div><div class="subtitle">${e(r.university)}</div></button></td><td>${e(r.fundingType)}<div class="subtitle">全额学费资助：${e(zh(r.fullTuition))}</div></td><td><span class="small">${e(r.stipend || "待核实")}</span></td><td class="nowrap">${shortDate(r.deadline, true)}<div class="subtitle">${e(r.deadlineTime || "时间待核实")} · ${e(zh(r.timezone || "时区待核实"))}</div></td><td><div class="small">需单独申请：${e(zh(r.separateApplication))}</div><div class="subtitle">需提名：${e(zh(r.nominationRequired))}</div></td><td>${statusTag(r.status)}</td><td>${externalLink(r.officialLink, "官方页面")}</td><td>${button("", "edit-record", `data-collection="scholarships" data-id="${e(r.id)}" aria-label="编辑：${e(r.scholarship)}"`, "icon-btn", "more")}</td></tr>`).join("")}</tbody></table></div>${!data.scholarships.length ? empty("暂无奖学金记录", "可在这里记录官方资助条款、截止日期及提名要求。", "new-scholarship", "添加奖学金", "award") : ""}</section>`;
}

export function calendar(data, s) {
  const all = collectDeadlines(data),
    events = all.filter((ev) => !s.eventType || ev.type === s.eventType);
  const [year, month] = s.calendarMonth.split("-").map(Number),
    first = `${s.calendarMonth}-01`;
  const start = addDays(
    first,
    -(new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7,
  );
  const monthLabel = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${first}T12:00:00Z`));
  const cells = Array.from({ length: 42 }, (_, idx) => {
    const date = addDays(start, idx),
      daily = events.filter((ev) => ev.date === date);
    return `<div class="calendar-cell ${date.slice(0, 7) !== s.calendarMonth ? "other-month" : ""} ${date === s.today ? "is-today" : ""}"><div class="calendar-day"><span class="date-circle">${Number(date.slice(8))}</span><button class="calendar-add" data-action="new-event" data-date="${date}" aria-label="为 ${shortDate(date, true)} 添加日期">+</button></div>${daily.map((ev) => `<button class="calendar-event ${deadlinePhase(ev, data, s)}" data-action="open-event" data-id="${e(ev.id)}" title="${e(ev.title)} · ${e(zh(ev.type))}${ev.time ? ` · ${e(ev.time)} ${e(zh(ev.timezone || ""))}` : ""}">${ev.time ? `${e(ev.time)} ` : ""}${e(ev.title)}</button>`).join("")}</div>`;
  }).join("");
  const months = [...new Set(events.map((ev) => ev.date.slice(0, 7)))];
  return `${heading("截止日历", "集中查看申请、奖学金、推荐信和导师联系的重要日期。", button("添加日期", "new-event", "", "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="toolbar calendar-legend-row"><select class="filter-select" data-filter="eventType" aria-label="按日期类型筛选">${options(["Supervisor contact", "Application", "Scholarship", "Referee", "Interview", "Start date"], s.eventType, "全部类型")}</select><div class="legend"><span><i style="background:#d8bd83"></i>紧急（7 天内）</span><span><i style="background:#9cb2d1"></i>临近（8–30 天）</span><span><i style="background:#92b3a0"></i>30 天以后</span><span><i style="background:#d2a097"></i>已逾期</span></div><span class="filter-count">时间按每条记录的时区显示</span></div><section class="panel"><div class="calendar-toolbar"><div class="flex">${button("", "calendar-prev", 'aria-label="上个月" style="transform:rotate(180deg)"', "icon-btn", "chevron")}<span class="calendar-title">${monthLabel}</span>${button("", "calendar-next", 'aria-label="下个月"', "icon-btn", "chevron")}${button("今天", "calendar-today", "", "btn btn-sm")}</div><div class="segmented">${button("月历", "calendar-view", 'data-view="month"', s.calendarView === "month" ? "active" : "")}${button("时间线", "calendar-view", 'data-view="timeline"', s.calendarView === "timeline" ? "active" : "")}</div></div>${
    s.calendarView === "month"
      ? `<div class="calendar-week">${["周一", "周二", "周三", "周四", "周五", "周六", "周日"].map((d) => `<div class="weekday-head">${d}</div>`).join("")}</div><div class="calendar-grid">${cells}</div>`
      : events.length
        ? months
            .map(
              (m) =>
                `<div class="timeline-group"><h3 class="timeline-month">${new Intl.DateTimeFormat("zh-CN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T12:00:00Z`))}</h3>${events
                  .filter((ev) => ev.date.startsWith(m))
                  .map(
                    (ev) =>
                      `<div class="timeline-row"><span class="timeline-date">${shortDate(ev.date)}</span><div class="timeline-info"><button class="table-name" data-action="open-event" data-id="${e(ev.id)}"><h3>${e(ev.title)}</h3></button><p>${e(zh(ev.type))}${ev.time ? ` · ${e(ev.time)} ${e(zh(ev.timezone || data.settings.timezone))}` : ""}</p></div>${deadlineBadge(ev, data, s)}${button("", "open-event", `data-id="${e(ev.id)}" aria-label="编辑：${e(ev.title)}"`, "icon-btn", "edit")}</div>`,
                  )
                  .join("")}</div>`,
            )
            .join("")
        : empty(
            "暂无日程",
            "可添加日期，或在申请项目、奖学金及导师联系记录中填写日期。",
            "new-event",
            "添加日期",
            "calendar",
          )
  }</section><div class="hint-box section-gap">${i("info", 15)}<span>项目截止、奖学金、导师联系、推荐信及入学日期会从相应记录自动汇总。面试等独立事项可直接添加。修改关联日期会同步更新原记录。</span></div>`;
}
export function sprint(data, s) {
  const tasks = data.tasks.filter((t) => t.sprint),
    done = tasks.filter((t) => t.status === "Done").length,
    percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    dates = [...new Set(tasks.map((t) => t.dueDate))].sort();
  return `${heading("申请准备任务", "初始计划为 10 月 24 日至 11 月 1 日，可按实际进度调整任务和日期。", button("新建准备任务", "new-sprint-task", "", "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<section class="panel sprint-progress"><div class="progress-ring" style="--progress:${percent}"><strong>${percent}%</strong></div><div class="sprint-progress-main"><h2>已完成 ${done} / ${tasks.length} 项准备任务</h2><p>准备事项包括四份研究计划主版本、联系意向导师及确认推荐人。</p><div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div></div>${button("复核准备进度", "review-readiness", "", "btn btn-sm secondary-tool", "flag")}</section>${s.selectedSprintDate ? `<div class="toolbar"><span class="small muted">当前日期：${shortDate(s.selectedSprintDate, true)}</span>${button("显示全部日期", "clear-sprint-date", "", "text-link")}</div>` : ""}<div class="sprint-full-grid">${dates
    .filter((d) => !s.selectedSprintDate || d === s.selectedSprintDate)
    .map((date) => {
      const daily = tasks.filter((t) => t.dueDate === date);
      return `<section class="panel sprint-full-day ${date === s.today ? "active" : ""}"><div class="panel-head"><div><div class="eyebrow">${new Intl.DateTimeFormat("zh-CN", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}${date === s.today ? " · 今天" : ""}</div><h3>${shortDate(date)}</h3></div><div class="flex"><span class="mini-count">${daily.filter((t) => t.status === "Done").length}/${daily.length}</span>${button("", "move-sprint-day", `data-date="${date}" aria-label="调整 ${shortDate(date, true)} 的任务日期"`, "icon-btn", "edit")}</div></div><div class="task-list">${daily.map((t) => taskRow(t, s)).join("")}</div><div style="padding:10px 18px">${button("添加任务", "new-sprint-task", `data-date="${date}"`, "text-link", "plus")}</div></section>`;
    })
    .join("")}</div>`;
}

export function settings(data, s) {
  const field = (name, label, value, type = "text", help = "") =>
    `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${e(value)}" ${type === "date" ? "required" : ""}>${help ? `<small>${help}</small>` : ""}</label>`;
  return `${heading("数据与设置", "设置准备目标与时区，备份或恢复当前工作区。").replace("<h1>", '<h1 class="serif">')}<div class="settings-grid"><section class="panel settings-panel"><h2>工作区偏好</h2><p>准备目标和各项目的截止日期独立管理。过了目标日期，仍可继续使用工作区。</p><form id="settings-form"><div class="form-grid">${field("name", "你的姓名", data.settings.name)}${field("targetDate", "准备目标日期", data.settings.targetDate, "date")}<label class="field"><span>工作区时区</span><select name="timezone">${options(["Asia/Shanghai", "Asia/Hong_Kong", "Europe/London", "Europe/Copenhagen", "America/Toronto", "America/New_York", "Australia/Sydney", "UTC"], data.settings.timezone)}</select><small>仅填写日期时，截止时间按所选时区当天 23:59 计算。</small></label><label class="field"><span>外观</span><select name="theme">${options(["light", "dark"], data.settings.theme, "", (theme) => theme === "dark" ? "深色" : "浅色")}</select></label>${data.isDemo ? field("demoDate", "演示参考日期（选填）", data.settings.demoDate, "date", "留空时使用当前日期。设置参考日期只影响演示工作区。").replace("required", "") : ""}</div><div class="form-actions"><button class="btn btn-primary" type="submit">保存设置</button></div></form><div class="priority-key">${PRIORITIES.map((p) => `<div>${tag(p, p)}<span>${e(zh(PRIORITY_HELP[p]))}</span></div>`).join("")}</div></section><section class="panel settings-panel"><h2>备份与数据</h2><p>${data.isDemo ? "当前为演示工作区，导出文件会标明演示数据。" : "当前为个人工作区，演示数据单独保存。"}使用 JSON 可完整备份和恢复数据。</p><div class="data-actions">${[
    [
      "backup",
      "download",
      "导出完整 JSON 备份",
      "包含所有记录、任务、设置及附件",
    ],
    [
      "restore",
      "upload",
      "恢复 JSON 备份",
      "预览并确认后，备份内容将替换当前记录",
    ],
    [
      "import",
      "university",
      "导入申请项目表",
      "支持 CSV、TSV、XLSX，可选择工作表并匹配字段",
    ],
    [
      "export-csv",
      "file",
      "导出申请项目 CSV",
      "导出包含所有申请字段的电子表格",
    ],
    [
      "template-csv",
      "download",
      "下载空白 CSV 模板",
      "按模板表头填写后即可导入",
    ],
  ]
    .map(
      ([a, ico, title, text]) =>
        `<button class="data-action" data-action="${a}">${i(ico, 19)}<div><h3>${title}</h3><p>${text}</p></div>${i("chevron", 12)}</button>`,
    )
    .join(
      "",
    )}</div><div class="storage-note">${i("lock", 11)} 无需注册、API 密钥或付费服务。<br>最近备份：${data.settings.lastBackup ? e(new Date(data.settings.lastBackup).toLocaleString("zh-CN", { timeZone: data.settings.timezone })) : "尚未导出备份"}<br>浏览器按网址和设备分别保存数据。从本地版迁移至 GitHub Pages 时，请先导出 JSON，再在新网址恢复。</div></section><section class="panel settings-panel"><h2>存储与隐私</h2><p>记录和附件仅保存在当前浏览器，不会上传到 GitHub 或服务器。使用本地版时，请保持本地服务运行。离线缓存取决于浏览器支持。</p><div class="hint-box warning">${i("info", 14)}<span>清除浏览器数据或关闭无痕窗口可能导致记录丢失，请定期备份。备份会保存已添加的附件；外部链接指向的文件仍存放在原处。</span></div>${button("下载数据恢复文件（JSON）", "raw-backup", "", "btn", "download")}</section><section class="panel settings-panel"><h2>工作区管理</h2><p>演示工作区与个人工作区分别保存记录和附件。重置只影响当前工作区。</p><div class="data-actions">${button(data.isDemo ? "进入我的工作区" : "进入演示工作区", data.isDemo ? "personal" : "demo", "", "btn", "arrow")}${button(`重置${data.isDemo ? "演示" : "个人"}工作区…`, "reset-workspace", "", "btn btn-danger", "trash")}</div><div class="storage-note">预置的 2027/28 年度 HKPFS 初步申请截止日期已于 2026 年 10 月 24 日按研资局指引核实。其他演示项目、联系人和资助信息均为虚构示例。</div></section></div>`;
}
export function renderPage(data, s) {
  return (
    {
      dashboard,
      today,
      applications,
      supervisors,
      proposals,
      documents,
      references,
      scholarships,
      calendar,
      sprint,
      settings,
    }[s.page] || dashboard
  )(data, s);
}
