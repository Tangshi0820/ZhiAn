"use strict";
// WordprocessingML. The editor keeps the existing text markup and adds a
// constrained wrapper for direct RGB colours and Word highlights.
const highlights = {
  yellow: "FFFF00",
  green: "00FF00",
  cyan: "00FFFF",
  magenta: "FF00FF",
  blue: "0000FF",
  red: "FF0000",
  darkBlue: "000080",
  darkCyan: "008080",
  darkGreen: "008000",
  darkMagenta: "800080",
  darkRed: "800000",
  darkYellow: "808000",
  darkGray: "808080",
  lightGray: "C0C0C0",
  black: "000000",
  white: "FFFFFF",
};
function inlineParts(s, run, picture, style = {}, depth = 0) {
  if (depth >= 8) return run(s, style);
  const re =
    /!\[截图\]\((\d+)\)|\[\[([0-9a-fA-F]{6}|-),([a-zA-Z]+|-)\]\]([\s\S]*?)\[\[\/\]\]|(\*\*|==|~~)(.+?)\5/g;
  let result = "",
    pos = 0;
  for (const m of s.matchAll(re)) {
    if (m.index > pos) result += run(s.slice(pos, m.index), style);
    if (m[1]) result += picture(+m[1] - 1);
    else {
      const next = { ...style };
      if (m[2] && m[2] !== "-") next.color = m[2];
      if (Object.hasOwn(highlights, m[3])) next.highlight = m[3];
      if (m[5] === "**") next.bold = true;
      if (m[5] === "==") next.highlight = "yellow";
      if (m[5] === "~~") next.color = "D05B36";
      result += inlineParts(m[4] ?? m[6], run, picture, next, depth + 1);
    }
    pos = m.index + m[0].length;
  }
  return result + run(s.slice(pos), style);
}
function htmlRun(text, style) {
  let html = E(text);
  if (style.bold) html = "<b>" + html + "</b>";
  if (style.color) html = '<span style="color:#' + style.color + '">' + html + "</span>";
  if (style.highlight)
    html = '<mark style="background:#' + highlights[style.highlight] + '">' + html + "</mark>";
  return html;
}
const wordNS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  relNS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  packageNS = "http://schemas.openxmlformats.org/package/2006/relationships",
  drawingNS = "http://schemas.openxmlformats.org/drawingml/2006/",
  docType = "application/vnd.openxmlformats-officedocument.wordprocessingml.",
  docMime = docType + "document";
