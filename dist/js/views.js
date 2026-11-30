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
export const NAV = [
  ["dashboard", "Overview", "grid"],
  ["today", "Today", "sun"],
  ["applications", "Applications", "university"],
  ["supervisors", "Supervisors", "people"],
  ["proposals", "Research proposals", "book"],
  ["documents", "Documents", "folder"],
  ["references", "References", "mail"],
  ["scholarships", "Scholarships", "award"],
  ["calendar", "Deadline calendar", "calendar"],
  ["sprint", "Readiness sprint", "sprint"],
  ["settings", "Data & settings", "settings"],
];
export const button = (label, action, attrs = "", cls = "btn", ico = "") =>
  `<button class="${cls}" data-action="${action}" ${attrs}>${ico ? i(ico, 14) : ""}${label}</button>`;
export const linkButton = (label, page, cls = "text-link") =>
  `<button class="${cls}" data-nav="${page}">${label}${i("arrow", 12)}</button>`;
export const tag = (text, cls = "") =>
  `<span class="tag ${cls}">${e(text)}</span>`;
export const options = (values, current = "", all = "") =>
  `${all ? `<option value="">${e(all)}</option>` : ""}${values.map((v) => `<option value="${e(v)}" ${v === current ? "selected" : ""}>${e(v)}</option>`).join("")}`;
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
export function externalLink(url, label = "Official source") {
  const safe = safeUrl(url);
  return safe
    ? `<a class="text-link" href="${e(safe)}" target="_blank" rel="noopener noreferrer">${e(label)}${i("external", 11)}</a>`
    : '<span class="muted tiny">No verified link</span>';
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
  return `<aside class="sidebar ${s.sidebarOpen ? "open" : ""}" aria-label="Main navigation"><div class="brand"><span class="brand-mark">P</span><div><div class="brand-name">PhD Workspace</div><div class="brand-subtitle">APPLICATION COMMAND CENTER</div></div></div><div class="cycle"><span><span class="cycle-dot"></span>2026–27 application cycle</span>${i("down", 12)}</div><div class="nav-label">Workspace</div><nav>${NAV.slice(0, 9).map(navItem).join("")}<div class="nav-divider"></div><div class="nav-label">Make it happen</div>${navItem(NAV[9])}</nav><div class="sidebar-bottom"><div class="sprint-note"><div class="eyebrow">${i("flag", 10)} The next milestone</div><h3>Application ready.</h3><p>${shortDate(data.settings.targetDate, true)} · ${targetDays >= 0 ? `${targetDays} days to prepare` : "Keep your momentum"}</p><div class="progress-track" style="margin-top:12px"><div class="progress-fill" style="width:${readiness(data).percent}%"></div></div></div>${navItem(NAV[10])}<div class="profile"><span class="avatar">${e(data.settings.name ? data.settings.name.slice(0, 2).toUpperCase() : "YT")}</span><div><h3 style="font-size:10px">${e(data.settings.name || "Your research journey")}</h3><p class="tiny muted">${data.isDemo ? "Demo workspace" : "Personal workspace"}</p></div>${button("", "theme", 'aria-label="Toggle dark mode" title="Toggle dark mode"', "icon-btn", data.settings.theme === "dark" ? "sun" : "moon")}</div></div></aside><button class="screen-overlay" data-action="menu" aria-label="Close navigation"></button><div class="shell"><header class="topbar"><div class="breadcrumb">${button("", "menu", 'aria-label="Open navigation"', "icon-btn mobile-menu", "menu")}<span class="workspace-crumb">My workspace</span><span class="workspace-crumb">/</span><span class="current">${NAV.find((n) => n[0] === s.page)?.[1] || "Overview"}</span></div><div class="top-actions">${button(`${i("search", 14)}<span>Search your workspace</span><kbd>⌘ K</kbd>`, "search", 'aria-label="Search workspace"', "search-trigger")}<span class="local-label"><span class="dot"></span>Saved on this device</span><select class="workspace-select" data-action="workspace" aria-label="Select workspace">${options(
    ["demo", "personal"].map((v) => v),
    s.mode,
  )
    .replace(">demo<", ">DEMO DATA<")
    .replace(
      ">personal<",
      ">My workspace<",
    )}</select></div></header>${data.isDemo ? `<div class="demo-banner"><span class="demo-pill">DEMO DATA</span><span class="banner-text">Demo opportunities and contacts are fictional. HKPFS is an official reference.</span>${button("Use my workspace", "personal", "", "", "arrow")}</div>` : ""}${s.storageError ? `<div class="demo-banner" style="color:var(--red)">${i("info", 15)}${e(s.storageError)}${button("Recovery options", "recovery", "", "text-link")}</div>` : ""}<main id="main" class="content" tabindex="-1">${content}<footer class="footer"><span class="flex">${i("lock", 10)}Private by design. Your records stay in this browser.</span><span class="footer-note">A little progress, every day.</span><span>2026 — 27</span></footer></main></div>`;
}

