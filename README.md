# CueStage

CueStage is a bilingual macOS timer for live events. Run the countdown from the operator panel and send a separate feed to a stage display or NDI receiver.

**[Download CueStage 1.1.0 for macOS](https://github.com/melihcangkc19/CueStage/raw/refs/heads/main/CueStage-Mac.zip)**

macOS 13 or newer · Intel and Apple Silicon · Türkçe and English

Unzip and move CueStage.app to Applications. The downloadable preview is ad hoc signed. It has no Apple notarization, so macOS may block first launch. You can build on your Mac using Xcode Command Line Tools and `bash build.sh`.

## Run a show

1. Add cues with **+**. Open a cue's **•••** menu to edit or duplicate it. Drag rows to change their order.
2. Select a cue to queue it while the current countdown keeps running. Use **Load** to switch to it paused or **Take & start** to switch and start immediately.
3. Use **Start / Pause**, **Reset** and the adjustment buttons on the operator panel. Select a 5, 15, 30 or 60 second adjustment.
4. Open the stage window and drag it to the presenter display. Use macOS full screen when ready. Check **Stage preview** to see what that display receives.
5. Draft a message or choose a preset, then send it. **Blackout** hides the stage window and NDI picture while the operator's clock keeps running.

With the operator panel focused, press Space to start or pause, Return to take the queued cue, or Escape to clear the stage message. Text fields and focused controls keep their usual keyboard behavior.

Settings cover overtime, stop at zero, automatic advance, the warning threshold and three presenter layouts. Cue lists and output settings persist locally. The application opens paused at the first cue.

## NDI

The optional CueStage source sends 1920 × 1080 progressive video at 25 fps. It uses a compatible NDI runtime installed separately. CueStage checks the system library, the macOS NDI SDK library and compatible local Arena or Countdown installations. The download contains no NDI runtime.

Start NDI from **Output**, then select **CueStage** on the receiver. The operator panel shows how many receivers are connected. Check discovery and video on the show network before going live.

## Bitfocus Companion and Stream Deck

Add **Generic HTTP Requests** to Companion on the same Mac. Use `http://127.0.0.1:47822` as the base URL. Assign empty-body POST commands to your Stream Deck buttons. Companion and CueStage must run on the same Mac for the local API.

| Path | Action |
| --- | --- |
| POST /start, /pause, /toggle | Run or pause the timer |
| POST /reset | Reload the active cue paused |
| POST /prev, /next | Load the adjacent cue paused |
| POST /take | Switch to the queued cue and start |
| POST /plus, /minus | Adjust by 30 seconds |
| POST /black | Toggle blackout |
| POST /clear | Clear the stage message |
| GET /state | Read the current timer, queued cue and output status |

## Türkçe hızlı başlangıç

ZIP’i açıp CueStage’i Uygulamalar klasörüne taşı. Önizleme paketi Apple noter onayı almadığı için macOS ilk açılışı engelleyebilir. Xcode komut satırı araçlarıyla kaynak koddan derlemek için `bash build.sh` çalıştır.

Bölümleri **+** ile ekle, üç noktadan düzenle ve sürükleyerek sırala. Bir bölüme tıklamak onu hazırlar. **Geç ve başlat** aktif sayacı hazırdaki bölümle değiştirip süreyi başlatır. **Sahne penceresini aç** ile ikinci ekrana görüntü gönder. Mesajı yazıp **Gönder**’e bas. Karartma sırasında reji sayacı çalışmaya devam eder.

NDI uyumlu bir çalışma zamanı gerektirir. Companion’ı aynı Mac’te çalıştırıp yukarıdaki HTTP yollarını Stream Deck tuşlarına atayabilirsin.

## Validation

Built for Intel and Apple Silicon. Tested on an Intel Mac with a local NDI receiver and HTTP requests. Apple Silicon hardware and physical Stream Deck testing are pending.
