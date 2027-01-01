"use strict";
icons["chevron-up"] = '<path d="m6 15 6-6 6 6"/>';
const levels = ["知识目录", "子目录", "要点"];
const depthOf = (path) => (path ? path.split("/").length : 0);
const children = (path) => S.folders.filter((p) => parentOf(p) === path);
const pathText = (path) => path.split("/").map(E).join(' <span class="separator">›</span> ');

// When a former leaf gains children, preserve its direct notes in a real,
// exportable leaf. Copy changed records so failed imports leave S untouched.
function organizeLeaves(state) {
  const parents = new Set(state.folders.map(parentOf));
  let changed = false;
  state.notes = state.notes.map((n) => {
    if (!parents.has(n.path)) return n;
    let path = n.path + "/综合",
      index = 1;
    while (parents.has(path)) path = n.path + "/综合 " + ++index;
    if (!state.folders.includes(path)) state.folders.push(path);
    changed = true;
    return { ...n, path };
  });
  return changed;
}
function directoryFields(path, all = false, name = "path", leaf = false) {
  const filterMode = all && name === "path";
  const label = filterMode ? "全部知识目录" : name === "dest" ? "选择目标目录" : "选择目录";
  if (leaf && children(path).length) path = "";
  return (
    '<div class="directoryField">' +
    (filterMode ? "" : "<small>" + (name === "dest" ? "移动到" : "知识目录") + "</small>") +
    '<input type="hidden" name="' +
    name +
    '" value="' +
    E(path) +
    '">' +
    b(
      "choosePath",
      I("folder", 18) +
        '<span class="grow">' +
        (path ? pathText(path) : label) +
        "</span>" +
        I("chevron-down", 16),
      "pathButton",
      filterMode ? "filter" : leaf ? "leaf" : "any",
    ) +
    "</div>"
  );
}