export function taskRow(task, s, number = "") {
  return `<div class="task-row ${task.status === "Done" ? "done" : ""}" data-task="${e(task.id)}">${number ? `<span class="today-number">${number}</span>` : ""}<button class="task-check" role="checkbox" aria-checked="${task.status === "Done"}" aria-label="Complete ${e(task.title)}" data-action="complete-task" data-id="${e(task.id)}">${task.status === "Done" ? i("check", 12) : ""}</button><div class="task-main"><button class="task-title" data-action="edit-task" data-id="${e(task.id)}">${e(task.title)}</button><div class="task-meta">${tag(task.priority, task.priority)}<span>${e(task.category)}</span>${task.dueDate ? `<span class="separator">·</span><span class="${task.dueDate < s.today && task.status !== "Done" ? "overdue-text" : ""}">${e(relativeDate(task.dueDate, s.today))}</span>` : ""}${["Waiting", "Blocked"].includes(task.status) ? statusTag(task.status) : ""}${task.subtasks.length ? `<span class="separator">·</span><span>${task.subtasks.filter((x) => x.done).length}/${task.subtasks.length} subtasks</span>` : ""}</div>${task.subtasks.map((sub) => `<label class="subtask"><input type="checkbox" data-action="complete-subtask" data-id="${e(task.id)}" data-sub="${e(sub.id)}" ${sub.done ? "checked" : ""}>${e(sub.title)}</label>`).join("")}</div>${button("", "task-menu", `data-id="${e(task.id)}" aria-label="Actions for ${e(task.title)}"`, "icon-btn", "more")}</div>`;
}
function readinessPanel(data) {
  const p = readiness(data);
  return `<section class="panel readiness-panel"><div class="panel-head"><h2>Application readiness</h2>${button("", "readiness-info", 'aria-label="How readiness is calculated"', "icon-btn", "info")}</div><div class="panel-body"><div class="progress-overall"><div class="progress-ring" style="--progress:${p.percent}"><strong>${p.percent}<span style="font-size:11px">%</span></strong></div><div><h3>Your foundation is taking shape</h3><p>${p.done} of ${p.total} readiness checks complete<br>One step closer to your next chapter.</p></div></div>${p.rows.map((r) => `<button class="readiness-row" data-action="category" data-category="${e(r.category)}" title="${e(r.category)}: ${r.done} of ${r.total} checks complete"><div class="readiness-label"><span>${r.category}</span><span class="percentage">${r.percent}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${r.percent}%"></div></div></button>`).join("")}</div></section>`;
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
    hasPassed ? "Overdue" : relativeDate(event.date, s.today),
    hasPassed ? "overdue" : urgency(event.date, s.today),
  );
}
export function deadlineTable(events, data, s, limit = 5) {
  if (!events.length)
    return empty(
      "A clear horizon",
      "Add programme, scholarship or contact deadlines and they will come together here.",
      "new-event",
      "Add a deadline",
      "calendar",
    );
  return `<div class="table-wrap"><table class="deadline-table"><thead><tr><th>Deadline</th><th>Type</th><th>Date</th><th>Time remaining</th><th><span class="hidden">Open</span></th></tr></thead><tbody>${events
    .slice(0, limit)
    .map(
      (ev) =>
        `<tr><td><div class="table-mark"><span class="deadline-mark"><b>${ev.date.slice(8)}</b><small>${shortDate(ev.date).split(" ")[1]}</small></span><button class="table-name" data-action="open-event" data-id="${e(ev.id)}"><div class="title">${e(ev.title)}</div><div class="subtitle">${e(ev.subtitle || ev.type)}</div></button></div></td><td>${tag(ev.type, ev.type === "Scholarship" ? "purple" : ev.type === "Supervisor contact" ? "green" : "gray")}</td><td><span class="nowrap">${shortDate(ev.date)}</span>${ev.time ? `<div class="subtitle">${e(ev.time)} · ${e(ev.timezone || data.settings.timezone)}</div>` : ""}</td><td>${deadlineBadge(ev, data, s)}</td><td>${button("", "open-event", `data-id="${e(ev.id)}" aria-label="Edit ${e(ev.title)}"`, "icon-btn", "chevron")}</td></tr>`,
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
  const dateLabel = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${s.today}T12:00:00Z`));
  return `${heading("Your next chapter starts here.", "A clear plan. A focused mind. One application at a time.", button("View calendar", "calendar-nav", "", "btn secondary-tool", "calendar") + button("New task", "new-task", "", "btn btn-primary", "plus"), e(dateLabel), "dashboard-heading").replace("<h1>", '<h1 class="serif">')}<div class="milestones"><section class="milestone-main"><div><div class="eyebrow">Your immediate milestone</div><h2>Application ready.</h2><p>The foundation for every application,<br>ready for what comes next.</p><span class="target-date">${i("calendar", 12)}${shortDate(data.settings.targetDate, true)}${button("", "target-settings", 'aria-label="Edit readiness target"', "icon-btn", "edit")}</span></div><div class="countdown-circle" aria-label="Application Ready in ${Math.max(0, days)} days"><strong>${days < 0 ? Math.abs(days) : days}</strong><span>${days < 0 ? "days since target" : days === 0 ? "review today" : "days to go"}</span></div></section><section class="milestone-small"><div class="eyebrow">${i("award", 12)} HKPFS deadline</div>${hk ? `<div class="count-number">${hkClosed ? '<span style="font-size:22px">Closed</span>' : hkDays === null ? "—" : `${hkDays}<small>days</small>`}</div><h3>Hong Kong PhD Fellowship</h3><p>Initial application · ${shortDate(hk.deadline)}<br>${e(hk.deadlineTime || "Time to verify")} · ${e(hk.timezone || data.settings.timezone)}</p><div class="bottom"><span>2027/28 fellowship</span>${button("", "edit-record", `data-collection="scholarships" data-id="${e(hk.id)}" aria-label="View HKPFS"`, "icon-btn", "arrow")}</div>` : `<h3 style="margin-top:25px">No HKPFS route tracked</h3><p>Add a scholarship record.</p>`}</section><section class="milestone-small last-milestone"><div class="eyebrow">${i("mail", 12)} Next supervisor contact</div>${nearestContact ? `<div class="count-number">${dayDiff(nearestContact.date, s.today)}<small>days</small></div><h3>${e(nearestContact.title.replace(/^Contact /, ""))}</h3><p>${e(nearestContact.subtitle || "Supervisor outreach")}</p><div class="bottom"><span>${shortDate(nearestContact.date, true)}</span>${button("", "open-event", `data-id="${e(nearestContact.id)}" aria-label="View contact deadline"`, "icon-btn", "arrow")}</div>` : `<div class="count-number">—</div><h3>Plan your first conversation</h3><p>Set a contact or follow-up date.</p><div class="bottom">${linkButton("Open supervisors", "supervisors")}</div>`}</section></div>${overdue.length ? `<div class="hint-box danger">${i("clock", 14)}<span>${overdue.length} deadline${overdue.length === 1 ? " has" : "s have"} passed. Review the calendar and update the relevant statuses.</span>${linkButton("Review", "calendar")}</div>` : ""}<div class="stats-grid">${stat("Applications", data.applications.length, `${data.applications.filter((a) => ["Shortlisted", "Application preparing", "Positive reply"].includes(a.status)).length} priority opportunities`, "university", "applications")}${stat("Supervisor network", data.supervisors.length, `${contactCount} conversations started`, "people", "supervisors")}${stat("Research proposals", data.proposals.length, `${data.proposals.filter((p) => p.versions.some((v) => v.kind === "Master version" && v.status === "Ready")).length} master versions ready`, "book", "proposals")}${stat("Documents ready", readyDocs, `${data.documents.filter((d) => d.status === "Needs Update").length} need a little attention`, "folder", "documents", ` / ${data.documents.length}`)}</div><div class="dashboard-grid"><section class="panel"><div class="panel-head"><div class="flex"><h2>Today's focus</h2><span class="tag green" style="font-size:8px">${shortDate(s.today)}</span></div>${linkButton("Daily view", "today")}</div><div class="focus-tabs">${[
    ["today", "To do"],
    ["upcoming", "Coming up"],
    ["completed", "Completed"],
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
      : `<div class="focus-empty">${i("circleCheck", 28)}<p>${s.focusTab === "completed" ? "Every small step counts.<br>Your completed tasks will appear here." : "A little room to breathe.<br>No tasks in this view."}</p></div>`
  }</div><div class="panel-footer"><span>${data.tasks.filter((t) => t.status === "Done" && t.dueDate === s.today).length} completed today</span>${button("Add a task", "new-task", "", "text-link", "plus")}</div></section>${readinessPanel(data)}</div><section class="panel table-panel"><div class="panel-head"><div><h2>The readiness sprint</h2><div class="sub">A focused path from preparation to possibility.</div></div>${linkButton("Open sprint", "sprint")}</div>${sprintStrip(data, s)}<div class="sprint-caption">${i("flag", 12)}<span><strong>${shortDate(data.settings.targetDate)} is your readiness milestone.</strong> Programme and scholarship deadlines continue beyond it.</span></div></section><section class="panel table-panel"><div class="panel-head"><div><h2>On the horizon</h2><div class="sub">${nearestApp ? `Nearest application: ${e(nearestApp.title)} · ${shortDate(nearestApp.date, true)} · ${dayDiff(nearestApp.date, s.today)} days remaining` : "Your next application, scholarship and outreach deadlines."}</div></div>${linkButton("All deadlines", "calendar")}</div>${deadlineTable(
    upcoming.filter((ev) => ev.type !== "Start date"),
    data,
    s,
    4,
  )}</section>${data.applications.length ? `<section class="panel"><div class="panel-head"><div><h2>Applications in motion</h2><div class="sub">The opportunities you're making space for.</div></div>${linkButton("View database", "applications")}</div>${applicationTable(data.applications.filter((a) => a.priority === "P0" || a.priority === "P1").slice(0, 3), data, s, true)}</section>` : ""}`;
}

