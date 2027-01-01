"use strict";
const $ = (s) => document.querySelector(s),
  el = (id) => document.getElementById(id);
const E = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const I = (n, z = 20) =>
  `<svg aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[n] || ""}</svg>`;
const b = (a, label, cls = "", v = "", title = "") =>
  `<button type="button" class="${cls}" data-a="${a}" data-v="${E(v)}" ${title ? 'aria-label="' + E(title) + '" title="' + E(title) + '"' : ""}>${label}</button>`;
const btn = (a, icon, label, v = "", cls = "primary") => b(a, I(icon, 18) + label, cls, v);
const iconBtn = (a, icon, title, v = "", cls = "icon") => b(a, I(icon), cls, v, title);
const next = (page, label = "查看全部") => b("go", label + I("chevron-right", 15), "link", page);
const wd = (s) => "日一二三四五六"[new Date(s + "T12:00:00").getDay()];
const md = (s) => Number(s.slice(5, 7)) + "月" + Number(s.slice(8)) + "日";
const dateText = (s) => (s ? s.slice(0, 4) + "年" + md(s) : "待定");
const rate = (a, n) => (n ? Math.round((a * 100) / n) + "%" : "—");
const sum = (arr, k) => arr.reduce((a, x) => a + Number(x[k] || 0), 0);

let S,
  db,
  legacy,
  page = "home",
  selected = day(),
  branch = "",
  filter = "全部",
  query = "",
  planMode = "日程",
  span = 7,
  lastDay = day(),
  toastId,
  submitFn,
  backFn,
  queue = [],
  draftPics = [],
  loaded = false;
const act = {},
  list = (a, fn) => a.map(fn).join(""),
  val = (k, id) => S[k].find((x) => x.id === id),
  isIn = (p, base) => !base || p === base || p.startsWith(base + "/");
const today = () => S.tasks.filter((x) => x.date === day()),
  late = () => S.tasks.filter((x) => !x.done && x.date < day());
const due = () => S.notes.filter((x) => x.due && x.due <= day()).sort(byDate("due")),
  byDate = (k) => (a, b) => a[k].localeCompare(b[k]);
const pending = () => S.events.filter((x) => !x.done).sort(byDate("date"));
const head = (t, a = "") => '<div class="row hd"><h2>' + t + "</h2>" + a + "</div>";
const tag = (t, k = 0) => '<small class="tag c' + k + '">' + E(t) + "</small>";
const tone = (p) => Math.max(0, Object.keys(modules).indexOf(p.split("/")[0])) % 6;
const under = (t) => "<p>" + t + "</p>",
  panel = (s) => '<section class="panel">' + s + "</section>";
const no = (t, extra = "") => '<div class="empty">' + I("inbox", 28) + under(t) + extra + "</div>";
const pair = (...xs) => '<div class="pair">' + xs.join("") + "</div>";
const more = (a, t, v = "", icon = "chevron-right") => b(a, t + I(icon, 16), "link", v);
const row = (a, i, t, n = "", v = "", right = "", k = 0) =>
  b(
    a,
    '<i class="tile c' +
      k +
      '">' +
      I(i) +
      '</i><span class="grow"><strong>' +
      t +
      "</strong>" +
      (n ? "<small>" + n + "</small>" : "") +
      "</span>" +
      right +
      I("chevron-right", 17),
    "line",
    v,
  );
const title = (t, action = "", hint = "") =>
  '<header class="row"><div><h1>' +
  t +
  "</h1>" +
  (hint ? under(hint) : "") +
  "</div>" +
  action +
  "</header>";
const pct = (xs) => (xs.length ? Math.round((xs.filter((x) => x.done).length / xs.length) * 100) : 0);
const bar = (n) => '<div class="bar"><i style="width:' + n + '%"></i></div>';
const field = (l, k, v = "", type = "text", attr = 'required maxlength="100"') =>
  "<label>" + l + '<input name="' + k + '" type="' + type + '" value="' + E(v) + '" ' + attr + "></label>";
const dateField = (l, k, v, optional = false) =>
  field(l, k, v, "date", (optional ? "" : "required ") + 'min="1900-01-01" max="2200-12-31"');
const area = (l, k, v = "", h = "") =>
  "<label>" + l + '<textarea name="' + k + '" placeholder="' + E(h) + '">' + E(v) + "</textarea></label>";
const opts = (a, v) =>
  list(a, (x) => {
    let [k, l] = Array.isArray(x) ? x : [x, x];
    return '<option value="' + E(k) + '" ' + (k === v ? "selected" : "") + ">" + E(l) + "</option>";
  });
const select = (l, k, a, v) =>
  "<label>" + l + '<select name="' + k + '">' + opts(a, v) + "</select></label>";
const check = (l, k, v) =>
  '<label class="ck"><input type="checkbox" name="' +
  k +
  '" ' +
  (v ? "checked" : "") +
  ">" +
  l +
  "</label>";
const end = (k = "", id = "", label = "保存") =>
  '<div class="foot">' +
  (id ? iconBtn("remove", "trash-2", "删除", k + ":" + id, "red icon") : "") +
  '<button class="primary" type="submit">' +
  I("check", 17) +
  label +
  "</button></div>";
const chips = (arr, v, a) =>
  '<div class="chips">' + list(arr, (k) => b(a, E(k), k === v ? "active" : "", k)) + "</div>";
const sortedFolders = () =>
  [...S.folders].sort(
    (x, y) =>
      S.folders.indexOf(x.split("/")[0]) - S.folders.indexOf(y.split("/")[0]) || x.localeCompare(y, "zh"),
  );
const folderField = (p) =>
  select(
    "知识目录",
    "path",
    sortedFolders().map((s) => [s, s.split("/").join(" › ")]),
    S.folders.includes(p) ? p : "收集箱",
  );
function toast(t) {
  clearTimeout(toastId);
  el("toast").textContent = t;
  el("toast").hidden = false;
  toastId = setTimeout(() => (el("toast").hidden = true), 2650);
}
const api = window.Zhian;
function syncDevice() {
  if (!api?.sync) return;
  const counts = (xs) => xs.reduce((m, d) => ((m[d] = (m[d] || 0) + 1), m), {});
  api.sync(
    JSON.stringify({
      title: S.exams[0]?.title || "",
      date: S.exams[0]?.date || "",
      tasks: counts(S.tasks.filter((x) => !x.done).map((x) => x.date)),
      reviews: counts(S.notes.map((x) => x.due).filter(Boolean)),
      events: counts(pending().map((x) => x.date)),
      time: S.notify,
    }),
  );
}
const read = (k) =>
  new Promise((yes, no) => {
    let r = db.transaction("state").objectStore("state").get(k);
    r.onsuccess = () => yes(r.result);
    r.onerror = no;
  });
