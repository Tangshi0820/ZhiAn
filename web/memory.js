"use strict";
function directoryFields(path, all = false, name = "path") {
  const root = path.split("/")[0];
  return (
    '<div class="pair directories"><label>一级目录<select id="rootFolder">' +
    opts(
      [
        ...(all ? [["", name === "dest" ? "保留当前目录" : "全部目录"]] : []),
        ...S.folders.filter((p) => !parentOf(p)),
      ],
      root,
    ) +
    "</select></label>" +
    select("二级目录", name, childrenOf(root, all), path) +
    "</div>"
  );
}
function childrenOf(root, all) {
  return [
    [root, all ? "全部" : "直接存入一级"],
    ...sortedFolders()
      .filter((p) => root && p.startsWith(root + "/"))
      .map((p) => [p, p.slice(root.length + 1).replaceAll("/", " › ")]),
  ];
}
document.addEventListener("change", ({ target: f }) => {
  if (f.id === "rootFolder") {
    const path = f.closest(".directories").querySelector("[name=path],[name=dest]");
    path.innerHTML = opts(childrenOf(f.value, !!f.closest("#memoryControls")), f.value);
    if (f.form) {
      f.form.dataset.dirty = "1";
      draftLater();
    }
  }
  if (f.closest("#memoryControls")) {
    if (f.id === "order") memOrder = f.value;
    memPath = $("#memoryControls [name=path]").value;
    resetDeck();
  }
});
let fullMonth = true;
function calendarToggle() {
  return (
    '<div class="calendarSwitch">' +
    b("calendarMode", fullMonth ? "切换周视图" : "切换月视图", "link") +
    "</div>"
  );
}
act.calendarMode = () => {
  fullMonth = !fullMonth;
  render();
};
function planMonth() {
  const month = selected.slice(0, 7),
    start = month + "-01",
    begin = monday(start);
  const arrow = (n, icon, label) => iconBtn("date", icon, label, day(n, start).slice(0, 7) + "-01");
  let html =
    '<div class="row cal">' +
    arrow(-1, "chevron-left", "上个月") +
    b("pickDay", month.slice(0, 4) + " 年 " + Number(month.slice(5)) + " 月 " + I("chevron-down", 15)) +
    b("date", "今天", "link", day()) +
    arrow(32, "chevron-right", "下个月") +
    '</div><div class="month planGrid">' +
    list([..."一二三四五六日"], (s) => "<small>" + s + "</small>");
  for (let d = begin; d <= start || d.startsWith(month); d = day(1, d)) {
    if (d < start) {
      html += "<span></span>";
      continue;
    }
    const ts = S.tasks.filter((t) => t.date === d);
    html += b(
      "date",
      "<strong>" +
        Number(d.slice(8)) +
        "</strong>" +
        (ts.length ? "<small>" + progress(ts) + "</small>" : ""),
      (d === selected ? "chosen " : ts.length ? "checked " : "") + (d === day() ? "thisDay" : ""),
      d,
    );
  }
  return html + "</div>";
}
let memPath = "",
  memOrder = "最新导入",
  missedOnly = false,
  deck = [],
  cardLimit = 40;
