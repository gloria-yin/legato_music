#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tools="$ANDROID_HOME/build-tools/35.0.0"
jar="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p out/{res/drawable-nodpi,classes}
cp ../icon-512.png out/res/drawable-nodpi/legato.png
"$tools/aapt2" compile --dir out/res -o out/res.zip
"$tools/aapt2" link -I "$jar" --manifest AndroidManifest.xml -o out/app.apk out/res.zip
javac -encoding UTF-8 --release 8 -classpath "$jar" -d out/classes MainActivity.java
"$tools/d8" --min-api 26 --lib "$jar" --output out out/classes/io/github/gloriayin/legato/*.class
(cd out && zip -q -0 app.apk classes.dex)
"$tools/zipalign" -f 4 out/app.apk out/unsigned.apk
if [ -f private/key.pem ]; then
  openssl pkcs8 -topk8 -nocrypt -in private/key.pem -outform DER -out private/key.pk8
  "$tools/apksigner" sign --key private/key.pk8 --cert private/cert.pem --out Legato.apk out/unsigned.apk
  "$tools/apksigner" verify --verbose Legato.apk
fi