export function sprintStrip(data, s) {
  const dates = [
    ...new Set(data.tasks.filter((t) => t.sprint).map((t) => t.dueDate)),
  ].sort();
  return `<div class="sprint-strip">${dates
    .map((date) => {
      const tasks = data.tasks.filter((t) => t.sprint && t.dueDate === date),
        done = tasks.filter((t) => t.status === "Done").length;
      return `<button class="sprint-day ${date === s.today ? "active" : ""}" data-action="sprint-date" data-date="${date}"><div class="weekday">${new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}</div><div class="day-num">${date.slice(8).replace(/^0/, "")}<span style="font-size:9px;letter-spacing:0;margin-left:2px">${shortDate(date).split(" ")[1]}</span></div><div class="day-count">${done}/${tasks.length} tasks</div><div class="day-dot"><span style="width:${(done / tasks.length) * 100}%"></span></div></button>`;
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
  return `${heading("A little progress, every day.", "Start with what matters. Leave a clear trail for tomorrow.", button("New task", "new-task", "", "btn btn-primary", "plus"), `${shortDate(s.today, true)} · ${e(data.settings.timezone)}`).replace("<h1>", '<h1 class="serif">')}<div class="toolbar"><label class="filter-label">Focus area <select class="filter-select" data-filter="taskCategory" aria-label="Task category">${options(CATEGORIES, s.taskCategory, "All areas")}</select></label>${s.taskCategory ? button("Clear focus", "clear-task-filter", "", "text-link") : ""}<span class="filter-count">${data.tasks.filter((t) => t.status === "Done" && t.dueDate === s.today).length} tasks completed today</span></div><div class="secondary-grid"><div class="stack">${group("Top 3 must do", top, "Nothing due right now. Add a task or look ahead to your sprint.", true)}${group("Secondary tasks", secondary, "Your essentials have the room they need.")}${group("Coming up", open.filter((t) => t.dueDate > s.today).slice(0, 5), "No upcoming tasks.")}</div><div class="stack">${group("Waiting for", waiting, "No tasks waiting on someone else.")}<section class="panel"><div class="panel-head"><h2>Conversations & references</h2>${linkButton("Supervisors", "supervisors")}</div><div class="panel-body">${[...data.supervisors.filter((x) => ["Awaiting Reply", "Follow-up"].includes(x.replyStatus)).map((x) => ({ label: x.supervisor, detail: x.replyStatus, collection: "supervisors", id: x.id })), ...data.referees.filter((x) => x.status === "Requested").map((x) => ({ label: x.name, detail: "Reference requested", collection: "referees", id: x.id }))].map((x) => `<button class="search-result" data-action="edit-record" data-collection="${x.collection}" data-id="${e(x.id)}">${i("clock", 15)}<div>${e(x.label)}<div class="result-type">${e(x.detail)}</div></div>${i("chevron", 12)}</button>`).join("") || '<p class="small muted">No outstanding replies tracked.</p>'}</div></section>${group("Blocked tasks", blocked, "A clear path. No blockers recorded.")}<section class="panel"><div class="panel-head"><h2>Upcoming deadlines</h2>${linkButton("Calendar", "calendar")}</div>${deadlineTable(upcoming, data, s, 3)}</section></div></div><section class="panel section-gap"><div class="panel-head"><h2>Completed</h2><span class="mini-count">${data.tasks.filter((t) => t.status === "Done").length}</span></div><div class="task-list">${
    data.tasks
      .filter(
        (t) =>
          t.status === "Done" &&
          (!s.taskCategory || t.category === s.taskCategory),
      )
      .slice(-10)
      .map((t) => taskRow(t, s))
      .join("") ||
    '<div class="focus-empty" style="min-height:90px"><p>Completed tasks will appear here.</p></div>'
  }</div></section>`;
}

export function applicationTable(rows, data, s, compact = false) {
  const th = (label, key) =>
    `<th>${compact ? label : `<button data-action="sort" data-key="${key}">${label}${i(s.sortKey === key ? (s.sortDir === "asc" ? "down" : "chevron") : "down", 10)}</button>`}</th>`;
  return `<div class="table-wrap"><table class="${compact ? "" : "application-table"}"><thead><tr>${th("University / programme", "university")}${!compact ? th("Region", "country") : ""}${th("Research area", "researchArea")}${!compact ? th("Funding", "fundingCertainty") : ""}${th("Status", "status")}${th("Deadline", "deadline")}${th("Priority", "priority")}<th></th></tr></thead><tbody>${rows
    .map(
      (a) =>
        `<tr><td><div class="table-mark"><span class="university-mark">${e(
          a.university
            .split(" ")
            .map((x) => x[0])
            .slice(0, 2)
            .join(""),
        )}</span><button class="table-name" data-action="edit-record" data-collection="applications" data-id="${e(a.id)}"><div class="title">${e(a.university)}</div><div class="subtitle">${e(a.programme || a.department || "Add programme details")}</div></button></div></td>${!compact ? `<td><span class="nowrap">${e(a.country || "—")}</span><div class="subtitle">${a.qsRank ? `QS ${e(a.qsRank)}` : "Rank not recorded"}</div></td>` : ""}<td><span>${e(a.researchArea || "—")}</span><div class="subtitle">${e(a.supervisor)}</div></td>${!compact ? `<td>${tag(a.fundingCertainty || "Unverified", a.fundingCertainty === "Confirmed" ? "green" : "gray")}<div class="subtitle">${e(a.funding || "Research funding route")}</div></td>` : ""}<td>${statusTag(a.status)}</td><td class="nowrap">${a.deadline ? shortDate(a.deadline) : "—"}${a.deadline ? `<div class="subtitle">${e(relativeDate(a.deadline, s.today))}</div>` : ""}</td><td>${tag(a.priority, a.priority)}</td><td>${button("", "edit-record", `data-collection="applications" data-id="${e(a.id)}" aria-label="Edit ${e(a.university)}"`, "icon-btn", "more")}</td></tr>`,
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
  return `${heading("A world of possibilities.", "Build a shortlist with purpose. Research fit first, verified funding always.", button("Import", "import", "", "btn secondary-tool", "upload") + button("Export CSV", "export-csv", "", "btn secondary-tool", "download") + button("Add opportunity", "new-record", 'data-collection="applications"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="toolbar"><label class="search-field">${i("search", 14)}<input type="search" placeholder="University, supervisor, research area…" data-app-filter="q" value="${e(f.q)}" aria-label="Search applications"></label><select class="filter-select" data-app-filter="country" aria-label="Filter region">${options([...new Set(data.applications.map((a) => a.country).filter(Boolean))].sort(), f.country, "All regions")}</select><select class="filter-select" data-app-filter="funding" aria-label="Filter funding certainty">${options(["Unverified", "Competitive", "Confirmed", "Not funded"], f.funding, "All funding")}</select><select class="filter-select" data-app-filter="status" aria-label="Filter status">${options(APP_STATUSES, f.status, "All statuses")}</select><select class="filter-select" data-app-filter="priority" aria-label="Filter priority">${options(PRIORITIES, f.priority, "All priorities")}</select><span class="filter-count">${rows.length} / ${data.applications.length} opportunities</span><div class="more-filters"><label class="filter-label">Deadline on or before <input type="date" data-app-filter="deadline" value="${e(f.deadline)}" aria-label="Latest deadline"></label><label class="filter-label">Research <input type="text" data-app-filter="researchArea" placeholder="Research area" value="${e(f.researchArea)}" aria-label="Filter research area"></label>${button("Reset filters", "reset-filters", "", "text-link")}${button("Import CSV / XLSX", "import", "", "text-link", "upload")}${button("Export filtered rows", "export-csv", "", "text-link", "download")}</div></div><section class="panel">${rows.length ? applicationTable(rows, data, s) : empty(data.applications.length ? "No opportunities match these filters" : "Your next chapter begins with a shortlist", data.applications.length ? "Try a different region, research area or status, or clear the filters." : "Add a verified programme or import your existing database. Funding is unverified until you record its official source.", data.applications.length ? "reset-filters" : "new-application", data.applications.length ? "Clear filters" : "Add your first opportunity", "university")}</section><div class="hint-box section-gap">${i("info", 15)}<div>Funding certainty is a research judgement, not a guarantee. Record the official funding link and check whether a separate scholarship, nomination or tuition waiver is required. Click any opportunity to edit all 26 fields.</div></div>`;
}

export function supervisors(data, s) {
  const q = s.crmQ.toLowerCase(),
    rows = data.supervisors.filter((r) =>
      ["supervisor", "university", "researchTopics", "department"].some((k) =>
        (r[k] || "").toLowerCase().includes(q),
      ),
    );
  const list = `<section class="panel"><div class="table-wrap"><table><thead><tr><th>Supervisor</th><th>Research fit</th><th>Status</th><th>Contacted</th><th>Follow-up</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td><button class="table-name" data-action="edit-record" data-collection="supervisors" data-id="${e(r.id)}"><div class="title">${e(r.supervisor)}</div><div class="subtitle">${e(r.university)}</div></button></td><td>${tag(r.researchFit || "To assess", r.researchFit === "Strong" ? "green" : "gray")}<div class="subtitle">${e(r.researchTopics)}</div></td><td><select class="doc-status-select" data-action="crm-stage" data-id="${e(r.id)}" aria-label="Stage for ${e(r.supervisor)}">${options(CRM_STAGES, r.replyStatus)}</select></td><td>${r.dateContacted ? shortDate(r.dateContacted) : "—"}</td><td>${r.followUpDate ? shortDate(r.followUpDate) : "—"}</td><td>${button("", "edit-record", `data-collection="supervisors" data-id="${e(r.id)}" aria-label="Edit ${e(r.supervisor)}"`, "icon-btn", "edit")}</td></tr>`).join("")}</tbody></table></div></section>`;
  return `${heading("Start a meaningful conversation.", "A considered approach to finding the right research partnership.", button("Add supervisor", "new-record", 'data-collection="supervisors"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="board-controls"><label class="search-field">${i("search", 14)}<input type="search" data-filter="crmQ" value="${e(s.crmQ)}" placeholder="Find a supervisor or research topic…" aria-label="Search supervisors"></label><div class="segmented">${button(`${i("grid", 12)} Board`, "crm-view", 'data-view="board"', s.crmView === "board" ? "active" : "")}${button(`${i("filter", 12)} List`, "crm-view", 'data-view="list"', s.crmView === "list" ? "active" : "")}</div></div>${
    s.crmView === "list" && rows.length
      ? list
      : `<div class="kanban" aria-label="Supervisor contact board">${CRM_STAGES.map(
          (stage) => {
            const cards = rows.filter((r) => r.replyStatus === stage);
            return `<section class="kanban-col" data-stage="${e(stage)}" aria-label="${e(stage)}"><div class="kanban-head"><span><span class="stage-dot"></span>${stage}</span><span class="mini-count">${cards.length}</span></div>${cards.map((r) => `<article class="supervisor-card" draggable="true" data-drag-id="${e(r.id)}"><div class="flex between"><button class="table-name" data-action="edit-record" data-collection="supervisors" data-id="${e(r.id)}"><h3>${e(r.supervisor)}</h3></button>${button("", "edit-record", `data-collection="supervisors" data-id="${e(r.id)}" aria-label="Edit ${e(r.supervisor)}"`, "icon-btn", "more")}</div><p>${e(r.university)}</p><div class="topics">${e(r.researchTopics || "Add research topics")}</div>${tag(r.researchFit || "To assess", r.researchFit === "Strong" ? "green" : "gray")}${r.followUpDate ? `<p style="margin-top:10px">${i("clock", 10)} Follow up ${shortDate(r.followUpDate)}</p>` : ""}<div class="card-bottom"><select data-action="crm-stage" data-id="${e(r.id)}" aria-label="Move ${e(r.supervisor)}">${options(CRM_STAGES, stage)}</select>${r.officialPage ? externalLink(r.officialPage, "Profile") : i("people", 12)}</div></article>`).join("")}${!cards.length ? '<div class="kanban-empty">Room for a new connection.<br>Drop a contact here.</div>' : ""}${button("Add contact", "new-record", `data-collection="supervisors" data-stage="${e(stage)}"`, "kanban-add", "plus")}</section>`;
          },
        ).join("")}</div>`
  }<div class="hint-box">${i("info", 15)}<span>Drag cards between stages, or use each card's stage selector on mobile and with a keyboard. Moving a card records its status; contact dates and email details remain yours to confirm. This workspace never sends email.</span></div>`;
}

export function proposals(data, s) {
  return `${heading("Four directions. One research identity.", "Keep the thinking connected and the versions under control.", button("New proposal", "new-proposal", "", "btn secondary-tool", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="hint-box">${i("book", 15)}<span>Your proposal library manages files, links, versions and readiness. Write the research in your own editor, then keep its master, condensed and tailored versions here.</span></div><div class="proposal-grid">${data.proposals.map((p, idx) => `<article class="panel proposal-card"><div class="proposal-topline"><span class="proposal-code">${e(p.code || `RP ${idx + 1}`)}</span><span class="proposal-emblem">${i(["leaf", "sprint", "grid", "university"][idx % 4], 19)}</span></div><h2>${e(p.title)}</h2><div class="last-edited">${p.lastEdited ? `Last edited ${shortDate(p.lastEdited.slice(0, 10), true)}` : "A fresh direction, ready to develop."}</div>${p.versions.map((v) => `<div class="version-row"><div class="version-name">${i("file", 13)}<button class="table-name" data-action="edit-version" data-id="${e(p.id)}" data-version="${e(v.id)}">${e(v.kind)}${v.university || v.supervisor ? `<div class="subtitle tiny">${e(v.university || v.supervisor)}</div>` : ""}</button><span class="version-label">${e(v.label)}</span></div><div class="version-controls">${statusTag(v.status)}${v.fileId ? button("", "download-file", `data-file="${e(v.fileId)}" aria-label="Download ${e(v.kind)}"`, "icon-btn", "download") : v.url ? externalLink(v.url, "Open") : ""}${button("", "edit-version", `data-id="${e(p.id)}" data-version="${e(v.id)}" aria-label="Edit ${e(v.kind)} of ${e(p.title)}"`, "icon-btn", "edit")}</div></div>`).join("")}<div class="proposal-bottom">${button("Add tailored version", "new-version", `data-id="${e(p.id)}"`, "text-link", "plus")}${button("Edit direction", "edit-proposal", `data-id="${e(p.id)}"`, "text-link", "more")}</div></article>`).join("")}</div>`;
}
export function documents(data, s) {
  const rows = data.documents.filter(
    (d) => !s.docStatus || d.status === s.docStatus,
  );
  return `${heading("Everything in its place.", "A single, reliable checklist for the documents behind your applications.", button("Add document", "new-record", 'data-collection="documents"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="doc-summary">${DOC_STATUSES.map((status) => `<div class="summary-item"><strong>${data.documents.filter((d) => d.status === status).length}</strong>${statusTag(status)}</div>`).join("")}</div><div class="toolbar"><select class="filter-select" data-filter="docStatus" aria-label="Filter document status">${options(DOC_STATUSES, s.docStatus, "All documents")}</select><span class="filter-count">Files are stored privately in this browser · 15 MB per attachment</span></div><section class="panel"><div class="table-wrap"><table style="min-width:650px"><thead><tr><th>Document</th><th>Status</th><th>File / reference</th><th>Last updated</th><th>Actions</th></tr></thead><tbody>${rows.map((d) => `<tr><td><div class="table-mark">${i("file", 16)}<button class="table-name" data-action="edit-record" data-collection="documents" data-id="${e(d.id)}"><div class="title">${e(d.title)}</div><div class="subtitle">${e(d.notes.slice(0, 65))}</div></button></div></td><td><select class="doc-status-select" data-action="doc-status" data-id="${e(d.id)}" aria-label="Status of ${e(d.title)}">${options(DOC_STATUSES, d.status)}</select></td><td>${d.fileName ? `<div class="doc-filename">${e(d.fileName)}</div>` : d.url ? externalLink(d.url, "Open reference") : '<span class="tiny muted">No file attached</span>'}</td><td><span class="tiny muted">${d.updatedAt ? shortDate(d.updatedAt.slice(0, 10)) : "—"}</span></td><td><div class="doc-actions">${d.fileId ? button("", "download-file", `data-file="${e(d.fileId)}" aria-label="Download ${e(d.title)}"`, "icon-btn", "download") : ""}${button("", "edit-record", `data-collection="documents" data-id="${e(d.id)}" aria-label="Edit ${e(d.title)}"`, "icon-btn", "edit")}</div></td></tr>`).join("")}</tbody></table></div>${!rows.length ? empty("No documents in this view", "Choose another status to see the rest of your checklist.") : ""}</section><div class="hint-box section-gap">${i("lock", 15)}<span>A Ready status is your assessment; it does not imply an uploaded file. JSON backups include attached documents and proposal files. Clearing browser data removes local records, so keep an exported backup.</span></div>`;
}
export function references(data, s) {
  return `${heading("The people behind your next step.", "Confirm your referees, record requirements and keep requests on track.", button("Add referee", "new-record", 'data-collection="referees"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}${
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
              )}</span>${button("", "edit-record", `data-collection="referees" data-id="${e(r.id)}" aria-label="Edit ${e(r.name)}"`, "icon-btn", "more")}</div><h3>${e(r.name)}</h3><p>${e(r.university)}<br>${e(r.relationship)}</p>${statusTag(r.status)}<div class="card-bottom"><span class="tiny muted">${r.deadline ? `Due ${shortDate(r.deadline, true)}` : "No deadline set"}</span>${r.email ? `<a class="text-link" href="mailto:${e(r.email)}">${i("mail", 12)}Email</a>` : button("Add details", "edit-record", `data-collection="referees" data-id="${e(r.id)}"`, "text-link")}</div></article>`,
          )
          .join("")}</div>`
      : `<section class="panel">${empty("Build your referee circle", "Add the people who can speak to your research potential. Track their confirmation separately from each application’s recommendation status.", "new-referee", "Add your first referee", "people")}</section>`
  }<div class="hint-box section-gap">${i("info", 15)}<span>Referee requirements differ by programme. Confirm each person's permission, institutional email and submission route. A confirmed referee is not yet a submitted recommendation.</span></div>`;
}
export function scholarships(data, s) {
  return `${heading("A plan for the funding, too.", "Track the scholarship process independently of programme admission.", button("Add scholarship", "new-record", 'data-collection="scholarships"', "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="hint-box">${i("award", 16)}<span><strong>HKPFS has two distinct steps.</strong> Submit the RGC initial application by 1 Dec 2026, 12:00 noon Hong Kong time, then submit full applications to your selected universities by their respective deadlines. ${externalLink("https://cerg1.ugc.edu.hk/hkpfs/Explanatory/Explanatory_Init_App.jsp", "RGC guidance · verified 24 Oct 2026")}</span></div><section class="panel"><div class="table-wrap"><table style="min-width:1000px"><thead><tr><th>Scholarship</th><th>Funding / tuition</th><th>Stipend</th><th>Deadline</th><th>Process</th><th>Status</th><th>Source</th><th></th></tr></thead><tbody>${data.scholarships.map((r) => `<tr><td><button class="table-name" data-action="edit-record" data-collection="scholarships" data-id="${e(r.id)}"><div class="title">${e(r.scholarship)}</div><div class="subtitle">${e(r.university)}</div></button></td><td>${e(r.fundingType)}<div class="subtitle">Full tuition: ${e(r.fullTuition)}</div></td><td><span class="small">${e(r.stipend || "To verify")}</span></td><td class="nowrap">${shortDate(r.deadline, true)}<div class="subtitle">${e(r.deadlineTime || "Time to verify")} · ${e(r.timezone || "Timezone to verify")}</div></td><td><div class="small">Separate: ${e(r.separateApplication)}</div><div class="subtitle">Nomination: ${e(r.nominationRequired)}</div></td><td>${statusTag(r.status)}</td><td>${externalLink(r.officialLink, "Official page")}</td><td>${button("", "edit-record", `data-collection="scholarships" data-id="${e(r.id)}" aria-label="Edit ${e(r.scholarship)}"`, "icon-btn", "more")}</td></tr>`).join("")}</tbody></table></div>${!data.scholarships.length ? empty("Research your funding route", "Record official scholarship terms, deadlines and nomination requirements.", "new-scholarship", "Add scholarship", "award") : ""}</section>`;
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
  const monthLabel = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${first}T12:00:00Z`));
  const cells = Array.from({ length: 42 }, (_, idx) => {
    const date = addDays(start, idx),
      daily = events.filter((ev) => ev.date === date);
    return `<div class="calendar-cell ${date.slice(0, 7) !== s.calendarMonth ? "other-month" : ""} ${date === s.today ? "is-today" : ""}"><div class="calendar-day"><span class="date-circle">${Number(date.slice(8))}</span><button class="calendar-add" data-action="new-event" data-date="${date}" aria-label="Add deadline on ${date}">+</button></div>${daily.map((ev) => `<button class="calendar-event ${deadlinePhase(ev, data, s)}" data-action="open-event" data-id="${e(ev.id)}" title="${e(ev.title)} · ${e(ev.type)}${ev.time ? ` · ${ev.time} ${ev.timezone || ""}` : ""}">${ev.time ? `${e(ev.time)} ` : ""}${e(ev.title)}</button>`).join("")}</div>`;
  }).join("");
  const months = [...new Set(events.map((ev) => ev.date.slice(0, 7)))];
  return `${heading("See the whole journey.", "Every application has its own rhythm. Keep the important dates in sight.", button("Add deadline", "new-event", "", "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<div class="toolbar calendar-legend-row"><select class="filter-select" data-filter="eventType" aria-label="Filter deadline type">${options(["Supervisor contact", "Application", "Scholarship", "Referee", "Interview", "Start date"], s.eventType, "All deadline types")}</select><div class="legend"><span><i style="background:#d8bd83"></i>Urgent ≤7 days</span><span><i style="background:#9cb2d1"></i>Soon ≤30 days</span><span><i style="background:#92b3a0"></i>Later</span><span><i style="background:#d2a097"></i>Overdue</span></div><span class="filter-count">Times shown in each record's timezone</span></div><section class="panel"><div class="calendar-toolbar"><div class="flex">${button("", "calendar-prev", 'aria-label="Previous month" style="transform:rotate(180deg)"', "icon-btn", "chevron")}<span class="calendar-title">${monthLabel}</span>${button("", "calendar-next", 'aria-label="Next month"', "icon-btn", "chevron")}${button("Today", "calendar-today", "", "btn btn-sm")}</div><div class="segmented">${button("Month", "calendar-view", 'data-view="month"', s.calendarView === "month" ? "active" : "")}${button("Timeline", "calendar-view", 'data-view="timeline"', s.calendarView === "timeline" ? "active" : "")}</div></div>${
    s.calendarView === "month"
      ? `<div class="calendar-week">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="weekday-head">${d}</div>`).join("")}</div><div class="calendar-grid">${cells}</div>`
      : events.length
        ? months
            .map(
              (m) =>
                `<div class="timeline-group"><h3 class="timeline-month">${new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T12:00:00Z`))}</h3>${events
                  .filter((ev) => ev.date.startsWith(m))
                  .map(
                    (ev) =>
                      `<div class="timeline-row"><span class="timeline-date">${shortDate(ev.date)}</span><div class="timeline-info"><button class="table-name" data-action="open-event" data-id="${e(ev.id)}"><h3>${e(ev.title)}</h3></button><p>${e(ev.type)}${ev.time ? ` · ${e(ev.time)} ${e(ev.timezone || data.settings.timezone)}` : ""}</p></div>${deadlineBadge(ev, data, s)}${button("", "open-event", `data-id="${e(ev.id)}" aria-label="Edit ${e(ev.title)}"`, "icon-btn", "edit")}</div>`,
                  )
                  .join("")}</div>`,
            )
            .join("")
        : empty(
            "Your timeline is open",
            "Add deadlines or date your applications, scholarships and supervisor contacts.",
            "new-event",
            "Add a deadline",
            "calendar",
          )
  }</section><div class="hint-box section-gap">${i("info", 15)}<span>Programme, scholarship, contact, referee and start dates appear automatically from their records. Add interviews or standalone dates here. Editing a linked deadline updates its original record. No admission month is assumed.</span></div>`;
}
export function sprint(data, s) {
  const tasks = data.tasks.filter((t) => t.sprint),
    done = tasks.filter((t) => t.status === "Done").length,
    percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    dates = [...new Set(tasks.map((t) => t.dueDate))].sort();
  return `${heading("From almost ready to ready.", "The 24 October – 1 November preparation sprint. Every date and task is editable.", button("New sprint task", "new-sprint-task", "", "btn btn-primary", "plus")).replace("<h1>", '<h1 class="serif">')}<section class="panel sprint-progress"><div class="progress-ring" style="--progress:${percent}"><strong>${percent}%</strong></div><div class="sprint-progress-main"><h2>${done} of ${tasks.length} preparation tasks complete</h2><p>Your target is application infrastructure readiness, including four RP masters, outreach and confirmed referees.</p><div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div></div>${button("Review readiness", "review-readiness", "", "btn btn-sm secondary-tool", "flag")}</section>${s.selectedSprintDate ? `<div class="toolbar"><span class="small muted">Showing ${shortDate(s.selectedSprintDate, true)}</span>${button("Show all dates", "clear-sprint-date", "", "text-link")}</div>` : ""}<div class="sprint-full-grid">${dates
    .filter((d) => !s.selectedSprintDate || d === s.selectedSprintDate)
    .map((date) => {
      const daily = tasks.filter((t) => t.dueDate === date);
      return `<section class="panel sprint-full-day ${date === s.today ? "active" : ""}"><div class="panel-head"><div><div class="eyebrow">${new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}${date === s.today ? " · TODAY" : ""}</div><h3>${shortDate(date)}</h3></div><div class="flex"><span class="mini-count">${daily.filter((t) => t.status === "Done").length}/${daily.length}</span>${button("", "move-sprint-day", `data-date="${date}" aria-label="Move tasks on ${date}"`, "icon-btn", "edit")}</div></div><div class="task-list">${daily.map((t) => taskRow(t, s)).join("")}</div><div style="padding:10px 18px">${button("Add task", "new-sprint-task", `data-date="${date}"`, "text-link", "plus")}</div></section>`;
    })
    .join("")}</div>`;
}

export function settings(data, s) {
  const field = (name, label, value, type = "text", help = "") =>
    `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${e(value)}" ${type === "date" ? "required" : ""}>${help ? `<small>${help}</small>` : ""}</label>`;
  return `${heading("Make this space your own.", "Your plan, your data, your pace. Everything stays under your control.").replace("<h1>", '<h1 class="serif">')}<div class="settings-grid"><section class="panel settings-panel"><h2>Workspace preferences</h2><p>The readiness milestone and individual application deadlines are independent. Your workspace keeps working after 1 November.</p><form id="settings-form"><div class="form-grid">${field("name", "Your name", data.settings.name)}${field("targetDate", "Application Ready target", data.settings.targetDate, "date")}<label class="field"><span>Workspace timezone</span><select name="timezone">${options(["Asia/Shanghai", "Asia/Hong_Kong", "Europe/London", "Europe/Copenhagen", "America/Toronto", "America/New_York", "Australia/Sydney", "UTC"], data.settings.timezone)}</select><small>Date-only deadlines use the end of the day in this timezone.</small></label><label class="field"><span>Appearance</span><select name="theme">${options(["light", "dark"], data.settings.theme)}</select></label>${data.isDemo ? field("demoDate", "Demo reference date (optional)", data.settings.demoDate, "date", "Leave blank for the live date. A fixed demo clock never affects My workspace.").replace("required", "") : ""}</div><div class="form-actions"><button class="btn btn-primary" type="submit">Save preferences</button></div></form><div class="priority-key">${PRIORITIES.map((p) => `<div>${tag(p, p)}<span>${PRIORITY_HELP[p]}</span></div>`).join("")}</div></section><section class="panel settings-panel"><h2>Backups & data</h2><p>${data.isDemo ? "You are in the DEMO workspace. Exports are labelled as demo data." : "You are in My workspace. Demo records are stored separately."} Use JSON for a complete, restorable backup.</p><div class="data-actions">${[
    [
      "backup",
      "download",
      "Export full JSON backup",
      "Includes all records, tasks, settings and attached files",
    ],
    [
      "restore",
      "upload",
      "Restore a JSON backup",
      "Preview the source and confirm before replacing records",
    ],
    [
      "import",
      "university",
      "Import an application database",
      "CSV / TSV / XLSX · choose sheet and map columns",
    ],
    [
      "export-csv",
      "file",
      "Export applications to CSV",
      "Spreadsheet-friendly table with all application fields",
    ],
    [
      "template-csv",
      "download",
      "Download an empty CSV template",
      "Use these headers for a clean database import",
    ],
  ]
    .map(
      ([a, ico, title, text]) =>
        `<button class="data-action" data-action="${a}">${i(ico, 19)}<div><h3>${title}</h3><p>${text}</p></div>${i("chevron", 12)}</button>`,
    )
    .join(
      "",
    )}</div><div class="storage-note">${i("lock", 11)} No accounts, API keys, paid services or AI APIs are required.<br>Last backup: ${data.settings.lastBackup ? e(new Date(data.settings.lastBackup).toLocaleString("en-GB", { timeZone: data.settings.timezone })) : "No backup exported yet"}<br>Browsers isolate data by site address and device. Moving between localhost and GitHub Pages requires a JSON export and restore.</div></section><section class="panel settings-panel"><h2>Storage & privacy</h2><p>Records are saved to localStorage and files to IndexedDB. They are not uploaded to GitHub or any server. Keep the local server running for reliable local access. Offline caching depends on browser support.</p><div class="hint-box warning">${i("info", 14)}<span>Browser data can be cleared, and private browsing may discard it. Export backups regularly. Linked external files remain at their original location; only attached files are included in backups.</span></div>${button("Download recovery JSON", "raw-backup", "", "btn", "download")}</section><section class="panel settings-panel"><h2>Workspace controls</h2><p>Demo and personal workspaces have independent records and attachments. Resetting one never resets the other.</p><div class="data-actions">${button(data.isDemo ? "Open My workspace" : "Explore demo workspace", data.isDemo ? "personal" : "demo", "", "btn", "arrow")}${button(`Reset ${data.isDemo ? "demo" : "personal"} workspace…`, "reset-workspace", "", "btn btn-danger", "trash")}</div><div class="storage-note">Official seed information: HKPFS 2027/28 initial deadline, verified against RGC guidance on 24 October 2026. All other demo opportunities, contacts and financial fields are fictional. No PhD offer or funding guarantee is implied.</div></section></div>`;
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
