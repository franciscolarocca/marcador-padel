#!/bin/bash
# Compila el APK. Uso: bash android/build.sh /ruta/a/android.jar(API 34) /ruta/a/clave.jks
# Requiere: android-sdk (build-tools 29: aapt, dx, zipalign, apksigner) y javac.
set -e
cd "$(dirname "$0")"
JAR=${1:?falta android.jar}; KS=${2:?falta la clave .jks}
BT=${BT:-/usr/lib/android-sdk/build-tools/29.0.3}
rm -rf build && mkdir -p build/gen build/obj build/assets
# Copia de respaldo de la página (se usa si no hay internet la primera vez)
cp ../index.html ../fonts.css ../NoSleep.min.js ../jugadores.js ../inicio.js ../qr.js ../planilla.js build/assets/ && cp -r ../fonts build/assets/
$BT/aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -d build/obj src/com/marcador/padel/*.java build/gen/com/marcador/padel/R.java
$BT/dx --dex --output=build/classes.dex build/obj
$BT/aapt package -f -M AndroidManifest.xml -S res -A build/assets -I $JAR -F build/unsigned.apk
(cd build && $BT/aapt add unsigned.apk classes.dex >/dev/null)
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
$BT/apksigner sign --ks "$KS" --ks-pass pass:marcador --key-pass pass:marcador --out build/Marcador-padel.apk build/aligned.apk
$BT/apksigner verify build/Marcador-padel.apk && echo "APK: android/build/Marcador-padel.apk"
