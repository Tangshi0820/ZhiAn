"use strict";
const palettes = [
  ["青屿", "#12927F", "#43B9AD", "#8FBFE4"],
  ["海盐", "#2762C6", "#4995DF", "#6CCFD5"],
  ["暮紫", "#6956C8", "#A981D7", "#EFACBC"],
  ["杏霞", "#CB5449", "#E78A56", "#E6BE65"],
  ["松间", "#30654E", "#83A760", "#BAD385"],
  ["月影", "#364469", "#677EAC", "#A1ACCD"],
];
const mkStops = (colors) =>
  colors.map((c, i) => ({
    c,
    p: Math.round((100 * i) / (colors.length - 1)),
    x: [12, 50, 86, 69, 24, 90][i],
    y: [20, 79, 24, 37, 72, 72][i],
  }));
const baseSkin = () => ({
  kind: "linear",
  stops: mkStops(palettes[0].slice(1)),
  angle: 118,
  opacity: 65,
  blur: 0,
  align: 50,
  glass: 93,
});
const modes = [
  ["solid", "纯色"],
  ["linear", "线性渐变"],
  ["mesh", "自由渐变"],
];
const displayName = (a) =>
  palettes.find((p) => p.slice(1).join("") === a.stops.map((t) => t.c).join(""))?.[0] || "自定义";