const imageMeta = ({ images, ...x }) => ({ ...x, picCount: images.length });
function save(pics = [], drop = [], replace = false, state = S, writeSkin = false) {
  const tx = db.transaction("state", "readwrite"),
    store = tx.objectStore("state");
  if (replace || (el("body") && (pics.length || drop.length))) {
    clearTimeout(draftDelay);
    store.delete("draft");
  }
  if (replace) store.delete(IDBKeyRange.bound("pic:", "pic;"));
  for (let id of drop) store.delete("pic:" + id);
  for (let n of pics) store.put(n.images, "pic:" + n.id);
  const { wallpaper, ...lean } = state;
  if (writeSkin || replace) store.put(wallpaper || "", "wallpaper");
  store.put({ ...lean, trash: state.trash.map(imageMeta), notes: state.notes.map(imageMeta) }, "v2");
  tx.onabort = () => {
    el("error").hidden = false;
  };
  tx.oncomplete = () => {
    if (!replace) syncDevice();
  };
  return tx;
}
async function start() {
  try {
    db = await new Promise((yes, no) => {
      let r = indexedDB.open("zhian-data", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("state");
      r.onsuccess = () => yes(r.result);
      r.onerror = no;
    });
    legacy = (await read("v1")) || JSON.parse(localStorage.getItem("zhian1") || "null");
    S = await read("v2");
    if (!S) {
      S = legacy ? migrate(legacy.personal) : blank();
      save(S.notes);
    } else {
      upgrade(S);
      await Promise.all(
        [...S.notes, ...S.trash].map(
          async (x) => (x.images = x.picCount === 0 ? [] : (await read("pic:" + x.id)) || []),
        ),
      );
    }
    S.wallpaper = (await read("wallpaper")) || "";
    const draft = await read("draft");
    render();
    loaded = true;
    syncDevice();
    if (draft?.values) {
      noteEdit(val("notes", draft.id) ? draft.id : "", {}, draft);
      el("editor").dataset.dirty = "1";
      toast("已恢复上次未完成的笔记");
    }
    receive();
  } catch (e) {
    console.error(e);
    el("page").textContent =
      "无法读取本机数据。请检查存储空间并更新系统 WebView 后重试，请勿清除应用数据。";
  }
}
// Keep the previous read-only detail sheet when drilling into a child.
// Saving or dismissing clears this transient history. Never preserve an editor.
let parentSheet = null;
const detailLinks = new Set([
  "taskDetail",
  "log",
  "addLog",
  "card",
  "goal",
  "goalTask",
  "noteTask",
  "weekNote",
  "fromTask",
  "verifyTask",
  "practiceNew",
  "practiceEdit",
  "editNote",
  "rewrite",
  "schedule",
  "task",
  "record",
  "practiceReport",
]);
function modal(t, content, submit = null, back = null) {
  if (parentSheet) back = parentSheet;
  el("toast").hidden = true;
  el("layer").hidden = false;
  document.body.classList.add("locked");
  submitFn = submit;
  backFn = back;
  el("sheet").innerHTML =
    '<div class="row dialog"><h2>' +
    (back ? iconBtn("close", "chevron-left", "返回") : "") +
    t +
    "</h2>" +
    iconBtn("dismiss", "x", "关闭") +
    "</div>" +
    (submit ? '<form id="editor">' + content + "</form>" : content);
  el("sheet").scrollTop = 0;
}
function dismiss() {
  el("layer").hidden = true;
  el("sheet").innerHTML = "";
  document.body.classList.remove("locked");
  backFn = null;
  submitFn = null;
  draftPics = [];
  setTimeout(receive, 50);
}
function close(all = false) {
  if ($("#editor")?.dataset.dirty && !confirm("还没有保存，确定放弃修改吗？")) return;
  if (el("body")) {
    clearTimeout(draftDelay);
    db.transaction("state", "readwrite").objectStore("state").delete("draft");
  }
  if (backFn && !all) backFn();
  else dismiss();
}
function commit(msg = "已保存", ...args) {
  save(...args);
  dismiss();
  render();
  if (msg) toast(msg);
}
function put(k, o, v) {
  if (o.id) Object.assign(o, v);
  else S[k].unshift({ ...o, ...v, id: uid() });
  commit();
}
// Bottom tabs are roots. Shortcuts remember their actual caller and scroll position.
const trail = [];
let monthShown = "";
function go(p, node) {
  const root = node?.closest?.("nav");
  const origin = { page, y: window.scrollY, learnTab, monthShown, logPeriod, logSource, logLimit };
  if (p === "review" || p === "journal" || p === "allJournal") {
    learnTab = p === "review" ? "复习" : "记录";
    if (p === "allJournal") {
      logPeriod = "全部日期";
      logSource = "全部来源";
      logLimit = 40;
    }
    if (p === "journal") {
      logLimit = 40;
      logPeriod = "今天";
      logSource = "全部来源";
    }
    p = "learn";
  }
  if (root || p === "home") trail.length = 0;
  else if (p !== page) trail.push(origin);
  if (!root && node && p === "plan" && page === "home") {
    selected = day();
    planMode = "日程";
  }
  if (!root && node && p === "library" && page !== "library") {
    branch = query = "";
    filter = "全部";
  }
  if (p === "stats") monthShown = day().slice(0, 7);
  if (root && p === "learn" && page !== "learn") learnTab = "专注";
  if (root && p === page) {
    if (p === "plan") {
      selected = day();
      planMode = "日程";
    }
    if (p === "library") {
      branch = query = "";
      filter = "全部";
    }
    if (p === "learn") learnTab = "专注";
    if (p === "recap") weekOffset = 0;
  }
  dismiss();
  page = p;
  render();
  window.scrollTo(0, 0);
}
function goBack() {
  if (custom) {
    if (custom.full) act.fullSkin();
    else act.cancelSkin();
    return true;
  }
  if (!el("zoom").hidden) {
    el("zoom").hidden = true;
    return true;
  }
  if (!el("layer").hidden) {
    close();
    return true;
  }
  if (
    page === "library" &&
    (branch || filter !== "全部" || query) &&
    !(trail[trail.length - 1]?.page === "me" && branch === "资源收藏" && !query && filter === "全部")
  ) {
    if (query) query = "";
    else if (filter !== "全部") filter = "全部";
    else branch = parentOf(branch);
    render();
    return true;
  }
  if (page === "home") return false;
  const prev = trail.pop();
  if (prev) {
    page = prev.page;
    learnTab = prev.learnTab;
    monthShown = prev.monthShown;
    if (page === "learn") {
      logPeriod = prev.logPeriod;
      logSource = prev.logSource;
      logLimit = prev.logLimit;
    }
    render();
    window.scrollTo(0, prev.y);
  } else go("home");
  return true;
}
Object.assign(act, {
  close: () => close(),
  dismiss: () => close(true),
  go,
  back: goBack,
  remove: (v) => {
    const [k, id] = v.split(":"),
      o = val(k, id);
    if (k === "notes") return trashNotes([o]);
    if (
      !confirm("确认删除「" + o.title + "」？" + (k === "exams" ? "相关节点将保留。" : "此操作无法撤销。"))
    )
      return;
    S[k] = S[k].filter((x) => x !== o);
    if (k === "exams") for (const e of [...S.events, ...S.practices]) if (e.exam === id) e.exam = "";
    if (k === "goals") for (const t of S.tasks) if (t.goal === id) t.goal = "";
    if (k === "tasks") for (const n of [...S.notes, ...S.trash]) if (n.task === id) n.task = "";
    commit("已删除");
  },
});
function render() {
  appearance();
  el("page").dataset.view = page;
  $("nav").innerHTML = list(Object.entries(tabs), ([p, [t, i]]) =>
    b(
      "go",
      "<i>" + I(i, 22) + (p === "learn" && (due().length || S.timer) ? "<em></em>" : "") + "</i>" + t,
      page === p ? "current" : "",
      p,
    ),
  );
  el("page").innerHTML = { home, plan, library, learn, recap, me, stats, exam, backup }[page]();
  $("nav").hidden = !tabs[page];
  $("nav .current")?.setAttribute("aria-current", "page");
  tick();
}
document.addEventListener("click", (e) => {
  let a = e.target.closest("[data-a]");
  if (a) {
    if (a.closest("#sheet") && !submitFn && detailLinks.has(a.dataset.a)) {
      const previous = [...el("sheet").childNodes],
        scroll = el("sheet").scrollTop,
        back = backFn;
      parentSheet = () => {
        backFn = back;
        submitFn = null;
        draftPics = [];
        el("sheet").replaceChildren(...previous);
        el("sheet").scrollTop = scroll;
      };
    }
    try {
      act[a.dataset.a](a.dataset.v, a);
    } finally {
      parentSheet = null;
    }
  } else if (e.target === el("layer")) close();
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  let v = Object.fromEntries(new FormData(e.target));
  for (let k in v) v[k] = v[k].trim();
  if (v.title === "") return toast("请填写名称");
  submitFn(v);
});
document.addEventListener("input", (e) => {
  if (e.target.form) e.target.form.dataset.dirty = "1";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") goBack();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (loaded) appearance();
});

const daysLeft = (x) =>
  !x.date
    ? "日期待定"
    : diff(x.date) < 0
      ? "已过 " + -diff(x.date) + " 天"
      : diff(x.date) === 0
        ? "就在今天"
        : diff(x.date) + " 天";
const progress = (xs) => xs.filter((x) => x.done).length + " / " + xs.length;
function hero() {
  const x = S.exams[0];
  return b(
    x ? "chooseExam" : "examEdit",
    '<span class="heroTxt"><span class="heroTitle">' +
      I("flag", 16) +
      E(x ? x.title : "我的目标考试") +
      I("chevron-down", 15) +
      "</span>" +
      (!x
        ? "<strong>设置考试倒计时</strong><span>添加国考、省考或事业单位目标 " +
          I("arrow-right", 16) +
          "</span>"
        : '<span class="big">' +
          (x.date && diff(x.date) > 0
            ? "还剩 <strong>" + diff(x.date) + "</strong> 天"
            : "<strong>" + daysLeft(x) + "</strong>") +
          "</span><span>" +
          E(x.stage) +
          " · " +
          dateText(x.date) +
          "</span>") +
      "</span>",
    "hero",
  );
}
function taskList(xs) {
  return list(
    [...xs].sort((x, y) => Number(x.done) - Number(y.done) || Number(!!y.priority) - Number(!!x.priority)),
    (x) =>
      '<div class="task ' +
      (x.done ? "done" : "") +
      '">' +
      iconBtn(
        "toggle",
        x.done ? "circle-check" : "circle",
        x.done ? "撤销完成" : "完成任务",
        x.id,
        "ring",
      ) +
      b(
        "taskDetail",
        "<strong>" +
          E(x.title) +
          "</strong><small>" +
          tag(x.path.split("/")[0], tone(x.path)) +
          " " +
          x.min +
          " 分钟" +
          (x.priority ? " · 优先" : "") +
          (x.series ? " · 重复" : "") +
          (S.notes.some((n) => n.task === x.id || n.id === x.ref) ? " · 有笔记" : "") +
          "</small>",
        "grow",
        x.id,
      ) +
      (x.done
        ? iconBtn("fromTask", "notebook-pen", "写笔记", x.id)
        : iconBtn("focus", "play", "开始专注", x.id, "round")) +
      "</div>",
  );
}
function home() {
  const now = new Date().getHours(),
    ts = today(),
    ns = due(),
    mins = sum(
      S.logs.filter((x) => x.date === day()),
      "min",
    ),
    nearest = pending().filter((x) => diff(x.date) <= 3);
  const greet =
    now < 6 ? "夜深了" : now < 12 ? "早上好" : now < 14 ? "中午好" : now < 18 ? "下午好" : "晚上好";
  return (
    '<div class="mast">' +
    lakeScene() +
    title(
      greet + (S.name ? "，" + E(S.name) : "") + " " + I(now < 18 && now >= 6 ? "sun" : "moon", 23),
      '<div class="topActions">' +
        iconBtn("go", "user-round", "我的", "me", "icon topBell avatar") +
        "</div>",
      md(day()) + " · 星期" + wd(day()),
    ) +
    hero() +
    "</div>" +
    overview(ts, ns, mins) +
    (nearest.length
      ? b(
          "go",
          I("bell", 16) + E(nearest[0].title) + " · " + md(nearest[0].date) + I("chevron-right", 15),
          "notice",
          "exam",
        )
      : "") +
    '<div class="quick">' +
    list(
      [
        ["note", "pen-line", "记笔记"],
        ["wrong", "image-plus", "记错题"],
        ["focus", "timer", S.timer ? "<span data-clock></span>" : "专注计时"],
        ["task", "calendar-plus", "加任务"],
      ],
      ([a, i, l], k) => b(a, '<i class="tile c' + k + '">' + I(i, 21) + "</i>" + l),
    ) +
    "</div>" +
    timePanel() +
    head(
      "今日任务 " + (ts.length ? "<small>" + progress(ts) + "</small>" : ""),
      more("go", "看计划", "plan"),
    ) +
    (late().length
      ? b("delay", "有 " + late().length + " 个逾期任务，顺延至今天 " + I("arrow-right", 16), "notice")
      : "") +
    panel(
      ts.length
        ? bar(pct(ts)) + taskList(ts)
        : !S.started
          ? '<div class="start"><i class="tile c0">' +
            I("sunrise", 24) +
            "</i><div><strong>从第一周开始</strong>" +
            under("每天一小步，从选岗到整理错题。") +
            "</div></div>" +
            pair(
              btn("starter", "calendar-days", "预览七天计划"),
              btn("task", "plus", "自己安排", "", "soft"),
            )
          : no("今天还没有任务", btn("task", "plus", "添加任务", "", "soft")),
    ) +
    head("最近笔记", more("go", "知识库", "library")) +
    panel(
      S.notes.length
        ? list(S.notes.slice(0, 3), noteRow)
        : row("note", "notebook-pen", "写下第一条笔记", "可附截图、加标签和设置复习"),
    )
  );
}
const monday = (d) => day(-((new Date(d + "T12:00").getDay() + 6) % 7), d);
function plan() {
  const start = monday(selected),
    xs = S.tasks.filter((x) => x.date === selected);
  return (
    title("学习计划", iconBtn(planMode === "日程" ? "task" : "goal", "plus", "添加", "", "add")) +
    chips(["日程", "阶段 · 月 · 周"], planMode, "planMode") +
    (planMode === "日程"
      ? panel(
          '<div class="row cal">' +
            iconBtn("week", "chevron-left", "上一周", "-7") +
            b(
              "pickDay",
              selected.slice(0, 4) + " 年 " + Number(selected.slice(5, 7)) + " 月 " + I("chevron-down", 15),
            ) +
            b("date", "今天", "link", day()) +
            iconBtn("week", "chevron-right", "下一周", "7") +
            '</div><div class="week">' +
            list(
              Array.from({ length: 7 }, (_, i) => day(i, start)),
              (d) =>
                b(
                  "date",
                  "<small>" +
                    wd(d) +
                    "</small><strong>" +
                    Number(d.slice(8)) +
                    '</strong><i class="' +
                    (S.tasks.some((x) => x.date === d) ? "has" : "") +
                    '"></i>',
                  d === selected ? "picked" : d === day() ? "today" : "",
                  d,
                ),
            ) +
            "</div>",
        ) +
        head(
          md(selected) + " · " + (xs.length ? progress(xs) + " 完成" : "计划"),
          more("task", "加任务", "", "plus"),
        ) +
        panel(
          xs.length
            ? bar(pct(xs)) + taskList(xs)
            : no("这一天还没有安排", btn("task", "plus", "新建任务", "", "soft")),
        ) +
        (S.timer ? btn("focus", "timer", "继续查看专注计时", "", "wide soft") : "") +
        (late().length
          ? btn(
              "delay",
              "calendar-arrow-down",
              "顺延全部逾期任务（" + late().length + "）",
              "",
              "soft wide",
            )
          : "") +
        (xs.some((t) => !t.done)
          ? btn("tomorrow", "move-right", "将当天未完成任务移到次日", "", "soft wide")
          : "") +
        head("每周复盘") +
        weekCard() +
        head("计划工具") +
        panel(
          row("starter", "calendar-days", "新手七天计划", "预览并选定开始日期") +
            (selected <= day() ? row("log", "clock-3", "补记学习时间", md(selected), "", "", 1) : ""),
        )
      : S.goals.length
        ? list(S.goals, (g) => {
            let ts = S.tasks.filter((x) => x.goal === g.id);
            return panel(
              row(
                "goalDetail",
                "flag",
                E(g.title),
                E(g.type) + " · " + md(g.date) + " – " + md(g.to),
                g.id,
                tag(progress(ts)),
              ) + bar(pct(ts)),
            );
          })
        : no("给一个阶段、一个月或一周设定目标", btn("goal", "plus", "新建计划")))
  );
}
function taskEdit(id, pref = {}) {
  let o = val("tasks", id) || { min: 25, date: page === "plan" ? selected : day(), path: "行测", ...pref };
  modal(
    id ? "编辑任务" : "新建任务",
    field("任务名称", "title", o.title) +
      pair(
        dateField("计划日期", "date", o.date),
        field("预计分钟", "min", o.min, "number", 'required min="1" max="1440"'),
      ) +
      folderField(o.path) +
      select("所属计划", "goal", [["", "独立任务"], ...S.goals.map((g) => [g.id, g.title])], o.goal) +
      (id
        ? o.series
          ? under("仅修改这一次。" + more("stopSeries", "取消后续未完成任务", id))
          : ""
        : pair(
            select("重复", "repeat", ["不重复", "每天", "每周"]),
            dateField("重复至", "until", day(6, o.date), true),
          )) +
      check("优先完成", "priority", o.priority) +
      area("任务说明", "note", o.note, "今天想具体完成什么？") +
      end("tasks", id),
    (v) => {
      let step = v.repeat === "每天" ? 1 : v.repeat === "每周" ? 7 : 0;
      if (step && (!v.until || v.until < v.date || diff(v.until, v.date) > 365))
        return toast("重复结束日期需在开始后一年内");
      let g = val("goals", v.goal);
      if (
        g &&
        (v.date < g.date || (step ? v.until : v.date) > g.to) &&
        !confirm("日期超出所属计划范围，仍要关联吗？")
      )
        return;
      if (page === "plan") {
        selected = v.date;
        planMode = "日程";
      }
      const t = { ...v, priority: !!v.priority, min: +v.min, done: !!o.done };
      if (step) {
        t.series = uid();
        for (let d = day(step, v.date); d <= v.until; d = day(step, d))
          S.tasks.push({ ...t, ...(o.ref ? { ref: o.ref } : {}), id: uid(), date: d });
      }
      put("tasks", o, t);
    },
    id ? () => act.taskDetail(id) : null,
  );
}
Object.assign(act, {
  planMode: (k) => {
    planMode = k;
    render();
  },
  week: (v) => act.date(day(+v, selected)),
  date: (d) => {
    selected = d;
    render();
  },
  pickDay: () =>
    modal("跳到日期", dateField("日期", "date", selected) + end(), (v) => {
      dismiss();
      act.date(v.date);
    }),
  task: (id) => taskEdit(id),
  taskDetail: (id) => {
    let x = val("tasks", id);
    modal(
      "任务详情",
      "<h3>" +
        E(x.title) +
        "</h3>" +
        under(dateText(x.date) + " · " + x.min + " 分钟 · " + E(x.path)) +
        (x.note ? "<article>" + linkify(x.note) + "</article>" : "") +
        pair(
          btn("finishTask", "check", x.done ? "撤销完成" : "完成任务", id),
          btn("focus", "timer", "专注", id, "soft"),
        ) +
        (val("notes", x.ref)
          ? btn("practiceNew", "chart-column", "记录换题结果", x.ref, "wide soft")
          : "") +
        head("关联笔记", more("fromTask", "写笔记", id, "plus")) +
        list(
          S.notes.filter((n) => n.task === id || n.id === x.ref),
          noteRow,
        ) +
        btn("task", "square-pen", "编辑任务", id, "soft wide"),
    );
  },
  toggle: (id) => {
    let o = val("tasks", id);
    o.done = !o.done;
    save();
    render();
  },
  finishTask: (id) => {
    dismiss();
    act.toggle(id);
  },
  fromTask: (id) => noteEdit("", { task: id, path: val("tasks", id).path }),
  stopSeries: (id) => {
    let t = val("tasks", id);
    if (confirm("取消此日期后同组尚未完成的任务？")) {
      S.tasks = S.tasks.filter((x) => x.series !== t.series || x.date <= t.date || x.done);
      commit("已取消后续任务");
    }
  },
  delay: () => {
    if (confirm("把所有逾期未完成任务移到今天？")) {
      late().forEach((t) => (t.date = day()));
      selected = day();
      commit("已顺延至今天");
    }
  },
  tomorrow: () => {
    if (confirm("将这一天未完成的任务顺延一天？")) {
      S.tasks.filter((t) => !t.done && t.date === selected).forEach((t) => (t.date = day(1, selected)));
      selected = day(1, selected);
      commit("已顺延");
    }
  },
  goal: (id) => {
    let g = val("goals", id) || { date: day(), to: day(6) };
    modal(
      id ? "编辑计划" : "新建计划",
      field("计划目标", "title", g.title) +
        select("周期", "type", ["周计划", "月计划", "阶段计划"], g.type) +
        pair(dateField("开始", "date", g.date), dateField("结束", "to", g.to)) +
        area("验收标准", "note", g.note) +
        end("goals", id),
      (v) => {
        if (v.date > v.to) return toast("结束日期需要晚于或等于开始日期");
        put("goals", g, v);
      },
    );
  },
  goalDetail: (id) => {
    let g = val("goals", id);
    modal(
      E(g.type),
      "<h3>" +
        E(g.title) +
        "</h3>" +
        under(g.date + " 至 " + g.to) +
        under(E(g.note)) +
        taskList(S.tasks.filter((t) => t.goal === id).sort(byDate("date"))) +
        pair(btn("goalTask", "plus", "关联新任务", id), btn("goal", "square-pen", "编辑", id, "soft")),
    );
  },
  goalTask: (id) => taskEdit("", { goal: id, date: val("goals", id).date }),
  starter: () =>
    modal(
      "新手七天计划",
      list(
        first,
        ([t, n, p, m], i) =>
          "<details><summary>第 " + (i + 1) + " 天　" + t + "</summary>" + under(n) + "</details>",
      ) +
        dateField("从哪天开始", "date", day()) +
        end("", "", "加入计划"),
      (v) => {
        if (S.tasks.some((t) => t.seed) && !confirm("已添加过入门任务，确定再加一周吗？")) return;
        let goal = uid();
        S.goals.unshift({
          id: goal,
          title: "入门第一周",
          date: v.date,
          to: day(6, v.date),
          type: "周计划",
        });
        first.forEach(([title, note, path, min], i) =>
          S.tasks.push({
            title,
            note,
            path: S.folders.includes(path) ? path : "收集箱",
            min,
            date: day(i, v.date),
            id: uid(),
            goal,
            seed: true,
            done: false,
          }),
        );
        selected = v.date;
        S.started = true;
        planMode = "日程";
        save();
        go("plan");
        toast("已添加 7 项任务，点标题看详细步骤");
      },
    ),
});

const parentOf = (p) => p.split("/").slice(0, -1).join("/");
const noteRow = (n) =>
  row(
    "card",
    n.kind === "错题" ? "clipboard-pen" : n.path === "收集箱" ? "inbox" : n.pin ? "pin" : "file-text",
    (n.pin ? "↑ " : "") + E(n.title),
    E(n.path.replaceAll("/", " › ")) + " · " + md(n.date),
    n.id,
    n.star ? I("star", 16) : n.images.length ? I("image", 16) : "",
    tone(n.path),
  );
const matching = () =>
  S.notes
    .filter(
      (n) =>
        isIn(n.path, branch) &&
        {
          全部: true,
          收藏: n.star,
          错题: n.kind === "错题",
          待复习: n.due && n.due <= day(),
          已掌握: n.status === "已掌握",
        }[filter] &&
        queryMatch(n),
    )
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin));
function results() {
  const folders = S.folders.filter((p) => parentOf(p) === branch);
  const show = !query && filter === "全部";
  let ns = matching();
  return (
    collectionTip() +
    filteredReview(ns) +
    (show
      ? head(branch ? "子目录" : "我的目录", more("folderNew", "新建", "", "plus")) +
        '<div class="folders">' +
        list(folders, (p) =>
          b(
            "folder",
            '<i class="tile c' +
              tone(p) +
              '">' +
              I(
                {
                  行测: "chart-column",
                  申论: "notebook-pen",
                  事业单位: "briefcase-business",
                  时政积累: "book-text",
                  面试: "messages-square",
                  错题总结: "clipboard-check",
                  资源收藏: "bookmark",
                  收集箱: "inbox",
                  个人心得: "lightbulb",
                }[p] || "folder",
                19,
              ) +
              '</i><span class="grow"><strong>' +
              E(p.split("/").pop()) +
              "</strong><small>" +
              S.notes.filter((n) => isIn(n.path, p)).length +
              " 篇</small></span>",
            "folder",
            p,
          ),
        ) +
        "</div>"
      : "") +
    head(
      (branch ? "目录笔记" : "全部笔记") + " <small>" + ns.length + "</small>",
      organizeHeader(ns.length),
    ) +
    panel(
      ns.length
        ? list(ns, noteRow)
        : no(
            query || filter !== "全部" ? "没有找到匹配的笔记" : "把课程重点、截图或容易忘的步骤记下来",
            btn("note", "pen-line", "写笔记", "", "soft"),
          ),
    )
  );
}
function library() {
  return (
    title("知识库", iconBtn("note", "plus", "新建笔记", "", "add")) +
    '<div class="search">' +
    I("search") +
    '<input type="search" id="search" value="' +
    E(query) +
    '" placeholder="搜索笔记，空格分隔关键词">' +
    iconBtn("browseTags", "tags", "按标签筛选") +
    "</div>" +
    (branch
      ? '<div class="row crumb">' +
        iconBtn("folder", "chevron-left", "上一级", parentOf(branch)) +
        b("folder", "全部", "link") +
        '<strong class="grow">' +
        E(branch.replaceAll("/", " › ")) +
        "</strong>" +
        (branch !== "收集箱" ? iconBtn("folderEdit", "ellipsis", "管理目录") : "") +
        "</div>"
      : "") +
    chips(["全部", "收藏", "错题", "待复习", "已掌握"], filter, "filter") +
    '<div id="results">' +
    results() +
    "</div>"
  );
}
function folderForm(edit) {
  let base = edit ? parentOf(branch) : branch;
  modal(
    edit ? "管理目录" : "新建目录",
    field("目录名称", "title", edit ? branch.split("/").pop() : "", "text", 'required maxlength="30"') +
      select(
        "上级目录",
        "base",
        [["", "顶层目录"], ...sortedFolders().filter((p) => !edit || !isIn(p, branch))],
        base,
      ) +
      (edit ? btn("folderDelete", "trash-2", "删除目录", "", "red soft wide") : "") +
      end(),
    (v) => {
      const name = (v.base ? v.base + "/" : "") + v.title;
      if (v.title.includes("/") || v.title.includes("\\") || (S.folders.includes(name) && name !== branch))
        return toast("名称重复或含路径分隔符");
      if (edit) moveFolder(name);
      else S.folders.push(name);
      branch = name;
      commit();
    },
  );
}
function moveFolder(dest) {
  let rep = (p) => (isIn(p, branch) ? (dest ? dest + p.slice(branch.length) : "收集箱") : p);
  S.folders = dest ? S.folders.map(rep) : S.folders.filter((p) => !isIn(p, branch));
  for (let o of [...S.notes, ...S.trash, ...S.tasks, ...S.logs, ...(S.timer ? [S.timer] : [])])
    o.path = rep(o.path || "收集箱");
}
const linkify = (s) =>
  E(s).replace(
    /https?:\/\/[^\s<>"'，。；！、）]+/gi,
    (url) =>
      '<a href="' + url + '" target="_blank" rel="noopener">' + url + I("arrow-up-right", 13) + "</a>",
  );
function rich(n) {
  let used = new Set(),
    pic = (i) => {
      used.add(i);
      return n.images[i] ? '<img data-a="zoom" alt="笔记附图" src="' + E(n.images[i]) + '">' : "";
    };
  let body = E(n.body)
    .replace(/^## (.*)$/gm, '<strong class="bigTitle">$1</strong>')
    .replace(/\*\*([^\n]+?)\*\*/g, "<b>$1</b>")
    .replace(/==([^\n]+?)==/g, "<mark>$1</mark>")
    .replace(/~~([^~\n]+)~~/g, '<span class="accent">$1</span>')
    .replace(/!\[截图\]\((\d+)\)/g, (_, i) => pic(+i - 1));
  return "<article>" + body + list(n.images, (_, i) => (used.has(i) ? "" : pic(i))) + "</article>";
}
function card(id) {
  let n = val("notes", id),
    task = val("tasks", n.task) || S.tasks.find((t) => t.ref === id);
  modal(
    E(n.kind || "笔记"),
    '<div class="row">' +
      tag(n.path, tone(n.path)) +
      "<div>" +
      iconBtn("star", "star", n.star ? "取消收藏" : "收藏", id, "icon " + (n.star ? "on" : "")) +
      iconBtn("pin", "pin", n.pin ? "取消置顶" : "置顶", id, "icon " + (n.pin ? "on" : "")) +
      "</div></div><h3>" +
      E(n.title) +
      "</h3>" +
      under(n.date) +
      list(
        String(n.tags || "")
          .split(/[\s,，#]+/)
          .filter(Boolean),
        (k) => b("tagSearch", "#" + E(k), "tagLink", k),
      ) +
      (n.reason ? tag("错因 · " + n.reason, 3) : "") +
      rich(n) +
      (n.source ? under("来源　" + linkify(n.source)) : "") +
      (task ? row("taskDetail", "list-checks", E(task.title), "关联任务", task.id) : "") +
      under(E(n.status || "未复习") + " · " + (n.due ? "下次复习 " + dateText(n.due) : "未安排复习")) +
      pair(btn("editNote", "pen-line", "编辑", id, "soft"), btn("begin", "layers", "立即复习", id)) +
      pair(
        btn("schedule", "calendar-plus", "复习日期", id, "soft"),
        btn("noteTask", "list-plus", "安排任务", id, "soft"),
      ) +
      compareEntry(n) +
      practiceCard(n) +
      related(n),
  );
}
function noteEdit(id = "", pref = {}, draft = null) {
  let n = val("notes", id) || {
    path: (page === "library" && branch) || "收集箱",
    kind: "学习笔记",
    ...pref,
  };
  if (draft) n = { ...n, ...draft.values, images: draft.images };
  draftPics = [...(n.images || [])];
  modal(
    id ? "编辑笔记" : n.kind === "错题" ? "整理错题" : "新建笔记",
    field(
      "标题或回忆问题",
      "title",
      n.title,
      "text",
      'required maxlength="400" placeholder="写个标题，方便下次回忆"',
    ) +
      pair(
        folderField(n.path),
        select("类型", "kind", ["学习笔记", "错题", "素材", "知识卡", "资源", "岗位"], n.kind),
      ) +
      '<div id="reason" ' +
      (n.kind === "错题" ? "" : "hidden") +
      ">" +
      field("错因", "reason", n.reason, "text", 'placeholder="如分母找错、读漏条件"') +
      "</div>" +
      '<div class="templates">' +
      list(Object.keys(formats), (k) => b("template", E(k), "link", k)) +
      '<small id="draftHint">草稿自动保存</small></div>' +
      '<div class="toolbar">' +
      list(
        [
          ["heading-2", "小标题"],
          ["bold", "粗体"],
          ["highlighter", "高亮"],
          ["palette", "强调色"],
          ["list", "列表"],
        ],
        ([i, t], k) => iconBtn("format", i, t, k),
      ) +
      '<label class="icon">' +
      I("image-plus") +
      '<input type="file" id="photo" accept="image/*" hidden multiple></label>' +
      b("preview", "预览", "link") +
      "</div>" +
      '<textarea name="body" id="body" placeholder="' +
      (n.kind === "错题"
        ? "添加截图，写下正确思路和下次要检查的步骤…"
        : "写点什么，或插入截图。选中文字后点工具栏可添加样式…") +
      '">' +
      E(n.body) +
      '</textarea><div id="preview" hidden></div><div id="pics"></div>' +
      reviewFields(n) +
      field("标签", "tags", n.tags, "text", 'placeholder="如 #易错 #公式"') +
      field("来源或课程链接", "source", n.source, "text", 'placeholder="https://…"') +
      select(
        "关联任务",
        "task",
        [
          ["", "无"],
          ...S.tasks
            .filter((t) => t.id === n.task || Math.abs(diff(t.date)) <= 30)
            .sort(byDate("date"))
            .map((t) => [t.id, md(t.date) + " · " + t.title]),
        ],
        n.task,
      ) +
      dateField("下次复习（留空则不排期）", "due", n.due, true) +
      pair(b("setDue", "明天复习", "soft", "1"), b("setDue", "暂不安排", "soft", "")) +
      end("notes", id, "保存笔记"),
    (v) => {
      if (el("photo").disabled) return toast("图片处理中，请稍候");
      if (!v.body && !draftPics.length && !v.source) return toast("请填写正文、来源或添加图片");
      if (!draftPics.length) v.mask = "0";
      if (v.kind !== "错题") v.reason = "";
      const next = {
        ...n,
        ...v,
        id: id || uid(),
        images: [...draftPics],
        date: day(),
        level: n.level || 0,
      };
      S.notes = [next, ...S.notes.filter((x) => x.id !== id)];
      if (page === "library") {
        query = "";
        filter = "全部";
        if (!isIn(next.path, branch)) branch = "";
      }
      commit("笔记已保存", [next]);
    },
    id ? () => card(id) : null,
  );
  el("editor").dataset.noteId = id;
  el("editor").dataset.weekStart = n.weekStart || "";
  if (pref.kind === "错题" && !id) el("editor").elements.due.value = day(1);
  thumbs();
}
function thumbs() {
  maskPreview();
  el("pics").innerHTML = list(
    draftPics,
    (src, i) =>
      '<span><img src="' +
      E(src) +
      '" data-a="zoom">' +
      iconBtn("deletePic", "x", "移除图片", i) +
      "</span>",
  );
  if (!el("preview").hidden) el("preview").innerHTML = rich({ body: el("body").value, images: draftPics });
}
function insert(pre, post = "", fallback = "", keep = true) {
  let f = el("body"),
    a = keep ? f.selectionStart : f.selectionEnd,
    z = f.selectionEnd,
    mid = keep ? f.value.slice(a, z) || fallback : "";
  if (!keep && ["==", "**", "~~"].includes(f.value.slice(a, a + 2))) a += 2;
  f.setRangeText(pre + mid + post, a, keep ? z : a, "end");
  if (keep) {
    f.focus();
    f.setSelectionRange(a + pre.length, a + pre.length + mid.length);
  }
  el("editor").dataset.dirty = 1;
  draftLater();
  thumbs();
}
async function compress(file) {
  if (file.size > 25 * 1024 * 1024) throw Error();
  let u = URL.createObjectURL(file),
    im = new Image();
  try {
    im.src = u;
    await im.decode();
    let scale = Math.min(1, 2000 / Math.max(im.width, im.height)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(im.width * scale));
    canvas.height = Math.max(1, Math.round(im.height * scale));
    let ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(u);
  }
}
document.addEventListener("change", async (e) => {
  let f = e.target;
  if (f.name === "kind" && el("reason")) el("reason").hidden = f.value !== "错题";
  if (f.name === "type" && el("editor").elements.to && !val("goals", el("editor").dataset.id)) {
    let form = f.form.elements;
    if (form.date.value && f.value !== "阶段计划")
      form.to.value =
        f.value === "周计划"
          ? day(6, form.date.value)
          : day(-1, day(32, form.date.value.slice(0, 7) + "-01").slice(0, 7) + "-01");
  }
  if (f.id === "photo") {
    f.disabled = true;
    for (let file of f.files) {
      if (draftPics.length >= 12) {
        toast("一篇笔记最多 12 张图片");
        break;
      }
      try {
        let src = await compress(file);
        if (!f.isConnected) return;
        draftPics.push(src);
        insert("\n![截图](" + draftPics.length + ")\n", "", "", false);
      } catch {
        toast("无法读取图片，请使用 25 MB 以内的常规照片或截图");
      }
    }
    f.disabled = false;
    f.value = "";
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    el("results").innerHTML = results();
  }
});
el("zoom").onclick = () => (el("zoom").hidden = true);
document.addEventListener("click", (e) => {
  let a = e.target.closest("a");
  if (a && api && /^https?:$/.test(a.protocol)) {
    e.preventDefault();
    api.openLink(a.href);
  }
});
Object.assign(act, {
  folder: (p) => {
    branch = p;
    filter = "全部";
    query = "";
    go("library");
  },
  filter: (k) => {
    filter = k;
    render();
  },
  folderNew: () => folderForm(false),
  folderEdit: () => folderForm(true),
  folderDelete: () => {
    if (confirm("删除当前目录和所有子目录？其中的笔记和任务会移到收集箱。")) {
      moveFolder("");
      branch = parentOf(branch);
      commit("已移至收集箱");
    }
  },
  card,
  tagSearch: (k) => {
    branch = "";
    query = "#" + k;
    filter = "全部";
    go("library");
  },
  note: () => noteEdit(),
  editNote: (id) => noteEdit(id),
  wrong: () => noteEdit("", { kind: "错题", path: S.folders.includes("错题总结") ? "错题总结" : "收集箱" }),
  zoom: (_, e) => {
    el("zoom").hidden = false;
    $("#zoom img").src = e.src;
  },
  format: (i) => {
    if (el("body").hidden) act.preview();
    insert(
      ...[
        ["\n## ", "", "小标题"],
        ["**", "**", "重点"],
        ["==", "==", "高亮"],
        ["~~", "~~", "强调"],
        ["\n• ", "", "要点"],
      ][i],
    );
  },
  preview: () => {
    let a = el("body").hidden;
    el("body").hidden = !a;
    el("preview").hidden = a;
    $('[data-a="preview"]').textContent = a ? "预览" : "编辑";
    thumbs();
  },
  deletePic: (i) => {
    if (+i === 0) el("editor").elements.mask.value = "0";
    draftPics.splice(+i, 1);
    el("body").value = el("body").value.replace(/!\[截图\]\((\d+)\)/g, (s, k) =>
      +k === +i + 1 ? "" : +k > +i + 1 ? "![截图](" + (k - 1) + ")" : s,
    );
    el("editor").dataset.dirty = 1;
    draftLater();
    thumbs();
  },
  setDue: (v) => {
    el("editor").elements.due.value = v ? day(+v) : "";
    el("editor").dataset.dirty = 1;
    draftLater();
  },
  schedule: (id) => {
    let n = val("notes", id);
    modal(
      "复习日期",
      dateField("下次复习（留空取消）", "due", n.due || day(1), true) + end(),
      (v) => {
        n.due = v.due;
        commit("复习安排已更新");
      },
      () => card(id),
    );
  },
  noteTask: (id) => {
    let n = val("notes", id);
    taskEdit("", { title: "复习 · " + n.title.slice(0, 80), path: n.path, ref: id });
  },
});
for (let k of ["pin", "star"])
  act[k] = (id) => {
    let n = val("notes", id);
    n[k] = !n[k];
    save();
    render();
    card(id);
  };

function review() {
  const d = due(),
    future = S.notes.filter((n) => n.due > day()).sort(byDate("due")),
    completed = S.reviews.filter((x) => x.date === day()).length;
  return (
    '<div class="row reviewInfo"><small>今天已复习 ' +
    completed +
    " 次</small>" +
    btn("record", "history", "复习记录", "", "link") +
    "</div>" +
    '<section class="deck"><div>' +
    I("layers", 22) +
    " 今日待复习</div><strong>" +
    d.length +
    " <small>条</small></strong>" +
    (d.length ? btn("begin", "play", "开始复习") : btn("go", "book-open", "从知识库选择", "library")) +
    "</section>" +
    weakNotes() +
    head("今日队列") +
    panel(d.length ? list(d, noteRow) : no("没有待复习的笔记")) +
    head("接下来") +
    panel(
      future.length
        ? list(future, (n) =>
            row("card", "calendar-days", E(n.title), dateText(n.due), n.id, tag(n.status || "待复习", 1)),
          )
        : row("go", "calendar-plus", "安排复习", "打开一篇笔记，设置复习日期", "library"),
    ) +
    under(
      "首次没记住的笔记保留在今天的队列，再试一次后改到明天。有点模糊就明天看。当天新笔记先隔一天，隔天能回忆起来再逐步延至 3、7、15、30 天。",
    )
  );
}
// Advance at most once per local day. A same-day retry after a lapse
// should stay close, even if it succeeds.
function nextReview(n, i) {
  const todayHistory = S.reviews.filter((r) => r.ref === n.id && r.date === day());
  const lapse = todayHistory.some((r) => r.status === marks[0]);
  if (i === 0) return { days: lapse ? 1 : 0, level: 0 };
  if (i === 1) return { days: 1, level: Math.max(0, n.level - 1) };
  if (lapse) return { days: 1, level: 1 };
  if (todayHistory.length) {
    return { days: Math.max(1, n.due ? diff(n.due) : 1), level: n.level };
  }
  const step = n.level === 0 && n.date < day() ? 1 : n.level;
  return { days: [1, 3, 7, 15, 30][Math.min(4, step)], level: Math.min(4, step + 1) };
}
function reviewLabel(n, i) {
  const gap = nextReview(n, i).days;
  return gap === 0 ? "今天再看" : gap === 1 ? "明天" : gap + " 天后";
}
function elapsed(t) {
  return t.seconds + (t.start ? Math.max(0, Math.floor((Date.now() - t.start) / 1000)) : 0);
}
function tick() {
  if (S?.timer) {
    let s = Math.max(0, elapsed(S.timer));
    const clockText =
      (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
    document.querySelectorAll("[data-clock]").forEach((x) => (x.textContent = clockText));
  }
  if (S?.timer && el("progressArc"))
    el("progressArc").setAttribute(
      "stroke-dasharray",
      Math.min(100, (elapsed(S.timer) / Math.max(S.timer.min * 60, 1)) * 100) + " 100",
    );
  if (S && !custom && lastDay !== day() && el("layer").hidden) {
    if (selected === lastDay) selected = day();
    if (monthShown === lastDay.slice(0, 7)) monthShown = day().slice(0, 7);
    lastDay = day();
    render();
    syncDevice();
  }
}
function timer() {
  let t = S.timer;
  modal(
    "专注计时",
    '<div class="center"><h3>' +
      E(t.title) +
      '</h3><strong class="clock" data-clock></strong>' +
      under("目标 " + t.min + (t.start ? " 分钟 · 关闭后仍会继续计时" : " 分钟 · 已暂停")) +
      "</div>" +
      pair(
        btn("pause", t.start ? "pause" : "play", t.start ? "暂停" : "继续", "", "soft"),
        btn("finish", "check", "结束并记录"),
      ) +
      b("discard", "放弃这次计时", "wide link"),
  );
  tick();
}
function logEdit(id, t) {
  let o = val("logs", id) || {
    date: page === "plan" ? selected : day(),
    title: "自习",
    min: 30,
    path: "行测",
  };
  if (t)
    o = {
      ...o,
      title: t.title,
      date: day(),
      min: Math.max(1, Math.min(1440, Math.round(elapsed(t) / 60))),
      path: t.path,
      sourceType: "timer",
      targetMin: t.min,
      startedAt: t.startedAt || 0,
      taskId: t.id || "",
    };
  let task = t && val("tasks", t.id);
  modal(
    t ? "记录本次专注" : id ? "编辑学习记录" : "补记学习时间",
    (o.sourceType === "timer" ? under("专注计时 · 原定 " + E(o.targetMin) + " 分钟") : "") +
      field("学习内容", "title", o.title) +
      folderField(o.path) +
      pair(
        dateField("学习日期", "date", o.date),
        field("分钟", "min", o.min, "number", 'required min="1" max="1440"'),
      ) +
      (task ? check("同时完成任务", "done", true) : "") +
      end("logs", id),
    (v) => {
      if (v.date > day()) return toast("不能记录未来时间");
      if (t) {
        S.timer = null;
        if (task && v.done) task.done = true;
      }
      if (!id && !t) o.sourceType = "manual";
      if (page === "learn" && learnTab === "记录") {
        if ((logPeriod === "今天" && v.date !== day()) || (logPeriod === "本周" && v.date < monday(day())))
          logPeriod = "全部日期";
        if (logSource !== "全部来源" && logSource !== logType(o)) logSource = "全部来源";
      }
      delete v.done;
      put("logs", o, { ...v, min: +v.min });
    },
    t ? timer : null,
  );
}
Object.assign(act, {
  begin: (id) => {
    queue = id ? [id] : due().map((n) => n.id);
    present(false);
  },
  reveal: () => present(true),
  grade: (i) => {
    let n = val("notes", queue.shift());
    const next = nextReview(n, +i);
    n.due = day(next.days);
    n.level = next.level;
    n.status = marks[+i];
    S.reviews.unshift({
      id: uid(),
      ref: n.id,
      title: n.title,
      date: day(),
      status: n.status,
      prompt: n.prompt || "",
      answer: response,
    });
    save();
    render();
    present(false);
  },
  focus: (id) => {
    if (S.timer) {
      timer();
      if (id && id !== S.timer.id) toast("请先结束当前专注，再切换任务");
      return;
    }
    let t = val("tasks", id);
    if (t) return startTimer(t);
    modal(
      "开始专注",
      field("学习内容", "title", "自由学习") +
        folderField("行测") +
        field("计划分钟", "min", 25, "number", 'required min="1" max="1440"') +
        end("", "", "开始计时"),
      startTimer,
    );
  },
  pause: (inline) => {
    let t = S.timer;
    t.seconds = elapsed(t);
    t.start = t.start ? 0 : Date.now();
    save();
    render();
    if (inline !== true) timer();
  },
  finish: () => {
    if (S.timer.start) act.pause(true);
    logEdit("", S.timer);
  },
  discard: () => {
    if (confirm("放弃这次计时？")) {
      S.timer = null;
      commit("计时已取消");
    }
  },
  log: (id) => logEdit(id),
});
function startTimer(t, inline = false) {
  S.timer = {
    startedAt: Date.now(),
    id: t.id || "",
    title: t.title,
    path: t.path,
    min: +t.min,
    start: Date.now(),
    seconds: 0,
  };
  save();
  render();
  if (!inline) timer();
}
const sub = (t) => title(iconBtn("back", "chevron-left", "返回") + t);
function stats() {
  let days = Array.from({ length: span }, (_, i) => day(1 + i - span)),
    logs = S.logs.filter((x) => days.includes(x.date)),
    tasks = S.tasks.filter((t) => days.includes(t.date)),
    mins = sum(logs, "min");
  let byDay = days.map((d) =>
      sum(
        logs.filter((l) => l.date === d),
        "min",
      ),
    ),
    max = Math.max(1, ...byDay);
  return (
    sub("学习统计") +
    panel(
      row(
        "practiceReport",
        "chart-column",
        "外部练习复盘",
        "按考试看近 14 天的独立答对和蒙对数",
        "",
        "",
        2,
      ),
    ) +
    chips(["近 7 天", "近 30 天"], span === 7 ? "近 7 天" : "近 30 天", "span") +
    panel(
      head("学习 " + mins + " 分钟", tag(byDay.filter(Boolean).length + " 天打卡")) +
        '<div class="chart">' +
        list(byDay, (m, i) =>
          b(
            "logDay",
            '<i style="height:' +
              Math.floor((82 * m) / max) +
              'px"></i>' +
              (span === 7 ? "<small>" + wd(days[i]) + "</small>" : ""),
            "",
            days[i],
          ),
        ) +
        "</div>" +
        under(md(days[0]) + " — 今天 · 点击柱子查看记录") +
        pair(
          tag("任务 " + progress(tasks), 1),
          tag("复习 " + S.reviews.filter((x) => days.includes(x.date)).length + " 次", 2),
        ),
    ) +
    head("时间分布", more("log", "补记", "", "plus")) +
    panel(
      list([...new Set(logs.map((x) => x.path.split("/")[0]))], (k) => {
        let m = sum(
          logs.filter((x) => isIn(x.path, k)),
          "min",
        );
        return (
          '<p class="row">' +
          E(k) +
          "<span>" +
          m +
          " 分钟</span></p>" +
          bar(Math.round((m / (mins || 1)) * 100))
        );
      }) || no("专注结束后在这里看学习时间"),
    ) +
    head("学习日历") +
    panel('<div id="monthly">' + monthCalendar(monthShown || day().slice(0, 7)) + "</div>") +
    weekCard() +
    head("全部累计") +
    panel(
      under(
        "学习 " +
          sum(S.logs, "min") +
          " 分钟 · " +
          new Set(S.logs.map((x) => x.date)).size +
          " 天 · 已掌握 " +
          S.notes.filter((n) => n.status === marks[2]).length +
          " 篇",
      ) + row("allLogs", "history", "全部学习记录", "共 " + S.logs.length + " 条"),
    )
  );
}
function exam() {
  let es = [...S.events].sort(byDate("date"));
  return (
    sub("考试与报考") +
    head("目标考试", more("examEdit", "添加", "", "plus")) +
    (S.exams.length
      ? list(S.exams, (x, i) =>
          panel(
            row(
              "examEdit",
              "flag",
              E(x.title),
              dateText(x.date) + " · " + E(x.stage),
              x.id,
              tag(daysLeft(x)),
            ) +
              (x.note ? "<article>" + linkify(x.note) + "</article>" : "") +
              (x.score ? under("成绩　" + E(x.score)) : "") +
              more("primary", i ? "设为首页目标" : "当前首页目标", x.id, i ? "arrow-right" : "check"),
          ),
        )
      : panel(no("添加目标，首页会显示考试倒计时", btn("examEdit", "flag", "添加考试")))) +
    head("报考节点", more("event", "新增", "", "plus")) +
    panel(
      list(
        es,
        (e) =>
          '<div class="task ' +
          (e.done ? "done" : "") +
          '">' +
          iconBtn("eventDone", e.done ? "circle-check" : "circle", "切换完成", e.id, "ring") +
          b(
            "event",
            "<strong>" +
              E(e.title) +
              "</strong><small>" +
              e.date +
              " " +
              E(val("exams", e.exam)?.title || "") +
              "</small>",
            "grow",
            e.id,
          ) +
          I("chevron-right", 16) +
          "</div>",
      ) || no("记录报名、缴费、打印准考证等日期"),
    ) +
    head("意向岗位", more("job", "收藏岗位", "", "plus")) +
    panel(
      list(
        S.notes.filter((x) => x.kind === "岗位"),
        noteRow,
      ) || no("保存职位代码、地区、要求和公告链接"),
    ) +
    under("请核实公告中的具体截止时分，重要节点建议另设手机闹钟。")
  );
}
function me() {
  return (
    title(iconBtn("back", "chevron-left", "返回") + "我的", iconBtn("profile", "settings", "个人设置")) +
    b(
      "studio",
      "<i>" +
        I("palette", 24) +
        '</i><span class="grow"><strong>主题与壁纸</strong><small>' +
        displayName(S.skin || baseSkin()) +
        " · " +
        S.theme +
        "</small></span>" +
        I("chevron-right", 19),
      "look",
    ) +
    panel(
      row(
        "profile",
        "user-round",
        E(S.name || "个人学习空间"),
        "本机保存 · " + S.notes.length + " 篇笔记 · " + S.tasks.filter((t) => t.done).length + " 项完成",
      ) + row("go", "chart-column", "学习统计", "打卡、时长与科目分布", "stats", "", "2"),
    ) +
    head("备考管理") +
    panel(
      row("go", "flag", "考试与报考", "倒计时、岗位、节点和成绩", "exam") +
        row("practiceReport", "chart-column", "练习复盘", "在其他 App 刷题，这里只记结果", "", "", 2) +
        row("resources", "bookmark", "资源收藏", "公众号、老师和课程链接", "", "", 1) +
        row("starter", "calendar-days", "新手七天计划", "", "", "", 2),
    ) +
    head("应用设置") +
    panel(
      row("notify", "bell", "每日提醒", S.notify ? "每天约 " + S.notify : "未开启") +
        row("profile", "moon", "外观与昵称", S.theme, "", "", 2) +
        row("go", "database", "数据备份与导出", "恢复备份 · 导出 Markdown", "backup", "", "1") +
        row("recycle", "archive-restore", "笔记回收站", S.trash.length + " 篇，可恢复图片与正文") +
        row("about", "sailboat", "关于知岸", "安卓个人版 0.5.0"),
    )
  );
}
Object.assign(act, {
  span: (v) => {
    span = v === "近 7 天" ? 7 : 30;
    render();
  },
  allLogs: () => go("allJournal"),
  chooseExam: () =>
    modal(
      "切换首页目标",
      list(S.exams, (x) => row("primary", "flag", E(x.title), dateText(x.date), x.id, tag(daysLeft(x)))) +
        btn("go", "settings", "管理考试与报考", "exam", "soft wide"),
    ),
  primary: (id) => {
    let x = val("exams", id);
    S.exams = [x, ...S.exams.filter((o) => o !== x)];
    commit("已切换首页目标");
  },
  examEdit: (id) => {
    let x = val("exams", id) || {};
    modal(
      id ? "编辑考试" : "添加目标考试",
      field("考试名称", "title", x.title, "text", 'required maxlength="40" placeholder="如 2027 年省考"') +
        dateField("考试日期（未公布可留空）", "date", x.date, true) +
        select("阶段", "stage", stages, x.stage) +
        area("岗位、科目和公告链接", "note", x.note) +
        field("成绩与排名", "score", x.score, "text", "") +
        end("exams", id),
      (v) => put("exams", x, v),
    );
  },
  event: (id) => {
    let e = val("events", id) || { date: day(), exam: S.exams[0]?.id };
    modal(
      "报考节点",
      field("事项", "title", e.title, "text", 'required placeholder="如 报名缴费截止"') +
        select("关联考试", "exam", [["", "通用"], ...S.exams.map((x) => [x.id, x.title])], e.exam) +
        dateField("日期", "date", e.date) +
        area("备注", "note", e.note) +
        end("events", id),
      (v) => put("events", e, v),
    );
  },
  eventDone: (id) => {
    let x = val("events", id);
    x.done = !x.done;
    save();
    render();
  },
  job: () =>
    noteEdit("", {
      kind: "岗位",
      path: "个人心得/报考经验",
      body: "单位与地点：\n职位代码：\n学历与专业：\n招录人数：\n考试科目：\n服务期：\n咨询电话：\n待确认：",
    }),
  resources: () => {
    if (S.folders.includes("资源收藏")) act.folder("资源收藏");
    else {
      filter = "全部";
      query = "";
      branch = "";
      go("library");
    }
  },
  profile: () =>
    modal(
      "外观与昵称",
      field("昵称", "name", S.name, "text", 'maxlength="12"') +
        select("外观", "theme", ["跟随系统", "浅色", "深色"], S.theme) +
        end(),
      (v) => {
        Object.assign(S, v);
        commit();
      },
    ),
  notify: () =>
    modal(
      "每日提醒",
      under("每天汇总待办任务、到期复习和近期报考节点。受系统省电影响，通知可能延后。") +
        check("开启通知", "enabled", S.notify) +
        field("提醒时间", "time", S.notify || "08:00", "time", "required") +
        end(),
      (v) => {
        S.notify = v.enabled ? v.time : "";
        if (S.notify) api?.permission?.();
        commit(S.notify ? "请允许知岸发送通知" : "已关闭每日提醒");
      },
    ),
  about: () =>
    modal(
      "知岸 · 0.5.0",
      under("为个人备考设计的离线学习手帐。无需账号，不联网，不自动同步。") +
        under(
          "在其他应用中分享文字或图片给知岸，可自动存入收集箱，单次最多 12 张。长按手机桌面添加知岸小组件，查看目标和待办。",
        ) +
        under("图片会压缩后存储。卸载或清除应用数据会删除学习记录，请定期导出完整备份。") +
        under("图标来自 Lucide，许可随应用附带。"),
    ),
});

function backup() {
  return (
    sub("数据备份与导出") +
    head("我的数据") +
    panel(
      under(
        S.notes.length + " 篇笔记 · " + S.tasks.length + " 项任务 · " + S.exams.length + " 个考试目标",
      ) +
        row("export", "download", "完整备份", "JSON · 含壁纸、图片、计划、复习记录与回收站") +
        row("import", "upload", "从备份恢复", "兼容 0.1 至 0.5 版备份", "", "", 1) +
        row("markdown", "file-text", "导出 Markdown", "全部笔记，含内嵌图片", "", "", 2),
    ) +
    under(
      "备份是明文文件，不含未结束的计时。请存到安全位置，换机或卸载前先导出。恢复会覆盖当前记录，建议先备份。",
    ) +
    (legacy?.sample ? panel(row("old", "archive", "旧版示例空间", "查看迁移前的数据并单独导出")) : "")
  );
}
// Stream large image backups to the system picker. Generate one record at a time.
let exportKind = "";
function* parts(kind) {
  if (kind === "old") {
    yield JSON.stringify(legacy);
    return;
  }
  if (kind === "md") {
    for (let n of S.notes) {
      const included = new Set();
      const format = (i) => {
        included.add(i);
        return "![" + "截图" + "](" + (n.images[i] || "") + ")";
      };
      yield "# " +
        n.title +
        "\n\n" +
        n.path +
        " · " +
        n.date +
        " · " +
        (n.tags || "") +
        "\n\n" +
        (n.reason ? "错因：" + n.reason + "\n\n" : "") +
        n.body
          .replace(/!\[截图\]\((\d+)\)/g, (_, i) => format(+i - 1))
          .replace(/~~([^~\n]+)~~/g, "**$1**")
          .replace(/==([^\n]+?)==/g, "**$1**") +
        "\n\n";
      for (let i = 0; i < n.images.length; i++) if (!included.has(i)) yield format(i) + "\n\n";
      if (n.pointsText)
        yield "## 改写对照\n\n初稿　" +
          n.firstAnswer +
          "\n\n改写　" +
          n.revisedAnswer +
          "\n\n参考要点\n" +
          n.pointsText +
          "\n\n初稿遗漏\n" +
          (n.firstMiss || "无") +
          "\n\n改写遗漏\n" +
          (n.missedText || "无") +
          "\n\n";
      if (n.prompt) yield "自测问题　" + n.prompt + "\n\n";
      yield (n.source || "") + "\n\n---\n\n";
    }
    return;
  }
  const { notes, trash, ...details } = S;
  yield JSON.stringify({ ...details, timer: null }).slice(0, -1);
  for (const [key, collection] of Object.entries({ notes, trash })) {
    yield ',"' + key + '":[';
    for (let i = 0; i < collection.length; i++) {
      const { images, ...meta } = collection[i];
      yield (i ? "," : "") + JSON.stringify(meta).slice(0, -1) + ',"images":[';
      for (let j = 0; j < images.length; j++) yield (j ? "," : "") + JSON.stringify(images[j]);
      yield "]}";
    }
    yield "]";
  }
  yield "}";
}
function writeExport() {
  if (!exportKind) return false;
  let kind = exportKind;
  exportKind = "";
  let buffer = "";
  for (let part of parts(kind)) {
    buffer += part;
    while (buffer.length > 131072) {
      let cut = /[\uD800-\uDBFF]/.test(buffer[131071]) ? 131071 : 131072;
      if (!api.append(buffer.slice(0, cut), false)) return false;
      buffer = buffer.slice(cut);
    }
  }
  return api.append(buffer, true);
}
function send(kind, name) {
  if (api) {
    exportKind = kind;
    api.writeFile(name);
    return;
  }
  let a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob(Array.from(parts(kind))));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function valid(s) {
  if (s && typeof s === "object") upgrade(s);
  let date = (x) => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) && day(0, x) === x,
    str = (x) => typeof x === "string";
  if (
    !s ||
    !validSkin(s) ||
    !["跟随系统", "深色", "浅色"].includes(s.theme) ||
    s.version !== 2 ||
    !str(s.name) ||
    !Array.isArray(s.folders) ||
    !s.folders.includes("收集箱") ||
    !s.folders.every((p) => str(p) && p.length && (!parentOf(p) || s.folders.includes(parentOf(p)))) ||
    !str(s.notify) ||
    (s.notify && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.notify))
  )
    return false;
  for (let k of ["notes", "trash", "practices", "tasks", "reviews", "logs", "goals", "exams", "events"]) {
    if (!Array.isArray(s[k])) return false;
    let ids = new Set(k === "trash" ? s.notes.map((x) => x.id) : []);
    for (let o of s[k]) {
      if (
        !o ||
        !str(o.id) ||
        !/^[a-z0-9]+$/.test(o.id) ||
        ids.has(o.id) ||
        !str(o.title) ||
        (!date(o.date) && !(k === "exams" && !o.date))
      )
        return false;
      ids.add(o.id);
      if (k === "practices" && !validPractice(o)) return false;
      if (["logs", "tasks", "notes", "trash"].includes(k) && !str(o.path)) return false;
      if (
        (k === "notes" || k === "trash") &&
        (!str(o.body) ||
          ["firstAnswer", "revisedAnswer", "pointsText", "firstMiss", "missedText", "origin"].some(
            (key) => o[key] !== undefined && !str(o[key]),
          ) ||
          (o.mask !== undefined && (!Number.isInteger(+o.mask) || +o.mask < 0 || +o.mask > 100)) ||
          !Array.isArray(o.images) ||
          o.images.some((u) => !str(u) || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)) ||
          (o.due && !date(o.due)) ||
          !Number.isInteger(o.level) ||
          o.level < 0 ||
          o.level > 4)
      )
        return false;
      if (["logs", "tasks"].includes(k) && (!Number.isFinite(o.min) || o.min < 0)) return false;
      if (k === "goals" && !date(o.to)) return false;
      for (let [key, v] of Object.entries(o))
        if (
          (key !== "images" || (k !== "notes" && k !== "trash")) &&
          !["string", "number", "boolean"].includes(typeof v)
        )
          return false;
    }
  }
  return true;
}
Object.assign(act, {
  export: () => send("json", "知岸备份-" + day() + ".json"),
  import: () => el("backup").click(),
  markdown: () => {
    if (!S.notes.length) return toast("还没有笔记");
    send("md", "知岸笔记-" + day() + ".md");
  },
  old: () =>
    modal(
      "旧版示例空间",
      under(
        "首次升级时已自动迁移个人空间。原示例空间有 " +
          legacy.sample.cards.length +
          " 篇笔记。导出后可从备份中选取示例空间恢复。",
      ) + btn("legacy", "download", "导出旧版双空间备份", "", "primary wide"),
    ),
  legacy: () => send("old", "知岸旧版-" + day() + ".json"),
});
function restore(s) {
  if (!valid(s)) return toast("文件格式有误，未修改当前数据");
  modal(
    "确认恢复",
    under(
      "这份备份含 " +
        s.notes.length +
        " 篇笔记、回收站 " +
        s.trash.length +
        " 篇、" +
        s.tasks.length +
        " 个任务。恢复将覆盖当前学习记录和计时，无法撤销。",
    ) + pair(b("dismiss", "取消", "soft"), b("restore", "覆盖并恢复", "primary")),
  );
  act.restore = () => {
    s.timer = null;
    s.notify = "";
    const tx = save([...s.notes, ...s.trash], [], true, s);
    modal("正在恢复", under("正在写入本机数据，请稍候…"));
    tx.oncomplete = () => {
      S = s;
      branch = query = "";
      filter = "全部";
      selected = day();
      learnTab = "专注";
      weekOffset = 0;
      logSource = "全部来源";
      logPeriod = "全部日期";
      planMode = "日程";
      go("home");
      syncDevice();
      toast("已载入备份，通知需重新开启");
    };
    tx.onabort = () => {
      dismiss();
      toast("恢复失败，原记录未更改");
    };
  };
}
el("backup").onchange = async (e) => {
  try {
    let file = e.target.files[0];
    if (!file) return;
    let data = JSON.parse(await file.text());
    if (data.version === 1) {
      modal(
        "选择旧版空间",
        pair(b("v1", "个人空间", "primary", "personal"), b("v1", "示例空间", "soft", "sample")),
      );
      act.v1 = (k) => {
        try {
          restore(migrate(data[k]));
        } catch {
          toast("旧版格式有误");
        }
      };
    } else restore(data);
  } catch {
    toast("无法读取备份，请检查文件");
  } finally {
    e.target.value = "";
  }
};
// Recover unfinished edits after a WebView restart. A successful save clears
// the draft in the same transaction that writes the final note and pictures.
let draftDelay;
function persistDraft() {
  clearTimeout(draftDelay);
  const f = el("editor");
  if (!f?.dataset.dirty || !el("body")) return;
  const values = Object.fromEntries(new FormData(f));
  if (f.dataset.weekStart) values.weekStart = f.dataset.weekStart;
  const tx = db.transaction("state", "readwrite");
  tx.objectStore("state").put({ values, images: draftPics, id: f.dataset.noteId }, "draft");
  tx.onabort = () => toast("草稿保存失败，请检查手机存储");
  tx.oncomplete = () => {
    if (f === el("editor") && el("draftHint")) el("draftHint").textContent = "草稿已保存";
  };
}
function draftLater() {
  if (!el("body")) return;
  clearTimeout(draftDelay);
  el("draftHint").textContent = "正在保存…";
  draftDelay = setTimeout(persistDraft, 650);
}
document.addEventListener("input", draftLater);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) persistDraft();
  else tick();
});
window.addEventListener("pagehide", persistDraft);

