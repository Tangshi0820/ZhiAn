# 开发接手指南

[返回首页](../README.md) · [用户操作](USER_GUIDE.md) · [签名与发布](SIGNING.md)

## 从一次点击理解整个项目

例如要改「学习 → 专注记录」的筛选，先读 `web/learning.js` 中的 `learn()` 和 `journal()`，再查找 `logSource`、`logPeriod` 以及对应的 `act` 处理函数。要改时长怎样入账，继续看 `web/app.js` 的 `startTimer()`、`elapsed()`、`logEdit()` 和 `act.finish`。对照 `tests/v5.py` 里暂停、重新加载和筛选的断言。

1. `web/index.html` 给出页面容器、底栏、弹层和输入控件，按顺序加载十个脚本。它们共享同一全局作用域。最后由 `study.js` 末尾调用 `start()`。
2. `start()` 打开本机数据库，读取主状态 `S`、图片、壁纸和草稿，再调用 `render()`。当前页面由 `page` 表示。底栏顺序在 `web/content.js` 的 `tabs`。
3. `b()` 等辅助函数输出带 `data-a`、`data-v` 的按钮。事件委托按动作名调用 `act` 中的函数。添加按钮时同时登记处理函数，用户输入在进入 HTML 前经 `E()` 转义。
4. 导航走 `go()` 和 `goBack()`，弹层走 `modal()` 和关闭逻辑。注意记录来源页、滚动位置和筛选条件。验证系统返回、弹层返回和重复点底栏。
5. 修改数据后按相邻功能调用 `save()` 与刷新界面的逻辑。数据库事务成功后，`syncDevice()` 把按日汇总的待办数量、主考试及提醒设置送往安卓层。

## 去哪里修改

| 文件 | 入口与职责 |
| --- | --- |
| `web/content.js` | 初始目录、入门计划、导航、`blank()` 默认值、`migrate()` 迁移旧空间 |
| `web/app.js` | 主状态、路由、表单、首页、计划、知识库、计时入账、考试、导出恢复。常用定位点有 `home`、`taskEdit`、`noteEdit`、`valid` |
| `web/learning.js` | 学习页、计时盘、专注记录、全屏专注与背景 |
| `web/study.js` | 批量整理、回收站、分享收件、学习时间安排、外部练习、兼容旧字段 |
| `web/controls.js` | 四级路径、直属笔记整理、目录长按、通用选择面板 |
| `web/recall.js` | 待巩固练习、间隔与自评历史、按目录统计 |
| `web/memory.js` | 计划月历、问答列表、排序筛选与长按标记 |
| `web/word.js` | 正文标记、OOXML 生成、解析、导入预览和事务写入。使用随包提供的 fflate 0.8.4 UMD 版 |
| `web/appearance.js`、`web/style.css` | 配色、渐变点位、壁纸、明暗模式、安全区和屏幕适配 |
| `web/icons.js`、`web/*.svg` | 内联图标和插画。替换时同步核对授权及打包清单 |
| `android/MainActivity.java` | WebView 初始化、系统栏、返回键、文件选择、分享意图、JavaScript 桥、导出与外链 |
| `android/Reminder.java`、`android/StudyWidget.java` | 每日通知、重启后调度、桌面小组件。摘要存入 SharedPreferences 的 `local_agenda` |
| `android/AndroidManifest.xml`、`android/res/` | 应用标识、版本、SDK、权限、组件注册、安卓图标与小组件布局 |

## 数据和兼容性

- 数据库名 `zhian-data`，IndexedDB 版本 1，仓库名 `state`。应用版本、数据库版本、备份版本相互独立。
- `v2` 对应主状态。常用集合有 `tasks`、`goals`、`notes`、`cards`、`trash`、`practices`、`logs`、`reviews`、`exams` 和 `events`。进行中的专注保存在 `timer`。统计应使用已保存的记录。
- `pic:<笔记或卡片 id>` 单独存图片，`wallpaper` 单独存壁纸，`draft` 是草稿。只改元数据时要保留图片。移动到回收站与永久删除要分别验证。
- 新增字段时依次检查 `blank()`、`upgrade()`、`migrate()`、`valid()`、`save()`、`writeExport()` 和 `restore()`。旧存档缺少新字段时给默认值。测试空库、旧库、导出再恢复、错误文件拒绝和草稿恢复。
- Java 用 `loadDataWithBaseURL` 在 `https://appassets.androidplatform.net/` 下加载内置页面。随意改来源会使旧 IndexedDB 看起来为空。不要改包名、来源、库名或状态键，除非已做迁移。
- 网页通过 `window.Zhian` 调原生接口，如 `sync`、`takeShare`、`openLink`、`append`、`writeFile`。桌面浏览器中该对象缺失。只给可信内置页面提供原生桥，外部链接交给系统浏览器，继续保持无网络权限。

## 打包路径

`bundle.py` 把样式、脚本、两张 SVG 和图标许可嵌入一个 HTML。新增脚本必须同时修改 `web/index.html` 与 `bundle.py`，并调整脚本数量断言。只验证离线资源时运行 `python3 bundle.py build/offline.html`。

