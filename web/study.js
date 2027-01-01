"use strict";
// Fields introduced in 0.3 are optional on older local data and exports.
function upgrade(s) {
  if (s.trash === undefined) s.trash = [];
  if (s.practices === undefined) s.practices = [];
  if (s.cards === undefined) s.cards = [];
  return s;
}
function tagWords(t) {
  return String(t || "")
    .split(/[\s,，#]+/)
    .filter(Boolean);
}
function organizeHeader(n) {
  return (
    '<div class="tools">' +
    (n ? more("batch", "批量整理", "", "list-checks") : "") +
    iconBtn("note", "plus", "新建笔记", "", "miniAdd") +
    "</div>"
  );
}
function batch() {
  let ns = matching();
  modal(
    "批量整理",
    '<div class="row">' +
      b("allNotes", "全选", "link") +
      '<small id="howMany">已选 0 / ' +
      ns.length +
      "</small></div>" +
      '<div class="batchList">' +
      list(
        ns,
        (n) =>
          '<label class="batchItem"><input type="checkbox" class="selectNote" value="' +
          n.id +
          '">' +
          (n.images[0]
            ? '<img loading="lazy" src="' + E(n.images[0]) + '">'
            : '<i class="tile c' + tone(n.path) + '">' + I("file-text", 17) + "</i>") +
          '<span class="grow"><strong>' +
          E(n.title) +
          "</strong><small>" +
          E(n.path) +
          " · " +
          md(n.date) +
          "</small></span></label>",
      ) +
      "</div>" +
      directoryFields("", true, "dest") +
      field("追加标签", "extra", "", "text", 'placeholder="多个标签用空格隔开" maxlength="180"') +
      '<div class="foot">' +
      iconBtn("binMany", "trash-2", "移到回收站", "", "icon red") +
      '<button type="submit" class="primary">应用到所选笔记</button></div>',
    (v) => {
      const notes = chosenNotes();
      if (!notes.length) return toast("先选择要整理的笔记");
      if (!v.dest && !v.extra) return toast("请选择目录或标签");
      for (let n of notes) {
        if (v.dest) n.path = v.dest;
        if (v.extra) n.tags = [...new Set([...tagWords(n.tags), ...tagWords(v.extra)])].join(" ");
      }
      commit("已整理 " + notes.length + " 篇笔记");
    },
  );
}
function chosenNotes() {
  return [...document.querySelectorAll(".selectNote:checked")].map((f) => val("notes", f.value));
}
function countSelection() {
  let total = document.querySelectorAll(".selectNote").length,
    sel = chosenNotes().length;
  el("howMany").textContent = "已选 " + sel + " / " + total;
  $('[data-a="allNotes"]').textContent = total === sel ? "取消全选" : "全选";
}
document.addEventListener("change", (e) => {
  if (e.target.classList.contains("selectNote")) countSelection();
});
function trashNotes(ns) {
  if (!ns.length) return toast("请先选择笔记");
  if (!confirm("将 " + ns.length + " 篇笔记移到回收站？可在“我的”里恢复。")) return;
  const gone = new Set(ns);
  S.trash.unshift(...ns.map((n) => ({ ...n, removed: day() })));
  S.notes = S.notes.filter((n) => !gone.has(n));
  commit("已移入回收站", ns);
}
function recycle() {
  modal(
    "笔记回收站",
    S.trash.length
      ? under("笔记和图片会保留到你手动清除。") +
          list(
            S.trash,
            (n) =>
              '<div class="line"><span class="grow"><strong>' +
              E(n.title) +
              "</strong><small>" +
              E(n.path) +
              " · " +
              E(n.removed) +
              "</small></span>" +
              b("recover", "恢复", "soft", n.id) +
              iconBtn("purge", "trash-2", "彻底删除", n.id, "icon red") +
              "</div>",
          )
      : no("回收站为空"),
  );
}
Object.assign(act, {
  batch,
  recycle,
  allNotes: () => {
    let all = [...document.querySelectorAll(".selectNote")],
      yes = all.some((c) => !c.checked);
    for (const c of all) c.checked = yes;
    countSelection();
  },
  binMany: () => trashNotes(chosenNotes()),
  recover: (id) => {
    let n = val("trash", id);
    if (!n) return;
    if (!S.folders.includes(n.path)) n.path = "收集箱";
    delete n.removed;
    S.trash = S.trash.filter((x) => x !== n);
    S.notes.unshift(n);
    commit("已恢复到" + n.path);
  },
  purge: (id) => {
    if (!confirm("永久删除这篇笔记及其图片？不能撤销。")) return;
    S.trash = S.trash.filter((n) => n.id !== id);
    commit("已彻底删除", [], [id]);
  },
});
function receive() {
  if (custom || !loaded || !el("layer").hidden || !api?.takeShare) return;
  const raw = api.takeShare();
  if (!raw) return;
  const d = JSON.parse(raw),
    images = d.images || (d.image ? [d.image] : []),
    text = (d.text || "").trim();
  const body = text + list(images, (_, i) => "\n![截图](" + (i + 1) + ")");
  const same = S.notes.find(
    (n) =>
      n.body.trim() === body.trim() &&
      n.images.length === images.length &&
      images.every((src, i) => src === n.images[i]),
  );
  if (same) {
    card(same.id);
    toast("已收藏过相同内容，打开原笔记");
    return;
  }
  const n = {
    id: uid(),
    title: text.split("\n")[0].slice(0, 48) || md(day()) + " · " + images.length + " 张截图",
    date: day(),
    body,
    path: "收集箱",
    source: text.match(/https?:\/\/\S+/)?.[0] || "",
    images,
    level: 0,
  };
  S.notes.unshift(n);
  save([n]);
  act.folder("收集箱");
  toast("已加入收集箱");
}
// Personal study sessions only reference existing tasks, never reschedule them.
function suggestions(limit) {
  const rest = S.tasks
    .filter((t) => !t.done && t.date <= day())
    .sort(
      (a, b) => Number(!!b.priority) - Number(!!a.priority) || a.date.localeCompare(b.date) || a.min - b.min,
    );
  let left = limit,
    chosen = [];
  for (let t of rest)
    if (t.min <= left) {
      chosen.push(t);
      left -= t.min;
    }
  return { chosen, rest, total: limit - left, left };
}
function timePanel() {
  const open = today().filter((t) => !t.done);
  if (!open.length && !late().length) return "";
  return b(
    "budget",
    I("clock-3", 17) +
      '<span class="grow">还需约 ' +
      (sum(open, "min") + sum(late(), "min")) +
      " 分钟</span>按空闲时间安排" +
      I("chevron-right", 16),
    "shelf",
  );
}
let budgetMin = 45;
function budget() {
  modal(
    "今天还有多少时间？",
    '<div class="slices">' +
      list([20, 45, 60, 90], (m) => b("limit", m + " 分钟", m === budgetMin ? "chosen" : "", m)) +
      "</div>" +
      '<div class="row manual"><span>自定时长</span><input type="number" inputmode="numeric" min="1" max="720" id="timeLimit" value="' +
      budgetMin +
      '"><span>分钟</span></div>' +
      '<div id="proposal">' +
      proposal() +
      "</div>",
  );
}
function proposal() {
  const { chosen, rest, total, left } = suggestions(budgetMin);
  return (
    '<div class="budgetInfo"><strong>建议用时 ' +
    total +
    " 分钟</strong><small>预留 " +
    left +
    " 分钟</small>" +
    bar(Math.round((total / budgetMin) * 100)) +
    "</div>" +
    list(chosen, (t) =>
      row(
        "focus",
        "play",
        E(t.title),
        (t.priority ? "优先 · " : "") + (t.date < day() ? "已逾期 · " : "") + E(t.path),
        t.id,
        tag(t.min + " 分钟", 1),
      ),
    ) +
    (total === 0
      ? no(
          rest.length
            ? "当前时长放不下一项完整任务，可调长时间或开始自由专注。"
            : "今天没有待办，可以安排下一次学习。",
          btn("freeBlock", "timer", "自由专注 " + budgetMin + " 分钟"),
        )
      : "") +
    (rest.length > chosen.length
      ? "<details><summary>暂未排入 " +
        (rest.length - chosen.length) +
        " 项</summary>" +
        list(
          rest.filter((t) => !chosen.includes(t)),
          (t) => row("taskDetail", "clock", E(t.title), t.min + " 分钟", t.id),
        ) +
        "</details>"
      : "") +
    under("优先排入标为重要、已逾期且能完整做完的任务。点一行即可开始，原日程不变。")
  );
}
Object.assign(act, {
  budget,
  limit: (m) => {
    budgetMin = +m;
    budget();
  },
  freeBlock: () =>
    S.timer
      ? timer()
      : startTimer({
          title: "自由专注",
          min: budgetMin,
          path: S.folders.includes("行测") ? "行测" : "收集箱",
        }),
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "timeLimit") return;
  let m = +e.target.value;
  if (!Number.isInteger(m) || m < 2 || m > 720) {
    el("proposal").innerHTML = under("请输入 2 至 720 分钟");
    return;
  }
  budgetMin = m;
  el("proposal").innerHTML = proposal();
  document
    .querySelectorAll(".slices button")
    .forEach((btn) => btn.classList.toggle("chosen", +btn.dataset.v === m));
});
// Practice figures describe work done elsewhere. Only independently solved
// questions are credited to the independent count; writing stays separate.
function practiceEdit(id = "", ref = "") {
  const fromReport = $("#sheet [data-a=practiceNew]");
  const reportRef = fromReport?.dataset.v || "";
  const examFilter = $("#sheet [data-a=practiceExam].active")?.dataset.v ?? "*";
  const x = val("practices", id) || {
    date: day(),
    ref,
    exam: examFilter === "*" ? S.exams[0]?.id || "" : examFilter,
    mode: "同类新题",
    min: 0,
    guess: 0,
    slow: 0,
  };
  const n = val("notes", x.ref);
  const num = (label, key, start) =>
    field(label, key, start, "number", 'required min="0" max="9999" step="1" inputmode="numeric"');
  modal(
    id ? "修改练习记录" : "记一次外部练习",
    (n ? tag("关联 · " + n.title, tone(n.path)) : "") +
      field(
        "知识点或模块",
        "title",
        x.title || n?.title?.slice(0, 100),
        "text",
        'required maxlength="100" placeholder="如 基期量"',
      ) +
      pair(
        select("考试", "exam", [["", "通用"], ...S.exams.map((e) => [e.id, e.title])], x.exam),
        select("题目来源", "mode", ["同类新题", "原题重做", "混合练习"], x.mode),
      ) +
      pair(num("总题数", "total", x.total), num("答对数（含蒙对）", "right", x.right)) +
      pair(num("其中蒙对", "guess", x.guess), num("超时题数", "slow", x.slow)) +
      pair(dateField("练习日期", "date", x.date), num("用时（分钟）", "min", x.min)) +
      under("只用于练习分析，学习时长由专注计时或补记统计，避免重复。") +
      (!n
        ? select("关联笔记（可选）", "ref", [["", "不关联"], ...S.notes.map((t) => [t.id, t.title])], x.ref)
        : "") +
      field(
        "下次先检查什么",
        "action",
        x.action,
        "text",
        'maxlength="180" placeholder="如 先看清基期和现期"',
      ) +
      end("practices", id, "保存记录"),
    (v) => {
      for (const k of ["total", "right", "guess", "slow", "min"]) v[k] = Number(v[k]);
      if (v.date > day()) return toast("练习时间不能晚于今天");
      if (!validPractice(v)) return toast("请核对题数，蒙对数不能超过答对数，答对和超时均不能超过总题数");
      if (id) Object.assign(x, v);
      else S.practices.unshift({ ...x, ...v, id: uid() });
      save();
      render();
      if (fromReport) {
        practiceReport(reportRef, examFilter === "*" ? "*" : v.exam);
      } else practiceReport(n?.id || "");
    },
    id || n ? () => practiceReport(n?.id || "") : null,
  );
}
function validPractice(x) {
  const nums = ["total", "right", "guess", "slow", "min"];
  return (
    nums.every((k) => Number.isInteger(x[k]) && x[k] >= 0 && x[k] <= 9999) &&
    x.total > 0 &&
    x.right <= x.total &&
    x.guess <= x.right &&
    x.slow <= x.total &&
    ["同类新题", "原题重做", "混合练习"].includes(x.mode)
  );
}
function practiceSummary(xs) {
  let fresh = xs.filter((x) => x.mode === "同类新题"),
    ind = (arr) => sum(arr, "right") - sum(arr, "guess") + " / " + sum(arr, "total");
  return (
    '<div class="evidence">' +
    list(
      [
        ["独立答对", ind(xs)],
        ["其中新题", fresh.length ? ind(fresh) : "暂无"],
        ["蒙对", sum(xs, "guess") + " 题"],
        ["超时", sum(xs, "slow") + " 题"],
      ],
      ([label, value]) => "<span><small>" + label + "</small><strong>" + value + "</strong></span>",
    ) +
    "</div>"
  );
}
function practiceReport(ref = "", exam = "*") {
  const n = val("notes", ref);
  let all = S.practices
    .filter((x) => (!ref || x.ref === ref) && (exam === "*" || (x.exam || "") === exam))
    .sort((a, b) => b.date.localeCompare(a.date));
  const recent = all.filter((x) => x.date >= day(-13));
  modal(
    n ? "换题验证" : "练习复盘",
    (n ? "<h3>" + E(n.title) + "</h3>" : "") +
      (S.exams.length
        ? '<div class="chips">' +
          list([["*", "所有考试"], ["", "通用"], ...S.exams.map((x) => [x.id, x.title])], ([k, t]) =>
            b("practiceExam", E(t), exam === k ? "active" : "", k),
          ) +
          "</div>"
        : "") +
      head("近 14 天", more("practiceNew", "新增记录", ref, "plus")) +
      (recent.length
        ? practiceSummary(recent) + under("独立答对 = 答对 − 蒙对。超时可与其他结果重叠。")
        : under("在常用刷题 App 完成练习后，只记结果。新题和重做分开看。")) +
      (n ? btn("verifyTask", "calendar-plus", "安排一次同类新题练习", ref, "soft wide") : "") +
      head("练习记录") +
      (list(
        all,
        (x) =>
          row(
            "practiceEdit",
            "chart-column",
            E(x.title),
            md(x.date) +
              " · " +
              E(x.mode) +
              " · " +
              E(val("exams", x.exam)?.title || "通用") +
              (x.min ? " · " + x.min + " 分钟" : ""),
            x.id,
            tag(x.right - x.guess + " / " + x.total, 1),
          ) + (x.action ? under("下次　" + E(x.action)) : ""),
      ) || no("还没有这类记录", btn("practiceNew", "plus", "记录练习", ref))),
    null,
    n ? () => card(ref) : null,
  );
  act.practiceExam = (ex) => practiceReport(ref, ex);
}
Object.assign(act, {
  practiceReport: (id) => practiceReport(id),
  practiceEdit: (id) => practiceEdit(id),
  practiceNew: (ref) => practiceEdit("", ref),
  verifyTask: (id) => {
    let n = val("notes", id),
      last = S.practices.find((x) => x.ref === id);
    taskEdit("", {
      ref: id,
      title: "换题验证 · " + n.title.slice(0, 70),
      date: day(1),
      path: n.path,
      min: 15,
      note: last?.action || "在刷题 App 找同知识点的新题，独立作答后记录结果。",
    });
  },
});
function weekPractice(w) {
  const rs = S.practices.filter((x) => x.date >= w.start && x.date <= w.stop);
  return rs.length ? head("外部练习") + practiceSummary(rs) : "";
}
function queryMatch(n) {
  const text = [
    n.title,
    n.body,
    n.remark,
    n.tags,
    n.path,
    ...[n.body, n.remark || ""].map((s) =>
      inlineParts(
        s,
        (text) => text,
        () => "",
      ),
    ),
  ]
    .join(" ")
    .toLowerCase();
  const tags = tagWords(n.tags).map((k) => k.toLowerCase());
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((q) => (q.startsWith("#") ? tags.includes(q.slice(1)) : text.includes(q)));
}
function related(n) {
  const keys = new Set(tagWords(n.tags));
  if (!keys.size) return "";
  let matches = S.notes
    .filter((m) => m.id !== n.id)
    .map((m) => ({ m, count: tagWords(m.tags).filter((k) => keys.has(k)).length }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count);
  return matches.length ? head("同标签笔记") + list(matches.slice(0, 3), (a) => noteRow(a.m)) : "";
}
function browseTags() {
  let counts = new Map();
  for (const n of S.notes)
    if (isIn(n.path, branch))
      for (const k of new Set(tagWords(n.tags))) counts.set(k, 1 + (counts.get(k) || 0));
  const pairs = [...counts].sort((a, b) => b[1] - a[1]);
  modal(
    "按标签查找",
    pairs.length
      ? under("选择一个或多个标签，只看同时符合的笔记。") +
          '<div class="cloud">' +
          list(pairs, ([k, count]) =>
            b(
              "pickTag",
              "#" + E(k) + " <small>" + count + "</small>",
              query.split(/\s+/).includes("#" + k) ? "picked" : "",
              k,
            ),
          ) +
          "</div>" +
          btn("tagDone", "search", "查看笔记", "", "primary wide")
      : no("在笔记编辑页填写标签，或用批量整理一次添加。"),
  );
}
act.browseTags = browseTags;
act.pickTag = (k, node) => node.classList.toggle("picked");
act.tagDone = () => {
  query = [...document.querySelectorAll(".cloud .picked")].map((x) => "#" + x.dataset.v).join(" ");
  filter = "全部";
  go("library");
};
start();