// Keep the underlying editor (including draft images) mounted under the picker.
let pickerFocus;
function openChoices(title, body, choose) {
  const picker = el("choices");
  if (picker.hidden) pickerFocus = document.activeElement;
  picker.hidden = false;
  document.body.classList.add("choosing");
  picker.innerHTML =
    '<section role="dialog" aria-modal="true" aria-label="' +
    E(title) +
    '"><div class="row"><h2>' +
    E(title) +
    "</h2>" +
    iconBtn("closeChoices", "x", "关闭") +
    "</div>" +
    body +
    "</section>";
  picker.onclick = (e) => {
    if (e.target === picker) act.closeChoices();
  };
  act.pickValue = choose;
  picker.querySelector(".icon").focus({ preventScroll: true });
}
act.closeChoices = () => {
  el("choices").hidden = true;
  el("choices").replaceChildren();
  document.body.classList.remove("choosing");
  delete act.pickValue;
  delete act.pickPathLevel;
  delete act.wholePath;
  pickerFocus?.focus({ preventScroll: true });
};
function choice(value, text, active, more = false) {
  return b(
    "pickValue",
    '<span class="grow">' +
      E(text) +
      "</span>" +
      (active ? I("check", 18) : more ? I("chevron-right", 16) : ""),
    "choice" + (active ? " chosen" : ""),
    value,
  );
}
act.choosePath = (mode, button) => {
  const input = button.previousElementSibling,
    current = input.value;
  function selectPath(p) {
    act.closeChoices();
    input.value = p;
    button.querySelector(".grow").innerHTML = p ? pathText(p) : "全部知识目录";
    if (mode === "filter") {
      memPath = p;
      resetDeck();
    } else input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function show(base) {
    const label = levels[depthOf(base)] || "要点";
    let trail = b("pickPathLevel", "全部", "link", "");
    let prefix = "";
    for (const name of base ? base.split("/") : []) {
      prefix = prefix ? prefix + "/" + name : name;
      trail += I("chevron-right", 13) + b("pickPathLevel", E(name), "link", prefix);
    }
    const hasKids = new Set(S.folders.map(parentOf));
    function pathRow(p, searching = false) {
      const next = hasKids.has(p),
        selected = p === current;
      const label = searching ? pathText(p) : E(p.split("/").pop());
      const group = next && mode !== "leaf";
      const content =
        '<i class="pathIcon">' +
        I(next ? "folder" : "file-text", 17) +
        '</i><span class="grow">' +
        label +
        "</span>" +
        (selected ? I("check", 17) : "") +
        (next ? I("chevron-right", 16) : "");
      return (
        '<div class="pathRow' +
        (selected ? " selected" : "") +
        '">' +
        b("pickValue", content, "choice", p) +
        (group ? b("wholePath", mode === "filter" ? "选整组" : "选本级", "wholePath", p) : "") +
        "</div>"
      );
    }
    const canUse = mode !== "leaf" && (base || mode === "filter");
    const normal =
      (canUse
        ? choice(
            base,
            base ? (mode === "filter" ? "全部 · " : "选择 · ") + base.split("/").pop() : "全部知识目录",
            base === current,
          )
        : "") + list(children(base), (p) => pathRow(p));
    openChoices(
      "选择" + label,
      '<div class="search pathSearch">' +
        I("search", 18) +
        '<input type="search" id="pathSearch" placeholder="搜索目录或要点"></div>' +
        '<div class="pathTrail">' +
        trail +
        '</div><div class="choiceList paths">' +
        normal +
        "</div>",
      (p) => (p !== base && hasKids.has(p) ? show(p) : selectPath(p)),
    );
    act.wholePath = selectPath;
    act.pickPathLevel = show;
    el("pathSearch").oninput = (e) => {
      const q = e.target.value.toLowerCase().trim();
      const matches = S.folders.filter((p) => p.toLowerCase().includes(q));
      $("#choices .paths").innerHTML = q
        ? list(matches, (p) => pathRow(p, true)) || no("没有匹配的目录")
        : normal;
      $("#choices .paths").scrollTop = 0;
    };
  }
  show(current ? parentOf(current) : branch && page === "library" && children(branch).length ? branch : "");
};
function enhanceSelects(root) {
  for (const field of root.querySelectorAll("select:not([hidden])")) {
    const label =
      field.getAttribute("aria-label") || field.closest("label")?.firstChild.textContent || "选择";
    field.hidden = true;
    field.insertAdjacentHTML("afterend", b("pickOption", "", "optionButton", "", label));
    const trigger = field.nextElementSibling;
    const sync = () =>
      (trigger.innerHTML =
        '<span class="grow">' +
        E(field.selectedOptions[0]?.text || "请选择") +
        "</span>" +
        I("chevron-down", 15));
    field.addEventListener("change", sync);
    sync();
  }
}
act.pickOption = (_, button) => {
  const field = button.previousElementSibling;
  openChoices(
    button.title,
    '<div class="choiceList">' +
      list([...field.options], (o) => choice(o.value, o.text, o.selected)) +
      "</div>",
    (value) => {
      act.closeChoices();
      field.value = value;
      for (const type of ["input", "change"]) field.dispatchEvent(new Event(type, { bubbles: true }));
    },
  );
};
let press, blockedFolder;
document.addEventListener("pointerdown", (e) => {
  clearTimeout(press);
  blockedFolder = null;
  const item = e.target.closest(".folder[data-a=folder]");
  if (!item || !e.isPrimary || e.button !== 0) return;
  const x = e.clientX,
    y = e.clientY;
  press = setTimeout(() => {
    if (!item.isConnected) return;
    blockedFolder = item;
    if (item.dataset.v === "收集箱") return toast("收集箱是系统目录");
    act.folderEdit(item.dataset.v);
  }, 520);
  item.onpointermove = (ev) => {
    if (Math.hypot(ev.clientX - x, ev.clientY - y) > 10) clearTimeout(press);
  };
});
for (const type of ["pointerup", "pointercancel", "scroll"])
  document.addEventListener(type, () => clearTimeout(press), true);
document.addEventListener(
  "click",
  (e) => {
    if (blockedFolder?.contains(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      blockedFolder = null;
    }
  },
  true,
);
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest(".folder")) e.preventDefault();
});

// Keep the current form, its scroll position and unsaved fields behind the dialog.
const decision = el("decision");
function ask(title, detail, action, icon = "trash-2", danger = true, cancel = "取消") {
  if (decision.open) return Promise.resolve(false);
  decision.className = danger ? "danger" : "";
  decision.innerHTML =
    '<div class="decisionBody"><i class="tile">' +
    I(icon, 23) +
    "</i>" +
    '<h2 id="decisionTitle">' +
    E(title) +
    '</h2><p id="decisionDetail">' +
    E(detail) +
    "</p>" +
    pair(b("decline", E(cancel), "soft"), b("accept", E(action), "primary")) +
    "</div>";
  document.body.classList.add("deciding");
  return new Promise((resolve) => {
    function settle(value) {
      if (!decision.open) return;
      decision.close();
      document.body.classList.remove("deciding");
      resolve(value);
    }
    act.accept = () => settle(true);
    act.decline = () => settle(false);
    decision.showModal();
  });
}
decision.addEventListener("cancel", (e) => {
  e.preventDefault();
  act.decline();
});
decision.addEventListener("click", (e) => {
  if (e.target === decision) act.decline();
});
