"use strict";
let learnTab = "专注",
  logPeriod = "全部日期",
  logSource = "全部来源",
  focusLength = 25,
  logLimit = 40;
function learn() {
  return (
    title("学习", btn("go", "chart-column", "统计", "stats", "link")) +
    focusView() +
    '<div id="journal">' +
    head("专注记录") +
    journal() +
    "</div>"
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
        btn("focus", t.start ? "timer" : "pause", "全屏专注", "", "primary")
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
        "</div>" +
        b("discard", "放弃本次计时", "wide link abandon")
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
    b("allStudy", "<small>累计专注</small><strong>" + S.logs.length + " <small>次</small></strong>") +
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
  const types = ["全部来源", "计时", "补记", ...(S.logs.some((x) => logType(x) === "旧版") ? ["旧版"] : [])];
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
            head(d === day() ? "今天" : d === day(-1) ? "昨天" : dateText(d), more("logDay", "查看当天", d)) +
            panel(list(records, logItem)),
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
    if (t === "记录") el("journal").scrollIntoView();
    else window.scrollTo(0, 0);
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

let focusPhoto = "";
const scenes = ["松岚", "暮光", "夜航", "纯黑"];
function focusRoom() {
  const t = S.timer,
    theme =
      S.focusTheme === "照片" && focusPhoto
        ? "照片"
        : scenes.includes(S.focusTheme)
          ? S.focusTheme
          : scenes[0];
  return (
    '<section id="room" data-theme="' +
    theme +
    '">' +
    '<div class="row">' +
    iconBtn("back", "chevron-left", "返回", "", "icon") +
    btn("focusSettings", "palette", "背景", "", "soft") +
    "</div>" +
    '<div class="timeDisplay"><div class="sessionState">' +
    (t.start ? "专注中" : "已暂停") +
    "</div>" +
    '<strong data-clock></strong><div class="sessionBar"><i id="sessionProgress"></i></div><h2>' +
    E(t.title) +
    "</h2>" +
    "<p>目标 " +
    t.min +
    " 分钟</p></div>" +
    '<div class="roomActions">' +
    pair(
      btn("pause", t.start ? "pause" : "play", t.start ? "暂停" : "继续", "", "soft"),
      btn("finish", "check", "结束并记录"),
    ) +
    b("discard", "放弃本次计时", "wide link") +
    "</div></section>"
  );
}
act.focusSettings = () => {
  const current = el("room").dataset.theme;
  modal(
    "专注背景",
    '<div class="sceneGrid">' +
      list([...scenes, ...(focusPhoto ? ["照片"] : [])], (name, i) =>
        b("changeScene", name + (current === name ? I("check", 18) : ""), "scene scene" + i, name),
      ) +
      "</div>" +
      btn("uploadScene", "image-plus", focusPhoto ? "更换照片" : "从相册选择", "", "soft wide") +
      under("专注计时页运行时保持屏幕常亮，暂停或返回后恢复系统设置。"),
  );
};
act.changeScene = (name) => {
  S.focusTheme = name;
  commit("已更换专注背景");
};
act.uploadScene = () => el("focusPhoto").click();
el("focusPhoto").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const photo = await compress(file);
    const tx = db.transaction("state", "readwrite");
    tx.objectStore("state").put(photo, "focusPhoto");
    tx.oncomplete = () => {
      focusPhoto = photo;
      if (el("room") && $(".sceneGrid")) act.changeScene("照片");
    };
    tx.onabort = () => toast("背景保存失败，请检查存储空间");
  } catch {
    toast("请使用 25 MB 以内的照片");
  }
};
