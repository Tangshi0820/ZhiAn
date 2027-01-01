#!/bin/bash
set -eu
cd "$(dirname "$0")"
ROOT="$PWD"
SDK="${SDK:-$ROOT/../scratch/sdk}"
TOOLS="${TOOLS:-$SDK/android-15}"
PLATFORM="${PLATFORM:-$SDK/android-35/android.jar}"
OUT="${OUT:-$ROOT/../scratch/build}"
DEST="${DEST:-$ROOT/../ZhiAn-v0.6.0.apk}"
mkdir -p "$OUT/classes"
python3 bundle.py "$OUT/assets/offline.html"
mkdir -p "$OUT/gen"
"$TOOLS/aapt" package -f -m -J "$OUT/gen" -M android/AndroidManifest.xml -S android/res -I "$PLATFORM"
if [ -f "$SDK/ecj.jar" ]; then
  java -jar "$SDK/ecj.jar" -1.8 -proc:none -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" -d "$OUT/classes" android/*.java "$OUT"/gen/cn/zhian/study/R.java
else
  javac -source 8 -target 8 -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" -d "$OUT/classes" android/*.java "$OUT"/gen/cn/zhian/study/R.java
fi
"$TOOLS/d8" --min-api 26 --lib "$PLATFORM" --output "$OUT" "$OUT"/classes/cn/zhian/study/*.class
"$TOOLS/aapt" package -f -M android/AndroidManifest.xml -S android/res -A "$OUT/assets" -I "$PLATFORM" -F "$OUT/app.apk"
(cd "$OUT"; zip -q app.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$OUT/app.apk" "$OUT/aligned.apk"
if [ ! -f "$OUT/local.p12" ]; then
 umask 077
 openssl rand -hex 24 > "$OUT/sign.pass"
 keytool -genkeypair -noprompt -keystore "$OUT/local.p12" -storetype PKCS12 -storepass:file "$OUT/sign.pass" -alias zhian -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Zhian Personal Build"
fi
"$TOOLS/apksigner" sign --ks "$OUT/local.p12" --ks-pass file:"$OUT/sign.pass" --out "$DEST" "$OUT/aligned.apk"
"$TOOLS/apksigner" verify --verbose "$DEST"
"$TOOLS/aapt" dump badging "$DEST" | head -12
