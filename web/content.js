const pad = (x) => String(x).padStart(2, "0");
function day(n = 0, s) {
  let t = s ? new Date(s + "T12:00:00") : new Date();
  t.setDate(t.getDate() + n);
  return t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate());
}
const diff = (a, b = day()) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

const modules = {
  行测: "资料分析 资料分析/基期与现期 资料分析/增长率 资料分析/增长量 资料分析/比重 资料分析/平均数 言语理解 言语理解/逻辑填空 言语理解/片段阅读 判断推理 判断推理/图形推理 判断推理/逻辑判断 数量关系 常识判断 政治理论",
  申论: "归纳概括 提出对策 综合分析 应用文写作 大作文 好词好句与素材",
  事业单位:
    "职测 综应 综应/A类 综应/B类 综应/C类 综应/D类 综应/E类 公基 公基/法律 公基/经济 公基/管理 专业知识",
  时政积累: "政策原文 热点案例",
  面试: "综合分析 组织协调 应急应变 人际沟通",
  错题总结: "行测 申论 事业单位",
  个人心得: "周复盘 报考经验",
  资源收藏: "课程 公众号 网站",
  收集箱: "",
};
const folderSeed = Object.entries(modules).flatMap(([k, s]) => [
  k,
  ...s
    .split(" ")
    .filter(Boolean)
    .map((t) => k + "/" + t),
]);
const first = [
  [
    "明确想去的城市和岗位",
    "写下能长期生活的两个城市、毕业证专业全名、学历学位和毕业时间。选一份当地的招考公告，先收藏原文。",
    "个人心得/报考经验",
    25,
  ],
  [
    "对照公告筛选岗位",
    "下载职位表，核对专业代码、学历、学位、应届身份与工作经历。在“我的 → 考试与报考”记录岗位代码、公告链接和待确认条件。",
    "个人心得/报考经验",
    40,
  ],
  [
    "确认考试科目和大纲",
    "从每个岗位的考试类别查对应大纲。事业单位请确认是职测与综应、公基、专业测试还是直接面试。",
    "资源收藏/网站",
    25,
  ],
  [
    "在刷题 App 做一次摸底",
    "选两个模块各做 10 题。记录完成率、猜对的题和最费时的步骤，别急着追求分数。",
    "错题总结",
    30,
  ],
  [
    "整理一条容易重复的错误",
    "选一道错题截图，记下当时怎么想的、错在何处、下次第一步做什么。加入明天的复习。",
    "错题总结",
    20,
  ],
  [
    "复习笔记，换题验证",
    "先不看答案复述思路，再换一道同类题。如果需要提示才能做，选择“有点模糊”。",
    "个人心得",
    25,
  ],
  [
    "写下本周复盘和下周计划",
    "打开学习统计。写下最常犯的一个错误，列出下周具体练习的日期与题量。",
    "个人心得/周复盘",
    20,
  ],
];
const blank = () => ({
  version: 2,
  name: "",
  folders: [...folderSeed],
  tasks: [],
  goals: [],
  notes: [],
  trash: [],
  practices: [],
  exams: [],
  events: [],
  logs: [],
  reviews: [],
  timer: null,
  theme: "跟随系统",
  notify: "",
  started: false,
});
const tabs = {
  plan: ["计划", "calendar-days"],
  learn: ["学习", "timer"],
  home: ["首页", "house"],
  library: ["知识库", "book-open"],
  recap: ["复盘", "chart-spline"],
};
const marks = ["没记住", "有点模糊", "已掌握"];
const stages = [
  "了解考试",
  "基础学习",
  "专项突破",
  "强化训练",
  "考前冲刺",
  "等待成绩",
  "准备面试",
  "已结束",
];
function migrate(old) {
  const t = blank(),
    path = (x) =>
      ["职测", "综应", "公基"].includes(x.subject) ? "事业单位/" + x.subject : x.subject || "收集箱";
  t.name = old.name === "同学" ? "" : old.name || "";
  t.started = !!old.tasks.length;
  t.tasks = old.tasks.map((x) => ({ ...x, path: path(x) }));
  t.exams = old.exams;
  t.events = old.events;
  t.logs = old.logs.map((x) => ({ ...x, path: path(x) }));
  t.reviews = old.reviews;
  t.notes = old.cards.map((x) => {
    let p = path(x) + (x.topic ? "/" + x.topic : "");
    for (let a = p; a; a = a.split("/").slice(0, -1).join("/"))
      if (!t.folders.includes(a)) t.folders.push(a);
    const { image, ...other } = x;
    return {
      ...other,
      path: p,
      tags: x.reason || "",
      body: [x.choices, x.body, image ? "![截图](1)" : ""].filter(Boolean).join("\n"),
      images: image ? [image] : [],
    };
  });
  return t;
}
