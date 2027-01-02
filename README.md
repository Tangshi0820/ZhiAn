# ZhiAn · 知岸

个人备考用的离线 Android 学习手帐。打开首页看考试倒计时和今日任务，在「学习」计时，在「知识库」整理笔记并与电脑上的 Word 互导，在「记忆」按目录背问答卡。

**当前基线为 v0.9.0**，包名 `cn.zhian.study`，versionCode 为 9，支持 Android 8.0 及以上。Android Activity 加载 APK 内置的 HTML、CSS、JavaScript。无账号、无后端、无网络权限。日常开发不需要 npm、Gradle 或运行服务器。

[更新说明](CHANGELOG.md) · [使用手册及 AI 问答提示词](docs/USER_GUIDE.md) · [代码地图与测试](docs/DEVELOPMENT.md) · [签名和覆盖升级](docs/SIGNING.md) · [原版源码提交](https://github.com/Tangshi0820/ZhiAn/commit/aa0a0ef1313b834b47c057637c1e41d7ad6ff40f)

> **换电脑时分开保管三样东西。** GitHub 保存源代码。要给原手机覆盖升级，还需私下迁移原签名文件。手机里的笔记和学习记录由「我的 → 数据备份与导出 → 完整备份」导出 JSON。后两样都不要提交到公开仓库。

## 先在电脑上看到界面

安装 Git 和 Python 3.10 或更新版本，打开终端。Windows 可以把命令中的 `python3` 换成 `py -3`。

```sh
git clone https://github.com/Tangshi0820/ZhiAn.git
cd ZhiAn
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

浏览器打开 <http://127.0.0.1:8000/>，用开发者工具模拟 390 × 844 的手机。修改 `web/` 后刷新即可。按 Ctrl+C 停止。这里是本机调试，安装到手机后不需要电脑。浏览器测试数据按来源隔离，通知、分享、文件选择和桌面小组件需在 Android 上验证。

## 构建第一个 Android 测试包

1. 安装 **完整 JDK 17 或 21**，让 `java`、`keytool` 在 PATH 中可用，或把 `JAVA_HOME` 指到 JDK 根目录。执行 `java -version` 检查版本。
2. 从 Android Studio 的 SDK Manager 安装 **Android SDK Platform 35**、**Android SDK Build-Tools 35.0.1**。在 SDK Tools 中勾选 Show Package Details 才能选择具体版本。需要 adb 时再装 Platform-Tools。也可用已配置的 `sdkmanager "platforms;android-35" "build-tools;35.0.1" "platform-tools"`。
3. 从 SDK Manager 顶部复制 SDK Location，按下面的示例设置 `ANDROID_HOME`。命令在仓库根目录执行。这个项目用独立脚本构建，Android Studio 仅用于管理 SDK 或编辑文件。

### Windows PowerShell

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
py -3 build.py
```

### macOS / Linux

```sh
# Linux 常见位置。macOS 通常是 "$HOME/Library/Android/sdk"
export ANDROID_HOME="$HOME/Android/Sdk"
python3 build.py
```

成功后在 `build/ZhiAn-v0.9.0-debug.apk` 找到安装包。脚本自动检查签名和对齐。首次会在当前用户主目录的 `.zhian/debug/` 生成本机测试签名。debug 只标识测试签名，未启用 Android 调试标志。

**原手机已装知岸时，不要卸载来试这个包。** 测试签名通常与原版不同，请用空白模拟器或备用设备。覆盖升级请按[签名说明](docs/SIGNING.md)操作。

## 接着做一次改动

```sh
git switch main
git pull --ff-only
git switch -c feature/my-change
# 编辑后在仓库根目录运行
python3 build.py
python3 tests/verify.py build/ZhiAn-v0.9.0-debug.apk
python3 tests/word.py build/ZhiAn-v0.9.0-debug.apk
python3 tests/v6.py build/ZhiAn-v0.9.0-debug.apk
python3 tests/v7.py build/ZhiAn-v0.9.0-debug.apk
python3 tests/v8.py build/ZhiAn-v0.9.0-debug.apk
python3 tests/v9.py build/ZhiAn-v0.9.0-debug.apk
git status --short
git diff
```

首次运行测试要先[安装 Playwright、Chromium 和 python-docx](docs/DEVELOPMENT.md#tests)。核对修改后按实际文件名执行 `git add web/learning.js`、`git commit -m "说明这次修改"`、`git push -u origin feature/my-change`。需要换电脑继续时，先确保分支已经推送。新电脑 clone 后用 `git switch feature/my-change` 切到该分支。

## 常见卡点

| 现象 | 检查方法 |
| --- | --- |
| 只想改界面，工具提示缺少 Gradle | 直接打开仓库文件夹，使用本地浏览器预览和 `build.py` |
| 缺少 android.jar、aapt 或 d8.jar | 检查 SDK 根目录下的 `platforms/android-35/` 和 `build-tools/35.0.1/`。环境变量不要指向其中的子目录 |
| 缺少 jdk.compiler 或 Java 不接受 target 8 | 改用完整 JDK 17 或 21，检查 `JAVA_HOME` 是否覆盖了 PATH |
| 出现 source/target 8 过时警告 | 当前编译目标是 Java 8。以命令退出码、签名验证和末尾 APK 路径为准 |
| INSTALL_FAILED_UPDATE_INCOMPATIBLE | 立即停止安装，核对签名，不要清除旧应用数据 |
| 手机和电脑的内容不同 | 这是本地存储，Git 不同步应用数据。完整备份恢复会覆盖目标设备的原记录 |

### 维护范围

保留 v0.5.0 的主题和壁纸。Word 文件在本机读写，压缩库 [fflate 0.8.4](web/FFLATE-LICENSE.txt) 已随源码提供，无需 npm 安装。图标相关许可保留在 [web/LUCIDE-LICENSE.txt](web/LUCIDE-LICENSE.txt)。