function resetDeck() {
  deck = S.cards.map((c) => c.id);
  if (memOrder === "随机打乱")
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  cardLimit = 40;
  render();
}
function memory() {
  if (!S.folders.includes(memPath)) memPath = "";
  const group = S.cards.filter((c) => isIn(c.path, memPath)),
    count = group.filter((c) => c.missed).length;
  const cards = group.filter((c) => !missedOnly || c.missed);
  if (memOrder === "最新导入") cards.reverse();
  if (memOrder === "随机打乱") {
    const ranks = new Map(deck.map((id, i) => [id, i]));
    cards.sort((a, b) => ranks.get(a.id) - ranks.get(b.id));
  }
  return (
    title(
      "记忆",
      '<div class="tools">' +
        btn("qaMenu", "download", "Word", "", "link") +
        iconBtn("newCard", "plus", "新建卡片", "", "add") +
        "</div>",
    ) +
    '<div id="memoryControls">' +
    directoryFields(memPath, true) +
    '<div class="memoryTools">' +
    b("missedOnly", "全部 " + group.length, missedOnly ? "" : "active", "all") +
    b("missedOnly", "没背住 " + count, missedOnly ? "active" : "", "missed") +
    '<select id="order" aria-label="排序">' +
    opts(["最新导入", "最早导入", "随机打乱"], memOrder) +
    "</select></div></div>" +
    '<div class="row"><small>长按卡片标记没背住</small>' +
    (memOrder === "随机打乱" ? more("reshuffle", "重新打乱") : "") +
    "</div>" +
    (cards.length
      ? list(
          cards.slice(0, cardLimit),
          (c) =>
            '<section class="panel flash" data-card="' +
            c.id +
            '"><div class="row">' +
            tag(c.path.replaceAll("/", " › "), tone(c.path)) +
            iconBtn("editCard", "pen-line", "编辑卡片", c.id) +
            "</div>" +
            rich({ body: c.title, images: c.images.slice(0, c.split) }) +
            '<div class="answer" hidden></div><div class="row">' +
            b("markCard", c.missed ? "已记住，移出" : "没背住", c.missed ? "link" : "soft", c.id) +
            b("answer", "展开答案", "primary", c.id) +
            "</div></section>",
        ) + (cards.length > cardLimit ? b("moreCards", "再看 40 张", "wide soft") : "")
      : panel(
          no(
            missedOnly ? "这里还没有标记的卡片" : "从 Word 导入问答，或自己写一张卡片",
            btn("qaMenu", "upload", "问答模板与导入", "", "soft"),
          ),
        ))
  );
}
function editCard(id) {
  const c = val("cards", id) || { path: memPath || "收集箱", images: [], split: 0 };
  modal(
    id ? "编辑卡片" : "新建卡片",
    directoryFields(c.path) +
      area("问题", "title", c.title) +
      area("回答", "body", c.body) +
      end("cards", id),
    (v) => {
      if (!v.body) return toast("请填写回答");
      if (id) Object.assign(c, v);
      else S.cards.push({ ...c, ...v, date: day(), id: uid() });
      memPath = v.path;
      missedOnly = false;
      commit("已保存", [S.cards.find((x) => x.id === id) || S.cards[S.cards.length - 1]]);
    },
  );
}
Object.assign(act, {
  newCard: () => editCard(""),
  editCard,
  missedOnly: (k) => {
    missedOnly = k === "missed";
    cardLimit = 40;
    render();
  },
  reshuffle: resetDeck,
  moreCards: () => {
    cardLimit += 40;
    render();
  },
  answer: (id, node) => {
    const c = val("cards", id),
      a = node.closest(".flash").querySelector(".answer");
    a.hidden = !a.hidden;
    a.innerHTML = a.hidden ? "" : rich({ body: c.body, images: c.images.slice(c.split) });
    node.textContent = a.hidden ? "展开答案" : "收起答案";
  },
  markCard: (id) => {
    const c = val("cards", id);
    c.missed = !c.missed;
    save();
    render();
    toast(c.missed ? "已加入「没背住」" : "已移出「没背住」");
  },
});
let hold, holdX, holdY;
document.addEventListener("pointerdown", (e) => {
  clearTimeout(hold);
  const item = e.target.closest(".flash");
  if (!item || e.target.closest("button") || !e.isPrimary) return;
  holdX = e.clientX;
  holdY = e.clientY;
  hold = setTimeout(() => {
    if (item.isConnected) act.markCard(item.dataset.card);
  }, 550);
});
for (const type of ["pointerup", "pointercancel", "scroll"])
  document.addEventListener(type, () => clearTimeout(hold), true);
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest(".flash")) e.preventDefault();
});
document.addEventListener("pointermove", (e) => {
  if (Math.hypot(e.clientX - holdX, e.clientY - holdY) > 10) clearTimeout(hold);
});
