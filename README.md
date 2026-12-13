# CueStage

A bilingual stage timer for live events on macOS. Run a show from one window and give speakers a separate, clean display. Inspired by the workflow of CVM Countdown. Independent implementation.

**[Download CueStage for Mac • 1.0.0 preview](https://github.com/melihcangkc19/CueStage/raw/refs/heads/main/CueStage-Mac.zip)**

macOS 13 or newer • Intel and Apple Silicon • Türkçe / English

Unzip and move CueStage.app into Applications. This preview is ad hoc signed and has no Apple notarization. macOS may block the downloaded app. To build locally with Xcode Command Line Tools, run `bash build.sh` from the source folder.

## First show

1. Click ••• to change a title and duration. Drag rows to reorder. The rundown and output settings are saved locally. Launching starts paused at the first cue.
2. Click Stage, move the new window to the presenter display and use the green window control for full screen.
3. Use Space to start or pause. Add or subtract 30 seconds on the fly. Blackout hides the picture while time keeps running.
4. Send a message with Enter or use a preset. Escape clears it.
5. In Settings choose overtime, stop at zero or automatic advance. Choose title with progress, digits only or a wall clock. Keep the Mac awake during the show.

## NDI

Optional 1920 × 1080 progressive output at 25 fps, black background. Requires a compatible NDI runtime installed separately. The app checks /usr/local/lib/libndi.dylib, the macOS SDK location and compatible local Arena or Countdown installations. No runtime is redistributed. Click NDI OFF to start sending, then select CueStage in your receiver. Test on your network before show day. NDI can make the program feed visible to other receivers on the network.

## Stream Deck via Bitfocus Companion

On the same Mac add Generic HTTP Requests with base URL `http://127.0.0.1:47822`. Map a button to each POST path below with an empty body. Commands take effect immediately, including reset and cue changes. GET /state returns JSON for polling. The local API has no password and accepts commands from local applications. No remote LAN listener or native Elgato plugin.

| POST | Action |
| --- | --- |
| /start /pause /toggle | Transport |
| /reset | Reload current cue |
| /prev /next | Load adjacent cue paused |
| /plus /minus | Adjust by 30 seconds |
| /black | Toggle blackout |
| /clear | Clear message |

## Türkçe hızlı başlangıç

ZIP’i açıp CueStage uygulamasını Uygulamalar klasörüne taşı. Bu önizleme Apple tarafından noter onayından geçmediği için macOS açılışı engelleyebilir. Kaynak koddan derlemek için Xcode komut satırı araçlarıyla `bash build.sh` çalıştır.

Akıştaki üç noktadan süre ve başlığı düzenle. Bölümleri sürükleyerek sırala. Sahne penceresini ikinci ekrana taşı. Boşluk tuşuyla başlat veya duraklat. Mesajı Enter ile gönder, Esc ile kaldır. Ayarlar bölümünde süre bitince ne olacağını seç. NDI için ayrı bir uyumlu çalışma zamanı gerekir. Companion aynı Mac’te çalışmalı.

## Validation

Intel Mac smoke test covered the desktop window, presenter window, messages and local HTTP control. Apple Silicon hardware, physical Stream Deck and external NDI reception remain unverified.
