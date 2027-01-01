# 开发接手指南

[返回首页](../README.md) · [用户操作](USER_GUIDE.md) · [签名与发布](SIGNING.md)

## 从一次点击理解整个项目

例如要改「学习 → 专注记录」的筛选，先读 `web/learning.js` 中的 `learn()` 和 `journal()`，再查找 `logSource`、`logPeriod` 以及对应的 `act` 处理函数。要改时长怎样入账，继续看 `web/app.js` 的 `startTimer()`、`elapsed()`、`logEdit()` 和 `act.finish`。对照 `tests/v5.py` 里暂停、重新加载和筛选的断言。

1. `web/index.html` 给出页面容器、底栏、弹层和输入控件，按顺序加载六个脚本。它们共享同一全局作用域。最后由 `study.js` 末尾调用 `start()`。
2. `start()` 打开本机数据库，读取主状态 `S`、图片、壁纸和草稿，再调用 `render()`。当前页面由 `page` 表示。底栏顺序在 `web/content.js` 的 `tabs`。
3. `b()` 等辅助函数输出带 `data-a`、`data-v` 的按钮。事件委托按动作名调用 `act` 中的函数。添加按钮时同时登记处理函数，用户输入在进入 HTML 前经 `E()` 转义。
4. 导航走 `go()` 和 `goBack()`，弹层走 `modal()` 和关闭逻辑。注意记录来源页、滚动位置和筛选条件。验证系统返回、弹层返回和重复点底栏。
5. 修改数据后按相邻功能调用 `save()` 与刷新界面的逻辑。数据库事务成功后，`syncDevice()` 把按日汇总的待办数量、主考试及提醒设置送往安卓层。

## 去哪里修改

| 文件 | 入口与职责 |
| --- | --- |
| `web/content.js` | 初始目录、入门计划、导航、`blank()` 默认值、`migrate()` 迁移旧空间 |
| `web/app.js` | 主状态、路由、表单、首页、计划、知识库、复习排程、计时入账、考试、导出恢复。常用定位点有 `home`、`taskEdit`、`noteEdit`、`nextReview`、`valid` |
| `web/learning.js` | 学习的三个子页、计时盘、专注记录、薄弱点统计和周复盘 |
| `web/study.js` | 批量整理、回收站、分享收件、学习时间安排、回忆与练习、改写对照、兼容旧字段 |
| `web/appearance.js`、`web/style.css` | 配色、渐变点位、壁纸、明暗模式、安全区和屏幕适配 |
| `web/icons.js`、`web/*.svg` | 内联图标和插画。替换时同步核对授权及打包清单 |
| `android/MainActivity.java` | WebView 初始化、系统栏、返回键、文件选择、分享意图、JavaScript 桥、导出与外链 |
| `android/Reminder.java`、`android/StudyWidget.java` | 每日通知、重启后调度、桌面小组件。摘要存入 SharedPreferences 的 `local_agenda` |
| `android/AndroidManifest.xml`、`android/res/` | 应用标识、版本、SDK、权限、组件注册、安卓图标与小组件布局 |

## 数据和兼容性

- 数据库名 `zhian-data`，IndexedDB 版本 1，仓库名 `state`。应用版本、数据库版本、备份版本相互独立。
- `v2` 对应主状态。常用集合有 `tasks`、`goals`、`notes`、`trash`、`practices`、`logs`、`reviews`、`exams` 和 `events`。进行中的专注保存在 `timer`。统计应使用已保存的记录。
- `pic:<笔记 id>` 单独存图片，`wallpaper` 单独存壁纸，`draft` 是草稿。只改元数据时要保留图片。移动到回收站与永久删除要分别验证。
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
python -m pip install playwright
python -m playwright install chromium
python tests/verify.py
python build.py
python tests/verify.py build/ZhiAn-v0.5.0-debug.apk
python tests/screens.py build/ZhiAn-v0.5.0-debug.apk build/preview.png
```

测试优先查找 PATH 中的 chromium，否则使用 Playwright 的浏览器。若 Linux 缺少浏览器动态库，可按 Playwright 提示安装系统依赖。测试用本地拦截的 example.test 和合成数据。生成的图片放在 `build/screens/` 或命令指定路径。不要使用 Python 的 `-O` 选项，测试依赖 assert。

### 旧版本迁移回归

将自己保留的历史 APK 放到仓库外，下例假定放在相邻的 `old-apks` 目录。第一个参数是旧包，第二个是待测包。没有旧包可以先跑上一节的两轮 verify。

```sh
python tests/upgrade.py ../old-apks/ZhiAn-v0.1.0.apk build/ZhiAn-v0.5.0-debug.apk
python tests/v3.py ../old-apks/ZhiAn-v0.2.0.apk build/ZhiAn-v0.5.0-debug.apk
python tests/v4.py ../old-apks/ZhiAn-v0.3.0.apk build/ZhiAn-v0.5.0-debug.apk
python tests/v5.py ../old-apks/ZhiAn-v0.4.0.apk build/ZhiAn-v0.5.0-debug.apk
```

四个脚本分别覆盖旧空间与草稿、批量整理与练习、主题与改写对照、导航与专注记录。它们在 Chromium 中切换 APK 内置 HTML，复用同一来源。不能代替安卓实际覆盖安装。

### 本次接手验证

在 Linux、OpenJDK 21、Python 3.12、SDK 35、Build Tools 35.0.1、Playwright 1.62.0 和系统 Chromium 环境中重新构建。测试包的 `assets/offline.html` 与留存的 v0.5.0 APK 完全相同。签名和对齐检查、打包界面基础测试、0.1.0 至 0.4.0 的四组迁移回归通过。Windows、macOS 和安卓真机仍需实测。
