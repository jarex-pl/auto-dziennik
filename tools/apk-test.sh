#!/bin/bash
# Uruchamiany na GitHubie: instaluje APK na wirtualnym telefonie i robi zrzuty.
adb install -r /tmp/test.apk; adb logcat -c
adb shell am start -W -n pl.jarex.autodziennik/.MainActivity; sleep 25
adb exec-out screencap -p > out/1-start.png
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb pull /sdcard/u.xml out/u.xml >/dev/null
adb shell cmd connectivity airplane-mode enable; sleep 3; adb shell am force-stop pl.jarex.autodziennik; adb shell am start -W -n pl.jarex.autodziennik/.MainActivity; sleep 12
adb exec-out screencap -p > out/2-offline.png
adb shell cmd connectivity airplane-mode disable; sleep 6
adb shell am start -W -a android.intent.action.VIEW -d "https://jarex-pl.github.io/auto-dziennik/#dolacz-ABCDEFGHJK" pl.jarex.autodziennik; sleep 12
adb exec-out screencap -p > out/3-link.png
adb shell input keyevent 4; sleep 3; adb exec-out screencap -p > out/4-wstecz.png
adb logcat -d | grep -E "AndroidRuntime|autodziennik|chromium.*(CONSOLE|ERROR)" | tail -60 > out/log.txt