const hexOK = (c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
const within = (n, max = 100) => Number.isFinite(n) && n >= 0 && n <= max;
function validSkin(s) {
  let a = s.skin;
  if (
    s.wallpaper !== undefined &&
    s.wallpaper !== "" &&
    !(
      typeof s.wallpaper === "string" &&
      (s.wallpaper.length - 23) % 4 === 0 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s.wallpaper)
    )
  )
    return false;
  if (a === undefined) return true;
  return (
    !!a &&
    modes.some(([k]) => k === a.kind) &&
    within(a.angle, 360) &&
    within(a.opacity) &&
    within(a.glass) &&
    a.glass >= 60 &&
    within(a.blur, 24) &&
    within(a.align) &&
    Array.isArray(a.stops) &&
    a.stops.length >= 2 &&
    a.stops.length <= 6 &&
    a.stops.every(
      (t, i) =>
        t && hexOK(t.c) && within(t.p) && within(t.x) && within(t.y) && (!i || t.p >= a.stops[i - 1].p + 3),
    )
  );
}
const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (xs) =>
  "#" +
  xs
    .map((x) =>
      Math.round(clamp(x, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();
const mix = (a, b, t) => hex(rgb(a).map((x, i) => x * (1 - t) + rgb(b)[i] * t));
function light(c) {
  return rgb(c).reduce(
    (sum, v, i) =>
      sum + [0.2126, 0.7152, 0.0722][i] * (v < 11 ? v / 3294.6 : Math.pow((v / 255 + 0.055) / 1.055, 2.4)),
    0,
  );
}
function readable(c, dark = false) {
  let r = c;
  for (let i = 0; i < 26 && (dark ? light(r) < 0.44 : light(r) > 0.139); i++)
    r = mix(r, dark ? "#FFFFFF" : "#000000", 0.09);
  return r;
}
function ramp(a, transform = (c) => c, rail = false) {
  let cs = a.stops.map((t) => transform(t.c));
  if (a.kind === "solid") return "linear-gradient(" + cs[0] + "," + cs[0] + ")";
  if (a.kind === "mesh" && !rail)
    return (
      a.stops
        .map(
          (t, i) =>
            "radial-gradient(ellipse 76% 95% at " +
            t.x +
            "% " +
            t.y +
            "%," +
            cs[i] +
            " 0%, " +
            cs[i] +
            "9c 29%, " +
            cs[i] +
            "00 74%)",
        )
        .join(",") +
      ", linear-gradient(115deg," +
      cs[cs.length - 1] +
      "," +
      cs[0] +
      ")"
    );
  return (
    "linear-gradient(" +
    (rail ? 90 : a.angle) +
    "deg," +
    a.stops.map((t, i) => cs[i] + " " + t.p + "%").join(",") +
    ")"
  );
}
let systemNight = api?.isNight?.();
function setNightMode(night) {
  systemNight = night;
  if (loaded) appearance();
}
window.addEventListener("scroll", () => document.documentElement.classList.toggle("awayTop", scrollY > 2), {
  passive: true,
});
let custom = null,
  wallCache = null,
  appliedWall = "",
  lastDark = null;
function appearance() {
  const a = custom?.skin || S.skin || baseSkin(),
    mode = custom?.theme || S.theme,
    photo = custom?.wall ?? S.wallpaper ?? "";
  const dark =
    mode === "深色" ||
    (mode === "跟随系统" && (systemNight ?? matchMedia("(prefers-color-scheme: dark)").matches));
  const root = document.documentElement,
    prop = (k, v) => root.style.setProperty("--" + k, v);
  root.classList.toggle("dark", dark);
  root.classList.toggle("photo", !!photo && a.opacity > 0);
  if (lastDark !== dark) {
    api?.theme?.(dark);
    lastDark = dark;
  }
  const primary = a.stops[0].c,
    secondary = a.kind === "solid" ? primary : a.stops[a.stops.length - 1].c;
  const acid = readable(primary, dark),
    paper = dark ? "#111825" : "#FFFFFF";
  const paint = (hex, alpha) => mix(paper, hex, alpha);
  const vars = {
    green: acid,
    ink: mix(dark ? "#F7FAFF" : "#0B1623", primary, dark ? 0.07 : 0.16),
    muted: mix(dark ? "#B6BBC8" : "#536070", primary, 0.1),
    bg: paint(primary, dark ? 0.055 : 0.045),
    panel: paint(primary, dark ? 0.09 : 0),
    line: paint(primary, dark ? 0.21 : 0.115),
    pale: paint(primary, dark ? 0.24 : 0.12),
    dim: paint(primary, dark ? 0.14 : 0.048),
    wash: ramp(a, (c) => paint(c, dark ? 0.34 : 0.29)),
    pure: ramp(a),
    inkGrad: ramp(a, (c) => readable(c)),
    colorful: ramp(a, (c) => mix(c, dark ? "#1A2230" : "#FFFFFF", 0.12)),
    sky: paint(secondary, 0.39),
    dawn: mix(paint(primary, 0.13), dark ? "#30476A" : "#FFF5D6", dark ? 0.28 : 0.54),
    ridge: paint(primary, 0.38),
    peak: paint(primary, 0.55),
    shore: mix(primary, "#0F263E", dark ? 0.82 : 0.39),
    forest: mix(primary, "#0A2035", dark ? 0.91 : 0.58),
    sea: paint(primary, 0.61),
    shadowTint: mix(primary, "#192438", 0.75) + "12",
    statusTint: paint(primary, dark ? 0.22 : 0.15),
    wallpaperOpacity: a.opacity / 100,
    blur: a.blur + "px",
    horizon: a.align + "%",
    cardBg:
      paint(primary, dark ? 0.09 : 0) +
      (photo && a.opacity > 0
        ? Math.round(2.55 * a.glass)
            .toString(16)
            .padStart(2, "0")
        : "ff"),
    topFog: paint(primary, dark ? 0.18 : 0.1),
    focus: paint(primary, 0.22),
  };
  for (let [k, v] of Object.entries(vars)) prop(k, v);
  if (appliedWall !== photo) {
    appliedWall = photo;
    if (wallCache) URL.revokeObjectURL(wallCache);
    wallCache = photo ? URL.createObjectURL(new Blob([decodeWall(photo)], { type: "image/jpeg" })) : null;
    prop("photoUrl", wallCache ? 'url("' + wallCache + '")' : "none");
  }
  document.querySelector('meta[name="theme-color"]').content = vars.statusTint;
}
function decodeWall(photo) {
  const raw = atob(photo.slice(23)),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
function lakeScene() {
  const trees = Array.from({ length: 18 }, (_, i) => {
    const x = 618 + i * 10,
      y = 377 - 0.003 * (x - 615) ** 2,
      s = 0.44 + (i % 4) * 0.16 + i * 0.038;
    return '<use href="#pine" transform="translate(' + x + " " + y + ") scale(" + s + ')"/>';
  }).join("");
  const waves = Array.from(
    { length: 39 },
    (_, i) =>
      '<path opacity="' +
      (0.18 + (i % 5) * 0.12) +
      '" d="M' +
      ((i * 83) % 740) +
      " " +
      (318 + ((i * 47) % 101)) +
      "l" +
      (12 + ((i * 37) % 99)) +
      ' -2 -9 3z"/>',
  ).join("");
  return (
    '<svg class="vista" viewBox="0 0 780 440" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><linearGradient id="sky" x1="0" y1="0" x2=".08" y2="1"><stop stop-color="var(--sky)" stop-opacity="0"/><stop offset=".85" stop-color="var(--dawn)"/></linearGradient>' +
    '<linearGradient id="water" x2=".12" y2="1"><stop stop-color="var(--ridge)"/><stop offset="1" stop-color="var(--sea)"/></linearGradient>' +
    '<linearGradient id="fog"><stop stop-color="var(--topFog)" stop-opacity=".97"/><stop offset=".36" stop-color="var(--topFog)" stop-opacity=".84"/><stop offset=".74" stop-color="var(--topFog)" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="sail" x1="0" y1="0" x2=".72" y2="1"><stop stop-color="#FFDF8D"/><stop offset="1" stop-color="#F5844E"/></linearGradient>' +
    '<g id="pine"><path fill="var(--forest)" d="M0 0v-48l-4 15 2-1-5 10 5-2-7 12 6-2-7 10 9-2v9h2v-9l11 4-8-12 6 2-7-12 4 2-5-11 3 2-5-15Z"/></g>' +
    '<path id="gull" fill="none" stroke="var(--forest)" stroke-width="2.8" stroke-linecap="round" d="M0 0q9-2 15 5Q19-3 30-4"/></defs>' +
    '<path d="M0 0h780v320H0z" fill="url(#sky)"/><circle cx="558" cy="185" r="70" fill="#fff9cf" opacity=".22"/><circle cx="558" cy="185" r="50" fill="#fff9dd"/>' +
    '<g class="clouds" fill="white" opacity=".59"><path d="M312 187q12-9 40-9 37-29 68-9 41-9 53 6 49 4 59 8l-121 4zM601 127q33-2 49-17 21-12 51 1 40-32 84-21v30z"/></g>' +
    '<g opacity=".74"><use href="#gull" transform="translate(430 134) rotate(-7) scale(.9)"/><use href="#gull" transform="translate(471 110) rotate(9) scale(.65)"/><use href="#gull" transform="translate(402 112) scale(.48)"/></g>' +
    '<path fill="var(--ridge)" d="M0 292 226 201 268 222 305 211 349 230 380 221 404 232 455 194 469 197 510 225 540 236 577 224 606 232 652 196 671 199 715 171 740 179 780 153V340H0Z"/>' +
    '<path fill="var(--peak)" opacity=".7" d="m166 298 88-46 32 11 48-28 21 7 64 25 41-19 35 8 48 29 58-20 68-41 9-1 46-29 29 4 27-13v144H166Z"/>' +
    '<path fill="var(--shore)" opacity=".59" d="m0 251 89-13 23 7 60-16 157 44 61 7 91 39H0ZM780 199 735 228 689 240 642 274 616 278 556 310 498 321H780Z"/>' +
    '<path fill="url(#water)" d="M0 311H780V440H0Z"/><g fill="#fff" opacity=".7">' +
    waves +
    "</g>" +
    '<path d="M780 223Q744 244 720 273T614 319L780 324Z" fill="var(--forest)" opacity=".75"/>' +
    '<g fill="#ffebae" opacity=".75"><path d="m523 313 90 2-70 3 35 3-85 3 62 4-26 3 57 2-36 5 50 3-87 5 55 4-42 3 28 5-46 3 75 6-59 3 50 6-19 6 25 3-81 6 48-6-32-5 27-4-45-5 48-5-53-6 30-5-45-4 42-6-38-4 42-8-23-4 33-5-17-4 15-4z"/></g>' +
    '<g transform="translate(520 231)"><path stroke="#28495B" stroke-width="3" d="M49 2V122"/><path fill="#ed7446" d="M49 1 19 9l30 4Z"/><path fill="#fffef3" d="M45 19 1 111Q18 103 45 105Z"/><path fill="#e1eeeb" d="M45 19 23 106l22-1Z"/><path fill="url(#sail)" d="M55 24Q94 58 98 109L55 104Z"/><path fill="#ef7440" d="M55 24 78 107l-23-3Z"/><path fill="#13354C" d="M-4 118 108 114 96 128H17Q4 126-4 118Z"/><path fill="#FFF" d="m4 118 99-4-7 6-80 3z"/><path fill="var(--shore)" d="M5 131h94l-12 4-67-1z"/><path fill="#ffbd77" d="M43 137h47l-30 4 25 4-37 2 16 8-25 3 12-5-21-8 36-2Z"/></g>' +
    '<path d="M780 289q-48 50-99 61l-77 29 40 14-132 47h268" fill="var(--shore)"/>' +
    trees +
    '<path fill="var(--forest)" d="M780 315q-45 29-97 43l-38 20 20 4-100 58h215"/>' +
    '<path fill="url(#fog)" d="M0 0H780V440H0Z"/></svg>'
  );
}
function overview(ts, ns, mins) {
  const stat = (p, i, t, n, s) =>
    b(
      "go",
      "<span>" + I(i, 16) + t + "</span><strong>" + n + " <small>" + s + "</small></strong>",
      "stat",
      p,
    );
  return (
    '<div class="overview">' +
    stat("plan", "circle-check", "今日完成", ts.filter((o) => o.done).length, "/ " + ts.length) +
    stat("review", "layers", "待复习", ns.length, "篇") +
    stat("journal", "timer", "学习时长", mins, "分钟") +
    "</div>"
  );
}

const studio = el("studio");
const segments = (key, items, value) =>
  '<div class="segments">' + list(items, ([k, l]) => b(key, l, k === value ? "chosen" : "", k)) + "</div>";
function slider(k, l, n, max = 100, min = 0, unit = "%") {
  return (
    '<label class="slider"><span>' +
    l +
    "<output>" +
    n +
    unit +
    '</output></span><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" value="' +
    n +
    '" data-unit="' +
    unit +
    '" data-prop="' +
    k +
    '"></label>'
  );
}
function colorEditor() {
  const a = custom.skin,
    t = a.stops[custom.active],
    linear = a.kind === "linear",
    solid = a.kind === "solid";
  return (
    segments("skinKind", modes, a.kind) +
    (solid
      ? ""
      : '<div class="padHint">' +
        (linear ? "左右拖动色点调位置，点下方色块调色" : "在色板上拖动色点，点下方色块调色") +
        '</div><div class="padBox"><div id="pad" class="' +
        (linear ? "linear" : "mesh") +
        '">' +
        list(
          a.stops,
          (_, i) =>
            '<button type="button" data-stop="' + i + '" aria-label="色点 ' + (i + 1) + '"></button>',
        ) +
        "</div></div>") +
    '<div class="row colorLine"><div class="dots">' +
    list(solid ? [t] : a.stops, (s, i) =>
      b("pickStop", "", i === custom.active ? "chosen" : "", i, "编辑颜色 " + (i + 1)),
    ) +
    (!solid && a.stops.length < 6 ? iconBtn("newStop", "plus", "添加色点") : "") +
    "</div>" +
    (!solid && a.stops.length > 2 ? iconBtn("dropStop", "trash-2", "删除选中色点") : "") +
    "</div>" +
    '<div class="row pickerLine"><button type="button" data-a="togglePicker"><i id="sample"></i><span id="pointLabel"></span>' +
    I("chevron-down", 16) +
    "</button>" +
    '<input id="hexCode" aria-label="十六进制颜色" maxlength="7" spellcheck="false" value="' +
    t.c +
    '"></div>' +
    '<div id="picker" ' +
    (solid || custom.picker ? "" : "hidden") +
    '><div id="plane" aria-label="饱和度和亮度"><i></i></div><input id="hue" type="range" min="0" max="360" aria-label="色相"></div>' +
    (linear ? slider("angle", "渐变方向", a.angle, 360, 0, "°") : "") +
    '<div class="row swatchHead"><strong>灵感配色</strong>' +
    b("resetColors", "恢复青屿", "link") +
    '</div><div class="swatches">' +
    list(palettes, ([name, ...cs], i) =>
      b(
        "preset",
        '<i style="background:linear-gradient(115deg,' +
          (solid ? cs[0] + "," + cs[0] : cs.join(",")) +
          ')">' +
          (name === displayName(a) ? I("check", 17) : "") +
          "</i>" +
          name,
        "",
        i,
      ),
    ) +
    "</div>"
  );
}
function wallEditor() {
  const a = custom.skin;
  return (
    '<label class="upload">' +
    (custom.wall ? "<i></i>" : I("image-plus", 29)) +
    "<span><strong>" +
    (custom.loading ? "正在读取…" : custom.wall ? "更换壁纸" : "从相册选择壁纸") +
    "</strong><small>仅保存在本机 · 单张不超过 25 MB</small></span>" +
    I("chevron-right", 17) +
    '<input type="file" id="pickWall" accept="image/*" hidden></label>' +
    (custom.wall
      ? slider("opacity", "壁纸不透明度", a.opacity) +
        slider("blur", "背景模糊", a.blur, 24, 0, " px") +
        slider("align", "取景位置", a.align) +
        slider("glass", "卡片不透明度", a.glass, 100, 60) +
        '<div class="row">' +
        b("resetWall", "重置参数", "link") +
        btn("dropWall", "trash-2", "移除壁纸", "", "link red") +
        "</div>"
      : under("选择图片后可调节透明度、模糊和取景。移除壁纸后恢复主题山水。"))
  );
}
function drawStudio(keep = false) {
  const y = keep ? el("tools")?.scrollTop : 0;
  appearance();
  studio.classList.toggle("full", !!custom.full);
  studio.innerHTML =
    btn(
      "fullSkin",
      custom.full ? "arrow-left" : "expand",
      custom.full ? "返回编辑" : "全屏预览",
      "",
      "previewBtn",
    ) +
    '<section class="studioSheet"><div class="row studioHeader">' +
    b("cancelSkin", "取消", "link") +
    "<h2>主题与壁纸</h2>" +
    b("applySkin", "保存", "primary") +
    "</div>" +
    '<div class="lookTabs">' +
    list(["配色", "壁纸", "显示模式"], (t) => b("skinTab", t, t === custom.tab ? "chosen" : "", t)) +
    '</div><div id="tools">' +
    (custom.tab === "配色"
      ? colorEditor()
      : custom.tab === "壁纸"
        ? wallEditor()
        : list(
            [
              ["跟随系统", "settings", "与手机的深浅设置保持一致"],
              ["浅色", "sun", "明亮背景，适合日间阅读"],
              ["深色", "moon", "柔和暗底，适合夜间复习"],
            ],
            ([l, i, d]) => row("skinMode", i, l, d, l, l === custom.theme ? I("circle-check") : ""),
          ) + under("状态栏图标会随显示模式切换。主题和壁纸在深浅模式间共用。")) +
    "</div></section>";
  if (el("hexCode")) syncPicker();
  el("tools").scrollTop = y || 0;
}
function finishStudio() {
  let old = custom;
  custom = null;
  studio.hidden = true;
  studio.innerHTML = "";
  el("page").inert = $("nav").inert = false;
  document.body.classList.remove("locked");
  page = old.returnPage;
  render();
  window.scrollTo(0, old.scroll);
  setTimeout(receive, 60);
}
Object.assign(act, {
  studio: () => {
    custom = {
      skin: JSON.parse(JSON.stringify(S.skin || baseSkin())),
      theme: S.theme,
      wall: S.wallpaper || "",
      returnPage: page,
      scroll: window.scrollY,
      active: 0,
      tab: "配色",
    };
    page = "home";
    render();
    window.scrollTo(0, 0);
    el("page").inert = $("nav").inert = true;
    document.body.classList.add("locked");
    studio.hidden = false;
    drawStudio();
  },
  cancelSkin: () => {
    if (!custom.busy) finishStudio();
  },
  fullSkin: () => {
    custom.full = !custom.full;
    document.body.classList.toggle("locked", !custom.full);
    if (!custom.full) window.scrollTo(0, 0);
    studio.classList.toggle("full", custom.full);
    studio.querySelector(".previewBtn").innerHTML = custom.full
      ? I("arrow-left", 16) + "返回编辑"
      : I("expand", 16) + "全屏预览";
  },
  applySkin: () => {
    if (custom.loading) return toast("请等待图片读取完成");
    if (custom.busy) return;
    if (el("hexCode") && !setHex()) return;
    const state = { ...S, skin: custom.skin, theme: custom.theme, wallpaper: custom.wall };
    if (!validSkin(state)) return toast("请检查配色设置");
    const tx = save([], [], false, state, true);
    custom.busy = true;
    studio.inert = true;
    tx.oncomplete = () => {
      studio.inert = false;
      S = state;
      finishStudio();
      toast("已保存主题与壁纸");
    };
    tx.onabort = () => {
      studio.inert = false;
      custom.busy = false;
      toast("存储空间不足，未更改原设置");
    };
  },
  skinTab: (t) => {
    custom.tab = t;
    drawStudio();
  },
  skinMode: (t) => {
    custom.theme = t;
    drawStudio();
  },
  skinKind: (k) => {
    custom.active = 0;
    custom.skin.kind = k;
    custom.picker = false;
    drawStudio();
  },
  resetColors: () => {
    Object.assign(custom.skin, { kind: "linear", angle: 118 });
    act.preset(0);
  },
  preset: (i) => {
    custom.skin.stops = mkStops(palettes[i].slice(1));
    custom.active = 0;
    custom.picker = false;
    drawStudio(true);
  },
  dropWall: () => {
    custom.wall = "";
    drawStudio();
  },
  resetWall: () => {
    const { opacity, blur, align, glass } = baseSkin();
    Object.assign(custom.skin, { opacity, blur, align, glass });
    drawStudio();
  },
  togglePicker: () => {
    custom.picker = !custom.picker;
    el("picker").hidden = !custom.picker && custom.skin.kind !== "solid";
  },
  pickStop: (i) => {
    custom.active = +i;
    custom.picker = true;
    el("picker").hidden = false;
    syncPicker();
  },
  newStop: () => {
    const ts = custom.skin.stops;
    if (ts.length >= 6) return;
    let best = -1,
      i = 0;
    for (let k = 0; k <= ts.length; k++) {
      const gap = (ts[k]?.p ?? 100) - (ts[k - 1]?.p ?? 0);
      if (gap > best) {
        best = gap;
        i = k;
      }
    }
    const left = ts[i - 1],
      right = ts[i];
    const c = mix((left || ts[ts.length - 1]).c, (right || ts[0]).c, 0.5);
    ts.splice(i, 0, {
      c,
      p: Math.round(((left?.p ?? 0) + (right?.p ?? 100)) / 2),
      x: [62, 22, 73, 32][ts.length - 2],
      y: [48, 71, 80, 29][ts.length - 2],
    });
    custom.active = i;
    drawStudio(true);
  },
  dropStop: () => {
    if (custom.skin.stops.length < 3) return;
    custom.skin.stops.splice(custom.active, 1);
    custom.active = Math.max(0, custom.active - 1);
    drawStudio(true);
  },
});

function hsvColor(h, s, v) {
  return hex(
    [5, 3, 1].map((i) => {
      let k = (i + h / 60) % 6;
      return 255 * v * (1 - s * clamp(Math.min(k, 4 - k)));
    }),
  );
}
function syncPicker(keep = false) {
  const a = custom.skin,
    t = a.stops[custom.active],
    linear = a.kind === "linear";
  if (!keep) {
    const [r, g, b] = rgb(t.c),
      max = Math.max(r, g, b),
      d = max - Math.min(r, g, b);
    custom.h = d
      ? Math.round(
          ((max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360,
        )
      : custom.h || 0;
    custom.s = max ? d / max : 0;
    custom.v = max / 255;
  }
  el("hue").value = custom.h;
  el("plane").style.backgroundColor = hsvColor(custom.h, 1, 1);
  const thumb = $("#plane i");
  thumb.style.left = 100 * custom.s + "%";
  thumb.style.top = 100 * (1 - custom.v) + "%";
  el("hexCode").value = t.c;
  el("hexCode").classList.remove("invalid");
  el("sample").style.background = t.c;
  el("pointLabel").textContent =
    a.kind === "solid"
      ? "自定义颜色"
      : "色点 " + (custom.active + 1) + " · " + (linear ? t.p + "%" : t.x + "%, " + t.y + "%");
  if (el("pad")) el("pad").style.background = ramp(a, (c) => c, linear);
  studio.querySelectorAll("[data-stop]").forEach((node, i) => {
    const s = a.stops[i];
    node.style.cssText = "left:" + (linear ? s.p : s.x) + "%;top:" + (linear ? 50 : s.y) + "%;--dot:" + s.c;
    node.classList.toggle("chosen", i === custom.active);
  });
  studio.querySelectorAll('.dots [data-a="pickStop"]').forEach((node, i) => {
    node.style.background = a.stops[i].c;
    node.classList.toggle("chosen", custom.active === i);
  });
  studio
    .querySelectorAll(".swatches svg")
    .forEach(
      (e) =>
        (e.style.visibility = displayName(a) === e.closest("button").textContent ? "visible" : "hidden"),
    );
}
function setHex() {
  const input = el("hexCode"),
    c = "#" + input.value.trim().replace(/^#/, "").toUpperCase();
  if (!hexOK(c)) {
    input.classList.add("invalid");
    toast("请输入 6 位颜色代码，如 #549BFF");
    return false;
  }
  custom.skin.stops[custom.active].c = c;
  syncPicker();
  appearance();
  return true;
}
function pickHSV() {
  custom.skin.stops[custom.active].c = hsvColor(custom.h, custom.s, custom.v);
  syncPicker(true);
  appearance();
}
studio.addEventListener("input", ({ target: f }) => {
  if (f.id === "hue") {
    custom.h = +f.value;
    pickHSV();
  }
  if (f.id === "hexCode" && /^#?[0-9a-fA-F]{6}$/.test(f.value)) setHex();
  if (f.dataset.prop) {
    custom.skin[f.dataset.prop] = +f.value;
    f.previousElementSibling.querySelector("output").textContent = f.value + f.dataset.unit;
    appearance();
  }
});
studio.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "hexCode" && setHex()) e.target.blur();
});
studio.addEventListener("change", async ({ target: f }) => {
  if (f.id !== "pickWall" || !f.files.length) return;
  const session = custom;
  session.loading = true;
  try {
    const photo = await compress(f.files[0]);
    if (custom !== session) return;
    custom.wall = photo;
    if (!custom.skin.opacity) custom.skin.opacity = 65;
  } catch {
    if (custom === session) toast("无法读取图片，请选用 25 MB 以内的 JPG 或 PNG 图片");
  } finally {
    session.loading = false;
    if (custom === session) drawStudio();
  }
});
let dragSkin = null;
studio.addEventListener("pointerdown", (e) => {
  const plane = e.target.closest("#plane"),
    node = e.target.closest("[data-stop]");
  if (!e.isPrimary || (!node && !plane)) return;
  const target = plane || el("pad");
  e.preventDefault();
  target.setPointerCapture(e.pointerId);
  if (node) {
    custom.active = +node.dataset.stop;
    syncPicker();
  }
  const box = target.getBoundingClientRect(),
    a = custom.skin,
    t = a.stops[custom.active];
  dragSkin = {
    id: e.pointerId,
    box,
    plane,
    dx: plane ? 0 : ((a.kind === "linear" ? t.p : t.x) / 100) * box.width + box.left - e.clientX,
    dy: plane ? 0 : (t.y / 100) * box.height + box.top - e.clientY,
  };
  if (plane) moveSkin(e);
});
function moveSkin(e) {
  const d = dragSkin;
  if (!custom || !d || e.pointerId !== d.id) return;
  const a = custom.skin,
    i = custom.active,
    t = a.stops[i],
    x = clamp((e.clientX + d.dx - d.box.left) / d.box.width),
    y = clamp((e.clientY + d.dy - d.box.top) / d.box.height);
  if (d.plane) {
    custom.s = x;
    custom.v = 1 - y;
    pickHSV();
    return;
  }
  if (a.kind === "linear")
    t.p = clamp(
      Math.round(100 * x),
      i ? a.stops[i - 1].p + 3 : 0,
      i + 1 < a.stops.length ? a.stops[i + 1].p - 3 : 100,
    );
  else {
    t.x = Math.round(x * 100);
    t.y = Math.round(y * 100);
  }
  syncPicker();
  appearance();
}
studio.addEventListener("pointermove", moveSkin);
for (const k of ["pointerup", "pointercancel", "lostpointercapture"])
  studio.addEventListener(k, (e) => {
    if (e.pointerId === dragSkin?.id) dragSkin = null;
  });
