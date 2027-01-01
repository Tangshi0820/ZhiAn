"""Build the offline Android app using the standard SDK, Python and a JDK."""
import argparse
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
from xml.etree import ElementTree
from zipfile import ZipFile

from bundle import bundle

ROOT = Path(__file__).resolve().parent
ANDROID = ROOT / "android"
OUT = ROOT / "build"
NS = "{http://schemas.android.com/apk/res/android}"
# Public certificate of the original v0.5.0 APK, never the signing key.
CERT = "648653c91232ac6b5db59d1a9550da86e7399008a06ddae27202e966ea7342f0"


def required(path):
    if not path.is_file():
        raise SystemExit(f"Missing file: {path}")
    return str(path)


def run(*args, capture=False):
    result = subprocess.run([str(x) for x in args], check=True, stdout=subprocess.PIPE if capture else None)
    return result.stdout


def signing_files(keytool, release):
    if release:
        if not os.getenv("ZHIAN_SIGN_DIR"):
            raise SystemExit("Set ZHIAN_SIGN_DIR to the private folder containing local.p12 and sign.pass.")
        folder = Path(os.environ["ZHIAN_SIGN_DIR"]).expanduser().resolve()
        if folder.is_relative_to(ROOT):
            raise SystemExit("Keep release credentials outside the checkout.")
    else:
        folder = Path.home() / ".zhian" / "debug"
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    ks, pw = folder / "local.p12", folder / "sign.pass"
    if not release and not ks.exists() and not pw.exists():
        with pw.open("x", encoding="ascii") as stream:
            pw.chmod(0o600)
            stream.write(secrets.token_hex(24) + "\n")
        run(keytool, "-genkeypair", "-noprompt", "-keystore", ks, "-storetype", "PKCS12",
            "-storepass:file", pw, "-alias", "zhian", "-keyalg", "RSA", "-keysize", 2048,
            "-validity", 10000, "-dname", "CN=ZhiAn Local Test")
    required(ks)
    required(pw)
    if release:
        cert = run(keytool, "-exportcert", "-keystore", ks, "-storepass:file", pw,
                   "-alias", "zhian", capture=True)
        if hashlib.sha256(cert).hexdigest() != CERT:
            raise SystemExit("Certificate does not match v0.5.0. Refusing to sign.")
    return ks, pw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", action="store_true", help="Require original certificate and ZHIAN_SIGN_DIR")
    args = parser.parse_args()
    sdk = os.getenv("ANDROID_HOME") or os.getenv("ANDROID_SDK_ROOT")
    if not sdk:
        raise SystemExit("Set ANDROID_HOME to the Android SDK folder.")
    sdk = Path(sdk).expanduser().resolve()
    tools = sdk / "build-tools" / "35.0.1"
    platform = required(sdk / "platforms" / "android-35" / "android.jar")
    ext = ".exe" if os.name == "nt" else ""
    aapt = required(tools / ("aapt" + ext))
    align = required(tools / ("zipalign" + ext))
    java_home = os.getenv("JAVA_HOME")

    def jdk(tool):
        if java_home:
            return required(Path(java_home) / "bin" / (tool + ext))
        return shutil.which(tool) or required(Path("JDK/bin") / (tool + ext))

    java = jdk("java")
    signer = [java, "-jar", required(tools / "lib" / "apksigner.jar")]
    d8 = [java, "-cp", required(tools / "lib" / "d8.jar"), "com.android.tools.r8.D8"]
    boot = os.pathsep.join([platform, required(tools / "core-lambda-stubs.jar")])
    manifest = ANDROID / "AndroidManifest.xml"
    xml = ElementTree.parse(manifest).getroot()
    version = xml.attrib[NS + "versionName"]
    minimum = xml.find("uses-sdk").attrib[NS + "minSdkVersion"]
    kind = "release" if args.release else "debug"
    dest = OUT / f"ZhiAn-v{version}-{kind}.apk"
    OUT.mkdir(exist_ok=True)
    # Never reuse classes or assets left by an earlier build.
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        work = Path(tmp)
        gen, classes, assets = (work / name for name in ("gen", "classes", "assets"))
        gen.mkdir()
        classes.mkdir()
        bundle(assets / "offline.html")
        resource_args = [aapt, "package", "-f", "-M", manifest, "-S", ANDROID / "res", "-I", platform]
        run(*resource_args, "-m", "-J", gen)
        run(java, "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8",
            "-source", "8", "-target", "8", "-proc:none", "-bootclasspath", boot, "-d", classes,
            *sorted(ANDROID.glob("*.java")), *sorted(gen.rglob("*.java")))
        run(*d8, "--min-api", minimum, "--lib", platform, "--output", work, *sorted(classes.rglob("*.class")))
        unsigned, aligned, signed = (work / name for name in ("app.apk", "aligned.apk", "signed.apk"))
        run(*resource_args, "-A", assets, "-F", unsigned)
        with ZipFile(unsigned, "a") as apk:
            apk.write(work / "classes.dex", "classes.dex")
        run(align, "-f", "4", unsigned, aligned)
        ks, pw = signing_files(jdk("keytool"), args.release)
        run(*signer, "sign", "--ks", ks, "--ks-key-alias", "zhian", "--ks-pass", f"file:{pw}",
            "--v4-signing-enabled", "false", "--out", signed, aligned)
        run(*signer, "verify", "--verbose", "--print-certs", signed)
        run(align, "-c", "4", signed)
        signed.replace(dest)
    print("APK:", dest)
    if not args.release:
        print("Local test signature only. Do not uninstall the original app to install this APK.")


if __name__ == "__main__":
    main()
