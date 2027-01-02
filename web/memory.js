"use strict";
document.addEventListener("change", (e) => {
  if (e.target.id === "order") {
    memOrder = e.target.value;
    resetDeck();
  }
});
let fullMonth = true;
function calendarToggle() {
  return (
    '<div class="calendarSwitch">' + b("calendarMode", fullMonth ? "周视图" : "月视图", "link") + "</div>"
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
    '<div class="row cal monthHead">' +
    arrow(-1, "chevron-left", "上个月") +
    b("pickDay", month.slice(0, 4) + " 年 " + Number(month.slice(5)) + " 月 " + I("chevron-down", 15)) +
    arrow(32, "chevron-right", "下个月") +
    b("date", "今天", "link", day()) +
    calendarToggle() +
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
        "</strong><small>" +
        (ts.length ? progress(ts).replaceAll(" ", "") : "") +
        "</small>",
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
function memoryMark(c) {
  if (c.missed) return iconBtn("markCard", "bookmark", "移出待巩固", c.id, "markPending");
  if (c.mastered) return iconBtn("markCard", "circle-check", "已巩固，重新加入", c.id, "markDone");
  return "";
}
function revealLabel(open) {
  return (open ? "收起" : "答案") + I(open ? "chevron-up" : "chevron-down", 15);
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
        btn("recallStats", "chart-column", "统计", "", "link") +
        btn("qaMenu", "download", "Word", "", "link") +
        iconBtn("newCard", "plus", "新建卡片", "", "add") +
        "</div>",
    ) +
    '<div id="memoryControls">' +
    directoryFields(memPath, true) +
    '<div class="memoryTools">' +
    b("missedOnly", "全部 " + group.length, missedOnly ? "" : "active", "all") +
    b("missedOnly", "待巩固 " + count, missedOnly ? "active" : "", "missed") +
    '<select id="order" aria-label="排序">' +
    opts(["最新导入", "最早导入", "随机打乱"], memOrder) +
    "</select></div></div>" +
    (memOrder === "随机打乱" ? '<div class="shuffle">' + more("reshuffle", "重新打乱") + "</div>" : "") +
    (missedOnly ? recallPanel(cards) : "") +
    (cards.length
      ? list(
          cards.slice(0, cardLimit),
          (c) =>
            '<section class="panel flash" data-card="' +
            c.id +
            '"><div class="row">' +
            tag(c.path.replaceAll("/", " › "), tone(c.path)) +
            '<div class="cardTools">' +
            b("answer", revealLabel(false), "reveal", c.id, "展开答案") +
            memoryMark(c) +
            iconBtn("editCard", "pen-line", "编辑卡片", c.id) +
            "</div></div>" +
            '<div class="question">' +
            rich({ body: c.title, images: c.images.slice(0, c.split) }) +
            "</div>" +
            '<div class="answer" hidden></div>' +
            (missedOnly ? recallStatus(c) : "") +
            "</section>",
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
    node.innerHTML = revealLabel(!a.hidden);
    node.title = a.hidden ? "展开答案" : "收起答案";
    node.setAttribute("aria-label", node.title);
    node.setAttribute("aria-expanded", String(!a.hidden));
  },
  markCard: async (id) => {
    const c = val("cards", id);
    const remove = !!c.missed;
    if (
      !(await ask(
        remove ? "标记为已巩固？" : "加入待巩固？",
        remove
          ? "这张卡片会从待巩固列表移出，仍可在全部卡片中查看。"
          : "下次选择「待巩固」，就能集中练习这张卡片。",
        remove ? "已巩固" : "加入待巩固",
        remove ? "circle-check" : "bookmark",
        false,
      ))
    )
      return;
    c.mastered = remove;
    c.missed = !remove;
    c.streak = 0;
    c.revisit = "";
    save();
    // Marking a card should not collapse earlier answers and move the reader.
    const opened = [...document.querySelectorAll(".flash .answer:not([hidden])")].map(
      (a) => a.closest(".flash").dataset.card,
    );
    const y = scrollY;
    render();
    for (const button of document.querySelectorAll(".flash .reveal")) {
      if (opened.includes(button.dataset.v)) act.answer(button.dataset.v, button);
    }
    window.scrollTo(0, y);
    toast(c.missed ? "已加入「待巩固」" : "已移出「待巩固」");
  },
});
let hold, holdX, holdY;
document.addEventListener("pointerdown", (e) => {
  clearTimeout(hold);
  const item = e.target.closest(".flash");
  if (!item || e.target.closest("button") || !e.isPrimary || e.button !== 0) return;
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
