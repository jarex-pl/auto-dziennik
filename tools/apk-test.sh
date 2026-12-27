#!/bin/bash
# Uruchamiany na GitHubie: instaluje APK na wirtualnym telefonie i robi zrzuty.
S() { adb exec-out screencap -p > out/$1.png; }
adb install -r www/AutoDziennik.apk || adb install -r /tmp/test.apk; adb logcat -c
for i in $(seq 1 30); do adb shell ping -c1 -W2 jarex-pl.github.io >/dev/null 2>&1 && break; sleep 3; done
adb shell am start -W -n pl.jarex.autodziennik/.MainActivity; sleep 30; S 1-start
adb shell cmd connectivity airplane-mode enable; sleep 4; adb shell am force-stop pl.jarex.autodziennik; adb shell am start -W -n pl.jarex.autodziennik/.MainActivity; sleep 12; S 2-offline
adb shell cmd connectivity airplane-mode disable; sleep 12
adb shell am start -W -a android.intent.action.VIEW -d "https://jarex-pl.github.io/auto-dziennik/?x=1#dolacz-ABCDEFGHJK" pl.jarex.autodziennik; sleep 14; S 3-link
adb shell input keyevent 4; sleep 3; S 4-wstecz
adb logcat -d | grep -E "AndroidRuntime|FATAL|CONSOLE" | tail -60 > out/log.txt
# funkcje telefonu w wersji testowej
adb uninstall pl.jarex.autodziennik; adb install android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n pl.jarex.autodziennik/.MainActivity; sleep 25; node tools/apk-most.mjs > out/most.txt 2>&1; adb exec-out screencap -p > out/5-wyslij.png
