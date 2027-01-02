"use strict";
// A mark is a manual choice. Only explicit self-assessments count as attempts.
const historyOf = (c) => c.attempts || [];
const missesOf = (c) => historyOf(c).filter((a) => !a.ok).length;
const dueForRecall = (c, today = day()) => c.missed && (!c.revisit || c.revisit <= today);
const memoryScope = () => S.cards.filter((c) => isIn(c.path, memPath));
function validRecall(c, date) {
  return (
    (c.attempts === undefined ||
      (Array.isArray(c.attempts) &&
        c.attempts.every((a) => a && typeof a.ok === "boolean" && date(a.date)))) &&
    (!c.revisit || date(c.revisit)) &&
    (c.streak === undefined || (Number.isInteger(c.streak) && c.streak >= 0 && c.streak <= 3))
  );
}
function assess(c, ok, today = day()) {
  const due = dueForRecall(c, today);
  (c.attempts ??= []).push({ date: today, ok });
  // Extra practice is counted, but cannot shorten the interval to graduation.
  if (ok && !due) return;
  c.streak = ok ? (c.streak || 0) + 1 : 0;
  c.mastered = c.streak >= 3;
  c.missed = !c.mastered;
  c.revisit = c.mastered ? "" : day(c.streak === 2 ? 3 : 1, today);
}
function recallPanel(cards) {
  if (!cards.length) return "";
  const due = cards.filter((c) => dueForRecall(c)).length;
  const next = cards
    .map((c) => c.revisit)
    .filter(Boolean)
    .sort()[0];
  return (
    '<div class="recallPanel"><div class="row"><div><strong>' +
    (due ? "今天待练 " + due + " 张" : "今天已练完") +
    "</strong><small>" +
    (due ? "分 3 次想起后自动移出" : "下次巩固 · " + md(next)) +
    "</small></div>" +
    btn("startRound", "play", due ? "开始巩固" : "加练一轮", due ? "due" : "all") +
    "</div></div>"
  );
}
function recallStatus(c) {
  const n = historyOf(c).length;
  return b(
    "recallHistory",
    '<span class="steps" aria-hidden="true">' +
      [1, 2, 3].map((i) => '<i class="' + (i <= c.streak ? "filled" : "") + '"></i>').join("") +
      "</span><span>" +
      (n ? "练过 " + n + " 次" : "尚未练习") +
      "</span><span>" +
      (dueForRecall(c) ? "今天待练" : md(c.revisit) + " 再练") +
      "</span>" +
      I("chevron-right", 14),
    "recallStatus",
    c.id,
  );
}
function recallTitle(c) {
  const text = inlineParts(
    c.title,
    (s) => s,
    () => "〔图片〕",
  );
  return E(text.slice(0, 65) + (text.length > 65 ? "…" : ""));
}
function recallHistory(id, back = null) {
  const c = val("cards", id),
    history = historyOf(c),
    miss = missesOf(c);
  const byDay = new Map();
  for (const a of history) {
    const stats = byDay.get(a.date) || { ok: 0, miss: 0 };
    stats[a.ok ? "ok" : "miss"]++;
    byDay.set(a.date, stats);
  }
  modal(
    "巩固记录",
    tag(c.path) +
      rich({ body: c.title, images: c.images.slice(0, c.split) }) +
      under(
        "共练 " + history.length + " 次 · 想起 " + (history.length - miss) + " 次 · 没想起 " + miss + " 次",
      ) +
      (c.missed
        ? under(
            "当前进度 " +
              (c.streak || 0) +
              " / 3 · " +
              (dueForRecall(c) ? "今天待练" : "下次 " + dateText(c.revisit)),
          )
        : tag("已巩固")) +
      (c.missed ? btn("startRound", "play", "单独练这张", c.id, "soft wide") : "") +
      list(
        [...byDay].reverse(),
        ([d, t]) =>
          '<div class="row attemptLine">' +
          E(dateText(d)) +
          "<small>想起 " +
          t.ok +
          " · 没想起 " +
          t.miss +
          "</small></div>",
      ),
    null,
    back,
  );
}
function recallStats() {
  const scope = memoryScope(),
    practiced = scope.filter((c) => historyOf(c).length);
  const many = practiced.filter((c) => c.attempts.length >= 2),
    weak = practiced.filter((c) => missesOf(c) >= 2);
  const total = practiced.reduce((n, c) => n + c.attempts.length, 0);
  const missed = practiced.reduce((n, c) => n + missesOf(c), 0);
  let view = "many";
  function draw() {
    const shown = view === "many" ? many : view === "weak" ? weak : practiced;
    const sorted = [...shown].sort(
      (a, b) => missesOf(b) - missesOf(a) || b.attempts.length - a.attempts.length,
    );
    const metric = (name, value) => "<div><strong>" + value + "</strong><small>" + name + "</small></div>";
    modal(
      "巩固统计",
      under(pathText(memPath || "全部知识目录")) +
        '<div class="recallMetrics">' +
        metric("练习次数", total) +
        metric("想起比例", rate(total - missed, total)) +
        metric("已巩固卡片", scope.filter((c) => c.mastered).length) +
        "</div>" +
        '<div class="statTabs">' +
        list(
          [
            ["many", "练过多次", many],
            ["weak", "反复遗忘", weak],
            ["all", "练过", practiced],
          ],
          ([k, label, items]) => b("statTab", label + " " + items.length, view === k ? "picked" : "", k),
        ) +
        "</div>" +
        under(
          view === "many"
            ? "至少练过 2 次，按没想起的次数从多到少排列。"
            : view === "weak"
              ? "累计至少 2 次没想起的题，包含后来已巩固的卡片。"
              : "只统计展开后主动自评的练习。",
        ) +
        (list(sorted, (c) =>
          row(
            "statHistory",
            c.mastered ? "circle-check" : "bookmark",
            recallTitle(c),
            "练过 " + c.attempts.length + " 次 · 没想起 " + missesOf(c) + " 次",
            c.id,
            "",
            c.mastered ? 0 : 1,
          ),
        ) || no(view === "all" ? "还没有练习记录" : "暂无符合条件的卡片")) +
        '<details class="ruleBox"><summary>巩固规则</summary>' +
        under(
          "今天想起，明天再练。第二次按期想起后隔 3 天再练，第三次按期想起即巩固。没想起会重置进度，明天再练。提前练习也计入统计，但不能提前完成。手动标记不计次数。",
        ) +
        "</details>",
    );
    act.statTab = (k) => {
      view = k;
      draw();
    };
    act.statHistory = (id) => recallHistory(id, draw);
  }
  draw();
}
let round = null;
function startRound(mode) {
  let cards = memoryScope().filter(
    (c) => c.missed && (mode === "due" ? dueForRecall(c) : mode === "all" || mode === c.id),
  );
  if (!cards.length) return toast("没有待练卡片");
  if (memOrder === "随机打乱") {
    const ranks = new Map(deck.map((id, i) => [id, i]));
    cards.sort((a, b) => ranks.get(a.id) - ranks.get(b.id));
  } else if (memOrder === "最新导入") cards.reverse();
  round = { ids: cards.map((c) => c.id), scores: [], undo: null, revealed: false };
  showRound();
}
function showRound() {
  const { ids, scores, undo, revealed } = round;
  const c = val("cards", ids[scores.length]);
  const previous = undo
    ? '<div class="row lastAttempt"><small>' +
      E(undo.message) +
      "</small>" +
      b("undoAttempt", "撤销上次", "link") +
      "</div>"
    : "";
  if (!c) {
    const hits = scores.filter(Boolean).length;
    modal(
      "本轮完成",
      '<div class="roundDone">' +
        I("circle-check", 38) +
        "<h2>想起 " +
        hits +
        " / " +
        scores.length +
        " 张</h2>" +
        under("没想起 " + (scores.length - hits) + " 张 · 已保存本轮记录") +
        "</div>" +
        previous +
        pair(btn("recallStats", "chart-column", "查看统计", "", "soft"), btn("dismiss", "check", "完成")),
    );
    return;
  }
  modal(
    "巩固 · " + (scores.length + 1) + " / " + ids.length,
    bar(Math.round((scores.length * 100) / ids.length)) +
      previous +
      '<div class="roundQuestion">' +
      tag(c.path) +
      rich({ body: c.title, images: c.images.slice(0, c.split) }) +
      (revealed
        ? '<div class="answer">' + rich({ body: c.body, images: c.images.slice(c.split) }) + "</div>"
        : "") +
      "</div>" +
      (revealed
        ? '<div class="foot roundGrade">' +
          b("gradeRecall", "没想起", "soft", "miss") +
          b("gradeRecall", "想起来了", "primary", "hit") +
          "</div>"
        : btn("showRecall", "chevron-down", "展开答案", "", "primary wide")),
  );
}
Object.assign(act, {
  recallStats,
  startRound,
  recallHistory: (id) => recallHistory(id),
  showRecall: () => {
    round.revealed = true;
    showRound();
  },
  gradeRecall: (result) => {
    if (!round?.revealed) return;
    const id = round.ids[round.scores.length],
      c = val("cards", id),
      ok = result === "hit";
    const before = { ...c, attempts: [...historyOf(c)] };
    const early = !dueForRecall(c);
    assess(c, ok);
    round.undo = {
      before,
      message: c.mastered
        ? "已巩固，移出待巩固"
        : (ok ? (early ? "加练已记录" : "想起 " + c.streak + " / 3") : "没想起") +
          " · " +
          md(c.revisit) +
          " 再练",
    };
    round.scores.push(ok);
    round.revealed = false;
    save();
    render();
    showRound();
  },
  undoAttempt: () => {
    if (!round?.undo) return;
    const old = round.undo.before;
    S.cards[S.cards.findIndex((c) => c.id === old.id)] = old;
    round.scores.pop();
    round.undo = null;
    round.revealed = true;
    save();
    render();
    showRound();
  },
});
