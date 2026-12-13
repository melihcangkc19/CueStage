#!/bin/bash
set -eu
cd "$(dirname "$0")"
app=CueStage.app/Contents
mkdir -p "$app"/{MacOS,Resources}
cp panel.html panel.css panel.js "$app/Resources/"
cat > "$app/Info.plist" <<PLIST
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>CueStage</string>
<key>CFBundleIdentifier</key><string>studio.cuestage.timer</string>
<key>CFBundleName</key><string>CueStage</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.1.0</string>
<key>CFBundleVersion</key><string>2</string>
<key>CFBundleIconFile</key><string>Icon</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
cp Icon.icns "$app/Resources/"
clang -O2 -fobjc-arc -arch x86_64 -arch arm64 -mmacosx-version-min=13.0 -framework Cocoa -framework WebKit -framework QuartzCore main.m -o "$app/MacOS/CueStage"
codesign --force --sign - CueStage.app
ditto --noextattr --norsrc -c -k --keepParent CueStage.app CueStage-Mac.zip