const xmlText = (s) => E(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
function wordRun(text, s = {}) {
  if (!text) return "";
  const props =
    (s.bold ? "<w:b/>" : "") +
    (s.color ? '<w:color w:val="' + s.color + '"/>' : "") +
    (s.highlight ? '<w:highlight w:val="' + s.highlight + '"/>' : "") +
    (s.hidden ? "<w:vanish/>" : "");
  return "<w:r><w:rPr>" + props + '</w:rPr><w:t xml:space="preserve">' + xmlText(text) + "</w:t></w:r>";
}
function paragraph(style, content) {
  return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' + content + "</w:p>";
}
function relationships(rows) {
  return (
    '<Relationships xmlns="' +
    packageNS +
    '">' +
    list(
      rows,
      ([id, type, path]) =>
        '<Relationship Id="' + id + '" Type="' + relNS + "/" + type + '" Target="' + path + '"/>',
    ) +
    "</Relationships>"
  );
}
function wordStyles() {
  const rows = [
    ["Normal", "Normal", 23, "213635"],
    ["Heading1", "heading 1", 38, "106E65"],
    ["Heading2", "heading 2", 32, "286F82"],
    ["Heading3", "heading 3", 28, "203C51"],
    ["Heading4", "heading 4", 26, "203C51"],
    ["Heading5", "heading 5", 24, "203C51"],
    ["Label", "Label", 22, "157569"],
    ["Subhead", "Subhead", 25, "365A66"],
    ["ZALiteral", "ZhiAn Literal", 23, "213635"],
  ];
  return (
    '<w:styles xmlns:w="' +
    wordNS +
    '">' +
    list(
      rows,
      ([id, name, size, color], i) =>
        '<w:style w:type="paragraph" w:styleId="' +
        id +
        '" ' +
        (!i ? 'w:default="1"' : "") +
        '><w:name w:val="' +
        name +
        '"/>' +
        (i ? '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>' : "") +
        "<w:qFormat/><w:pPr>" +
        (i ? "<w:keepNext/>" : "") +
        '<w:spacing w:before="' +
        (i ? 240 : 0) +
        '" w:after="110" w:line="340"/>' +
        (i && i < 6 ? '<w:outlineLvl w:val="' + (i - 1) + '"/>' : "") +
        '</w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="微软雅黑"/>' +
        (i && id !== "ZALiteral" ? "<w:b/>" : "") +
        '<w:color w:val="' +
        color +
        '"/><w:sz w:val="' +
        size +
        '"/></w:rPr></w:style>',
    ) +
    "</w:styles>"
  );
}
function drawing(id, cx, cy) {
  const dim = ' cx="' + cx + '" cy="' + cy + '"',
    name = "Image" + id;
  return (
    "<w:r><w:drawing><wp:inline><wp:extent" +
    dim +
    '/><wp:docPr id="' +
    id +
    '" name="' +
    name +
    '"/>' +
    '<a:graphic><a:graphicData uri="' +
    drawingNS +
    'picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' +
    id +
    '" name="' +
    name +
    '"/><pic:cNvPicPr/></pic:nvPicPr>' +
    '<pic:blipFill><a:blip r:embed="img' +
    id +
    '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
    '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext' +
    dim +
    '/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
    "</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>"
  );
}
function base64(bytes) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 24576)
    result += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
  return result;
}
async function makeWord(rows, qa, paths) {
  const files = {},
    rels = [["styles", "styles", "styles.xml"]];
  const add = (path, xml) =>
    (files[path] = fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml));
  let doc =
    '<w:document xmlns:w="' +
    wordNS +
    '" xmlns:r="' +
    relNS +
    '" xmlns:wp="' +
    drawingNS +
    'wordprocessingDrawing" xmlns:a="' +
    drawingNS +
    'main" xmlns:pic="' +
    drawingNS +
    'picture"><w:body>';
  let imageId = 0,
    bytes = 0;
  async function block(text, images) {
    const pics = [],
      used = new Set();
    for (const src of images) {
      const ext = src.startsWith("data:image/png") ? "png" : "jpeg",
        target = "media/image" + ++imageId + "." + ext;
      bytes += src.length;
      if (bytes > 40 * 1024 * 1024) throw Error("图片较多，请分目录导出");
      const img = new Image();
      img.src = src;
      await img.decode();
      const scale = Math.min(9525, 5350000 / img.width, 7700000 / img.height);
      files["word/" + target] = Uint8Array.from(atob(src.split(",")[1]), (c) => c.charCodeAt(0));
      rels.push(["img" + imageId, "image", target]);
      pics.push([Math.round(img.width * scale), Math.round(img.height * scale), imageId]);
    }
    function pic(i) {
      if (!pics[i]) return "";
      used.add(i);
      const [x, y, id] = pics[i];
      return drawing(id, x, y);
    }
    for (const line of text.split("\n")) {
      const sub = line.startsWith("## ");
      // A note may itself contain a question or an example of the import syntax.
      const reserved = /^\s*(知识目录|子目录|要点|子要点|一级目录|二级目录|笔记|问题|回答|备注)\s*[：:]/.test(
        line,
      );
      doc += paragraph(
        sub ? "Subhead" : reserved ? "ZALiteral" : "Normal",
        inlineParts(sub ? line.slice(3) : line, wordRun, pic),
      );
    }
    pics.forEach((_, i) => {
      if (!used.has(i)) doc += paragraph("Normal", pic(i));
    });
  }
  let root = "",
    lastSub = "",
    lastPoint = "";
  for (const path of paths) {
    const [top, ...rest] = path.split("/");
    if (root !== top) {
      root = top;
      lastSub = "";
      lastPoint = "";
      doc += paragraph("Heading1", wordRun("知识目录：" + root));
    }
    if (rest.length && lastSub !== rest[0]) {
      lastSub = rest[0];
      lastPoint = "";
      doc += paragraph("Heading2", wordRun("子目录：" + lastSub));
    }
    if (rest.length > 1 && lastPoint !== rest[1]) {
      lastPoint = rest[1];
      doc += paragraph("Heading3", wordRun("要点：" + lastPoint));
    }
    if (rest.length > 2) doc += paragraph("Heading4", wordRun("子要点：" + rest.slice(2).join("/")));
    for (const n of rows.filter((x) => x.path === path)) {
      const key = n.id ? wordRun("[ZA:" + n.id + "]", { hidden: true }) : "";
      doc += paragraph(
        rest.length > 2 ? "Heading5" : rest.length > 1 ? "Heading4" : "Heading3",
        wordRun(qa ? "问题：" : "笔记：" + n.title) + key,
      );
      if (qa) {
        await block(n.title, n.images.slice(0, n.split));
        doc += paragraph("Label", wordRun("回答："));
        await block(n.body, n.images.slice(n.split));
      } else {
        await block(n.body, n.images);
        doc += paragraph("Label", wordRun("备注："));
        await block(n.remark || "", []);
      }
    }
  }
  add(
    "word/document.xml",
    doc +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:bottom="1200" w:left="1440" w:right="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>',
  );
  add("word/styles.xml", wordStyles());
  add("word/_rels/document.xml.rels", relationships(rels));
  add("_rels/.rels", relationships([["doc", "officeDocument", "word/document.xml"]]));
  add(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="' +
      docType +
      'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' +
      docType +
      'styles+xml"/></Types>',
  );
  const result = fflate.zipSync(files, { level: 1 });
  if (result.length > 32 * 1024 * 1024) throw Error("文件较大，请分目录导出");
  return result;
}
let pendingWord;
function writeWord() {
  const bytes = pendingWord;
  pendingWord = null;
  exportKind = "";
  const step = 98304;
  for (let i = 0; i < bytes.length; i += step)
    if (!api.append(base64(bytes.subarray(i, i + step)), i + step >= bytes.length)) return false;
  return true;
}
async function downloadWord(rows, qa, paths, name) {
  try {
    const bytes = await makeWord(rows, qa, paths);
    const file = "知岸-" + name.replace(/[\\/:*?"<>|]/g, "-").slice(0, 48) + "-" + day() + ".docx";
    if (api) {
      pendingWord = bytes;
      exportKind = "docx";
      api.writeFile(file);
      return;
    }
    const a = document.createElement("a");
    a.download = file;
    a.href = URL.createObjectURL(new Blob([bytes], { type: docMime }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) {
    toast("导出失败：" + e.message);
  }
}

function unpackWord(bytes) {
  if (bytes.length > 32 * 1024 * 1024) throw Error("文件超过 32 MB，请分批导入");
  let total = 0;
  const files = fflate.unzipSync(bytes, {
    filter: (item) => {
      if (!/^word\/(document\.xml|_rels\/document\.xml\.rels|media\/[^/]+)$/.test(item.name)) return false;
      total += item.originalSize;
      if (total > 48 * 1024 * 1024 || item.originalSize > 16 * 1024 * 1024)
        throw Error("内容过大，请分批导入");
      return true;
    },
  });
  function xml(name) {
    const raw = files["word/" + name];
    if (!raw) throw Error("请选择未加密的 .docx 文档");
    const text = fflate.strFromU8(raw);
    if (/<!DOCTYPE/i.test(text)) throw Error("不支持该文档结构");
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("文档内容损坏");
    return doc;
  }
  const links = new Map();
  if (files["word/_rels/document.xml.rels"])
    for (const rel of xml("_rels/document.xml.rels").getElementsByTagNameNS("*", "Relationship")) {
      const path = rel.getAttribute("Target") || "";
      if (rel.getAttribute("TargetMode") !== "External" && /^(\/word\/)?media\/[^/]+$/.test(path))
        links.set(rel.getAttribute("Id"), files[path.startsWith("/") ? path.slice(1) : "word/" + path]);
    }
  let expanded = 0;
  function picture(id) {
    const data = links.get(id);
    if (!data || !((data[0] === 255 && data[1] === 216) || (data[0] === 137 && data[1] === 80)))
      throw Error("请将图片嵌入文档，并转成 PNG 或 JPEG");
    expanded += data.length;
    if (expanded > 32 * 1024 * 1024) throw Error("图片过多，请分批导入");
    return "data:image/" + (data[0] === 137 ? "png" : "jpeg") + ";base64," + base64(data);
  }
  return { doc: xml("document.xml"), picture };
}
const descendants = (node, name) => Array.from(node.getElementsByTagNameNS(wordNS, name));
const property = (node, name) => descendants(node, name)[0]?.getAttributeNS(wordNS, "val");
function styledText(text, r) {
  if (!text) return "";
  const bold = descendants(r, "b").length && !["0", "false", "off"].includes(property(r, "b"));
  const color = property(r, "color"),
    highlight = property(r, "highlight");
  let result = bold ? "**" + text + "**" : text;
  const rgb = /^[0-9a-f]{6}$/i.test(color) ? color : "-",
    hl = Object.hasOwn(highlights, highlight) ? highlight : "-";
  if (rgb === "-" && hl === "yellow") return "==" + result + "==";
  if (rgb !== "-" || hl !== "-") result = "[[" + rgb + "," + hl + "]]" + result + "[[/]]";
  return result;
}
function parseWord(bytes, qa) {
  const { doc, picture } = unpackWord(bytes);
  let top = "",
    subdir = "",
    point = "",
    path = "收集箱",
    item,
    field;
  const rows = [],
    paths = new Set();
  function folder(p) {
    if (p.split("/").some((x) => !x.trim() || x.includes("\\") || x.length > 100))
      throw Error("请检查目录名");
    path = p;
    for (let k = p; k; k = parentOf(k)) paths.add(k);
  }
  function finish() {
    if (!item) return;
    for (const k of ["title", "body", "remark"]) item[k] = item[k].join("\n").trim();
    if (!item.title || (qa && !item.body))
      throw Error("第 " + (rows.length + 1) + " 条缺少" + (qa ? "问题或回答" : "标题"));
    if (!qa && !item.body && !item.remark && !item.images.length) throw Error("空笔记：" + item.title);
    rows.push(item);
    item = null;
  }
  for (const p of descendants(doc, "p")) {
    const style = property(p, "pStyle");
    const runs = descendants(p, "r");
    let raw = "",
      key = "";
    const parts = [];
    for (const r of runs) {
      for (const child of r.children) {
        if (child.localName === "drawing") {
          const blip = child.getElementsByTagNameNS(drawingNS + "main", "blip")[0];
          if (!blip) throw Error("请将图形转换为 PNG 图片");
          parts.push({ src: picture(blip.getAttributeNS(relNS, "embed")) });
          continue;
        }
        if (child.localName === "pict" || child.localName === "object")
          throw Error("请将对象转换为 PNG 或 JPEG");
        const text =
          child.localName === "t"
            ? child.textContent
            : child.localName === "br" || child.localName === "cr"
              ? "\n"
              : child.localName === "tab"
                ? "\t"
                : "";
        if (text) {
          parts.push({ text, r });
          raw += text;
        }
      }
    }
    if (runs.some((r) => descendants(r, "vanish").length))
      raw = raw.replace(/\[ZA:([a-z0-9]+)\]$/, (m, id) => {
        key = id;
        return "";
      });
    const marker =
      style !== "Subhead" &&
      style !== "ZALiteral" &&
      raw.match(/^\s*(知识目录|子目录|要点|子要点|一级目录|二级目录|笔记|问题|回答|备注)\s*[：:]\s*/);
    const label = marker?.[1],
      value = marker ? raw.slice(marker[0].length).trim() : raw;
    if (["知识目录", "一级目录", "子目录", "二级目录", "要点", "子要点"].includes(label)) {
      finish();
      if (label === "一级目录" || label === "知识目录") {
        if (value.includes("/")) throw Error("知识目录不能含 /");
        top = value;
        subdir = "";
        point = "";
        folder(top);
      } else if (label === "子要点") {
        if (!point) throw Error("子要点前需写要点");
        folder(point + "/" + value);
      } else if (label === "要点") {
        if (!subdir) throw Error("要点前需写子目录");
        point = subdir + "/" + value.split("/")[0];
        folder(subdir + "/" + value);
      } else {
        if (!top) throw Error("子目录前需写知识目录");
        subdir = top + "/" + value.split("/")[0];
        point = value.includes("/") ? subdir + "/" + value.split("/")[1] : "";
        folder(top + "/" + value);
      }
      continue;
    }
    if (label === "问题" || label === "笔记") {
      if (qa !== (label === "问题")) throw Error("请在" + (qa ? "知识库" : "记忆") + "中导入这份文档");
      finish();
      folder(path);
      item = { id: key, path, title: [], body: [], remark: [], images: [], split: 0 };
      field = qa ? "title" : "body";
      if (!qa) {
        item.title.push(value);
        continue;
      }
    }
    if (!item) {
      if (raw.trim() || parts.some((x) => x.src))
        throw Error("请从目录或" + (qa ? "问题" : "笔记") + "标记开始");
      continue;
    }
    if (label === "回答" && qa) {
      if (field === "body") throw Error("一张卡片只能有一个回答标记");
      field = "body";
      item.split = item.images.length;
    }
    if (label === "备注" && !qa) field = "remark";
    let skip = marker ? marker[0].length : 0,
      remaining = raw.length,
      line = style === "Subhead" ? "## " : "";
    for (const part of parts) {
      if (part.src) {
        if (field === "remark") throw Error("请把备注图片移至正文");
        item.images.push(part.src);
        line += "![截图](" + (item.images.length - item.split) + ")";
      } else {
        const text = part.text.slice(0, remaining);
        remaining -= text.length;
        line += styledText(text.slice(skip), part.r);
        skip = Math.max(0, skip - text.length);
      }
    }
    if (!marker || line) item[field].push(line);
  }
  finish();
  if (!rows.length && !(!qa && paths.size))
    throw Error("没有找到" + (qa ? "问答" : "笔记") + "，请按模板填写");
  return { rows, paths: [...paths] };
}
function prepareImport({ rows, paths }, qa) {
  const collection = qa ? "cards" : "notes",
    current = S[collection],
    next = [...current],
    seen = new Set(),
    changed = [];
  let updates = 0;
  for (const row of rows) {
    const old = row.id ? val(collection, row.id) : null;
    if (old && seen.has(old.id)) throw Error("有重复编号，请勿复制隐藏编号");
    if (old) {
      seen.add(old.id);
      updates++;
    }
    const record = { level: 0, ...old, ...row, id: old?.id || uid(), date: day() };
    if (!qa) {
      delete record.split;
      record.createdAt = old ? noteTime(old) : Date.now();
    }
    if (old) next[current.indexOf(old)] = record;
    else if (qa) next.push(record);
    else next.unshift(record);
    changed.push(record);
  }
  const folders = [...new Set([...S.folders, ...paths])];
  const incoming = { folders, notes: qa ? S.notes : next };
  const moved = organizeLeaves(incoming);
  modal(
    "确认导入" + (qa ? "问答" : "笔记"),
    (moved ? under("有下级目录的直属笔记将归入「综合」。") : "") +
      under(
        "新增 " +
          (rows.length - updates) +
          " 条，更新 " +
          updates +
          " 条，新建目录 " +
          (folders.length - S.folders.length) +
          " 个。",
      ) +
      under("相同编号会覆盖手机上的内容，其他记录保留。没有编号的内容将新增。") +
      list(rows.slice(0, 4), (n) => under(E(n.path) + " · " + E(n.title.slice(0, 50)))) +
      pair(b("dismiss", "取消", "soft"), b("confirmWord", "确认导入", "primary")),
  );
  act.confirmWord = () => {
    const state = { ...S, folders, [collection]: next, notes: incoming.notes };
    if (!valid(state)) return toast("数据格式有误，未修改原记录");
    modal("正在导入", under("正在保存到本机…"));
    const tx = save(changed, [], false, state);
    tx.oncomplete = () => {
      S = state;
      syncDevice();
      dismiss();
      if (qa) {
        missedOnly = false;
        memPath = "";
        memOrder = "最新导入";
        cardLimit = 40;
      } else {
        branch = query = "";
        filter = "全部";
      }
      render();
      toast("已导入 " + rows.length + " 条");
    };
    tx.onabort = () => {
      dismiss();
      toast("写入失败，原数据未更改");
    };
  };
}
el("wordFile").onchange = async (e) => {
  const f = e.target.files[0],
    qa = e.target.dataset.kind === "qa";
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 32 * 1024 * 1024) throw Error("文件超过 32 MB，请分批导入");
    const batch = parseWord(new Uint8Array(await f.arrayBuffer()), qa);
    prepareImport(batch, qa);
  } catch (err) {
    toast("未导入：" + err.message);
  }
};
Object.assign(act, {
  wordMenu: () =>
    modal(
      "笔记与 Word",
      under("导出后可在电脑上修改正文。请保留目录、笔记、备注标记及隐藏编号。") +
        row("exportWord", "download", "导出全部知识库", S.notes.length + " 篇笔记") +
        (branch ? row("exportWord", "folder", "导出当前目录", E(branch) + " · 含子目录", branch) : "") +
        row("readWord", "upload", "导回笔记", "选择 .docx 文件，确认后写入"),
    ),
  qaMenu: () =>
    modal(
      "问答与 Word",
      under(
        "每组依次写知识目录、子目录（可选）、要点（可选）、子要点（可选）、问题、回答。每个标记另起一段，后接中文冒号。可重复添加问答。",
      ) +
        row("qaTemplate", "download", "下载问答模板", "可交给 AI 按样例生成 .docx") +
        row("readWord", "upload", "导入问答", "支持加粗、颜色、高亮及 PNG、JPEG 图片", "qa") +
        (S.cards.length ? row("exportCards", "download", "导出全部卡片", S.cards.length + " 张") : ""),
    ),
  qaTemplate: () =>
    downloadWord(
      [
        {
          path: "行测/资料分析",
          title: "增长率如何计算？",
          body: "增长率 = **增长量** ÷ ==基期量== × 100%",
          images: [],
          split: 0,
        },
      ],
      true,
      ["行测/资料分析"],
      "问答模板",
    ),
  readWord: (kind) => {
    el("wordFile").dataset.kind = kind;
    el("wordFile").click();
  },
  singleWord: (id) => {
    const n = val("notes", id);
    downloadWord([n], false, [n.path], n.title);
  },
  exportCards: () =>
    downloadWord(
      S.cards,
      true,
      sortedFolders().filter((p) => S.cards.some((c) => c.path === p)),
      "记忆卡片",
    ),
  exportWord: (path) =>
    downloadWord(
      S.notes,
      false,
      sortedFolders().filter((p) => isIn(p, path)),
      path || "知识库",
    ),
});
