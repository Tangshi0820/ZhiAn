"use strict";
let learnTab = "专注",
  logPeriod = "全部日期",
  logSource = "全部来源",
  weekOffset = 0,
  focusLength = 25,
  logLimit = 40;
function learn() {
  const tabs = [
    ["专注", "专注计时"],
    ["复习", "复习"],
    ["记录", "专注记录"],
  ];
  return (
    title("学习", btn("go", "chart-column", "统计", "stats", "link")) +
    '<div class="studyTabs">' +
    segments("learnTab", tabs, learnTab) +
    "</div>" +
    (learnTab === "专注" ? focusView() : learnTab === "复习" ? review() : journal())
  );
}
const logType = (x) => (x.sourceType === "timer" ? "计时" : x.sourceType === "manual" ? "补记" : "旧版");
function logItem(x) {
  const d = new Date(x.startedAt),
    timed = x.sourceType === "timer";
  const time =
    timed && x.startedAt && Number.isFinite(d.getTime())
      ? pad(d.getHours()) + ":" + pad(d.getMinutes()) + " · "
      : "";
  return row(
    "log",
    timed ? "timer" : x.sourceType === "manual" ? "pen-line" : "history",
    E(x.title),
    time + logType(x) + " · " + E(x.path.split("/").pop()),
    x.id,
    tag(x.min + " 分钟", timed ? 0 : 2),
    timed ? 0 : 2,
  );
}
function dial(t) {
  const ticks = Array.from(
    { length: 60 },
    (_, i) =>
      '<path d="M75 14v' +
      (i % 5 ? 3 : 7) +
      '" transform="rotate(' +
      i * 6 +
      ' 75 75)" stroke="white" stroke-opacity="' +
      (i % 5 ? 0.38 : 0.76) +
      '" stroke-width="1.6" stroke-linecap="round"/>',
  ).join("");
  return (
    '<div class="dial"><svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="69" stroke-width="5" stroke="#ffffff38" fill="none"/>' +
    '<circle id="progressArc" cx="75" cy="75" r="69" stroke-linecap="round" transform="rotate(-90 75 75)" pathLength="100" stroke-dasharray="' +
    (t ? "0" : "75") +
    ' 100" stroke-width="5" stroke="#fff" fill="none"/>' +
    ticks +
    "</svg><strong " +
    (t ? "data-clock" : "") +
    ">" +
    (t ? "" : focusLength) +
    "</strong><span>" +
    (t ? (t.start ? "专注中" : "已暂停") : "分钟") +
    "</span></div>"
  );
}
function focusView() {
  const t = S.timer,
    xs = S.logs.filter((x) => x.date === day()),
    tasks = today()
      .filter((x) => !x.done)
      .sort((a, b) => Number(!!b.priority) - Number(!!a.priority));
  return (
    '<section class="focusHero">' +
    dial(t) +
    '<div class="focusSide">' +
    (t
      ? "<strong>" +
        E(t.title) +
        "</strong><span>目标 " +
        t.min +
        " 分钟</span>" +
        btn("focus", t.start ? "timer" : "pause", "查看计时", "", "primary")
      : '<strong>自由专注</strong><div class="quickTimes">' +
        list([15, 25, 45], (m) =>
          b("focusLength", m + "", m === focusLength ? "selected" : "", m, m + " 分钟"),
        ) +
        "</div>" +
        btn("instant", "play", "开始专注", "", "primary")) +
    "</div></section>" +
    (t
      ? '<div class="pair liveControls">' +
        btn("inlinePause", t.start ? "pause" : "play", t.start ? "暂停" : "继续", "", "soft") +
        btn("finish", "check", "结束并记录") +
        "</div>"
      : '<div class="row focusCustom"><small>正计时，目标 ' +
        focusLength +
        " 分钟</small>" +
        btn("customFocus", "sliders-horizontal", "自定义专注", "", "link") +
        "</div>") +
    '<div class="learnTotals">' +
    b(
      "todayLogs",
      "<small>今日学习</small><strong>" +
        sum(xs, "min") +
        " <small>分钟</small></strong>" +
        I("chevron-right", 16),
    ) +
    b(
      "learnTab",
      "<small>待复习</small><strong>" +
        due().length +
        " <small>篇</small></strong>" +
        I("chevron-right", 16),
      "",
      "复习",
    ) +
    "</div>" +
    head("从任务开始", more("goToday", "今日计划")) +
    panel(
      tasks.length
        ? list(tasks.slice(0, 3), (x) =>
            row(
              "focus",
              "play",
              E(x.title),
              E(x.path) + (x.priority ? " · 优先" : ""),
              x.id,
              tag(x.min + " 分钟"),
            ),
          )
        : row("task", "plus", "添加学习任务", "也可以直接开始自由专注"),
    ) +
    head("今天的记录", more("allStudy", "全部记录")) +
    panel(
      xs.length
        ? list(xs.slice(0, 3), logItem)
        : row("log", "pen-line", "补记学习时间", "纸上练习、听课也可以记在这里", "", "", 2),
    )
  );
}
function journal() {
  let xs = S.logs
    .filter(
      (x) =>
        (logPeriod === "全部日期" ||
          (logPeriod === "今天" ? x.date === day() : x.date >= monday(day()) && x.date <= day())) &&
        (logSource === "全部来源" || logType(x) === logSource),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const groups = new Map();
  xs.slice(0, logLimit).forEach((x) => {
    if (!groups.has(x.date)) groups.set(x.date, []);
    groups.get(x.date).push(x);
  });
  const types = [
    "全部来源",
    "计时",
    "补记",
    ...(S.logs.some((x) => logType(x) === "旧版") ? ["旧版"] : []),
  ];
  return (
    '<div class="row journalFilters">' +
    ["全部日期", "本周", "今天"]
      .map((k) => b("logPeriod", k, logPeriod === k ? "selected" : "", k))
      .join("") +
    '<select id="logSource" aria-label="记录来源">' +
    opts(types, logSource) +
    "</select></div>" +
    '<div class="row journalIntro"><div>共 <strong>' +
    sum(xs, "min") +
    "</strong> 分钟 · " +
    xs.length +
    " 条</div>" +
    btn("log", "plus", "补记", "", "soft") +
    "</div>" +
    (xs.some((x) => logType(x) === "旧版") ? under("旧版没有区分计时和补记，原有时长已保留。") : "") +
    (xs.length
      ? list(
          [...groups],
          ([d, records]) =>
            head(
              d === day() ? "今天" : d === day(-1) ? "昨天" : dateText(d),
              more("logDay", "查看当天", d),
            ) + panel(list(records, logItem)),
        ) + (xs.length > logLimit ? b("moreLogs", "再看 40 条", "wide soft") : "")
      : panel(no("这个范围内还没有学习记录", btn("learnTab", "timer", "去专注", "专注", "soft"))))
  );
}
document.addEventListener("change", (e) => {
  if (e.target.id === "logSource") {
    logSource = e.target.value;
    logLimit = 40;
    render();
  }
});
Object.assign(act, {
  learnTab: (t) => {
    learnTab = t;
    render();
    window.scrollTo(0, 0);
  },
  logPeriod: (t) => {
    logPeriod = t;
    logLimit = 40;
    render();
  },
  moreLogs: () => {
    logLimit += 40;
    render();
  },
  todayLogs: () => {
    logPeriod = "今天";
    logSource = "全部来源";
    act.learnTab("记录");
  },
  allStudy: () => {
    logPeriod = "全部日期";
    logSource = "全部来源";
    act.learnTab("记录");
  },
  goToday: () => {
    selected = day();
    planMode = "日程";
    go("plan");
  },
  focusLength: (v) => {
    focusLength = +v;
    render();
  },
  customFocus: () => {
    act.focus("");
    if (el("editor")) el("editor").elements.min.value = focusLength;
  },
  instant: () => {
    if (!S.timer)
      startTimer(
        { title: "自由学习", path: S.folders.includes("行测") ? "行测" : "收集箱", min: focusLength },
        true,
      );
  },
  inlinePause: () => {
    act.pause(true);
  },
});

// Weekly insights use only saved activities. Keep each note once and suppress
// earlier recall failures when the last attempt of that week succeeded.
function weeklyGaps(w) {
  const inside = (d) => d >= w.start && d <= w.stop;
  const byId = new Map(),
    seen = new Set();
  function add(id, reason) {
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(reason);
  }
  for (const r of S.reviews) {
    if (!inside(r.date) || !r.ref || seen.has(r.ref)) continue;
    seen.add(r.ref);
    if (marks.slice(0, 2).includes(r.status)) add(r.ref, "回忆 · " + r.status);
  }
  const totals = new Map();
  for (const p of S.practices) {
    if (!inside(p.date) || !p.ref) continue;
    const missed = p.total - p.right + p.guess;
    totals.set(p.ref, (totals.get(p.ref) || 0) + missed);
  }
  for (const [id, m] of totals) if (m) add(id, "练习中有 " + m + " 题未独立答对");
  for (const n of S.notes)
    if (inside(n.rewriteDate || n.date) && n.missedText)
      add(n.id, "改写漏了 " + pointsOf(n.missedText).length + " 个要点");
  return S.notes.filter((n) => byId.has(n.id)).map((n) => ({ n, reason: byId.get(n.id).join(" · ") }));
}
function recap() {
  const w = weekNumbers(day(), weekOffset),
    xs = S.logs.filter((x) => x.date >= w.start && x.date <= w.stop);
  const days = Array.from({ length: 7 }, (_, i) => day(i, w.start));
  const values = days.map((d) =>
      sum(
        xs.filter((x) => x.date === d),
        "min",
      ),
    ),
    peak = Math.max(...values, 1);
  const gaps = weeklyGaps(w),
    pendingTasks = w.tasks.filter((x) => !x.done),
    saved = S.notes.find((n) => n.weekStart === w.start);
  const practice = S.practices.filter((x) => x.date >= w.start && x.date <= w.stop);
  return (
    title("复盘", btn("go", "chart-column", "学习统计", "stats", "link")) +
    '<section class="recapPlot"><div class="row weekStepper">' +
    iconBtn("moveWeek", "chevron-left", "前一周", -1) +
    "<strong>" +
    (weekOffset === 0 ? "本周　" : weekOffset === -1 ? "上周　" : "") +
    md(w.start) +
    " – " +
    md(w.stop) +
    "</strong>" +
    (weekOffset < 0
      ? iconBtn("moveWeek", "chevron-right", "后一周", 1)
      : '<span class="icon" aria-hidden="true" style="opacity:.25">' + I("chevron-right") + "</span>") +
    '</div><div class="plotTotal"><strong>' +
    w.mins +
    "</strong> 分钟<span>学习 " +
    values.filter(Boolean).length +
    " 天 · 复习 " +
    w.rev +
    " 次</span></div>" +
    '<div class="daysPlot">' +
    list(days, (d, i) =>
      b(
        "logDay",
        "<small>" +
          (values[i] || "") +
          '</small><i style="height:' +
          (values[i] ? Math.max(7, Math.round((68 * values[i]) / peak)) : 4) +
          'px"></i><span>' +
          wd(d) +
          "</span>",
        d === day() ? "now" : "",
        d,
        dateText(d) + " · " + values[i] + " 分钟",
      ),
    ) +
    "</div>" +
    b(
      "summary",
      "<span>任务完成　" + progress(w.tasks) + "</span>" + bar(pct(w.tasks)) + I("chevron-right", 16),
      "plotTasks",
      weekOffset,
    ) +
    "</section>" +
    head("下次先练", gaps.length ? more("gapSession", "集中回忆", weekOffset, "layers") : "") +
    (gaps.length
      ? panel(
          list(gaps, ({ n, reason }) => {
            const planned = S.tasks.find((t) => t.ref === n.id && !t.done);
            return (
              '<div class="gapItem">' +
              b(
                "card",
                "<strong>" + E(n.title) + "</strong><small>" + E(reason) + "</small>",
                "grow",
                n.id,
              ) +
              (planned
                ? b("taskDetail", md(planned.date) + " 已排", "link", planned.id)
                : btn("gapTask", "plus", "安排", n.id, "soft")) +
              "</div>"
            );
          }),
        )
      : panel(row("go", "layers", "查看复习安排", "这周暂时没有待加强的知识点", "review"))) +
    head("每周整理", more("weekNote", saved ? "查看周记" : "写周记", weekOffset, "pen-line")) +
    panel(
      row(
        "summary",
        "list-checks",
        "未完成任务",
        pendingTasks.length
          ? "还有 " + pendingTasks.length + " 项，查看清单并调整日程"
          : w.tasks.length
            ? "这一周的任务都已完成"
            : "这一周还没有任务",
        weekOffset,
      ) +
        row(
          "practiceReport",
          "chart-column",
          "练习复盘",
          practice.length
            ? "这周独立答对 " +
                (sum(practice, "right") - sum(practice, "guess")) +
                " / " +
                sum(practice, "total") +
                " 题"
            : "记录在其他 App 的刷题结果",
          "",
          "",
          2,
        ) +
        row("record", "history", "回忆记录", "查看这一周的作答和自评", "", "", 1),
    ) +
    under("按周汇总最近一次未掌握的笔记、关联练习中的错题和蒙对题，以及改写遗漏的要点。点知识点看原笔记。")
  );
}
Object.assign(act, {
  moveWeek: (v) => {
    weekOffset = +v ? Math.min(0, weekOffset + Number(v)) : 0;
    render();
  },
  gapSession: (v) => {
    queue = weeklyGaps(weekNumbers(day(), +v)).map((x) => x.n.id);
    present(false);
  },
  gapTask: (id) => {
    const g = weeklyGaps(weekNumbers(day(), weekOffset)).find((g) => g.n.id === id);
    if (!g) return;
    const existing = S.tasks.find((x) => x.ref === id && !x.done);
    if (existing) return act.taskDetail(existing.id);
    taskEdit("", {
      title: "再练 · " + g.n.title.slice(0, 80),
      date: day(1),
      min: 15,
      path: g.n.path,
      ref: id,
      note: g.reason + "\n先独立回忆，再对照笔记。",
    });
  },
});
