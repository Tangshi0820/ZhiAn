"use strict";
// Fields introduced in 0.3 are optional on older local data and exports.
function upgrade(s) {
  if (s.trash === undefined) s.trash = [];
  if (s.practices === undefined) s.practices = [];
  return s;
}
function collectionTip() {
  let count = S.notes.filter((n) => n.path === "收集箱").length;
  if (!count || branch || query || filter !== "全部") return "";
  return b(
    "folder",
    I("inbox", 18) + "收集箱有 " + count + " 篇待整理<span>去归档 " + I("chevron-right", 14) + "</span>",
    "shelf",
    "收集箱",
  );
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
      select("移动到", "dest", [["", "保留当前目录"], ...sortedFolders()]) +
      field("追加标签", "extra", "", "text", 'placeholder="多个标签用空格隔开" maxlength="180"') +
      select("复习安排", "arrange", [
        ["", "保留原日期"],
        ["0", "今天"],
        ["1", "明天"],
        ["3", "三天后"],
        ["off", "取消复习"],
      ]) +
      '<div class="foot">' +
      iconBtn("binMany", "trash-2", "移到回收站", "", "icon red") +
      '<button type="submit" class="primary">应用到所选笔记</button></div>',
    (v) => {
      const notes = chosenNotes();
      if (!notes.length) return toast("先选择要整理的笔记");
      if (!v.dest && !v.extra && !v.arrange) return toast("请选择目录、标签或复习安排");
      for (let n of notes) {
        if (v.dest) n.path = v.dest;
        if (v.extra) n.tags = [...new Set([...tagWords(n.tags), ...tagWords(v.extra)])].join(" ");
        if (v.arrange) n.due = v.arrange === "off" ? "" : day(+v.arrange);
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
      ? under("笔记和图片会保留到你手动清除。恢复后沿用原来的复习日期。") +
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
    kind: "学习笔记",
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
  const completed = S.tasks.filter((t) => t.done);
  const rest = S.tasks
    .filter((t) => !t.done && t.date <= day())
    .sort(
      (a, b) =>
        Number(!!b.priority) - Number(!!a.priority) || a.date.localeCompare(b.date) || a.min - b.min,
    );
  const reviews = due().slice(0, Math.max(1, Math.floor(limit / 6)));
  const allocation = reviews.length * 2;
  let left = limit - allocation,
    chosen = [];
  for (let t of rest)
    if (t.min <= left) {
      chosen.push(t);
      left -= t.min;
    }
  return { chosen, rest, reviews, allocation, total: limit - left, left };
}
function timePanel() {
  const open = today().filter((t) => !t.done),
    count = due().length;
  if (!open.length && !count && !late().length) return "";
  return b(
    "budget",
    I("clock-3", 17) +
      '<span class="grow">还需约 ' +
      (sum(open, "min") + sum(late(), "min") + count * 2) +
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
  const { chosen, rest, reviews, allocation, total, left } = suggestions(budgetMin);
  return (
    '<div class="budgetInfo"><strong>建议用时 ' +
    total +
    " 分钟</strong><small>预留 " +
    left +
    " 分钟</small>" +
    bar(Math.round((total / budgetMin) * 100)) +
    "</div>" +
    (reviews.length
      ? row(
          "someReview",
          "layers",
          "回忆 " + reviews.length + " 篇到期笔记",
          "每篇预计 2 分钟",
          reviews.length,
          tag(allocation + " 分钟"),
        )
      : "") +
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
    under(
      "预留约三分之一时间给到期复习，再优先排入标为重要、已逾期且能完整做完的任务。点一行即可开始，原日程不变。",
    )
  );
}
Object.assign(act, {
  budget,
  limit: (m) => {
    budgetMin = +m;
    budget();
  },
  someReview: (n) => {
    queue = due()
      .slice(0, +n)
      .map((x) => x.id);
    present(false);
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

// A prompt is optional. The question image stays fully hidden unless the user
// explicitly moves the divider; the stored picture itself is never cropped.
function reviewFields(n) {
  return (
    '<details class="recallSetup" ' +
    (n.prompt || +n.mask ? "open" : "") +
    "><summary>" +
    I("layers", 17) +
    "设置自测问题与图片遮挡</summary>" +
    area("自测时先看到的问题", "prompt", n.prompt, "留空时以标题提问，如“同比下降时怎样倒推基期？”") +
    '<div id="maskControls" hidden><div class="row"><small>首图可见部分</small><small id="visiblePct"></small></div><input aria-label="首图显示比例" type="range" min="0" max="100" name="mask" value="' +
    (+n.mask || 0) +
    '">' +
    '<div class="maskShot"><img id="frontShot" alt="遮挡预览"><span id="cover"></span></div>' +
    under("拖动滑块，让分界线停在题干和解析之间。其他图片和正文会自动隐藏。") +
    "</div></details>"
  );
}
function maskPreview() {
  const box = el("maskControls");
  if (!box) return;
  box.hidden = !draftPics.length;
  if (!draftPics.length) return;
  const img = el("frontShot"),
    amount = el("editor").elements.mask.value;
  if (img.getAttribute("src") !== draftPics[0]) img.src = draftPics[0];
  el("cover").style.top = amount + "%";
  el("visiblePct").textContent = amount === "0" ? "全部隐藏" : amount + "%";
}
document.addEventListener("input", (e) => {
  if (e.target.name === "mask") maskPreview();
});
let response = "";
function present(reveal) {
  const n = val("notes", queue[0]);
  if (!n) {
    dismiss();
    toast(due().length ? "本轮已结束，还有 " + due().length + " 篇待复习" : "今天的复习完成了");
    return;
  }
  response = reveal ? (el("attempt")?.value || "").trim() : "";
  const mask = Math.min(100, Math.max(0, Number(n.mask) || 0));
  let front =
    mask && n.images[0]
      ? '<div class="maskShot"><img src="' +
        E(n.images[0]) +
        '" style="clip-path:inset(0 0 ' +
        (100 - mask) +
        '% 0)" onload="this.parentNode.style.height=(this.clientHeight*' +
        mask +
        '/100)+\'px\'" alt="首图可见部分"></div>'
      : "";
  modal(
    "复习 · 剩余 " + queue.length + " 条",
    tag(n.path, tone(n.path)) +
      "<h3>" +
      E(n.prompt || n.title) +
      "</h3>" +
      (reveal
        ? (response
            ? '<div class="refAnswer"><small>我的回忆</small><article>' + E(response) + "</article></div>"
            : "") +
          head("对照笔记") +
          rich(n) +
          compareSummary(n) +
          under(E(n.reason || "") + " " + linkify(n.source || "")) +
          '<div class="grade">' +
          list(marks, (m, i) =>
            b("grade", m + "<small>" + reviewLabel(n, i) + "</small>", "c" + [3, 1, 0][i], i),
          ) +
          "</div>"
        : front +
          under("可以先口述，或把自己的思路写下来。自评后保存到复习记录。") +
          '<textarea id="attempt" maxlength="4000" placeholder="先写下步骤、答案或一段改写稿（可选）"></textarea>' +
          btn("reveal", "book-open", "查看笔记", "", "primary wide")),
  );
}
function historyPanel(id) {
  const w = !id && page === "recap" ? weekNumbers(day(), weekOffset) : null;
  const rs = S.reviews.filter(
    (x) => (!id || x.ref === id) && (!w || (x.date >= w.start && x.date <= w.stop)),
  );
  modal(
    id ? "这篇笔记的复习记录" : w ? "回忆 · " + md(w.start) + " 起" : "复习记录",
    list(
      rs,
      (r) =>
        '<details class="recallLog"><summary>' +
        tag(r.status || r.result || "已复习", r.status === marks[2] ? 0 : 1) +
        " " +
        E(r.title) +
        "<small>" +
        E(r.date) +
        "</small></summary>" +
        under(E(r.prompt || r.title)) +
        "<article>" +
        E(r.answer || "本次未填写回忆内容") +
        "</article>" +
        (val("notes", r.ref) ? more("card", "重看笔记", r.ref) : "") +
        "</details>",
    ) || no("还没有复习记录"),
    null,
    id ? () => card(id) : null,
  );
}
function needsWork() {
  let map = new Map();
  for (const r of S.reviews) {
    if (r.date < day(-13) || !r.ref) continue;
    const list = map.get(r.ref) || [];
    list.push(r);
    map.set(r.ref, list);
  }
  return [...map]
    .flatMap(([ref, rs]) => {
      const n = val("notes", ref),
        miss = rs.filter((x) => x.status !== marks[2]).length;
      return n && miss >= 2 && rs[0].status !== marks[2] ? [{ n, miss }] : [];
    })
    .sort((a, b) => b.miss - a.miss);
}
function weakNotes() {
  const data = needsWork();
  return data.length
    ? head("需要再练", more("weakSession", "集中回忆", "", "layers")) +
        panel(
          list(data.slice(0, 4), ({ n, miss }) =>
            row("card", "lightbulb", E(n.title), "近 14 天有 " + miss + " 次没记住或模糊", n.id, "", 1),
          ),
        )
    : "";
}
act.weakSession = () => {
  queue = needsWork().map((x) => x.n.id);
  present(false);
};
act.record = historyPanel;

// Practice figures describe work done elsewhere. Only independently solved
// questions are credited to the independent count; writing stays separate.
function practiceEdit(id = "", ref = "") {
  const fromReport = $("#sheet [data-a=practiceNew]");
  const reportRef = fromReport?.dataset.v || "";
  const weekStart = $("#sheet [data-week]")?.dataset.week;
  const weekEnd = weekStart && day(6, weekStart);
  const examFilter = $("#sheet [data-a=practiceExam].active")?.dataset.v ?? "*";
  const x = val("practices", id) || {
    date: weekEnd && weekEnd < day() ? weekEnd : day(),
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
        if (weekStart && (v.date < weekStart || v.date > weekEnd))
          weekOffset = diff(monday(v.date), monday(day())) / 7;
        render();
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
  const w = !ref && page === "recap" ? weekNumbers(day(), weekOffset) : null;
  if (w) all = all.filter((x) => x.date >= w.start && x.date <= w.stop);
  const recent = w ? all : all.filter((x) => x.date >= day(-13));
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
      head(
        w
          ? '<span data-week="' + w.start + '">' + md(w.start) + " – " + md(w.stop) + "</span>"
          : "近 14 天",
        more("practiceNew", "新增记录", ref, "plus"),
      ) +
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
function practiceCard(n) {
  let xs = S.practices.filter((x) => x.ref === n.id && x.date >= day(-13));
  return (
    row(
      "practiceReport",
      "chart-column",
      "换题验证",
      xs.length
        ? "近 14 天独立答对 " + (sum(xs, "right") - sum(xs, "guess")) + " / " + sum(xs, "total") + " 题"
        : "关联其他 App 的练习结果",
      n.id,
      "",
      2,
    ) +
    row("record", "history", "回忆与改写记录", S.reviews.filter((x) => x.ref === n.id).length + " 条", n.id)
  );
}
function weekPractice(w) {
  const rs = S.practices.filter((x) => x.date >= w.start && x.date <= w.stop);
  return rs.length ? head("外部练习") + practiceSummary(rs) : "";
}

function queryMatch(n) {
  const text = [
    n.title,
    n.body,
    n.tags,
    n.reason,
    n.source,
    n.path,
    n.prompt,
    n.firstAnswer,
    n.revisedAnswer,
    n.pointsText,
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
act.groupReview = () => {
  const items = matching()
    .filter((n) => n.due && n.due <= day())
    .sort(byDate("due"));
  queue = items.map((n) => n.id);
  if (queue.length) present(false);
  else toast("这组笔记今天已经复习完了");
};
function filteredReview(ns) {
  if (!branch && !query && filter === "全部") return "";
  let count = ns.filter((n) => n.due && n.due <= day()).length;
  return count
    ? b(
        "groupReview",
        I("layers", 17) + "本组有 " + count + " 篇到期<span>开始复习 " + I("chevron-right", 16) + "</span>",
        "shelf",
      )
    : "";
}

setInterval(tick, 1000);

// A scoring point is keyed by its text, so reordering lines preserves checkmarks.
const pointsOf = (s) =>
  Array.from(
    new Set(
      String(s || "")
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  );
function compareSummary(n) {
  if (!n.pointsText) return "";
  const first = pointsOf(n.firstMiss),
    last = pointsOf(n.missedText),
    total = pointsOf(n.pointsText).length;
  const repeated = last.filter((t) => first.includes(t));
  return (
    '<details class="compare"><summary>要点覆盖　' +
    (total - first.length) +
    " → " +
    (total - last.length) +
    " / " +
    total +
    '</summary><div class="draftPair"><div><small>初稿</small><article>' +
    E(n.firstAnswer) +
    "</article></div><div><small>改写</small><article>" +
    E(n.revisedAnswer) +
    "</article></div></div>" +
    list(
      pointsOf(n.pointsText),
      (p) =>
        '<div class="scored">' +
        (repeated.includes(p)
          ? tag("两次遗漏", 3)
          : last.includes(p)
            ? tag("改写漏写", 1)
            : first.includes(p)
              ? tag("已补上", 0)
              : tag("已覆盖", 2)) +
        "<span>" +
        E(p) +
        "</span></div>",
    ) +
    "</details>"
  );
}
function compareEntry(n) {
  if (n.origin) {
    const parent = val("notes", n.origin);
    return parent ? row("card", "book-open", "返回原笔记", E(parent.title), parent.id) : "";
  }
  const child = S.notes.find((x) => x.origin === n.id);
  return (
    compareSummary(n) +
    row(
      "rewrite",
      "book-copy",
      "申论 / 综应改写对照",
      n.pointsText ? "编辑两稿与自评结果" : "逐项核对初稿与改写，标出漏点",
      n.id,
      "",
      2,
    ) +
    (child ? row("card", "layers", "漏点复习卡", child.due ? dateText(child.due) : "未排期", child.id) : "")
  );
}
act.rewrite = (id) => {
  const n = val("notes", id),
    child = S.notes.find((x) => x.origin === id);
  const covered = [new Set(), new Set()];
  const misses = [pointsOf(n.firstMiss), pointsOf(n.missedText)];
  pointsOf(n.pointsText).forEach((t) =>
    misses.forEach((m, i) => {
      if (!m.includes(t)) covered[i].add(t);
    }),
  );
  modal(
    "改写对照",
    '<details class="compare"><summary>原笔记 · ' +
      E(n.title) +
      "</summary>" +
      rich(n) +
      "</details>" +
      area(
        "初稿",
        "firstAnswer",
        n.firstAnswer ?? (n.body.length < 500 && !n.images.length ? n.body : ""),
        "第一次作答",
      ) +
      area("改写稿", "revisedAnswer", n.revisedAnswer, "对照材料，换一种写法") +
      area("参考要点 · 每行一条", "pointsText", n.pointsText, "简化办理流程\n增设线下服务窗口") +
      '<div id="pointRows"></div><div id="verdict"></div><div id="cardOption">' +
      check(
        child ? "用本次漏点更新复习卡，安排明天复习" : "将改写仍遗漏的要点制成卡片，明天复习",
        "makeCard",
        !child || child.body === n.missedText,
      ) +
      "</div>" +
      end("", "", "保存对照"),
    (v) => {
      if (!v.firstAnswer || !v.revisedAnswer || !pointsOf(v.pointsText).length)
        return toast("请填写两次作答和参考要点");
      const [a, z] = calculate();
      if (
        child &&
        z.length &&
        v.makeCard &&
        child.body !== n.missedText &&
        !confirm("漏点卡正文已手动修改，确定用本次漏点替换正文？")
      )
        return;
      const changed = child && child.body !== z.join("\n");
      if (child && !z.length && child.body === n.missedText) {
        child.due = "";
        child.status = "已掌握";
      }
      Object.assign(n, {
        firstAnswer: v.firstAnswer,
        rewriteDate: day(),
        revisedAnswer: v.revisedAnswer,
        pointsText: pointsOf(v.pointsText).join("\n"),
        firstMiss: a.join("\n"),
        missedText: z.join("\n"),
      });
      if (v.makeCard && z.length) {
        const target = child || {
          id: uid(),
          path: n.path,
          kind: "知识卡",
          title: "漏点 · " + n.title,
          tags: "改写 漏点",
          origin: id,
          images: [],
          date: day(),
        };
        Object.assign(target, {
          body: n.missedText,
          due: day(1),
          status: "待复习",
          level: changed ? 0 : target.level || 0,
        });
        if (!child) S.notes.unshift(target);
      }
      commit("", child || !z.length || !v.makeCard ? [] : [S.notes[0]]);
      card(id);
      $(".compare").open = true;
      toast(z.length && v.makeCard ? "已安排明天回顾 " + z.length + " 个漏点" : "已保存改写对照");
    },
    () => card(id),
  );
  const field = el("editor").elements.pointsText;
  function calculate() {
    const points = pointsOf(field.value),
      [a, z] = covered.map((set) => points.filter((t) => !set.has(t)));
    el("verdict").textContent = points.length
      ? "初稿 " +
        (points.length - a.length) +
        " / " +
        points.length +
        "　改写 " +
        (points.length - z.length) +
        " / " +
        points.length +
        "　两次遗漏 " +
        z.filter((t) => a.includes(t)).length +
        " 项"
      : "填入要点后，分别勾选两稿写到的内容。";
    el("cardOption").hidden = !z.length;
    return [a, z];
  }
  function drawPoints() {
    const points = pointsOf(field.value);
    el("pointRows").innerHTML = points.length
      ? '<div class="scoreRow"><strong>勾选已写到的要点</strong><span>初稿</span><span>改写</span></div>' +
        list(
          points,
          (p, k) =>
            '<div class="scoreRow"><div>' +
            E(p) +
            "</div>" +
            list(
              covered,
              (set, i) =>
                '<label><input aria-label="' +
                (i ? "改写" : "初稿") +
                " · " +
                E(p) +
                '" type="checkbox" data-index="' +
                k +
                '" data-draft="' +
                i +
                '" ' +
                (set.has(p) ? "checked" : "") +
                "></label>",
            ) +
            "</div>",
        )
      : "";
    el("pointRows").onchange = ({ target: c }) => {
      const group = covered[c.dataset.draft],
        t = points[c.dataset.index];
      if (c.checked) group.add(t);
      else group.delete(t);
      calculate();
    };
    calculate();
  }
  field.oninput = drawPoints;
  drawPoints();
};
start();