`build.py` 从 Manifest 读取版本和最低 API，调用 aapt 生成资源索引、JDK 编译 Java、D8 生成 DEX，打包后执行 zipalign 和 apksigner。中间文件放在临时目录，每次独立生成。脚本仅依赖 Python 标准库，SDK 版本和签名校验在该文件中维护。

原始 `build.sh` 保留给旧 Linux 环境。它默认使用相邻的 scratch 目录、OpenSSL、zip 和单独的签名路径。新环境统一使用 `build.py`，两条路径的测试密钥不互通。

<a id="tests"></a>
## 自动测试

在项目根目录创建虚拟环境，激活后运行下列命令。Windows 用 `py -3 -m venv .venv` 和 `.\.venv\Scripts\Activate.ps1`。下面示例中的 `python` 指激活后的解释器。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install playwright python-docx
python -m playwright install chromium
python tests/verify.py
python build.py
python tests/verify.py build/ZhiAn-v0.9.0-debug.apk
python tests/word.py build/ZhiAn-v0.9.0-debug.apk
python tests/v6.py build/ZhiAn-v0.9.0-debug.apk
python tests/v7.py build/ZhiAn-v0.9.0-debug.apk
python tests/v8.py build/ZhiAn-v0.9.0-debug.apk
python tests/v9.py build/ZhiAn-v0.9.0-debug.apk
python tests/screens.py build/ZhiAn-v0.9.0-debug.apk build/preview.png
```

测试优先查找 PATH 中的 chromium，否则使用 Playwright 的浏览器。若 Linux 缺少浏览器动态库，可按 Playwright 提示安装系统依赖。测试用本地拦截的 example.test 和合成数据。生成的图片放在 `build/screens/` 或命令指定路径。不要使用 Python 的 `-O` 选项，测试依赖 assert。

### 版本迁移与 Word 测试

`tests/v6.py` 从 Git 提交 `129a47c` 读取 v0.5 页面，写入测试数据后换成新版 APK 中的 HTML。需要完整克隆历史。浅克隆先执行 `git fetch --unshallow`。测试覆盖旧笔记、四级路径、图片、主题、提醒摘要、同名段落标记和模拟 Android 文件桥。`tests/upgrade.py` 与 v3、v4、v5 只用于当时版本的界面，历史操作步骤参见旧提交。

`tests/word.py` 用 python-docx 打开应用生成的真实文档，再修改标题、格式和插图并导回。测试生成的 `build/template.docx` 可作模板样本。Word 支持范围和选择导入的规则见[使用手册](USER_GUIDE.md)。

`tests/v7.py` 使用提交 `db78f82` 的原始页面写入旧笔记，再验证 0.7 的目录整理、三级 Word 导入导出、记忆筛选、实时计时、暂停、照片持久化、常亮桥调用和放弃计时。常亮效果需在 Android 上验证。

`tests/v8.py` 覆盖目录笔记预览与排序、搜索目录、放弃记录时返回编辑、长按确认和已巩固标记。内部确认使用 `web/controls.js` 的异步 `ask()`，系统返回键取消确认并保留底层表单。

### 数据格式

- `notes[].createdAt` 是新增笔记的毫秒时间戳。旧版优先从原有编号还原时间，否则按日期排序。卡片的 `mastered` 标识已巩固，`missed` 标识待巩固。
- `notes[].remark` 为可选备注。旧复习字段继续随备份保存，界面和提醒不读取它们。
- `cards` 按加入顺序存储。title 和 body 分别保存问题及回答，split 表示问题图片数，images 剩余部分属于回答。missed 为待巩固标记。卡片与笔记的图片键共用命名空间，恢复时检查编号冲突。
- Word 段落用固定中文前缀识别。标题附带隐藏的 [ZA:编号]。正文恰好以标记开头时写入 ZALiteral 样式。只有与当前集合匹配的编号才会更新。Android 导出按块传输 Base64，原生端只对 docx 解码，JSON 和 Markdown 继续使用 UTF-8。
- 修改脚本依赖时同步检查 bundle.py，把依赖与许可一同打包。更新 fflate 时核对上游 npm 包的 umd/index.js 和 LICENSE。

### 本次验证范围

Linux、JDK 17、SDK 35、Build Tools 35.0.1 和 Chromium 已验证。系统文件选择器、真实 Android 覆盖升级、桌面 Word 另存和不同设备 WebView 的行为仍需实机检查。


## v0.9 数据兼容

继续使用 v2 存储。同级顺序以 folders 数组为准，sortedFolders 按树遍历生成 Word 顺序。cards 可选字段 attempts 按练习顺序保存本地日期和自评布尔值，streak 记录连续到期想起次数，revisit 记录下次练习日期。手动切换标记时重置进度，保留练习历史。完整 JSON 备份包含这些字段。Word 按隐藏编号更新原卡时保留本地历史，导到新设备请使用 JSON。

`tests/v9.py` 验证子要点排序、笔记和问答 Word 往返、跨日巩固与撤销、自评历史持久化、备份校验和闰月日期对齐。