const formats = {
  知识点: "## 适用条件\n\n## 核心方法\n\n## 例子\n\n## 易混点\n",
  错题: "## 当时怎么想的\n\n## 错在什么地方\n\n## 正确步骤\n\n## 下次先检查\n",
  申论素材: "## 主题\n\n## 现象与原因\n\n## 可行的对策\n\n## 可引用的事实\n",
  课程: "## 本节要点\n\n## 没听懂的地方\n\n## 下次练习\n",
};
act.template = (t) => {
  const f = el("body");
  if (f.hidden) act.preview();
  if (f.value.trim() && !confirm("把模板添加到正文末尾？已有内容会保留。")) return;
  f.value += (f.value ? "\n\n" : "") + formats[t];
  if (t === "错题") {
    el("editor").elements.kind.value = t;
    el("reason").hidden = false;
  }
  el("editor").dataset.dirty = "1";
  draftLater();
  f.focus();
};
const weekNumbers = (d, offset = 0) => {
  const start = day(offset * 7, monday(d)),
    stop = day(6, start);
  let between = (o) => o.date >= start && o.date <= stop;
  return {
    start,
    stop,
    tasks: S.tasks.filter(between),
    mins: sum(S.logs.filter(between), "min"),
    rev: S.reviews.filter(between).length,
  };
};
function weekCard() {
  const w = weekNumbers(day());
  return panel(
    row(
      "summary",
      "chart-column",
      "本周小结",
      "完成 " + progress(w.tasks) + " 项 · 学习 " + w.mins + " 分钟 · 复习 " + w.rev + " 次",
      "0",
      "",
      "2",
    ),
  );
}
act.summary = (v) => {
  let offset = +v,
    w = weekNumbers(day(), offset),
    left = w.tasks.filter((t) => !t.done).sort(byDate("date"));
  let counts = {};
  for (let t of w.tasks) {
    let k = t.path.split("/")[0];
    if (!Object.prototype.hasOwnProperty.call(counts, k))
      Object.defineProperty(counts, k, { value: [], enumerable: true });
    counts[k].push(t);
  }
  modal(
    "每周复盘",
    '<div class="row">' +
      iconBtn("summary", "chevron-left", "前一周", offset - 1) +
      "<strong>" +
      md(w.start) +
      " – " +
      md(w.stop) +
      "</strong>" +
      (offset < 0
        ? iconBtn("summary", "chevron-right", "后一周", offset + 1)
        : b("summary", "本周", "link", "0")) +
      "</div>" +
      "<h3>已完成 " +
      progress(w.tasks) +
      " 项</h3>" +
      bar(pct(w.tasks)) +
      under("学习 " + w.mins + " 分钟　·　复习 " + w.rev + " 次") +
      list(
        Object.entries(counts),
        ([k, ts]) => '<p class="row">' + E(k) + "<span>" + progress(ts) + "</span></p>",
      ) +
      weekPractice(w) +
      head("还没完成") +
      (list(left, (t) => row("taskDetail", "circle", E(t.title), md(t.date) + " · " + E(t.path), t.id)) ||
        under(w.tasks.length ? "本周任务都完成了" : "这周没有任务")) +
      btn("weekNote", "pen-line", "把小结写进笔记", offset, "primary wide"),
  );
};
act.weekNote = (v) => {
  let w = weekNumbers(day(), +v);
  const saved = S.notes.find((n) => n.weekStart === w.start);
  if (saved) return card(saved.id);
  noteEdit("", {
    weekStart: w.start,
    path: "个人心得/周复盘",
    title: "周复盘 · " + md(w.start) + " – " + md(w.stop),
    body:
      "完成 " +
      progress(w.tasks) +
      " 项任务，学习 " +
      w.mins +
      " 分钟，复习 " +
      w.rev +
      " 次。\n\n## 还没完成\n" +
      (list(
        w.tasks.filter((t) => !t.done),
        (t) => "• " + t.title + "\n",
      ) || "无\n") +
      "\n## 下次重点\n" +
      (list(weeklyGaps(w), (x) => "• " + x.n.title + " · " + x.reason + "\n") || "\n") +
      "\n## 哪种方法有效\n\n## 下周重点\n",
  });
};
function monthCalendar(month) {
  const first = month + "-01",
    begin = monday(first),
    end = day(1, month + "-28");
  const num = diff(end, begin) + 4;
  const box =
    list(Array.from("一二三四五六日"), (wd) => "<small>" + wd + "</small>") +
    list(
      Array.from({ length: num }, (_, i) => day(i, begin)).filter((d) => d <= first || d.startsWith(month)),
      (date) => {
        if (!date.startsWith(month)) return "<span></span>";
        let mins = sum(
          S.logs.filter((l) => l.date === date),
          "min",
        );
        const ts = S.tasks.filter((t) => t.date === date);
        return b(
          "logDay",
          "<strong>" +
            Number(date.slice(8)) +
            "</strong>" +
            (mins
              ? "<small>" + mins + "m</small>"
              : ts.length
                ? "<small>" + progress(ts) + "</small>"
                : ""),
          (mins ? "checked " : "") + (date === day() ? "thisDay" : ""),
          date,
        );
      },
    );
  let logs = S.logs.filter((l) => l.date.startsWith(month));
  return (
    '<div class="row cal">' +
    iconBtn("month", "chevron-left", "上个月", day(-1, first).slice(0, 7)) +
    "<strong>" +
    month.slice(0, 4) +
    " 年 " +
    Number(month.slice(5)) +
    " 月</strong>" +
    iconBtn("month", "chevron-right", "下个月", day(32, first).slice(0, 7)) +
    '</div><div class="month">' +
    box +
    "</div>" +
    under(
      "已学 " +
        sum(logs, "min") +
        " 分钟，打卡 " +
        new Set(logs.map((l) => l.date)).size +
        " 天。高亮为学习日，灰色数字为任务完成数。",
    )
  );
}
act.month = (m) => {
  monthShown = m;
  el("monthly").innerHTML = monthCalendar(m);
};
act.logDay = (d) => {
  modal(
    dateText(d),
    head("学习记录", d <= day() ? more("addLog", "补记", d, "plus") : "") +
      (list(
        S.logs.filter((l) => l.date === d),
        (l) => row("log", "clock", E(l.title), E(l.path), l.id, tag(l.min + " 分钟")),
      ) || under("暂无学习记录")) +
      head("任务") +
      (list(
        S.tasks.filter((t) => t.date === d),
        (t) => row("taskDetail", t.done ? "circle-check" : "circle", E(t.title), E(t.path), t.id),
      ) || under("没有任务")),
  );
};
act.addLog = (d) => {
  logEdit("");
  el("editor").elements.date.value = d;
};
