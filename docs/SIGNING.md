# 更换电脑与覆盖升级

**只开发或跑测试**时，拉取代码后用 `python3 build.py` 即可。本机产生的测试签名仅适合模拟器或备用设备。测试签名和原版包名相同，签名不同，无法与原版并存或覆盖安装。

**给已经安装知岸 0.5.0 至 0.7.0 正式版 的手机更新**时，需要保留原包名、原签名身份和递增的 versionCode。原始签名私钥不能从公开证书、APK 或 Git 仓库中恢复。

## 离开旧电脑前

1. 在手机里结束专注、保存草稿，再到「我的 → 数据备份与导出 → 完整备份」导出 JSON。确认备份文件能在手机外找到，妥善保存。JSON 包含明文笔记、图片等个人数据。
2. 找到最初打包目录的 `local.p12` 和 `sign.pass`。前者是 PKCS12 私钥库，后者是它的口令文件。原 `build.sh` 默认放在源码目录旁的 `scratch/build/`，如有自定义则看原来的 OUT 路径。密钥别名为 `zhian`。
3. 用密码管理器或加密介质保存两份材料，限制访问。保留一份可恢复的离线副本。不要放入源码目录、公开网盘、GitHub 提交、Issue 或聊天正文。备份前可用下方命令检查证书。
4. 保存原安装包便于回归。原版 APK 与私钥是两种独立的文件。日常换电脑不需要卸载手机上的应用。

原版 v0.5.0 的公开证书 SHA-256 指纹如下，忽略大小写和冒号后应完全一致。

```text
64:86:53:C9:12:32:AC:6B:5D:B5:9D:1A:95:50:DA:86:E7:39:90:08:A0:6D:DA:E2:72:02:E9:66:EA:73:42:F0
```

## 在新电脑上发布

先按 [README](../README.md) 配好环境，跑完测试。将两个签名文件放入仓库外、只有本人能读取的目录。`ZHIAN_SIGN_DIR` 指向目录，不填口令内容。

发布新版本时，更新 `android/AndroidManifest.xml` 中的 versionCode 和 versionName。本版使用 8 和 0.8.0。同步修改 `web/app.js` 的两处显示版本、`tests/screens.py` 的图注、README 与使用说明。不要把这个版本号写进数据结构的 version。

### Linux / macOS

```sh
export ZHIAN_SIGN_DIR="$HOME/.zhian/release"
keytool -list -keystore "$ZHIAN_SIGN_DIR/local.p12" -storepass:file "$ZHIAN_SIGN_DIR/sign.pass" -alias zhian
python3 build.py --release
```

### Windows PowerShell

```powershell
$env:ZHIAN_SIGN_DIR = "$HOME\.zhian\release"
keytool -list -keystore "$env:ZHIAN_SIGN_DIR\local.p12" -storepass:file "$env:ZHIAN_SIGN_DIR\sign.pass" -alias zhian
py -3 build.py --release
```

脚本会在签名前核对证书。如果文件缺失、口令错误或证书不匹配会停止，不会自动产生替代发布密钥。仅在构建命令成功且终端打印了本次产物路径时使用该文件。以 0.8.0 为例，输出为 `build/ZhiAn-v0.8.0-release.apk`。

## 安装前检查

- 确认真机仍是 `cn.zhian.study`、证书一致、版本号递增，手机数据已备份。签名校验使用 Android SDK 的 `apksigner verify --print-certs 文件路径`。
- 首先在备用设备用测试内容验证覆盖升级。原包已安装时，可在确认 adb 已连接正确设备后执行 `adb install -r build/ZhiAn-v0.8.0-release.apk`。请按实际文件名更改命令。
- 检查笔记图片、计时、主题、旧记录和回收站是否保留，再实测系统返回键、状态栏、分享、导入导出、提醒和桌面小组件。
- 若旧签名确实丢失，保留旧安装与数据。先验证完整备份能在独立设备上恢复，再决定如何迁移。不要为了解决签名冲突先卸载或清数据。
